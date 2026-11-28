import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_PASSWORD_POLICY,
  evaluatePassword,
  generateStrongPassword,
  type PasswordPolicySettings,
} from './passwordPolicy';
import './App.css';

const STORAGE_KEY = 'strong-password-policy-v1';

type BooleanRuleKey =
  | 'requireUppercase'
  | 'requireLowercase'
  | 'requireNumber'
  | 'requireSymbol';

interface RuleToggleOption {
  key: BooleanRuleKey;
  label: string;
  example: string;
}

const RULE_TOGGLES: readonly RuleToggleOption[] = [
  { key: 'requireUppercase', label: 'Uppercase letters', example: 'A-Z' },
  { key: 'requireLowercase', label: 'Lowercase letters', example: 'a-z' },
  { key: 'requireNumber', label: 'Numbers', example: '0-9' },
  { key: 'requireSymbol', label: 'Special characters', example: '!@#$%' },
];

function loadSavedPolicy(): PasswordPolicySettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PASSWORD_POLICY;
    const parsed = JSON.parse(raw) as Partial<PasswordPolicySettings>;
    return {
      requireStrongPassword:
        typeof parsed.requireStrongPassword === 'boolean'
          ? parsed.requireStrongPassword
          : DEFAULT_PASSWORD_POLICY.requireStrongPassword,
      minLength:
        typeof parsed.minLength === 'number' && parsed.minLength >= 8 && parsed.minLength <= 32
          ? parsed.minLength
          : DEFAULT_PASSWORD_POLICY.minLength,
      requireUppercase:
        typeof parsed.requireUppercase === 'boolean'
          ? parsed.requireUppercase
          : DEFAULT_PASSWORD_POLICY.requireUppercase,
      requireLowercase:
        typeof parsed.requireLowercase === 'boolean'
          ? parsed.requireLowercase
          : DEFAULT_PASSWORD_POLICY.requireLowercase,
      requireNumber:
        typeof parsed.requireNumber === 'boolean'
          ? parsed.requireNumber
          : DEFAULT_PASSWORD_POLICY.requireNumber,
      requireSymbol:
        typeof parsed.requireSymbol === 'boolean'
          ? parsed.requireSymbol
          : DEFAULT_PASSWORD_POLICY.requireSymbol,
    };
  } catch {
    return DEFAULT_PASSWORD_POLICY;
  }
}

export function App() {
  const [policy, setPolicy] = useState<PasswordPolicySettings>(loadSavedPolicy);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [createdAt, setCreatedAt] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(policy));
    } catch {
      // Ignore storage quota or private mode restrictions.
    }
  }, [policy]);

  const evaluation = useMemo(() => evaluatePassword(password, policy), [password, policy]);

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const hasMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const canSubmit = evaluation.isValid && passwordsMatch;

  const updatePolicy = <K extends keyof PasswordPolicySettings>(
    key: K,
    value: PasswordPolicySettings[K],
  ) => {
    setCreatedAt(null);
    setPolicy((prev) => ({ ...prev, [key]: value }));
  };

  const handleGeneratePassword = () => {
    const generated = generateStrongPassword(policy);
    setPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setCopied(false);
    setCreatedAt(null);
  };

  const handleCopyPassword = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleResetPolicy = () => {
    setPolicy(DEFAULT_PASSWORD_POLICY);
    setCreatedAt(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    setCreatedAt(new Date().toLocaleTimeString());
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
  };

  const strengthLabel =
    evaluation.strength === 'empty'
      ? 'Enter a password'
      : evaluation.strength.charAt(0).toUpperCase() + evaluation.strength.slice(1);

  return (
    <div className="page-shell">
      <header className="page-header">
        <div className="brand-badge">
          <ShieldCheck size={20} />
          <span>Security Settings</span>
        </div>
        <h1>Strong Password Setting</h1>
        <p className="subtitle">
          Enable strong password enforcement, customize complexity rules, and test password
          creation in real time.
        </p>
      </header>

      <main className="grid-layout">
        <section className="card" aria-labelledby="policy-heading">
          <div className="card-header">
            <div>
              <h2 id="policy-heading">Password Policy</h2>
              <p className="card-desc">Configure minimum security requirements for new passwords.</p>
            </div>
            <span className={`status-pill ${policy.requireStrongPassword ? 'active' : 'inactive'}`}>
              {policy.requireStrongPassword ? 'Enforced' : 'Optional'}
            </span>
          </div>

          <div className="master-toggle-row">
            <div className="toggle-text">
              <label htmlFor="require-strong-toggle" className="toggle-title">
                Enable Strong Password Requirement
              </label>
              <span className="toggle-hint">
                When enabled, users must satisfy all active complexity rules below.
              </span>
            </div>
            <button
              id="require-strong-toggle"
              type="button"
              role="switch"
              aria-checked={policy.requireStrongPassword}
              className={`switch ${policy.requireStrongPassword ? 'on' : ''}`}
              onClick={() => updatePolicy('requireStrongPassword', !policy.requireStrongPassword)}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className={`policy-controls ${policy.requireStrongPassword ? '' : 'dimmed'}`}>
            <div className="length-control">
              <div className="length-header">
                <label htmlFor="min-length-slider">Minimum Password Length</label>
                <span className="length-value">{policy.minLength} characters</span>
              </div>
              <input
                id="min-length-slider"
                type="range"
                min={8}
                max={32}
                value={policy.minLength}
                disabled={!policy.requireStrongPassword}
                onChange={(e) => updatePolicy('minLength', Number(e.target.value))}
              />
              <div className="length-scale">
                <span>8</span>
                <span>16</span>
                <span>24</span>
                <span>32</span>
              </div>
            </div>

            <div className="rule-toggle-list">
              {RULE_TOGGLES.map((item) => {
                const enabled = policy[item.key];
                return (
                  <label key={item.key} className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={enabled}
                      disabled={!policy.requireStrongPassword}
                      onChange={(e) => updatePolicy(item.key, e.target.checked)}
                    />
                    <span className="checkbox-label">{item.label}</span>
                    <code className="rule-example">{item.example}</code>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="card-footer">
            <button type="button" className="ghost-btn" onClick={handleResetPolicy}>
              <RotateCcw size={15} />
              <span>Reset defaults</span>
            </button>
          </div>
        </section>

        <section className="card" aria-labelledby="create-heading">
          <div className="card-header">
            <div>
              <h2 id="create-heading">Create Password</h2>
              <p className="card-desc">
                {policy.requireStrongPassword
                  ? 'Password must meet every enabled policy rule.'
                  : 'Strong password enforcement is off; any non-empty password is accepted.'}
              </p>
            </div>
            <KeyRound size={20} className="header-icon" />
          </div>

          <form onSubmit={handleSubmit} className="password-form" noValidate>
            <div className="field-group">
              <div className="field-label-row">
                <label htmlFor="new-password">New Password</label>
                <button
                  type="button"
                  className="inline-action-btn"
                  onClick={handleGeneratePassword}
                >
                  <Sparkles size={14} />
                  <span>Generate Strong Password</span>
                </button>
              </div>
              <div className="input-wrapper">
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setCreatedAt(null);
                  }}
                  placeholder="Enter or generate a strong password"
                  autoComplete="new-password"
                />
                <div className="input-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={handleCopyPassword}
                    disabled={!password}
                    aria-label="Copy password"
                    title="Copy password"
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="strength-section" aria-live="polite">
              <div className="strength-meta">
                <span>Password Strength</span>
                <span className={`strength-text strength-${evaluation.strength}`}>
                  {strengthLabel}
                </span>
              </div>
              <div className="strength-track">
                <div
                  className={`strength-fill strength-${evaluation.strength}`}
                  style={{ width: `${evaluation.score}%` }}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="confirm-password">Confirm Password</label>
              <input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setCreatedAt(null);
                }}
                placeholder="Re-enter password"
                autoComplete="new-password"
              />
              {hasMismatch && (
                <p className="field-error" role="alert">
                  Passwords do not match.
                </p>
              )}
              {passwordsMatch && (
                <p className="field-success">
                  <Check size={14} />
                  <span>Passwords match</span>
                </p>
              )}
            </div>

            <div className="checklist-box">
              <div className="checklist-title">
                {policy.requireStrongPassword ? (
                  <>
                    <ShieldCheck size={16} />
                    <span>
                      Requirements ({evaluation.passedRuleCount}/{evaluation.enabledRuleCount})
                    </span>
                  </>
                ) : (
                  <>
                    <ShieldAlert size={16} />
                    <span>Advisory Rules (Enforcement Disabled)</span>
                  </>
                )}
              </div>
              <ul className="checklist">
                {evaluation.rules
                  .filter((rule) => rule.enabled)
                  .map((rule) => (
                    <li key={rule.id} className={rule.passed ? 'passed' : 'pending'}>
                      {rule.passed ? <Check size={15} /> : <X size={15} />}
                      <span>{rule.label}</span>
                    </li>
                  ))}
              </ul>
            </div>

            {createdAt && (
              <div className="success-banner" role="status">
                <CheckCircle2 size={18} />
                <span>Password created and validated against policy at {createdAt}.</span>
              </div>
            )}

            <button type="submit" className="primary-btn" disabled={!canSubmit}>
              Create Password
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default App;
