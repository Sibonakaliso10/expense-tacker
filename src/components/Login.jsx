import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Wallet, Eye, EyeOff, Mail } from 'lucide-react';
import { validatePassword } from '../utils/passwordValidation';
import { supabase } from '../supabaseClient';
import { Button, Field, Section, TextInput } from './ui';

// Keeps the form filled in when a user leaves to read /terms or /privacy and
// comes back. Session storage is per-tab and cleared when the tab closes.
const DRAFT_KEY = 'spendwise-login-draft';

function readDraft() {
    try {
        return JSON.parse(sessionStorage.getItem(DRAFT_KEY)) || {};
    } catch {
        return {};
    }
}

function clearDraft() {
    sessionStorage.removeItem(DRAFT_KEY);
}

function getAuthErrorMessage(error, fallback) {
    const message = typeof error === 'string' ? error : error?.message;
    const normalizedMessage = typeof message === 'string' ? message.toLowerCase() : '';

    if (
        (typeof navigator !== 'undefined' && !navigator.onLine) ||
        /failed to fetch|fetch failed|network error|load failed|networkerror/.test(normalizedMessage)
    ) {
        return 'Network error. Check your connection and try again.';
    }

    if (
        error?.code === 'invalid_credentials' ||
        /invalid login credentials|invalid_credentials/.test(normalizedMessage)
    ) {
        return 'Email or password is incorrect.';
    }

    if (!normalizedMessage.trim() || normalizedMessage.trim() === '{}') {
        return fallback;
    }

    return message;
}

function Login() {

    const draft = readDraft();
    const [mode, setMode] = useState(draft.mode || 'sign-in');
    const [email, setEmail] = useState(draft.email || '');
    const [password, setPassword] = useState(draft.password || '');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [emailError, setEmailError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [agreedToTerms, setAgreedToTerms] = useState(Boolean(draft.agreedToTerms));

    useEffect(() => {
        sessionStorage.setItem(
            DRAFT_KEY,
            JSON.stringify({ mode, email, password, agreedToTerms })
        );
    }, [mode, email, password, agreedToTerms]);


    const handleForgotPassword = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (!email.trim()) {
            setEmailError('Enter your email address.');
            return;
        }

        setEmailError('');
        setSubmitting(true);

        try {
            const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                redirectTo: `${window.location.origin}/reset-password`,
            });

            if (resetError) {
                setError(getAuthErrorMessage(resetError, 'Could not send the reset link. Please try again.'));
            } else {
                setSuccess('Check your email for a password reset link.');
            }
        } catch (requestError) {
            setError(getAuthErrorMessage(requestError, 'Could not send the reset link. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setError('');
        setSuccess('');
        setSubmitting(true);

        try {
            const { error: googleError } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: window.location.origin,
                },
            });

            if (googleError) {
                setError(getAuthErrorMessage(googleError, 'Could not sign in with Google. Please try again.'));
            }
        } catch (requestError) {
            setError(getAuthErrorMessage(requestError, 'Could not sign in with Google. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const nextEmailError = email.trim() ? '' : 'Enter your email address.';
        const nextPasswordError = mode !== 'forgot-password' && !password
            ? 'Enter your password.'
            : '';
        setEmailError(nextEmailError);
        setPasswordError(nextPasswordError);

        if (nextEmailError || nextPasswordError) return;

        setSubmitting(true);

        try {
            if (mode === 'sign-in') {
                const { error: signInError } = await supabase.auth.signInWithPassword({
                    email: email.trim(),
                    password,
                });

                if (signInError) {
                    setError(getAuthErrorMessage(signInError, 'Could not sign in. Check your details and try again.'));
                } else {
                    clearDraft();
                    navigate('/dashboard', { replace: true });
                }
            } else {
                if (!agreedToTerms) {
                    setError('Please agree to the Terms of Service and Privacy Policy to create an account.');
                    setSubmitting(false);
                    return;
                }

                const passwordCheck = validatePassword(password);
                if (!passwordCheck.valid) {
                    setError(passwordCheck.message);
                    setSubmitting(false);
                    return;
                }

                const { error: signUpError } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                });

                if (signUpError) {
                    setError(getAuthErrorMessage(signUpError, 'Could not create your account. Please try again.'));
                } else {
                    setSuccess('Account created successfully. Please sign in.');
                    setMode('sign-in');
                    setPassword('');
                    setAgreedToTerms(false);
                }
            }
        } catch (requestError) {
            setError(getAuthErrorMessage(requestError, 'Unable to complete your request. Please try again.'));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="login-page">
            <Section className="login-surface">
                <header className="login-header">
                    <div className="login-wordmark">
                        <Wallet aria-hidden="true" size={18} />
                        <span>SpendWise</span>
                    </div>
                    <h1>
                        {mode === 'sign-in'
                            ? 'Sign in'
                            : mode === 'sign-up'
                              ? 'Create an account'
                              : 'Reset your password'}
                    </h1>
                    <p>
                        {mode === 'sign-in'
                            ? 'Sign in to see where your money went.'
                            : mode === 'sign-up'
                              ? 'Sign up with your email and password.'
                              : "Enter your email and we'll send you a reset link."}
                    </p>
                </header>

                {error && (
                    <p role="alert" className="login-message login-message-error">
                        {error}
                    </p>
                )}
                {success && (
                    <p role="status" className="login-message login-message-success">
                        {success}
                    </p>
                )}


                <form
                    className="login-form"
                    noValidate
                    onSubmit={mode === 'forgot-password' ? handleForgotPassword : handleSubmit}
                >
                    <Field label="Email" id="email" error={emailError}>
                        <div className="login-input-with-icon">
                            <TextInput
                                type="email"
                                id="email"
                                name="email"
                                autoComplete="email"
                                inputMode="email"
                                placeholder="Enter your email"
                                value={email}
                                aria-invalid={Boolean(emailError)}
                                onChange={(event) => {
                                    setEmail(event.target.value);
                                    if (emailError) setEmailError('');
                                }}
                            />
                            <Mail aria-hidden="true" className="login-field-icon" size={16} />
                        </div>
                    </Field>

                    {mode !== 'forgot-password' && (
                        <Field
                            label="Password"
                            id="password"
                            labelAction={mode === 'sign-in' ? (
                                <button
                                    type="button"
                                    className="login-link"
                                    onClick={() => {
                                        setMode('forgot-password');
                                        setError('');
                                        setEmailError('');
                                        setPasswordError('');
                                        setSuccess('');
                                    }}
                                >
                                    Forgot password?
                                </button>
                            ) : null}
                            error={passwordError}
                            className="login-password-field"
                        >
                            <div className="login-input-with-icon">
                                <TextInput
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    id="password"
                                    autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                                    placeholder="Enter your password"
                                    value={password}
                                    aria-invalid={Boolean(passwordError)}
                                    minLength={mode === 'sign-up' ? 8 : 6}
                                    onChange={(event) => {
                                        setPassword(event.target.value);
                                        if (passwordError) setPasswordError('');
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((visible) => !visible)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    className="login-password-toggle"
                                >
                                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                            {mode === 'sign-up' && (
                                <p className="login-hint">
                                    Min 8 characters with a letter, number &amp; special character.
                                </p>
                            )}
                        </Field>
                    )}

                    
                

                    {mode === 'sign-up' && (
                        <label htmlFor="agree_terms" className="login-terms-checkbox">
                            <input
                                id="agree_terms"
                                type="checkbox"
                                checked={agreedToTerms}
                                onChange={(event) => {
                                    setAgreedToTerms(event.target.checked);
                                    setError('');
                                }}
                            />
                            <span>
                                I have read and agree to the{' '}
                                <Link to="/terms" className="login-link">Terms of Service</Link>
                                {' '}and{' '}
                                <Link to="/privacy" className="login-link">Privacy Policy</Link>.
                            </span>
                        </label>
                    )}

                    <Button
                        type="submit"
                        variant="primary"
                        className="login-submit"
                        disabled={submitting || (mode === 'sign-up' && !agreedToTerms)}
                    >
                        {submitting
                            ? mode === 'forgot-password'
                                ? 'Sending link…'
                                : mode === 'sign-up'
                                  ? 'Creating account…'
                                  : 'Signing in…'
                            : mode === 'sign-in'
                              ? 'Sign in'
                              : mode === 'sign-up'
                                ? 'Sign up'
                                : 'Send reset link'}
                    </Button>

                    {mode === 'sign-in' && (
                    <>
                    <div className="login-divider" aria-hidden="true"><span>or</span></div>
                        <Button
                            type="button"
                            variant="secondary"
                            className="login-google-button"
                            disabled={submitting}
                            onClick={handleGoogleSignIn}
                        >
                            <svg aria-hidden="true" viewBox="0 0 48 48" className="login-google-icon">
                                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
                                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94a11.05 11.05 0 0 1-4.8 7.24l7.73 6C44.38 38.05 46.98 31.95 46.98 24.55Z" />
                                <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19Z" />
                                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.89 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
                            </svg>
                            Continue with Google
                        </Button>
                    </>
                )}
                </form>

                {mode === 'forgot-password' ? (
                    <button
                        type="button"
                        onClick={() => {
                            setMode('sign-in');
                            setError('');
                            setEmailError('');
                            setPasswordError('');
                            setSuccess('');
                        }}
                        className="login-mode-switch"
                    >
                        Back to sign in
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
                            setError('');
                            setEmailError('');
                            setPasswordError('');
                            setSuccess('');
                            setAgreedToTerms(false);
                        }}
                        className="login-mode-switch"
                    >
                        {mode === 'sign-in'
                            ? <strong>Don't have an account? Sign up</strong>
                            : <strong>Already have an account? Sign in</strong>}
                    </button>
                )}

                <p className="login-legal">
                    By using SpendWise you agree to our{' '}
                    <Link to="/terms" className="login-link">Terms of Service</Link>
                    {' '}and{' '}
                    <Link to="/privacy" className="login-link">Privacy Policy</Link>.
                </p>
            </Section>
        </main>
    );
}

export default Login;

