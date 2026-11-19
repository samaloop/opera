'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IconButton } from './components/IconButton';
import { getMonitorProgress, monitorAccessKey } from './lib/monitorAccess';
import styles from './monitor.module.css';

export default function MonitorAccessPage() {
  const router = useRouter();
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const code = String(new FormData(event.currentTarget).get('code') ?? '');
    setBusy(true);
    setError('');

    try {
      const { error } = await getMonitorProgress(code);
      if (error?.code === '42501') {
        setError('Incorrect access code.');
        return;
      }
      if (error) throw error;
      sessionStorage.setItem(monitorAccessKey, code);
      router.replace('/monitor');
    } catch {
      setError('Unable to open the monitor. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/" className={styles.brand}>OPERA<span>.</span></Link>
        <Link href="/login" className={styles.login}>Login</Link>
      </nav>
      <main className={styles.access}>
        <form className={styles.accessCard} onSubmit={submit}>
          <h1>Program monitor</h1>
          <label htmlFor="monitor-code">Internal team access code</label>
          <div className={styles.codeField}>
            <input
              id="monitor-code"
              name="code"
              type={showCode ? 'text' : 'password'}
              required
              maxLength={128}
              autoComplete="off"
            />
            <IconButton
              className={styles.codeVisibility}
              icon={showCode ? 'eyeOff' : 'eye'}
              label={showCode ? 'Hide access code' : 'Show access code'}
              aria-controls="monitor-code"
              onClick={() => setShowCode((visible) => !visible)}
            />
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? 'Checking…' : 'Open monitor'}
          </button>
        </form>
      </main>
    </div>
  );
}
