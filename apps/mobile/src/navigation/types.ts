import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  VerifyEmail: { email: string };
};

export type FamilyStackParamList = {
  FamilySetup: undefined;
  CreateFamily: undefined;
  JoinFamily: undefined;
  InviteCode: { inviteCode: string };
};

export type MainTabParamList = {
  Home: undefined;
  TransactionsStack: NavigatorScreenParams<ExpenseStackParamList>;
  AddExpense: undefined;
  Reports: undefined;
  ProfileStack: NavigatorScreenParams<ProfileStackParamList>;
};

export type ExpenseStackParamList = {
  TransactionsList:
    | {
        categoryId?: string;
        memberId?: string;
        month?: number;
        year?: number;
      }
    | undefined;
  ExpenseDetail: { expenseId: string };
  EditExpense: { expenseId: string };
};

export type ProfileStackParamList = {
  ProfileHome: undefined;
  EditProfile: undefined;
  FamilyDocuments: undefined;
  DocumentForm: { documentId?: string } | undefined;
  DocumentDetail: { documentId: string };
  Budget: { month?: number; year?: number } | undefined;
  NotificationCenter: undefined;
  NotificationPreferences: undefined;
  PushDiagnostics: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Family: NavigatorScreenParams<FamilyStackParamList> | undefined;
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
};
