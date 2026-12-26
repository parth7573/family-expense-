import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Request, RequestHandler } from 'express';
import PDFDocument from 'pdfkit';
import { Types } from 'mongoose';
import { BudgetModel } from '../models/Budget.model';
import { FamilyMemberModel } from '../models/FamilyMember.model';
import { ExpenseCategoryModel } from '../models/ExpenseCategory.model';
import { ExpenseModel } from '../models/Expense.model';
import { FamilyModel } from '../models/Family.model';
import { UserModel } from '../models/User.model';
import { getMonthlyAnalytics, getYearlyAnalytics } from '../services/financialAnalytics.service';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/apiResponse';
import { getIstDateParts, getIstMonthRange } from '../utils/istDateRange';
import {
  monthlyReportQuerySchema,
  yearlyReportQuerySchema,
} from '../validators/budget.validators';

interface BudgetRecord {
  _id: Types.ObjectId;
  month: number;
  year: number;
  totalBudgetPaise: number;
  memberLimits?: { userId: Types.ObjectId; limitPaise: number }[];
}

interface ExportExpenseRow {
  expenseDate: Date;
  title: string;
  amountPaise: number;
  categoryName: string;
  paidByName: string;
  addedByName: string;
  paymentMethod: string;
  notes: string;
}

interface CategoryChange {
  categoryId: string;
  category: string;
  currentTotalPaise: number;
  previousTotalPaise: number;
  percentChange: number | null;
}

type InsightKey =
  | 'noData'
  | 'topCategory'
  | 'categoryUp'
  | 'categoryDown'
  | 'categoryNew'
  | 'budgetAlmostUsed'
  | 'budgetExceeded';

interface ReportInsight {
  key: InsightKey;
  params: Record<string, string | number>;
}

export const getMonthlyReport: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = monthlyReportQuerySchema.parse(request.query);
  const { month, year } = resolveMonthYear(query.month, query.year);
  const current = getIstDateParts(new Date());
  if (isFutureMonth(year, month, current.year, current.month)) {
    throw new AppError('Reports are not available for a future month.', 400);
  }
  const previous = getPreviousMonth(month, year);
  const [currentData, previousData, budget] = await Promise.all([
    getMonthlyAnalytics(familyId, year, month),
    getMonthlyAnalytics(familyId, previous.year, previous.month),
    BudgetModel.findOne({ familyId, month, year }).lean<BudgetRecord | null>(),
  ]);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const elapsedDays =
    year === current.year && month === current.month ? current.day : daysInMonth;
  const previousCategoryTotals = new Map(
    previousData.byCategory.map((category) => [category.categoryId, category.totalPaise]),
  );
  const currentCategoryIds = new Set(currentData.byCategory.map(({ categoryId }) => categoryId));
  const categoryChanges: CategoryChange[] = [
    ...currentData.byCategory.map((category) => {
      currentCategoryIds.add(category.categoryId);
      const previousTotalPaise = previousCategoryTotals.get(category.categoryId) ?? 0;
      return {
        categoryId: category.categoryId,
        category: category.name,
        currentTotalPaise: category.totalPaise,
        previousTotalPaise,
        percentChange: getPercentChange(category.totalPaise, previousTotalPaise),
      };
    }),
    ...previousData.byCategory
      .filter((category) => !currentCategoryIds.has(category.categoryId))
      .map((category) => ({
        categoryId: category.categoryId,
        category: category.name,
        currentTotalPaise: 0,
        previousTotalPaise: category.totalPaise,
        percentChange: -100,
      })),
  ];
  const utilization = budget
    ? await calculateBudgetUtilization(familyId, currentData.totalPaise, currentData.byMember, budget)
    : null;
  const insights = buildInsights(
    currentData.totalPaise,
    currentData.byCategory,
    categoryChanges,
    utilization,
  );

  return sendSuccess(response, 'Monthly report loaded.', {
    month,
    year,
    totalPaise: currentData.totalPaise,
    transactionCount: currentData.transactionCount,
    averageDailyPaise: elapsedDays > 0 ? Math.round(currentData.totalPaise / elapsedDays) : 0,
    highestCategory: currentData.byCategory[0] ?? null,
    highestExpense: currentData.highestExpense,
    byCategory: currentData.byCategory.map((category) => ({
      ...category,
      percent: getPercent(category.totalPaise, currentData.totalPaise),
    })),
    byMember: currentData.byMember.map((member) => ({
      ...member,
      percent: getPercent(member.totalPaise, currentData.totalPaise),
    })),
    addedByCount: currentData.addedByCount,
    dailyTotals: currentData.dailyTotals,
    budgetUtilization: utilization,
    comparison: {
      previousTotalPaise: previousData.totalPaise,
      percentChange: getPercentChange(currentData.totalPaise, previousData.totalPaise),
      categories: categoryChanges,
    },
    insights,
  });
});

export const getYearlyReport: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = yearlyReportQuerySchema.parse(request.query);
  const current = getIstDateParts(new Date());
  const year = query.year ?? current.year;
  if (year > current.year) throw new AppError('Reports are not available for a future year.', 400);
  const report = await getYearlyAnalytics(familyId, year);
  const rankedMonths = report.months.filter(({ transactionCount }) => transactionCount > 0);

  return sendSuccess(response, 'Yearly report loaded.', {
    year,
    months: report.months,
    byCategory: report.byCategory,
    byMember: report.byMember,
    bestMonth: rankedMonths.reduce(
      (best, month) => (month.totalPaise > (best?.totalPaise ?? -1) ? month : best),
      null as (typeof report.months)[number] | null,
    ),
    worstMonth: rankedMonths.reduce(
      (worst, month) => (month.totalPaise < (worst?.totalPaise ?? Number.MAX_SAFE_INTEGER) ? month : worst),
      null as (typeof report.months)[number] | null,
    ),
  });
});

export const exportMonthlyCsv: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = monthlyReportQuerySchema.parse(request.query);
  const { month, year } = resolveMonthYear(query.month, query.year);
  const current = getIstDateParts(new Date());
  if (isFutureMonth(year, month, current.year, current.month)) {
    throw new AppError('Reports are not available for a future month.', 400);
  }
  const { start, end } = getIstMonthRange(year, month);
  const rows = await getCsvRows(familyId, start, end);
  const csv = `\uFEFF${[
    ['Date (IST)', 'Title', 'Category', 'Amount (INR)', 'Paid by', 'Added by', 'Payment method', 'Notes'],
    ...rows.map((row) => [
      formatIstDate(row.expenseDate),
      row.title,
      row.categoryName,
      formatRupees(row.amountPaise),
      row.paidByName,
      row.addedByName,
      row.paymentMethod,
      row.notes,
    ]),
  ]
    .map((record) => record.map(escapeCsvCell).join(','))
    .join('\r\n')}`;
  const filename = `spendoc-monthly-report-${year}-${month.toString().padStart(2, '0')}.csv`;

  return response
    .status(200)
    .set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    })
    .send(csv);
});

export const exportMonthlyPdf: RequestHandler = asyncHandler(async (request, response) => {
  const familyId = requireFamilyId(request);
  const query = monthlyReportQuerySchema.parse(request.query);
  const { month, year } = resolveMonthYear(query.month, query.year);
  const current = getIstDateParts(new Date());
  if (isFutureMonth(year, month, current.year, current.month)) {
    throw new AppError('Reports are not available for a future month.', 400);
  }
  const fontPath = getPdfFontPath();
  const [reportResponse, family] = await Promise.all([
    getMonthlyReportData(familyId, year, month, current),
    FamilyModel.findOne({ _id: familyId, isDeleted: false }).select('name').lean<{ name: string } | null>(),
  ]);
  const buffer = await generateMonthlyPdf(
    reportResponse,
    family?.name ?? '',
    month,
    year,
    fontPath,
  );
  const filename = `spendoc-monthly-report-${year}-${month.toString().padStart(2, '0')}.pdf`;
  return response
    .status(200)
    .type('application/pdf')
    .set('Content-Disposition', `attachment; filename="${filename}"`)
    .send(buffer);
});

async function getMonthlyReportData(
  familyId: Types.ObjectId,
  year: number,
  month: number,
  current: { year: number; month: number; day: number },
) {
  const previous = getPreviousMonth(month, year);
  const [data, previousData, budget] = await Promise.all([
    getMonthlyAnalytics(familyId, year, month),
    getMonthlyAnalytics(familyId, previous.year, previous.month),
    BudgetModel.findOne({ familyId, month, year }).lean<BudgetRecord | null>(),
  ]);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const elapsedDays =
    year === current.year && month === current.month ? current.day : daysInMonth;
  return {
    totalPaise: data.totalPaise,
    transactionCount: data.transactionCount,
    averageDailyPaise: elapsedDays > 0 ? Math.round(data.totalPaise / elapsedDays) : 0,
    highestCategory: data.byCategory[0] ?? null,
    highestExpense: data.highestExpense,
    byCategory: data.byCategory,
    byMember: data.byMember,
    budgetUtilization: budget
      ? await calculateBudgetUtilization(familyId, data.totalPaise, data.byMember, budget)
      : null,
    comparison: {
      previousTotalPaise: previousData.totalPaise,
      percentChange: getPercentChange(data.totalPaise, previousData.totalPaise),
    },
  };
}

async function getCsvRows(
  familyId: Types.ObjectId,
  start: Date,
  end: Date,
): Promise<ExportExpenseRow[]> {
  return ExpenseModel.aggregate<ExportExpenseRow>([
    {
      $match: {
        familyId,
        isDeleted: false,
        expenseDate: { $gte: start, $lt: end },
      },
    },
    { $sort: { expenseDate: 1, createdAt: 1 } },
    {
      $lookup: {
        from: ExpenseCategoryModel.collection.name,
        localField: 'categoryId',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: UserModel.collection.name,
        localField: 'paidBy',
        foreignField: '_id',
        as: 'payer',
      },
    },
    { $unwind: { path: '$payer', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: UserModel.collection.name,
        localField: 'createdBy',
        foreignField: '_id',
        as: 'creator',
      },
    },
    { $unwind: { path: '$creator', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        expenseDate: 1,
        title: 1,
        amountPaise: 1,
        categoryName: { $ifNull: ['$category.name', ''] },
        paidByName: { $ifNull: ['$payer.displayName', ''] },
        addedByName: { $ifNull: ['$creator.displayName', ''] },
        paymentMethod: 1,
        notes: { $ifNull: ['$notes', ''] },
      },
    },
  ]);
}

async function calculateBudgetUtilization(
  familyId: Types.ObjectId,
  totalPaise: number,
  spentByMember: { userId: string; name: string; avatar: string | null; totalPaise: number }[],
  budget: BudgetRecord,
) {
  const percent = budget.totalBudgetPaise > 0
    ? (totalPaise / budget.totalBudgetPaise) * 100
    : totalPaise > 0 ? 101 : 0;
  const activeMemberships = await FamilyMemberModel.find({ familyId, status: 'active' })
    .select('userId')
    .lean<{ userId: Types.ObjectId }[]>();
  const memberIds = activeMemberships.map(({ userId }) => userId);
  const users = await UserModel.find({ _id: { $in: memberIds }, isActive: true })
    .select('_id displayName profileImage')
    .lean<{ _id: Types.ObjectId; displayName: string; profileImage?: string | null }[]>();
  const userMap = new Map(users.map((member) => [member._id.toString(), member]));
  const spendMap = new Map(spentByMember.map((member) => [member.userId, member]));
  const limitMap = new Map(
    (budget.memberLimits ?? []).map((limit) => [limit.userId.toString(), limit.limitPaise]),
  );
  const memberUsage = activeMemberships.map(({ userId: memberId }) => {
      const userId = memberId.toString();
      const member = spendMap.get(userId);
      const spentPaise = member?.totalPaise ?? 0;
      const user = userMap.get(userId);
      const configuredLimit = limitMap.get(userId);
      const limitPaise = configuredLimit && configuredLimit > 0 ? configuredLimit : null;
      const memberPercent = limitPaise ? (spentPaise / limitPaise) * 100 : 0;
      return {
        userId,
        name: member?.name || user?.displayName || '',
        avatar: member?.avatar ?? user?.profileImage ?? null,
        limitPaise,
        spentPaise,
        remainingPaise: limitPaise === null ? null : limitPaise - spentPaise,
        percentUsed: Math.round(memberPercent * 10) / 10,
        status: memberPercent > 100 ? 'exceeded' : memberPercent >= 80 ? 'warning' : 'ok',
      };
    });
  return {
    totalBudgetPaise: budget.totalBudgetPaise,
    spentPaise: totalPaise,
    remainingPaise: budget.totalBudgetPaise - totalPaise,
    percentUsed: Math.round(percent * 10) / 10,
    status: percent > 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'ok',
    memberUsage,
  };
}

function buildInsights(
  totalPaise: number,
  categories: { name: string; totalPaise: number }[],
  changes: CategoryChange[],
  budget: Awaited<ReturnType<typeof calculateBudgetUtilization>> | null,
): ReportInsight[] {
  if (totalPaise === 0) return [{ key: 'noData', params: {} }];
  const insights: ReportInsight[] = [];
  const topCategory = categories[0];
  if (topCategory) {
    insights.push({ key: 'topCategory', params: { category: topCategory.name } });
  }
  for (const change of changes) {
    if (change.previousTotalPaise === 0 && change.currentTotalPaise > 0) {
      insights.push({ key: 'categoryNew', params: { category: change.category } });
    } else if (change.percentChange !== null && change.percentChange >= 10) {
      insights.push({
        key: 'categoryUp',
        params: { category: change.category, percent: change.percentChange },
      });
    } else if (change.percentChange !== null && change.percentChange <= -10) {
      insights.push({
        key: 'categoryDown',
        params: { category: change.category, percent: Math.abs(change.percentChange) },
      });
    }
  }
  if (budget?.status === 'exceeded') {
    insights.push({ key: 'budgetExceeded', params: { percent: budget.percentUsed } });
  } else if (budget && budget.percentUsed >= 80) {
    insights.push({ key: 'budgetAlmostUsed', params: { percent: budget.percentUsed } });
  }
  return insights.slice(0, 8);
}

export function escapeCsvCell(value: string): string {
  const safeValue = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safeValue)
    ? `"${safeValue.replace(/"/g, '""')}"`
    : safeValue;
}

function formatRupees(amountPaise: number): string {
  const rupees = Math.floor(amountPaise / 100);
  const paise = (amountPaise % 100).toString().padStart(2, '0');
  return `${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(rupees)}.${paise}`;
}

function formatIstDate(value: Date): string {
  const { year, month, day } = getIstDateParts(value);
  return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

function getPercent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}

function getPercentChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
}

function resolveMonthYear(month?: number, year?: number): { month: number; year: number } {
  if (month !== undefined && year !== undefined) return { month, year };
  const current = getIstDateParts(new Date());
  return { month: current.month, year: current.year };
}

function getPreviousMonth(month: number, year: number): { month: number; year: number } {
  return month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year };
}

function isFutureMonth(year: number, month: number, currentYear: number, currentMonth: number) {
  return year > currentYear || (year === currentYear && month > currentMonth);
}

function requireFamilyId(request: Request): Types.ObjectId {
  if (!request.familyId) throw new AppError('Join a family to continue.', 403);
  return request.familyId;
}

function getPdfFontPath(): string | null {
  const fontFolder = path.resolve(__dirname, '../../assets/fonts');
  const fontPath = path.join(fontFolder, 'NotoSans-Regular.ttf');
  return existsSync(fontPath) ? fontPath : null;
}

async function generateMonthlyPdf(
  report: Awaited<ReturnType<typeof getMonthlyReportData>>,
  familyName: string,
  month: number,
  year: number,
  fontPath: string | null,
): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
    const chunks: Buffer[] = [];
    pdf.on('data', (chunk: Buffer | Uint8Array | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    if (fontPath) pdf.registerFont('NotoSans', fontPath);
    pdf.font(fontPath ? 'NotoSans' : 'Helvetica').fontSize(18).text(
      `Spendoc monthly expense report - ${familyName} - ${monthName(month, year)}`,
      { continued: false },
    );
    pdf.moveDown(0.7);
    pdf.fontSize(14).text('Summary');
    pdf.fontSize(10);
    pdf.text(`Total spent: ${formatPdfAmount(report.totalPaise)}`);
    pdf.text(`Transactions: ${report.transactionCount}`);
    pdf.text(`Average per day: ${formatPdfAmount(report.averageDailyPaise)}`);

    if (report.byCategory.length === 0) {
      pdf.moveDown(0.5).text('No expenses recorded this month.');
    }

    pdf.moveDown(0.8).fontSize(14).text('Category breakdown');
    pdf.fontSize(9).text(
      'Category | Amount | Percent',
    );
    const maximum = Math.max(1, ...report.byCategory.map(({ totalPaise }) => totalPaise));
    for (const category of report.byCategory) {
      pdf.text(
        `${category.name} | ${formatPdfAmount(category.totalPaise)} | ${getPercent(category.totalPaise, report.totalPaise)}%`,
      );
      const barWidth = (pdf.page.width - pdf.page.margins.left - pdf.page.margins.right) *
        (category.totalPaise / maximum);
      const barY = pdf.y + 2;
      pdf.rect(pdf.page.margins.left, barY, Math.max(1, barWidth), 5).fill('#1F4A4C');
      pdf.moveDown(0.75);
    }

    pdf.moveDown(0.5).fontSize(14).text('Paid by member');
    pdf.fontSize(9).text('Amount | Transactions');
    for (const member of report.byMember) {
      pdf.text(`${member.name}  ${formatPdfAmount(member.totalPaise)}  (${member.count} txns)`);
    }

    pdf.moveDown(0.6).fontSize(14).text('Highest expense');
    pdf.fontSize(9);
    if (report.highestExpense) {
      pdf.text(
        `${report.highestExpense.title} - ${formatPdfAmount(report.highestExpense.amountPaise)} - ${formatIstDate(report.highestExpense.date)} - ${report.highestExpense.category?.name ?? ''} - ${report.highestExpense.paidBy.name}`,
      );
    } else {
      pdf.text('No expenses recorded this month.');
    }

    pdf.moveDown(0.6).fontSize(14).text('Previous month comparison');
    pdf.fontSize(9).text(
      `${formatPdfAmount(report.comparison.previousTotalPaise)}  (${report.comparison.percentChange === null ? '—' : `${report.comparison.percentChange}%`})`,
    );
    if (report.budgetUtilization) {
      pdf.moveDown(0.6).fontSize(14).text('Budget utilization');
      pdf.fontSize(9).text(
        `${formatPdfAmount(report.budgetUtilization.spentPaise)} / ${formatPdfAmount(report.budgetUtilization.totalBudgetPaise)} (${report.budgetUtilization.percentUsed}%)`,
      );
    }
    pdf.end();
  });
}

function formatPdfAmount(amountPaise: number): string {
  return `Rs ${formatRupees(amountPaise)}`;
}

function monthName(month: number, year: number): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}
