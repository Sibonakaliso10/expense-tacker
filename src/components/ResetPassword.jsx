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
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-slate-900 via-blue-950 to-indigo-900 px-4 py-12 sm:px-6 lg:px-8 w-full">
      <div className="w-full max-w-md space-y-8 rounded-xl bg-white p-8 shadow-lg">
        <div className="mb-6 flex items-center justify-center gap-3">
          <div className="h-12 w-full flex items-center justify-center rounded-xl bg-slate-900 shadow-inner">
            <Wallet className="h-5 w-5 text-emerald-400 mr-2" />
            <span className="text-lg font-semibold tracking-tight text-white">Expense Tracker</span>
          </div>
        </div>

        {!canReset ? (
          <div className="space-y-4 text-center">
            <h1 className="text-xl font-semibold text-slate-800">Link expired or invalid</h1>
            <p className="text-sm text-slate-600">
              This password reset link is no longer valid. Request a new one from the sign-in page.
            </p>
            <Link
              to="/login"
              className="inline-block w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-500 transition"
            >
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="mb-1 text-xl text-center font-semibold text-slate-800">Set a new password</h1>
            <p className="mb-4 text-sm text-slate-800 text-center">
              Choose a new password for your account.
            </p>

            {error && (
              <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                {error}
              </p>
            )}

            <form
              className="space-y-6 bg-linear-to-br from-white via-slate-100 to-blue-50 bg-opacity-70 rounded-xl shadow-xl p-8 border border-slate-200"
              onSubmit={handleSubmit}
            >
              <div className="space-y-4">
                <div className="flex flex-col space-y-1">
                  <label htmlFor="new-password" className="mb-1 text-sm font-medium text-gray-700">
                    New password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="pointer-events-none absolute left-3 h-4 w-4 text-gray-400" aria-hidden="true" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="new-password"
                      name="new-password"
                      autoComplete="new-password"
                      placeholder="Enter new password"
                      className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-10 text-gray-900 bg-white bg-opacity-80 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 text-sm transition"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-black">
                    Min 8 characters with a letter, number &amp; special character.
                  </p>
                </div>

                <div className="flex flex-col space-y-1">
                  <label htmlFor="confirm-password" className="mb-1 text-sm font-medium text-gray-700">
                    Confirm password
                  </label>
                  <div className="relative flex items-center">
                    <Lock className="pointer-events-none absolute left-3 h-4 w-4 text-gray-400" aria-hidden="true" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      id="confirm-password"
                      name="confirm-password"
                      autoComplete="new-password"
                      placeholder="Confirm new password"
                      className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-10 text-gray-900 bg-white bg-opacity-80 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 text-sm transition"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((s) => !s)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-500 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition disabled:opacity-60"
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
