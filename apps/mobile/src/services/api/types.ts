import type { FamilyRole } from '@family-expense-manager/shared';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  profileImage: string | null;
  language: 'en' | 'hi' | 'gu';
}

export interface FamilySummary {
  id: string;
  name: string;
  profileImage: string | null;
  currency: string;
  role?: FamilyRole;
}

export interface FamilyMember {
  memberId: string;
  userId: string;
  name: string;
  profileImage: string | null;
  role: FamilyRole;
  joinedAt: string;
}

export interface FamilyDetails {
  family: FamilySummary & { inviteCode?: string };
  role: FamilyRole;
  members: FamilyMember[];
}

export interface CurrentProfileResponse {
  user: UserProfile;
  family: FamilySummary | null;
  role: FamilyRole | null;
}
