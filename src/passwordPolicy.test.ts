import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PASSWORD_POLICY,
  evaluatePassword,
  generateStrongPassword,
  type PasswordPolicySettings,
} from './passwordPolicy';

describe('evaluatePassword', () => {
  it('marks empty password as invalid and empty strength', () => {
    const result = evaluatePassword('', DEFAULT_PASSWORD_POLICY);
    expect(result.isValid).toBe(false);
    expect(result.strength).toBe('empty');
    expect(result.score).toBe(0);
  });

  it('rejects weak passwords when strong password setting is enabled', () => {
    const result = evaluatePassword('password123', DEFAULT_PASSWORD_POLICY);
    expect(result.isValid).toBe(false);
    expect(result.rules.find((r) => r.id === 'minLength')?.passed).toBe(false);
    expect(result.rules.find((r) => r.id === 'uppercase')?.passed).toBe(false);
    expect(result.rules.find((r) => r.id === 'symbol')?.passed).toBe(false);
  });

  it('accepts a compliant strong password under default policy', () => {
    const result = evaluatePassword('Str0ng!Pass#2026', DEFAULT_PASSWORD_POLICY);
    expect(result.isValid).toBe(true);
    expect(result.strength).toBe('strong');
    expect(result.passedRuleCount).toBe(result.enabledRuleCount);
  });

  it('allows non-empty simpler passwords when strong password policy is disabled', () => {
    const disabledPolicy: PasswordPolicySettings = {
      ...DEFAULT_PASSWORD_POLICY,
      requireStrongPassword: false,
    };
    const result = evaluatePassword('abc', disabledPolicy);
    expect(result.isValid).toBe(true);
    expect(result.strength).toBe('weak');
  });

  it('respects customized individual rule toggles and minLength', () => {
    const customPolicy: PasswordPolicySettings = {
      requireStrongPassword: true,
      minLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumber: false,
      requireSymbol: false,
    };
    const result = evaluatePassword('SimplePass', customPolicy);
    expect(result.isValid).toBe(true);
    expect(result.enabledRuleCount).toBe(3);
  });
});

describe('generateStrongPassword', () => {
  it('generates a password that satisfies default strong policy', () => {
    const generated = generateStrongPassword(DEFAULT_PASSWORD_POLICY);
    const evaluation = evaluatePassword(generated, DEFAULT_PASSWORD_POLICY);
    expect(generated.length).toBeGreaterThanOrEqual(DEFAULT_PASSWORD_POLICY.minLength);
    expect(evaluation.isValid).toBe(true);
    expect(evaluation.strength).toBe('strong');
  });

  it('respects larger custom minimum lengths', () => {
    const longPolicy: PasswordPolicySettings = {
      ...DEFAULT_PASSWORD_POLICY,
      minLength: 24,
    };
    const generated = generateStrongPassword(longPolicy);
    expect(generated.length).toBe(24);
    expect(evaluatePassword(generated, longPolicy).isValid).toBe(true);
  });
});
