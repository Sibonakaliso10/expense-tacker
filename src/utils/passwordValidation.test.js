import { describe, expect, it } from 'vitest';
import { validatePassword } from './passwordValidation';

describe('validatePassword', () => {
  it('accepts a password with letters, numbers, and a special character', () => {
    expect(validatePassword('SpendWise1!').valid).toBe(true);
  });

  it('rejects passwords without a special character', () => {
    expect(validatePassword('SpendWise1').valid).toBe(false);
  });

  it('rejects passwords without a number', () => {
    expect(validatePassword('SpendWise!').valid).toBe(false);
  });

  it('rejects passwords without a letter', () => {
    expect(validatePassword('12345678!').valid).toBe(false);
  });
});
