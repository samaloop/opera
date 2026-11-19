'use client';

import { useState, type FormEventHandler } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

interface AuthScreenProps {
  client: SupabaseClient | null;
  authLoading: boolean;
  busy: boolean;
  error: string;
  toast: string;
  signIn: FormEventHandler<HTMLFormElement>;
  signUp: FormEventHandler<HTMLFormElement>;
  setError: (message: string) => void;
}

export function AuthScreen({
  client,
  authLoading,
  busy,
  error,
  toast,
  signIn,
  signUp,
  setError,
}: AuthScreenProps) {
  const [mode, setMode] = useState('login');
  const creating = mode === 'signup';

  return (
    <div className="authscreen">
      <section className="authcard" aria-busy={authLoading || busy}>
        <a className="brand" href="/">
          OPERA<span>.</span>
        </a>
        <p>Dashboad Preparation Program</p>
        {authLoading ? (
          <p role="status">Checking your session…</p>
        ) : !client ? (
          <>
            <h1>Connect your workspace.</h1>
            <p>
              Supabase is not configured yet. Ask your workspace administrator
              to complete setup.
            </p>
          </>
        ) : (
          <>
            {/* <div className="eyebrow">PREPARED FOR WHAT’S NEXT</div> */}
            {/* <h1>{creating ? 'Create your account.' : 'Welcome back.'}</h1> */}
            {/* <p>
              {creating
                ? 'Start planning with your own workspace.'
                : 'Sign in to prepare your next program.'}
            </p> */}
            <form key={mode} onSubmit={creating ? signUp : signIn}>
              <fieldset disabled={busy} className="formfields">
                <label htmlFor="auth-email">Email</label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  autoFocus
                />
                <label htmlFor="auth-password">Password</label>
                <input
                  id="auth-password"
                  name="password"
                  type="password"
                  minLength={creating ? 8 : 1}
                  autoComplete={creating ? 'new-password' : 'current-password'}
                  required
                />
                {creating && (
                  <>
                    <label htmlFor="auth-confirm">Confirm password</label>
                    <input
                      id="auth-confirm"
                      name="confirmPassword"
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      required
                    />
                    <p className="hint">
                      Use at least 8 characters. You may need to confirm your
                      email before signing in.
                    </p>
                  </>
                )}
                <button className="primary" type="submit">
                  {busy
                    ? 'Please wait…'
                    : creating
                      ? 'Create account'
                      : 'Sign in'}
                </button>
              </fieldset>
            </form>
            <button
              className="textbutton authswitch"
              disabled={busy}
              onClick={() => {
                setMode(creating ? 'login' : 'signup');
                setError('');
              }}
            >
            </button>
          </>
        )}
        {error && (
          <p className="autherror" role="alert">
            {error}
          </p>
        )}
        {toast && (
          <p className="authnotice" role="status">
            {toast}
          </p>
        )}
      </section>
    </div>
  );
}
