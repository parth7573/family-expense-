import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

export type FamilyStackParamList = {
  FamilySetup: undefined;
  CreateFamily: undefined;
  JoinFamily: undefined;
  InviteCode: { inviteCode: string };
};

export type MainTabParamList = {
  Home: undefined;
  Transactions: NavigatorScreenParams<ExpenseStackParamList>;
  AddExpense: undefined;
  Reports: undefined;
  Profile: NavigatorScreenParams<ProfileStackParamList>;
};

export type ExpenseStackParamList = {
  Transactions:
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
  Profile: undefined;
  EditProfile: undefined;
  FamilyDocuments: undefined;
  DocumentForm: { documentId?: string } | undefined;
  DocumentDetail: { documentId: string };
  Budget: { month?: number; year?: number } | undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Family: NavigatorScreenParams<FamilyStackParamList> | undefined;
  Main: undefined;
};
