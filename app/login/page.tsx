'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthScreen } from '../components/AuthScreen';
import { usePrograms } from '../hooks/usePrograms';

export default function LoginPage() {
  const router = useRouter();
  const { user, authLoading, client, busy, error, toast, signIn, signUp, setError } = usePrograms();

  useEffect(() => {
    if (user) router.replace('/dashboard');
  }, [router, user]);

  if (user) {
    return <main className="authscreen"><p role="status">Opening the dashboard…</p></main>;
  }

  return <AuthScreen {...{ authLoading, client, busy, error, toast, signIn, signUp, setError }} />;
}
