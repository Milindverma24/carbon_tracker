import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import AuthLayout from '../components/AuthLayout';
import { Field, Spinner } from '../components/ui';

const ResetPassword = () => {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async ({ newPassword }) => {
    setError('');
    try {
      await api.post('/api/auth/reset-password', { token, newPassword });
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, 'This link has expired or was already used. Request a new one.'));
    }
  };

  if (!token) {
    return (
      <AuthLayout title="This link isn't complete" subtitle="The reset link is missing its security code. Request a new link and open it straight from the email." backTo="/login">
        <Link to="/forgot-password" className="btn-primary">
          Request a new link
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={done ? 'Password updated' : 'Choose a new password'} backTo="/login">
      {done ? (
        <div className="panel panel-pad">
          <CircleCheck className="text-leaf" size={24} />
          <p className="mt-3 text-body">You can now sign in with your new password.</p>
          <Link to="/login" className="btn-primary mt-5">
            Sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && (
            <p className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-sm text-danger" role="alert">
              {error}{' '}
              <Link to="/forgot-password" className="font-semibold underline">
                Get a new link
              </Link>
            </p>
          )}
          <Field label="New password" htmlFor="newPassword" error={errors.newPassword?.message} hint="At least 8 characters.">
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              className={`input ${errors.newPassword ? 'input-invalid' : ''}`}
              {...register('newPassword', { required: 'Enter a new password', minLength: { value: 8, message: 'Use at least 8 characters' } })}
            />
          </Field>
          <Field label="Confirm password" htmlFor="confirmPassword" error={errors.confirmPassword?.message}>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              className={`input ${errors.confirmPassword ? 'input-invalid' : ''}`}
              {...register('confirmPassword', {
                required: 'Enter the password again',
                validate: (v) => v === watch('newPassword') || "The passwords don't match",
              })}
            />
          </Field>
          <button type="submit" className="btn-primary w-full py-2.5" disabled={isSubmitting}>
            {isSubmitting && <Spinner size={14} className="border-white/40 border-t-white" />}
            Update password
          </button>
        </form>
      )}
    </AuthLayout>
  );
};

export default ResetPassword;
