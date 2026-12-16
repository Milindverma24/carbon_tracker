import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import AuthLayout from '../components/AuthLayout';
import { Field, Spinner } from '../components/ui';

const ForgotPassword = () => {
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async ({ email }) => {
    setError('');
    try {
      await api.post('/api/auth/forgot-password', { email: email.trim() });
      setSentTo(email.trim());
    } catch (err) {
      setError(getErrorMessage(err, "We couldn't send the reset email. Please try again."));
    }
  };

  return (
    <AuthLayout
      title={sentTo ? 'Check your email' : 'Reset your password'}
      subtitle={sentTo ? null : "Enter the email you signed up with and we'll send you a link to choose a new password."}
      backTo="/login"
      footer={
        <Link to="/login" className="link">
          Back to sign in
        </Link>
      }
    >
      {sentTo ? (
        <div className="panel panel-pad">
          <MailCheck className="text-leaf" size={24} />
          <p className="mt-3 text-body">
            If an account exists for <span className="font-semibold text-ink">{sentTo}</span>, a reset link is on its way. It expires in 15 minutes.
          </p>
          <p className="mt-3 text-sm text-muted">Nothing after a few minutes? Check your spam folder, or try again.</p>
          <button type="button" className="btn-secondary mt-5" onClick={() => setSentTo('')}>
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Email" htmlFor="email" error={errors.email?.message || error}>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className={`input ${errors.email || error ? 'input-invalid' : ''}`}
              {...register('email', {
                required: 'Enter your email',
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, message: 'Enter a valid email address' },
              })}
            />
          </Field>
          <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
            {isSubmitting && <Spinner size={14} className="border-white/40 border-t-white" />}
            Send reset link
          </button>
        </form>
      )}
    </AuthLayout>
  );
};

export default ForgotPassword;
