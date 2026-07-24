import type { UserRole } from '@language-learning-platform/shared-models';

export function homeRouteForRole(role: UserRole): string {
  return role === 'STUDENT' ? '/dashboard' : '/workspace';
}
