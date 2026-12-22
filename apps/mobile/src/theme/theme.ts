import { MD3LightTheme, type MD3Theme } from 'react-native-paper';

export const appColors = {
  primary: '#00875A',
  primaryDark: '#006B47',
  heroBottom: '#2FB27F',
  heroText: '#D8F3E8',
  heroSubtitle: 'rgba(255,255,255,0.8)',
  heroAction: 'rgba(255,255,255,0.16)',
  heroChipBackground: 'rgba(255,255,255,0.18)',
  heroChipBorder: 'rgba(255,255,255,0.36)',
  accent: '#00D075',
  accentTint: '#DDF8EB',
  background: '#F4F6F8',
  surface: '#FFFFFF',
  text: '#253646',
  secondaryText: '#6B7A88',
  textSecondary: '#6B7A88',
  border: '#E6EBEF',
  success: '#00B365',
  danger: '#E5484D',
  dangerSurface: '#FDEEEF',
  warning: '#F5A524',
  lavender: '#E3D9F7',
  peach: '#FBE9DA',
  mint: '#D8F3E3',
  sky: '#DCEBFA',
  butter: '#FBF1CC',
  rose: '#F9DDE3',
  outline: '#E6EBEF',
  surfaceVariant: '#EEF1F4',
  chartBar: '#DDE3E8',
  viewerBackground: '#101010',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  space20: 20,
  xl: 24,
  xxl: 32,
  screen: 20,
} as const;

export const radii = {
  small: 12,
  field: 16,
  card: 20,
  large: 28,
  pill: 999,
} as const;

export const typography = {
  body: 16,
  label: 15,
  title: 22,
  subtitle: 17,
  heading: 22,
  hero: 36,
  compactHeroTitle: 28,
  compactHeroSubtitle: 14,
  compactHeroProfileEmail: 13,
  caption: 13,
  section: 22,
  amount: 36,
  categoryLabel: 13,
  historySubtitle: 13,
  historyAmount: 18,
  dashboardStatLabel: 13,
  dashboardStatValue: 16,
  cardTitle: 17,
} as const;

export const dashboardTypeScale = {
  display: 36,
  title: 22,
  subtitle: 17,
  body: 16,
  caption: 13,
} as const;

export const iconSizes = {
  small: 20,
  medium: 24,
  large: 32,
} as const;

export const dashboardLayout = {
  chartHeight: 180,
  monthlyBarWidth: 24,
  monthlyBarSpacing: 16,
  dailyBarWidth: 8,
  dailyBarSpacing: 5,
  weeklyBarWidth: 20,
  progressHeight: 6,
  heroOverlap: 40,
  heroWaveHeight: 40,
} as const;

export const avatarSizes = {
  sm: 40,
  md: 52,
  lg: 92,
} as const;

export const shadows = {
  card: {
    shadowColor: '#253646',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 2,
  },
  tabBar: {
    shadowColor: '#253646',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },
  footer: {
    shadowColor: '#253646',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

export const componentSizes = {
  buttonHeight: 56,
  compactHeroHeight: 150,
  slimHeroHeight: 96,
  buttonRadius: 28,
  touchTarget: 48,
  categoryCircle: 56,
  categoryGlyph: 30,
  categoryIcon: 48,
  historyCategoryCircle: 44,
  categoryCheck: 20,
  historyRowHeight: 72,
  historySearchHeight: 48,
  divider: 1,
  searchIcon: 22,
  colorSwatch: 40,
  categoryLabelHeight: 36,
  categoryTileHeight: 112,
  amountInputHeight: 64,
  chartAxisLabelWidth: 44,
  monthLabelWidth: 220,
  dashboardStatHeight: 104,
  dashboardCategoryIcon: 40,
  dashboardPercentWidth: 40,
  dashboardMemberRowHeight: 48,
  avatarRingWidth: 2,
  familyAvatarGap: 12,
  chartDashWidth: 4,
  documentThumbnailHeight: 112,
  documentTitleHeight: 44,
  documentPreviewHeight: 224,
  expiryDateButtonWidth: 132,
  receiptPreview: 56,
  receiptDetailHeight: 180,
  documentDetailHeight: 320,
  skeletonRow: 64,
  tab: 11,
  tabBarHeight: 76,
} as const;

export const layout = {
  bottomSheetMaxHeight: '90%',
} as const;

export const appTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: radii.card,
  colors: {
    ...MD3LightTheme.colors,
    primary: appColors.primary,
    onPrimary: '#FFFFFF',
    primaryContainer: '#DCE8E6',
    onPrimaryContainer: appColors.primaryDark,
    secondary: appColors.accent,
    onSecondary: appColors.text,
    secondaryContainer: '#EFF8CE',
    onSecondaryContainer: appColors.text,
    background: appColors.background,
    surface: appColors.surface,
    surfaceVariant: appColors.surfaceVariant,
    onSurface: appColors.text,
    onSurfaceVariant: appColors.secondaryText,
    outline: appColors.outline,
    error: appColors.danger,
    onError: '#FFFFFF',
    errorContainer: '#FBE5E2',
    onErrorContainer: '#56130F',
  },
  fonts: {
    ...MD3LightTheme.fonts,
    displayLarge: {
      ...MD3LightTheme.fonts.displayLarge,
      fontWeight: '700',
    },
    displayMedium: {
      ...MD3LightTheme.fonts.displayMedium,
      fontWeight: '700',
    },
    headlineLarge: {
      ...MD3LightTheme.fonts.headlineLarge,
      fontWeight: '700',
    },
    headlineMedium: {
      ...MD3LightTheme.fonts.headlineMedium,
      fontWeight: '700',
    },
    titleLarge: {
      ...MD3LightTheme.fonts.titleLarge,
      fontWeight: '700',
    },
    bodyLarge: {
      ...MD3LightTheme.fonts.bodyLarge,
      fontSize: 16,
    },
    bodyMedium: {
      ...MD3LightTheme.fonts.bodyMedium,
      fontSize: 16,
    },
    labelLarge: {
      ...MD3LightTheme.fonts.labelLarge,
      fontWeight: '700',
    },
  },
};
