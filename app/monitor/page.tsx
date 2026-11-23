'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon } from '../components/IconButton';
import { formatBudget, formatEventDates, getProgramStatus, programCategories, programFormats, programStatuses, propertyCategories, type Program } from '../lib/programs';
import { getMonitorProgress, monitorAccessKey } from '../lib/monitorAccess';
import styles from '../monitor.module.css';

type PublicProgram = Pick<Program, 'name' | 'date' | 'endDate' | 'status' | 'category' | 'format' | 'budget' | 'location'> & {
  checklist?: { name: string; category: string; quantity: number | null; progress: number }[];
  logisticsProgress: number;
  preparationProgress: number;
};

export default function MonitorPage() {
  const router = useRouter();
  const [programs, setPrograms] = useState<PublicProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [formatFilter, setFormatFilter] = useState('');
  const hasChecklists = programs.every((program) => Array.isArray(program.checklist));
  const properties = programs.flatMap((program) => program.checklist ?? []);
  const preparedCount = properties.filter((property) => property.progress === 100).length;
  const overallProgress = properties.length
    ? properties.reduce((sum, property) => sum + property.progress, 0) / properties.length
    : 0;
  const displayedProgress = overallProgress === 100 ? 100 : Math.min(99, Math.round(overallProgress));
  const search = query.trim().toLowerCase();
  const visiblePrograms = programs
    .map((program, index) => ({ program, index }))
    .filter(({ program }) =>
      program.name.toLowerCase().includes(search) &&
      (!statusFilter || program.status === statusFilter) &&
      (!categoryFilter || program.category === categoryFilter) &&
      (!formatFilter || program.format === formatFilter),
    );

  useEffect(() => {
    const controller = new AbortController();

    async function loadPrograms() {
      try {
        const code = sessionStorage.getItem(monitorAccessKey);
        if (!code) {
          controller.abort();
          router.replace('/');
          return;
        }
        const { data, error } = await getMonitorProgress(code)
          .abortSignal(controller.signal)
          .returns<PublicProgram[]>();
        if (controller.signal.aborted || sessionStorage.getItem(monitorAccessKey) !== code) return;
        if (error?.code === '42501') {
          sessionStorage.removeItem(monitorAccessKey);
          setPrograms([]);
          controller.abort();
          router.replace('/');
          return;
        }
        if (error) throw error;
        if (!Array.isArray(data)) throw new Error('Invalid monitor response.');
        setPrograms(data.map((program) => ({
          ...program,
          status: Array.isArray(program.checklist)
            ? getProgramStatus(program.checklist)
            : program.status,
        })));
      } catch {
        if (!controller.signal.aborted) setError('Program progress is unavailable. Please try again.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadPrograms();
    return () => controller.abort();
  }, [refresh, router]);

  function refreshPrograms() {
    setLoading(true);
    setError('');
    setRefresh((previous) => previous + 1);
  }

  return (
    <div className={styles.page}>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/" className={styles.brand}>OPERA<span>.</span></Link>
        <div className={styles.navActions}>
          <button type="button" className={styles.login} onClick={() => {
            sessionStorage.removeItem(monitorAccessKey);
            setPrograms([]);
            router.replace('/');
          }}>
            Lock monitor
          </button>
          <Link href="/login" className={styles.login}>Login</Link>
        </div>
      </nav>
      <main className={styles.content}>
        <div className={styles.heading}>
          <h1>Program preparation</h1>
          <button
            type="button"
            className={styles.refresh}
            aria-label="Refresh program progress"
            title="Refresh program progress"
            disabled={loading}
            onClick={refreshPrograms}
          >
            <Icon name="sync" />
          </button>
        </div>
        {(!loading || programs.length > 0) && !error && (
          <section className={styles.stats} aria-label="All program progress">
            <div className={styles.stat}>
              <span>Total programs</span>
              <strong>{programs.length}</strong>
            </div>
            {programStatuses.map((status) => (
              <div className={styles.stat} key={status}>
                <span className={styles.status} data-status={status}>{status}</span>
                <strong>{programs.filter((program) => program.status === status).length}</strong>
              </div>
            ))}
            <div className={`${styles.stat} ${styles.overallStat}`}>
              <span>Overall preparation</span>
              {hasChecklists ? (
                <>
                  <strong>{displayedProgress}%</strong>
                  <progress aria-label="Overall preparation" max={100} value={overallProgress} />
                  <span>{preparedCount} of {properties.length} properties ready</span>
                </>
              ) : (
                <span>Checklist data is unavailable.</span>
              )}
            </div>
          </section>
        )}
        <div className={styles.filters} role="group" aria-label="Filter programs">
          <label>
            Search programs
            <input type="search" placeholder="Search by name" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <label>
            Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              {programStatuses.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <label>
            Category
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              <option value="">All categories</option>
              {programCategories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label>
            Format
            <select value={formatFilter} onChange={(event) => setFormatFilter(event.target.value)}>
              <option value="">All formats</option>
              {programFormats.map((format) => <option key={format}>{format}</option>)}
            </select>
          </label>
        </div>
        {loading && <p role="status">Loading program progress…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && programs.length === 0 && <p>No programs yet.</p>}
        {!loading && !error && programs.length > 0 && visiblePrograms.length === 0 && (
          <p role="status">No programs match your filters.</p>
        )}
        <div className={styles.programList} aria-busy={loading}>
          {visiblePrograms.map(({ program, index }) => (
            <details className={styles.card} key={index}>
              <summary className={styles.programSummary}>
                <span className={styles.programName}>{program.name}</span>
                <span className={styles.status} data-status={program.status}>{program.status}</span>
                <Icon name="chevron" />
              </summary>
              <div className={styles.programBody}>
                <dl className={styles.metadata}>
                  <div><dt>Date</dt><dd>{formatEventDates(program)}</dd></div>
                  <div><dt>Location</dt><dd>{program.location || '—'}</dd></div>
                  <div><dt>Category</dt><dd>{program.category || '—'}</dd></div>
                  <div><dt>Format</dt><dd>{program.format || '—'}</dd></div>
                  <div><dt>Budget</dt><dd>{formatBudget(program.budget ?? null)}</dd></div>
                </dl>
                {propertyCategories.map((category) => {
                  const value = category === 'Logistics Box'
                    ? program.logisticsProgress
                    : program.preparationProgress;

                  return (
                    <div className={styles.progress} key={category}>
                      <div>
                        <span>{category}</span>
                        <strong>{value}%</strong>
                      </div>
                      <progress aria-label={`${program.name}: ${category}`} max={100} value={value} />
                    </div>
                  );
                })}
                <details className={styles.checklist} open>
                  <summary>Property checklist{program.checklist && ` (${program.checklist.length})`}</summary>
                  {!program.checklist && <p>Checklist data is unavailable.</p>}
                  {program.checklist?.length === 0 && <p>No properties yet.</p>}
                  {propertyCategories.map((category) => {
                    const properties = program.checklist?.filter((item) => item.category === category);
                    if (!properties?.length) return null;
                    return (
                      <div key={category}>
                        <h3>{category}</h3>
                        <ul>
                          {properties.map((item, itemIndex) => (
                            <li key={itemIndex}>
                              <span
                                className={item.progress === 100 ? styles.checkedBox : styles.checkBox}
                                role="img"
                                aria-label={item.progress === 100 ? 'Prepared' : 'To prepare'}
                              >
                                {item.progress === 100 && <Icon name="check" />}
                              </span>
                              <span>{item.name}{item.quantity !== null && ` × ${item.quantity}`}</span>
                              <strong>{item.progress}%</strong>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </details>
              </div>
            </details>
          ))}
        </div>
      </main>
    </div>
  );
}
