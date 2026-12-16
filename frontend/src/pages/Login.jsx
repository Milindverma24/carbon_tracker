import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthLayout, { Divider, GoogleButton } from '../components/AuthLayout';
import { Field, Spinner } from '../components/ui';
import DemoButton from '../components/DemoButton';

const Login = () => {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();
  const destination = location.state?.from || '/dashboard';

  useEffect(() => {
    if (user) navigate(destination, { replace: true });
  }, [user, navigate, destination]);

  const onSubmit = async (data) => {
    const ok = await login(data.usernameOrEmail.trim(), data.password);
    if (ok) navigate(destination, { replace: true });
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome back. Pick up where you left off."
      footer={
        <>
          New to CarbonMitra?{' '}
          <Link to="/register" className="link">
            Create an account
          </Link>
        </>
      }
    >
      {params.get('session') === 'expired' && (
        <p className="mb-5 rounded-lg bg-turmeric-soft px-3.5 py-2.5 text-sm text-turmeric-deep">Your session expired. Sign in again to continue.</p>
      )}
      {params.get('error') && (
        <p className="mb-5 rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger">Google sign-in didn't complete. Please try again.</p>
      )}

      <GoogleButton />
      <Divider>or sign in with email</Divider>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email or username" htmlFor="usernameOrEmail" error={errors.usernameOrEmail?.message}>
          <input
            id="usernameOrEmail"
            autoComplete="username"
            className={`input ${errors.usernameOrEmail ? 'input-invalid' : ''}`}
            {...register('usernameOrEmail', { required: 'Enter your email or username' })}
          />
        </Field>
        <Field
          label="Password"
          htmlFor="password"
          error={errors.password?.message}
          aside={
            <Link to="/forgot-password" className="text-[13px] font-semibold text-canopy-600 hover:text-canopy">
              Forgot password?
            </Link>
          }
        >
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className={`input pr-11 ${errors.password ? 'input-invalid' : ''}`}
              {...register('password', { required: 'Enter your password' })}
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
        <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
          {isSubmitting && <Spinner size={14} className="border-white/40 border-t-white" />}
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="font-semibold text-ink">Just looking?</h2>
        <p className="mt-1 text-sm text-muted">Open a demo account with a month of sample entries, badges and a team. No sign-up needed. It's deleted after 24 hours.</p>
        <div className="mt-4">
          <DemoButton />
        </div>
      </section>
    </AuthLayout>
  );
};

export default Login;
