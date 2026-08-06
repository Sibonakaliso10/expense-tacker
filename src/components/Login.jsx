import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Wallet, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../supabaseClient'

// Note: You can remove the './Login.css' import since we are using Tailwind now!

function Login() {

    
    const [mode, setMode] = useState('sign-in');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);


    const handleForgotPassword = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setSubmitting(true);

        try {
            const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                redirectTo: `${window.location.origin}/reset-password`,
            });

            if (resetError) {
                setError(resetError.message);
            } else {
                setSuccess('Check your email for a password reset link.');
            }
        } catch {
            setError('An unexpected error occurred. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setSubmitting(true);

        try {
            if (mode === 'sign-in') {
                const { error: signInError } = await supabase.auth.signInWithPassword({
                    email: email.trim(),
                    password,
                });

                if (signInError) {
                    setError(signInError.message);
                } else {
                    navigate('/dashboard', { replace: true });
                }
            } else {
                if (password.length < 6) {
                    setError('Password must be at least 6 characters.');
                    setSubmitting(false);
                    return;
                }

                const { error: signUpError } = await supabase.auth.signUp({
                    email: email.trim(),
                    password,
                });

                if (signUpError) {
                    setError(signUpError.message);
                } else {
                    setSuccess('Account created successfully. Please sign in.');
                    setMode('sign-in');
                    setPassword('');
                }
            }
        } catch {
            setError('An unexpected error occurred. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-slate-900 via-blue-950 to-indigo-900 px-4 py-12 sm:px-6 lg:px-8 w-full">
   
          <div className="w-full max-w-md space-y-8 rounded-xl bg-white p-8 shadow-lg">
                <div className="mb-6 flex items-center justify-center gap-3">
                    <div className="h-12 w-full flex items-center justify-center rounded-xl bg-slate-900 shadow-inner">
                        <Wallet className="h-5 w-5 text-emerald-400 mr-2"/>
                        <span className="text-lg font-semibold tracking-tight text-white">Expense Tracker</span>
                    </div>
                </div>
           

                <h1 className="mb-1 text-xl text-center font-semibold text-slate-800">
                    {mode === 'sign-in'
                        ? 'Sign-in'
                        : mode === 'sign-up'
                          ? 'Create an account'
                          : 'Reset your password'}
                </h1>

                <p className="mb-4 text-sm text-slate-800">
                    {mode === 'sign-in'
                        ? 'Welcome back - enter your details below.'
                        : mode === 'sign-up'
                          ? 'Sign up with your email or password.'
                          : "Enter your email and we'll send you a reset link."}
                </p>

                {error && (
                    <p role='alert' className=" mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                        {error}
                    </p>
                )}
                {success && (
                    <p role='status' className=" mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                        {success}
                    </p>
                )}

            <form
                className="space-y-6 bg-linear-to-br from-white via-slate-100 to-blue-50 bg-opacity-70 rounded-xl shadow-xl p-8 border border-slate-200"
                onSubmit={mode === 'forgot-password' ? handleForgotPassword : handleSubmit}
            >
                <div className="space-y-4">
                    {/* Email Field Group */}
                    <div className="flex flex-col space-y-1">
                        <label htmlFor="email" className="mb-1 text-sm font-medium text-gray-700">Email</label>
                        <div className="relative flex items-center">
                            <i className="fa-regular fa-envelope absolute left-3 text-gray-400" />
                            <input 
                                type="email"
                                id="email"
                                name="email"
                                autoComplete="email"
                                inputMode="email"
                                placeholder="Enter your email"
                                className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-4 text-gray-900 bg-white bg-opacity-80 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 text-sm transition"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required   
                            />
                        </div>
                    </div>

                    {mode !== 'forgot-password' && (
                        <div className="flex flex-col space-y-1">
                            <div className="flex items-center justify-between">
                                <label htmlFor="password" className="mb-1 text-sm font-medium text-gray-700">Password</label>
                                {mode === 'sign-in' && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMode('forgot-password');
                                            setError('');
                                            setSuccess('');
                                        }}
                                        className="text-xs text-indigo-600 hover:underline"
                                    >
                                        Forgot password?
                                    </button>
                                )}
                            </div>
                            <div className="relative flex items-center">
                                <i className="fa-solid fa-lock absolute left-3 text-gray-400" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    id="password"
                                    autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                                    placeholder="Enter your password"
                                    className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-10 text-gray-900 bg-white bg-opacity-80 placeholder-gray-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 text-sm transition"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    minLength={6}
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
                        </div>
                    )}
                </div>

                {/* Submit Button */}
                <button 
                    type="submit" 
                    disabled={submitting}
                    className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-500 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition"
                >
                  {submitting
                        ? 'Please wait...'
                        : mode === 'sign-in'
                          ? 'Sign-in'
                          : mode === 'sign-up'
                            ? 'Sign-up'
                            : 'Send reset link'}
                </button>
            </form>
     

            {mode === 'forgot-password' ? (
                <button
                    type="button"
                    onClick={() => {
                        setMode('sign-in');
                        setError('');
                        setSuccess('');
                    }}
                    className="mt-4 w-full text-center text-sm text-indigo-600 hover:underline"
                >
                    Back to sign in
                </button>
            ) : (
                <button
                    type="button"
                    onClick={() => {
                        setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in');
                        setError('');
                        setSuccess('');
                    }}
                    className="mt-4 w-full text-center text-sm text-indigo-600 hover:underline"
                >
                    {mode === 'sign-in'
                        ? "Don't have an account? Sign up"
                        : 'Already have an account? Sign in'}
                </button>
            )}
        </div>
        </div>
    );
}

export default Login;

