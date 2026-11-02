export const PASSWORD_REQUIREMENTS_MESSAGE =
  'Password must be at least 8 characters and include a letter, a number, and a special character.';

export function validatePassword(password) {
  if (!password || password.length < 8) {
    return { valid: false, message: PASSWORD_REQUIREMENTS_MESSAGE };
  }
  if (!/[A-Za-z]/.test(password)) {
    return { valid: false, message: PASSWORD_REQUIREMENTS_MESSAGE };
  }
  if (!/\d/.test(password)) {
    return { valid: false, message: PASSWORD_REQUIREMENTS_MESSAGE };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: PASSWORD_REQUIREMENTS_MESSAGE };
  }
  return { valid: true, message: '' };
}
