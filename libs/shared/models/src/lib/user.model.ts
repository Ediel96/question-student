export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN';

/** Client-facing user shape. Never includes passwordHash or any secret. */
export interface UserProfile {
  id: number;
  username: string;
  email: string;
  displayName: string | null;
  nativeLanguageId: number | null;
  role: UserRole;
  emailVerifiedAt: string | null;
  createdAt: string;
}
