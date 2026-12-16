import React from 'react';
import { Link } from 'react-router-dom';
import { Wordmark } from '../components/Layout';
import BackButton from '../components/BackButton';
import { useAuth } from '../context/AuthContext';

export default function NotFound() {
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col bg-mist px-6 py-6">
      <Link to="/" className="w-fit">
        <Wordmark />
      </Link>
      <div className="mx-auto flex max-w-md flex-1 flex-col justify-center pb-24">
        <BackButton defaultPath={user ? '/dashboard' : '/'} className="mb-6" />
        <p className="font-display text-6xl font-semibold text-canopy-200">404</p>
        <h1 className="mt-3 text-2xl font-semibold">This page doesn't exist</h1>
        <p className="mt-2 text-muted">The link may be out of date, or the address may have a typo.</p>
        <div className="mt-6 flex gap-2">
          <Link to={user ? '/dashboard' : '/'} className="btn-primary">
            {user ? 'Go to overview' : 'Go to home page'}
          </Link>
        </div>
      </div>
    </div>
  );
}
