import { Types } from 'mongoose';
import { AllowanceModel } from '../models/Allowance.model';
import { AllowanceTopUpModel } from '../models/AllowanceTopUp.model';
import { ExpenseModel } from '../models/Expense.model';
import { UserModel } from '../models/User.model';
import { getIstDateParts } from '../utils/istDateRange';

interface AllowanceRecord {
  _id: Types.ObjectId;
  familyId: Types.ObjectId;
  memberUserId: Types.ObjectId;
  name: string;
  startDate: Date;
  endDate?: Date;
  isActive: boolean;
  createdBy: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
  isDeleted?: boolean;
  deletedAt?: Date;
}

interface SumRow {
  _id: Types.ObjectId;
  totalPaise: number;
}

interface MemberRecord {
  _id: Types.ObjectId;
  displayName: string;
  profileImage?: string;
}

export interface AllowanceSummary {
  id: string;
  familyId: string;
  memberUserId: string;
  member: { id: string; name: string; profileImage: string | null };
  name: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  createdBy: string;
  createdAt: string | null;
  updatedAt: string | null;
  totalGivenPaise: number;
  spentPaise: number;
  remainingPaise: number;
  percentUsed: number;
  overPaise: number;
  status: 'ok' | 'low' | 'over';
  isLow: boolean;
  isDeleted: boolean;
  deletedAt: string | null;
}

export async function getAllowanceSummaries(
  familyId: Types.ObjectId,
  memberUserId?: Types.ObjectId,
): Promise<AllowanceSummary[]> {
  const allowances = await AllowanceModel.find({
    familyId,
    isDeleted: false,
    ...(memberUserId ? { memberUserId } : {}),
  })
    .sort({ createdAt: -1, _id: -1 })
    .lean<AllowanceRecord[]>();
  return summarizeAllowances(familyId, allowances);
}

export async function getAllowanceSummary(
  familyId: Types.ObjectId,
  allowance: AllowanceRecord,
): Promise<AllowanceSummary> {
  const [summary] = await summarizeAllowances(familyId, [allowance]);
  return summary;
}

async function summarizeAllowances(
  familyId: Types.ObjectId,
  allowances: AllowanceRecord[],
): Promise<AllowanceSummary[]> {
  if (!allowances.length) return [];
  const allowanceIds = allowances.map(({ _id }) => _id);
  const memberIds = [...new Map(
    allowances.map(({ memberUserId }) => [memberUserId.toString(), memberUserId]),
  ).values()];
  const [topUpTotals, spendTotals, members] = await Promise.all([
    AllowanceTopUpModel.aggregate<SumRow>([
      { $match: { familyId, allowanceId: { $in: allowanceIds }, isDeleted: false } },
      { $group: { _id: '$allowanceId', totalPaise: { $sum: '$amountPaise' } } },
    ]),
    ExpenseModel.aggregate<SumRow>([
      {
        $match: {
          familyId,
          allowanceId: { $in: allowanceIds },
          isAllowanceExpense: true,
          isDeleted: false,
        },
      },
      { $group: { _id: '$allowanceId', totalPaise: { $sum: '$amountPaise' } } },
    ]),
    UserModel.find({ _id: { $in: memberIds }, isActive: true })
      .select('_id displayName profileImage')
      .lean<MemberRecord[]>(),
  ]);
  const topUpMap = new Map(topUpTotals.map((row) => [row._id.toString(), row.totalPaise]));
  const spendMap = new Map(spendTotals.map((row) => [row._id.toString(), row.totalPaise]));
  const memberMap = new Map(members.map((member) => [member._id.toString(), member]));

  return allowances.map((allowance) => {
    const id = allowance._id.toString();
    const given = topUpMap.get(id) ?? 0;
    const spent = spendMap.get(id) ?? 0;
    const remaining = given - spent;
    const overPaise = Math.max(0, -remaining);
    const percentUsed = given > 0 ? (spent / given) * 100 : spent > 0 ? 100 : 0;
    const isLow = given > 0 && remaining <= given * 0.2;
    const status = overPaise > 0 ? 'over' : isLow ? 'low' : 'ok';
    const member = memberMap.get(allowance.memberUserId.toString());
    const dateString = (date: Date | undefined) => (date ? formatIstDate(date) : null);
    return {
      id,
      familyId: allowance.familyId.toString(),
      memberUserId: allowance.memberUserId.toString(),
      member: {
        id: allowance.memberUserId.toString(),
        name: member?.displayName ?? '',
        profileImage: member?.profileImage ?? null,
      },
      name: allowance.name,
      startDate: allowance.startDate.toISOString(),
      endDate: dateString(allowance.endDate),
      isActive: allowance.isActive,
      createdBy: allowance.createdBy.toString(),
      createdAt: dateString(allowance.createdAt),
      updatedAt: dateString(allowance.updatedAt),
      totalGivenPaise: given,
      spentPaise: spent,
      remainingPaise: remaining,
      percentUsed: Math.round(percentUsed * 10) / 10,
      overPaise,
      status,
      isLow,
      isDeleted: allowance.isDeleted ?? false,
      deletedAt: dateString(allowance.deletedAt),
    };
  });
}

function formatIstDate(date: Date): string {
  const { year, month, day } = getIstDateParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export async function getAllowanceAlerts(
  familyId: Types.ObjectId,
  memberUserId?: Types.ObjectId,
) {
  const summaries = await getAllowanceSummaries(familyId, memberUserId);
  return summaries
    .filter(({ isLow, status }) => isLow || status === 'over')
    .map(({ id, name, member, remainingPaise, totalGivenPaise, spentPaise, percentUsed, overPaise, status, isLow }) => ({
      allowanceId: id,
      name,
      member,
      remainingPaise,
      totalGivenPaise,
      spentPaise,
      percentUsed,
      overPaise,
      status,
      isLow,
    }));
}
