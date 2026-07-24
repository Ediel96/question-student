export const PASSWORD_MIN_LENGTH = 8;

/** Requires at least one lowercase letter, one uppercase letter, and one digit. */
export const PASSWORD_STRENGTH_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;

export const PASSWORD_REQUIREMENTS_MESSAGE =
  'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number.';

export function isStrongPassword(password: string): boolean {
  return password.length >= PASSWORD_MIN_LENGTH && PASSWORD_STRENGTH_PATTERN.test(password);
}
