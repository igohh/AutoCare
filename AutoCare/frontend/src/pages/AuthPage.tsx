import { useState } from 'react';
import type { FormEvent } from 'react';
import { Wrench, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Alert, Button, Field, Input } from '@/components/ui';
import { validateEmail } from '@/lib/utils';

type Mode = 'signin' | 'signup';

export default function AuthPage({ mode }: { mode: Mode }) {
  const { signIn, signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === 'signup';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setSuccessNotice(null);

    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = 'Email is required.';
    else if (!validateEmail(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (!password) nextErrors.password = 'Password is required.';
    else if (password.length < 6) nextErrors.password = 'Password must be at least 6 characters.';
    if (isSignUp && password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const error = isSignUp ? await signUp(email.trim(), password) : await signIn(email.trim(), password);
    setSubmitting(false);

    if (error) {
      setServerError(error);
    } else if (isSignUp) {
      setSuccessNotice('Account created! You are signed in and can start adding vehicles.');
      setPassword('');
      setConfirmPassword('');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      <div className="flex flex-col justify-center bg-slate-900 px-8 py-12 text-white lg:w-[45%] lg:px-16">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 shadow-lg">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <span className="block text-lg font-bold leading-tight">AutoCare Tracker</span>
            <span className="block text-xs leading-tight text-slate-400">Vehicle maintenance &amp; service</span>
          </div>
        </div>
        <h1 className="max-w-md text-3xl font-bold leading-tight lg:text-4xl">
          Every service, every expense, all in one place.
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
          Track your fleet's maintenance history, get automatic reminders before services come due, and see exactly
          where your money goes — month by month.
        </p>
        <ul className="mt-8 space-y-3 text-sm text-slate-300">
          {[
            'Vehicle profiles with odometer tracking',
            'Automatic overdue and due-soon reminders',
            'Monthly expense reports with charts',
          ].map((line) => (
            <li key={line} className="flex items-center gap-2.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600/20 text-blue-400">
                <ArrowRight className="h-3 w-3" />
              </span>
              {line}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            {isSignUp
              ? 'Sign up with your email to start tracking your vehicles.'
              : 'Sign in to your account to continue.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
            {serverError && <Alert>{serverError}</Alert>}
            {successNotice && <Alert kind="success">{successNotice}</Alert>}

            <Field label="Email" required error={errors.email}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                hasError={!!errors.email}
              />
            </Field>

            <Field label="Password" required error={errors.password}>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                hasError={!!errors.password}
              />
            </Field>

            {isSignUp && (
              <Field label="Confirm password" required error={errors.confirmPassword}>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat your password"
                  autoComplete="new-password"
                  hasError={!!errors.confirmPassword}
                />
              </Field>
            )}

            <Button type="submit" loading={submitting} className="w-full">
              {isSignUp ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            {isSignUp ? (
              <>
                Already have an account?{' '}
                <a href="#/signin" className="font-medium text-blue-600 hover:text-blue-700">
                  Sign in
                </a>
              </>
            ) : (
              <>
                Don't have an account?{' '}
                <a href="#/signup" className="font-medium text-blue-600 hover:text-blue-700">
                  Create one
                </a>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
