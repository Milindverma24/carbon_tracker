import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout, { Divider, GoogleButton } from '../components/AuthLayout';
import DemoButton from '../components/DemoButton';
import { Field, Spinner } from '../components/ui';

const Register = () => {
  const { register: signup } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, control, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { role: 'ROLE_USER' },
  });
  const role = useWatch({ control, name: 'role' });

  const onSubmit = async (data) => {
    const ok = await signup(
      data.username.trim(),
      data.email.trim(),
      data.password,
      data.role,
      data.role === 'ROLE_ORGANIZATION_ADMIN' ? data.organizationName?.trim() : null,
      data.role === 'ROLE_USER' && data.organizationId ? parseInt(data.organizationId, 10) : null,
    );
    if (ok) navigate('/dashboard', { replace: true });
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes a minute. You can log your first activity right after."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="link">
            Sign in
          </Link>
        </>
      }
    >
      <GoogleButton label="Sign up with Google" />
      <Divider>or sign up with email</Divider>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Username" htmlFor="username" error={errors.username?.message} hint="Shown on the leaderboard (partly hidden to others).">
          <input
            id="username"
            autoComplete="username"
            className={`input ${errors.username ? 'input-invalid' : ''}`}
            {...register('username', {
              required: 'Choose a username',
              minLength: { value: 3, message: 'Use at least 3 characters' },
              maxLength: { value: 50, message: 'Use 50 characters or fewer' },
              pattern: { value: /^[A-Za-z0-9._-]+$/, message: 'Use letters, numbers, dots, dashes or underscores' },
            })}
          />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className={`input ${errors.email ? 'input-invalid' : ''}`}
            {...register('email', {
              required: 'Enter your email',
              pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, message: 'Enter a valid email address' },
            })}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters.">
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className={`input pr-11 ${errors.password ? 'input-invalid' : ''}`}
              {...register('password', {
                required: 'Choose a password',
                minLength: { value: 8, message: 'Use at least 8 characters' },
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-ink"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </Field>

        <fieldset>
          <legend className="field-label">Account type</legend>
          <div className="grid grid-cols-2 gap-2">
            {[
              ['ROLE_USER', 'Personal', 'Track your own footprint'],
              ['ROLE_ORGANIZATION_ADMIN', 'Organization', 'Set up a team account'],
            ].map(([value, label, desc]) => (
              <label
                key={value}
                className={`cursor-pointer rounded-lg border px-3.5 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-canopy-300 ${
                  role === value ? 'border-canopy-500 bg-canopy-50' : 'border-line bg-white hover:border-canopy-200'
                }`}
              >
                <input type="radio" value={value} className="sr-only" {...register('role')} />
                <span className="block text-sm font-semibold text-ink">{label}</span>
                <span className="block text-[13px] text-muted">{desc}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {role === 'ROLE_ORGANIZATION_ADMIN' ? (
          <Field label="Organization name" htmlFor="organizationName" error={errors.organizationName?.message}>
            <input
              id="organizationName"
              className={`input ${errors.organizationName ? 'input-invalid' : ''}`}
              {...register('organizationName', { required: 'Enter your organization name' })}
            />
          </Field>
        ) : (
          <Field label="Organization ID (optional)" htmlFor="organizationId" error={errors.organizationId?.message} hint="If your organization gave you an ID, enter it to join.">
            <input
              id="organizationId"
              inputMode="numeric"
              className={`input ${errors.organizationId ? 'input-invalid' : ''}`}
              {...register('organizationId', { pattern: { value: /^\d*$/, message: 'Organization IDs are numbers' } })}
            />
          </Field>
        )}

        <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
          {isSubmitting && <Spinner size={14} className="border-white/40 border-t-white" />}
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-ink">Not ready to sign up?</h2>
        <p className="mt-1 text-sm text-muted">Open a demo account with a month of sample entries, badges and a team. No sign-up needed. It's deleted after 24 hours.</p>
        <div className="mt-4">
          <DemoButton />
        </div>
      </section>
    </AuthLayout>
  );
};

export default Register;
