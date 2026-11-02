// Settings.jsx
// Brings together the full ProfileCard, user_preferences (currency,
// budget reset day), and a basic account section (change password,
// sign out).
//
// Props:
//   userId    - the logged-in user's id (session.user.id)
//   onLogout  - the same sign-out handler Dashboard passes to Sidebar
//   onPrefsSaved - the handler called when preferences are saved

import { useState, useEffect } from 'react';
import { DollarSign, CalendarClock, Lock, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { validatePassword, PASSWORD_REQUIREMENTS_MESSAGE } from '../utils/passwordValidation';

const inputClasses = 'input-field input-field-icon';

const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'ZAR', 'SZL', 'CAD', 'AUD'];

function normalizePrefs(data) {
  if (!data) return null;
  return {
    currency: data.currency || 'ZAR',
    budget_reset_day: Number(data.budget_reset_day) || 1,
  };
}

function Settings({ userId, monthlyBudget, onPrefsSaved }) {
  // ---- Preferences state ----
  const [prefs, setPrefs] = useState({
    currency: 'ZAR',
    budget_reset_day: 1,
  });
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsError, setPrefsError] = useState('');
  const [prefsSaved, setPrefsSaved] = useState(false);

  // ---- Password change state ----
  const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // ---- Load existing preferences ----
  useEffect(() => {
    if (!userId) return;

    const loadPrefs = async () => {
      setLoadingPrefs(true);
      setPrefsError('');

      const { data, error: fetchError } = await supabase
        .from('user_preferences')
        .select('currency, budget_reset_day')
        .eq('user_id', userId)
        .maybeSingle();

      if (fetchError) {
        console.error('Failed loading preferences:', fetchError);
        setPrefsError('Could not load preferences.');
      } else if (data) {
        setPrefs((prev) => ({
          ...prev,
          ...normalizePrefs(data),
        }));
      }
      setLoadingPrefs(false);
    };

    loadPrefs();
  }, [userId]);

  const handlePrefsChange = (event) => {
    const { name, value } = event.target;
    setPrefs((prev) => ({
      ...prev,
      [name]: name === 'budget_reset_day'
        ? Number(value)
        : value,
    }));
    setPrefsSaved(false);
  };

  const handlePrefsSubmit = async (event) => {
    event.preventDefault();

    if (prefs.budget_reset_day < 1 || prefs.budget_reset_day > 28) {
      setPrefsError('Budget reset day must be between 1 and 28.');
      return;
    }
    setSavingPrefs(true);
    setPrefsError('');
    setPrefsSaved(false);

    const { error: upsertError } = await supabase
      .from('user_preferences')
      .upsert(
        {
          user_id: userId,
          currency: prefs.currency,
          budget_reset_day: prefs.budget_reset_day,
          monthly_budget: monthlyBudget,
        },
        { onConflict: 'user_id' }
      );

    if (upsertError) {
      console.error('Failed saving preferences:', upsertError);
      setPrefsError('Could not save preferences. Please try again.');
    } else {
      setPrefsSaved(true);
      if (typeof onPrefsSaved === 'function') onPrefsSaved(prefs);
    }
    setSavingPrefs(false);
  };

  // ---- Password change ----
  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
    setPasswordSuccess('');
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();

    const passwordCheck = validatePassword(passwordForm.newPassword);
    if (!passwordCheck.valid) {
      setPasswordError(passwordCheck.message);
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setChangingPassword(true);
    setPasswordError('');
    setPasswordSuccess('');

    const { error: updateError } = await supabase.auth.updateUser({
      password: passwordForm.newPassword,
    });

    if (updateError) {
      console.error('Failed changing password:', updateError);
      setPasswordError('Could not update password. Please try again.');
    } else {
      setPasswordSuccess('Password updated successfully.');
      setPasswordForm({ newPassword: '', confirmPassword: '' });
    }
    setChangingPassword(false);
  };

  return (
    <div className="space-y-6">
      {/* Preferences */}
      <div className="dashboard-panel max-w-md w-full h-auto">
        <h2 className="panel-title mb-5">Preferences</h2>

        {prefsError && (
          <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
            {prefsError}
          </p>
        )}

        {!loadingPrefs && (
          <div className="mb-4 rounded-2xl border border-slate-700/60 bg-slate-900/40 p-4 text-sm text-slate-400">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-slate-200">
              <span className="font-medium">Current preferences</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-slate-700/60 px-3 py-1 text-white ring-1 ring-slate-600/50">Currency: {prefs.currency}</span>
              <span className="rounded-full bg-slate-700/60 px-3 py-1 text-white ring-1 ring-slate-600/50">Budget reset day: {prefs.budget_reset_day}</span>
            </div>
          </div>
        )}

        {loadingPrefs ? (
          <p className="text-sm text-slate-500">Loading preferences...</p>
        ) : (
          <form onSubmit={handlePrefsSubmit} className="space-y-4">
            <div>
              <label htmlFor="currency" className="form-label">
                Currency
              </label>
              <div className="relative">
                <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <select
                  id="currency"
                  name="currency"
                  value={prefs.currency}
                  onChange={handlePrefsChange}
                  className={`${inputClasses} appearance-none`}
                >
                  {CURRENCY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="budget_reset_day" className="form-label">
                Budget Reset Day
              </label>
              <p className="mb-2 text-xs text-white">
                Day of month your budget period starts (1–28). Overview metrics and charts use this window.
              </p>
              <div className="relative">
                <CalendarClock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="budget_reset_day"
                  name="budget_reset_day"
                  type="number"
                  min="1"
                  max="28"
                  value={prefs.budget_reset_day}
                  onChange={handlePrefsChange}
                  className={inputClasses}
                />
              </div>
            </div>

            {prefsSaved && <p className="text-sm text-emerald-600">Preferences saved.</p>}

            <button
              type="submit"
              disabled={savingPrefs}
              className="btn-primary w-full"
            >
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>
        )}
      </div>

      {/* Account */}
      <div className="dashboard-panel max-w-md w-full h-auto">
        <h2 className="panel-title mb-5">Account</h2>

        {passwordError && (
          <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
            {passwordError}
          </p>
        )}
        {passwordSuccess && (
          <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-600">{passwordSuccess}</p>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div>
            <label htmlFor="newPassword" className="mb-1 block text-sm font-medium text-white">
              New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="newPassword"
                name="newPassword"
                type={showNewPassword ? 'text' : 'password'}
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                placeholder="At least 8 characters"
                className={inputClasses}
              />
              <p className="mt-1 text-xs text-white">{PASSWORD_REQUIREMENTS_MESSAGE}</p>
              <button
                type="button"
                onClick={() => setShowNewPassword((s) => !s)}
                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium text-white">
              Confirm New Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                value={passwordForm.confirmPassword}
                onChange={handlePasswordChange}
                placeholder="Re-enter password"
                className={inputClasses}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((s) => !s)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

        <button
          type="submit"
          disabled={changingPassword}
          className="btn-primary w-full"
        >
          {changingPassword ? 'Updating...' : 'Change Password'}
        </button>
        </form>
      </div>
    </div>
  );
}

export default Settings;

