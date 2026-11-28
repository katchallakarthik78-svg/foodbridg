export type PasswordRuleId =
  | 'minLength'
  | 'uppercase'
  | 'lowercase'
  | 'number'
  | 'symbol';

export interface PasswordPolicySettings {
  requireStrongPassword: boolean;
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumber: boolean;
  requireSymbol: boolean;
}

export interface PasswordRuleResult {
  id: PasswordRuleId;
  label: string;
  enabled: boolean;
  passed: boolean;
}

export type PasswordStrengthLevel = 'empty' | 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordEvaluation {
  isValid: boolean;
  rules: PasswordRuleResult[];
  score: number;
  strength: PasswordStrengthLevel;
  passedRuleCount: number;
  enabledRuleCount: number;
}

export const DEFAULT_PASSWORD_POLICY: PasswordPolicySettings = {
  requireStrongPassword: true,
  minLength: 12,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSymbol: true,
};

export const PASSWORD_CHARSETS = {
  uppercase: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  lowercase: 'abcdefghijkmnopqrstuvwxyz',
  number: '23456789',
  symbol: '!@#$%^&*()-_=+[]{};:,.<>?',
} as const;

interface RuleDescriptor {
  id: PasswordRuleId;
  getLabel: (settings: PasswordPolicySettings) => string;
  isEnabled: (settings: PasswordPolicySettings) => boolean;
  test: (password: string, settings: PasswordPolicySettings) => boolean;
}

const RULE_DESCRIPTORS: readonly RuleDescriptor[] = [
  {
    id: 'minLength',
    getLabel: (settings) => `At least ${settings.minLength} characters`,
    isEnabled: () => true,
    test: (password, settings) => password.length >= settings.minLength,
  },
  {
    id: 'uppercase',
    getLabel: () => 'At least one uppercase letter (A-Z)',
    isEnabled: (settings) => settings.requireUppercase,
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: 'lowercase',
    getLabel: () => 'At least one lowercase letter (a-z)',
    isEnabled: (settings) => settings.requireLowercase,
    test: (password) => /[a-z]/.test(password),
  },
  {
    id: 'number',
    getLabel: () => 'At least one number (0-9)',
    isEnabled: (settings) => settings.requireNumber,
    test: (password) => /[0-9]/.test(password),
  },
  {
    id: 'symbol',
    getLabel: () => 'At least one special character (!@#$...)',
    isEnabled: (settings) => settings.requireSymbol,
    test: (password) => /[^A-Za-z0-9]/.test(password),
  },
];

/**
 * Evaluates a candidate password against the provided strong password policy.
 */
export function evaluatePassword(
  password: string,
  settings: PasswordPolicySettings,
): PasswordEvaluation {
  const rules: PasswordRuleResult[] = RULE_DESCRIPTORS.map((descriptor) => ({
    id: descriptor.id,
    label: descriptor.getLabel(settings),
    enabled: descriptor.isEnabled(settings),
    passed: descriptor.test(password, settings),
  }));

  const enabledRules = rules.filter((rule) => rule.enabled);
  const passedRuleCount = enabledRules.filter((rule) => rule.passed).length;
  const enabledRuleCount = enabledRules.length;

  const isValid = settings.requireStrongPassword
    ? password.length > 0 && enabledRules.every((rule) => rule.passed)
    : password.length > 0;

  if (password.length === 0) {
    return {
      isValid: false,
      rules,
      score: 0,
      strength: 'empty',
      passedRuleCount: 0,
      enabledRuleCount,
    };
  }

  const ruleRatio = enabledRuleCount > 0 ? passedRuleCount / enabledRuleCount : 1;
  const lengthBonus = Math.min(20, Math.max(0, (password.length - 8) * 2));
  const score = Math.min(100, Math.round(ruleRatio * 80 + lengthBonus));

  let strength: PasswordStrengthLevel;
  if (score < 40) {
    strength = 'weak';
  } else if (score < 65) {
    strength = 'fair';
  } else if (score < 85) {
    strength = 'good';
  } else {
    strength = 'strong';
  }

  return {
    isValid,
    rules,
    score,
    strength,
    passedRuleCount,
    enabledRuleCount,
  };
}

function getRandomInt(maxExclusive: number): number {
  const array = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
  let value: number;
  do {
    globalThis.crypto.getRandomValues(array);
    value = array[0];
  } while (value >= limit);
  return value % maxExclusive;
}

function pickRandomChar(charset: string): string {
  return charset[getRandomInt(charset.length)];
}

/**
 * Generates a cryptographically random password satisfying all enabled rules.
 */
export function generateStrongPassword(settings: PasswordPolicySettings): string {
  const activeSets: string[] = [];
  if (settings.requireUppercase) activeSets.push(PASSWORD_CHARSETS.uppercase);
  if (settings.requireLowercase) activeSets.push(PASSWORD_CHARSETS.lowercase);
  if (settings.requireNumber) activeSets.push(PASSWORD_CHARSETS.number);
  if (settings.requireSymbol) activeSets.push(PASSWORD_CHARSETS.symbol);

  // Fallback to full character mix when all individual sets are toggled off.
  if (activeSets.length === 0) {
    activeSets.push(
      PASSWORD_CHARSETS.uppercase,
      PASSWORD_CHARSETS.lowercase,
      PASSWORD_CHARSETS.number,
      PASSWORD_CHARSETS.symbol,
    );
  }

  const targetLength = Math.max(settings.minLength, activeSets.length, 12);
  const chars = activeSets.map((set) => pickRandomChar(set));
  const combinedPool = activeSets.join('');

  while (chars.length < targetLength) {
    chars.push(pickRandomChar(combinedPool));
  }

  // Fisher-Yates shuffle so guaranteed character classes are not predictable at the start.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    const temp = chars[i];
    chars[i] = chars[j];
    chars[j] = temp;
  }

  return chars.join('');
}
