import { useEffect, useState } from 'react';
import { Check, Circle, Eye, EyeOff, Lock } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { getBudgetPeriod } from '../utils/budgetPeriod';
import ProfileCard from './ProfileCard';
import { Field, Select, TextInput } from './ui';
import { ListSkeleton, RetryState } from './AsyncStates';

const CURRENCY_OPTIONS = [
  { value: 'USD', label: 'USD' },
  { value: 'EUR', label: 'EUR' },
  { value: 'GBP', label: 'GBP' },
  { value: 'ZAR', label: 'ZAR' },
  { value: 'SZL', label: 'E (SZL)' },
  { value: 'CAD', label: 'CAD' },
  { value: 'AUD', label: 'AUD' },
];

function normalizePrefs(data) {
  if (!data) return null;
  return {
    currency: data.currency || 'ZAR',
    budget_reset_day: Number(data.budget_reset_day) || 1,
  };
}

function getPasswordRequirements(password) {
  return [
    { label: '8+ characters', valid: password.length >= 8 },
    { label: 'At least one letter', valid: /[A-Za-z]/.test(password) },
    { label: 'At least one number', valid: /\d/.test(password) },
    { label: 'At least one special character', valid: /[^A-Za-z0-9]/.test(password) },
  ];
}

function formatSettingsPeriod(resetDay) {
  const { startInclusive, endExclusive } = getBudgetPeriod(resetDay);
  const lastDay = new Date(endExclusive);
  lastDay.setDate(lastDay.getDate() - 1);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
  });
  return `${formatter.format(startInclusive)} - ${formatter.format(lastDay)}`;
}

function Settings({ userId, monthlyBudget, onPrefsSaved, onProfileSaved }) {
  const [prefs, setPrefs] = useState({
    currency: 'ZAR',
    budget_reset_day: 1,
  });
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [prefsLoadError, setPrefsLoadError] = useState('');
  const [prefsRetryKey, setPrefsRetryKey] = useState(0);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsToast, setPrefsToast] = useState(null);

  const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordToast, setPasswordToast] = useState(null);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (!userId) return undefined;

    let cancelled = false;
    const loadPrefs = async () => {
      setLoadingPrefs(true);
      setPrefsLoadError('');
      setPrefsToast(null);

      const { data, error } = await supabase
        .from('user_preferences')
        .select('currency, budget_reset_day')
        .eq('user_id', userId)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        console.error('Failed loading preferences:', error);
        setPrefsLoadError('Preferences could not load.');
      } else if (data) {
        setPrefs((previous) => ({ ...previous, ...normalizePrefs(data) }));
      }
      setLoadingPrefs(false);
    };

    loadPrefs();
    return () => {
      cancelled = true;
    };
  }, [userId, prefsRetryKey]);

  const handlePrefsChange = (event) => {
    const { name, value } = event.target;
    setPrefs((previous) => ({
      ...previous,
      [name]: value,
    }));
    setPrefsToast(null);
  };

  const handlePrefsSubmit = async (event) => {
    event.preventDefault();
    const resetDay = Number(prefs.budget_reset_day);
    if (!Number.isInteger(resetDay) || resetDay < 1 || resetDay > 28) {
      setPrefsToast({ tone: 'error', message: 'Budget reset day must be between 1 and 28.' });
      return;
    }

    setSavingPrefs(true);
    setPrefsToast(null);
    const { error } = await supabase
      .from('user_preferences')
      .upsert(
        {
          user_id: userId,
          currency: prefs.currency,
          budget_reset_day: resetDay,
          monthly_budget: monthlyBudget,
        },
        { onConflict: 'user_id' }
      );

    if (error) {
      console.error('Failed saving preferences:', error);
      setPrefsToast({ tone: 'error', message: 'Could not save preferences. Please try again.' });
    } else {
      setPrefsToast({ tone: 'success', message: 'Preferences saved.' });
      if (typeof onPrefsSaved === 'function') {
        onPrefsSaved({ ...prefs, budget_reset_day: resetDay });
      }
    }
    setSavingPrefs(false);
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordForm((previous) => ({ ...previous, [name]: value }));
    setPasswordToast(null);
  };

  const passwordRequirements = getPasswordRequirements(passwordForm.newPassword);
  const passwordIsValid = passwordRequirements.every((requirement) => requirement.valid);
  const passwordsMatch =
    passwordForm.confirmPassword.length > 0 &&
    passwordForm.newPassword === passwordForm.confirmPassword;
  const resetDay = Number(prefs.budget_reset_day);
  const currentPeriod = Number.isInteger(resetDay) && resetDay >= 1 && resetDay <= 28
    ? formatSettingsPeriod(resetDay)
    : 'Enter a day from 1 to 28';

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (!passwordIsValid || !passwordsMatch) {
      setPasswordToast({
        tone: 'error',
        message: !passwordIsValid
          ? 'Complete all password requirements before continuing.'
          : 'Passwords do not match.',
      });
      return;
    }

    setChangingPassword(true);
    setPasswordToast(null);
    const { error } = await supabase.auth.updateUser({
      password: passwordForm.newPassword,
    });

    if (error) {
      console.error('Failed changing password:', error);
      setPasswordToast({ tone: 'error', message: 'Could not update password. Please try again.' });
    } else {
      setPasswordToast({ tone: 'success', message: 'Password updated successfully.' });
      setPasswordForm({ newPassword: '', confirmPassword: '' });
    }
    setChangingPassword(false);
  };

  return (
    <div className="settings-page">
      <ProfileCard onProfileSaved={onProfileSaved} />

      <section className="dashboard-panel settings-section" aria-labelledby="preferences-title">
        <h2 id="preferences-title" className="panel-title">Preferences</h2>
        {prefsToast && (
          <p
            role={prefsToast.tone === 'error' ? 'alert' : 'status'}
            className={`settings-toast settings-toast-${prefsToast.tone}`}
          >
            {prefsToast.message}
          </p>
        )}

        {loadingPrefs ? (
          <ListSkeleton rows={2} label="Loading preferences" />
        ) : prefsLoadError ? (
          <RetryState
            message={prefsLoadError}
            onRetry={() => setPrefsRetryKey((key) => key + 1)}
          />
        ) : (
          <form onSubmit={handlePrefsSubmit} className="settings-form">
            <Field
              label="Currency"
              id="currency"
              hint="Changes how amounts are displayed; it does not convert existing amounts."
            >
              <Select
                id="currency"
                name="currency"
                value={prefs.currency}
                onChange={handlePrefsChange}
              >
                {CURRENCY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </Field>

            <Field label="Budget period starts on day (1-28)" id="budget_reset_day">
              <TextInput
                id="budget_reset_day"
                name="budget_reset_day"
                type="number"
                min="1"
                max="28"
                value={prefs.budget_reset_day}
                onChange={handlePrefsChange}
              />
              <p className="settings-period-copy">Current period: {currentPeriod}</p>
            </Field>

            <button type="submit" disabled={savingPrefs} className="btn-primary">
              {savingPrefs ? 'Saving…' : 'Save preferences'}
            </button>
          </form>
        )}
      </section>

      <section className="dashboard-panel settings-section" aria-labelledby="security-title">
        <h2 id="security-title" className="panel-title">Security</h2>
        {passwordToast && (
          <p
            role={passwordToast.tone === 'error' ? 'alert' : 'status'}
            className={`settings-toast settings-toast-${passwordToast.tone}`}
          >
            {passwordToast.message}
          </p>
        )}

        <form onSubmit={handlePasswordSubmit} className="settings-form">
          <Field label="New password" id="newPassword">
            <div className="password-input-wrap">
              <Lock className="password-input-icon" aria-hidden="true" />
              <TextInput
                id="newPassword"
                name="newPassword"
                type={showNewPassword ? 'text' : 'password'}
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                placeholder="Create a strong password"
                autoComplete="new-password"
                className="password-input"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((visible) => !visible)}
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                aria-pressed={showNewPassword}
                className="password-visibility-button"
              >
                {showNewPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </div>
            <ul className="password-checklist" aria-label="Password requirements" aria-live="polite">
              {passwordRequirements.map((requirement) => {
                const RequirementIcon = requirement.valid ? Check : Circle;
                return (
                  <li
                    key={requirement.label}
                    className={requirement.valid ? 'password-checklist-item is-valid' : 'password-checklist-item'}
                  >
                    <RequirementIcon aria-hidden="true" />
                    {requirement.label}
                  </li>
                );
              })}
            </ul>
          </Field>

          <Field label="Confirm new password" id="confirmPassword">
            <div className="password-input-wrap">
              <Lock className="password-input-icon" aria-hidden="true" />
              <TextInput
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={passwordForm.confirmPassword}
                onChange={handlePasswordChange}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                className="password-input"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((visible) => !visible)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                aria-pressed={showConfirmPassword}
                className="password-visibility-button"
              >
                {showConfirmPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </div>
            {passwordForm.confirmPassword && (
              <p className={`password-match-copy ${passwordsMatch ? 'is-valid' : ''}`}>
                {passwordsMatch ? 'Passwords match.' : 'Passwords do not match.'}
              </p>
            )}
          </Field>

          <button
            type="submit"
            disabled={changingPassword || !passwordIsValid || !passwordsMatch}
            className="btn-primary"
          >
            {changingPassword ? 'Updating…' : 'Change password'}
          </button>
        </form>
      </section>
    </div>
  );
}

export default Settings;
