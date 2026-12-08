import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wallet, Eye, EyeOff, Lock } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { AuthLoader } from '../auth/AuthProvider';
import { validatePassword } from '../utils/passwordValidation';

function ResetPassword() {
  const [checking, setChecking] = useState(true);
  const [canReset, setCanReset] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;
    let resolved = false;

    const markReady = () => {
      if (!isMounted || resolved) return;
      resolved = true;
      setCanReset(true);
      setChecking(false);
    };

    const markInvalid = () => {
      if (!isMounted || resolved) return;
      resolved = true;
      setChecking(false);
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) markReady();
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || session) {
        markReady();
      }
    });

    const timer = setTimeout(async () => {
      if (resolved) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        markReady();
      } else {
        markInvalid();
      }
    }, 1200);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);

    const { error: updateError } = await supabase.auth.updateUser({ password });

    setSubmitting(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    navigate('/dashboard', { replace: true });
  };

  if (checking) {
    return <AuthLoader />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] px-4 py-12 sm:px-6 lg:px-8 w-full">
      <div className="w-full max-w-md space-y-8 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-8 shadow-lg">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="h-12 w-full flex items-center justify-center rounded-lg border border-[var(--hairline)] bg-[var(--surface)]">
            <Wallet className="h-5 w-5 text-[var(--brand)] mr-2" />
            <span className="text-lg font-semibold tracking-tight text-[var(--ink)]">SpendWise</span>
          </div>
        </div>

        {!canReset ? (
          <div className="space-y-4 text-center">
            <h1 className="text-xl font-semibold text-[var(--ink)]">Link expired or invalid</h1>
            <p className="text-sm text-[var(--muted)]">
              This password reset link is no longer valid. Request a new one from the sign-in page.
            </p>
            <Link
              to="/login"
              className="btn-primary w-full"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mb-1 text-xl text-center font-semibold text-[var(--ink)]">Set a new password</h1>
            <p className="mb-4 text-sm text-[var(--ink)] text-center">
              Choose a new password for your account.
            </p>

            {error && (
              <p role="alert" className="settings-toast settings-toast-error">
                {error}
              </p>
            )}

            <form
              className="space-y-6 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-8"
              onSubmit={handleSubmit}
            >
              <div className="space-y-4">
                <div className="flex flex-col space-y-1">
                  <label htmlFor="new-password" className="form-label">
                    New password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="new-password"
                      name="new-password"
                      autoComplete="new-password"
                      placeholder="Enter new password"
                      className="input-field password-reset-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Min 8 characters with a letter, number &amp; special character.
                  </p>
                </div>

                <div className="flex flex-col space-y-1">
                  <label htmlFor="confirm-password" className="form-label">
                    Confirm password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      id="confirm-password"
                      name="confirm-password"
                      autoComplete="new-password"
                      placeholder="Confirm new password"
                      className="input-field password-reset-input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((s) => !s)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full"
              >
                {submitting ? 'Updating…' : 'Update password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default ResetPassword;
