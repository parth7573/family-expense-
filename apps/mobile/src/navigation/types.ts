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
  Transactions: undefined;
  AddExpense: undefined;
  Reports: undefined;
  Profile: undefined;
};

export type ProfileStackParamList = {
  Profile: undefined;
  EditProfile: undefined;
};

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Family: NavigatorScreenParams<FamilyStackParamList> | undefined;
  Main: undefined;
};
