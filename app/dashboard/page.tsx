'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePrograms } from '../hooks/usePrograms';
import {
  formatBudget,
  formatEventDates,
  getPreparationPercentage,
  getTotalBudget,
  programCategories,
  programFormats,
  programStatuses,
  propertyCategories,
} from '../lib/programs';
import { Icon, IconButton } from '../components/IconButton';
export default function DashboardPage() {
  const router = useRouter();
  const [datesOpen, setDatesOpen] = useState(false);
  const calendarButton = useRef<HTMLButtonElement>(null);
  const [deleteProgramId, setDeleteProgramId] = useState<string | null>(null);
  const {
    programs,
    selectedProgram,
    visiblePrograms,
    editingProperty,
    openProperty,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    query,
    setQuery,
    filter,
    setFilter,
    tab,
    setTab,
    modal,
    setModal,
    toast,
    user,
    error,
    setError,
    busy,
    setSelectedProgramId,
    updateItems,
    copyProgram,
    deleteProgram,
    handleSubmit,
    totalItems,
    preparedItems,
    overallProgress,
    syncWorkspace,
    signOut,
    authLoading,
    workspaceReady,
  } = usePrograms();
  const programBeingDeleted = programs.find((program) => program.id === deleteProgramId);
  const programBeingEdited = modal === 'edit' ? selectedProgram : undefined;
  const propertyBeingEdited = modal === 'property' ? editingProperty : undefined;
  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, router, user]);

  if (authLoading || !user) {
    return <main className="authscreen"><p role="status">Checking your session…</p></main>;
  }
  if (!workspaceReady) {
    return (
      <div className="authscreen">
        <section className="authcard">
          <h1>Loading your workspace.</h1>
          {error ? (
            <>
              <p role="alert" className="autherror">
                {error}
              </p>
              <button
                className="primary"
                onClick={() => window.location.reload()}
              >
                Try again
              </button>
            </>
          ) : (
            <p role="status">Getting your programs ready…</p>
          )}
          <button className="secondary" disabled={busy} onClick={signOut}>
            Sign out
          </button>
        </section>
      </div>
    );
  }
  return (
    <>
      <div className="shell">
        <aside>
          <a className="brand" href="/dashboard">
            OPERA<span>.</span>
          </a>
          {/* <IconButton icon="programs" label="Reset program filters" className="icon-active" onClick={() => {
            setFilter('All programs');
            setQuery('');
            setDateFrom('');
            setDateTo('');
            setDatesOpen(false);
          }} /> */}
        </aside>

        <main>
          <div className="content">
            <div className="heading">
              <h1>Programs</h1>
              <div className="action-icons">
                <IconButton icon="help" label="Getting started" onClick={() => setModal('guide')} />
                <IconButton icon="account" label="Account settings" onClick={() => setModal('settings')} />
                <IconButton className="icon-primary" icon="add" label="Create program" onClick={() => setModal('program')} />
              </div>
            </div>
            <section className="stats">
              <div>
                <span>Total programs</span>
                <strong>{String(programs.length).padStart(2, '0')}</strong>
              </div>
              {programStatuses.map((status) => (
                <div key={status}>
                  <span>{status}</span>
                  <strong>{programs.filter((program) => program.status === status).length}</strong>
                </div>
              ))}
              <div className="budget-stat">
                <span>Total program budget</span>
                <strong>{formatBudget(getTotalBudget(programs))}</strong>
              </div>
              <div className="overall">
                <span>Overall preparation</span>
                <strong>
                  {overallProgress === 100 ? 100 : Math.min(99, Math.round(overallProgress))}
                  <em>%</em>
                </strong>
                <div className="bar">
                  <i
                    style={{ width: overallProgress + '%' }}
                  />
                </div>
                <small>
                  {preparedItems} of {totalItems} properties ready
                </small>
              </div>
            </section>
            <div className="board">
              <section className="programlist">
                <div className="search-actions" onKeyDown={(event) => {
                  if (event.key === 'Escape' && datesOpen) {
                    setDatesOpen(false);
                    calendarButton.current?.focus();
                  }
                }}>
                  <div className="search">
                    <Icon name="search" />
                    <input
                      aria-label="Search programs"
                      placeholder="Search programs…"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                    />
                  </div>
                  <IconButton
                    ref={calendarButton}
                    icon="calendar"
                    label={dateFrom || dateTo ? 'Filter by event date (active)' : 'Filter by event date'}
                    className={dateFrom || dateTo ? 'icon-active' : ''}
                    aria-expanded={datesOpen}
                    aria-controls="event-date-filter"
                    onClick={() => setDatesOpen(!datesOpen)}
                  />
                  <fieldset className="history-filter" id="event-date-filter" hidden={!datesOpen}>
                    <legend>Event date</legend>
                    <label>
                      From
                      <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
                    </label>
                    <label>
                      To
                      <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
                    </label>
                    {(dateFrom || dateTo) && (
                      <IconButton icon="clear" label="Clear dates" onClick={() => {
                        setDateFrom('');
                        setDateTo('');
                        calendarButton.current?.focus();
                      }} />
                    )}
                  </fieldset>
                </div>
                <div className="filters">
                  <label>
                    Program status
                    <select
                      value={filter}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setFilter(programStatuses.find((status) => status === value) ?? 'All programs');
                      }}
                    >
                      <option>All programs</option>
                      {programStatuses.map((status) => <option key={status}>{status}</option>)}
                    </select>
                  </label>
                </div>
                <div className="cards">
                  {visiblePrograms.length === 0 && (
                    <p className="empty" role="status">
                      {invalidDateRange
                        ? 'Choose an end date on or after the start date.'
                        : programs.length ? 'No programs match your filters.' : 'No programs yet.'}
                    </p>
                  )}
                  {visiblePrograms.map((x) => (
                      <button
                        className={
                          'programcard ' +
                          (selectedProgram?.id === x.id ? 'selected' : '')
                        }
                        key={x.id}
                        onClick={() => {
                          setSelectedProgramId(x.id);
                          setTab('all');
                        }}
                      >
                        <div className="cardtop">
                          <span className={x.status === 'Completed' ? 'badge ready' : 'badge'}>
                            {x.status}
                          </span>
                          <span className="arrow" aria-hidden="true">↗</span>
                        </div>
                        <h3>{x.name}</h3>
                        {(x.format || x.category) && <p>{[x.format, x.category].filter(Boolean).join(' · ')}</p>}
                        <p>{formatBudget(x.budget)}</p>
                        <div className="carddate">
                          {formatEventDates(x)}
                          <span>{x.items.length} properties</span>
                        </div>
                        <div className="cardprogress">
                          <span>Preparation</span>
                          <strong>{getPreparationPercentage(x)}%</strong>
                        </div>
                        <div className="bar">
                          <i
                            style={{
                              width: getPreparationPercentage(x) + '%',
                            }}
                          />
                        </div>
                      </button>
                    ))}
                </div>
              </section>
              {selectedProgram ? (
                <section className="detail">
                  <div className="detailheading">
                    <h2>{selectedProgram.name}</h2>
                    <div className="action-icons">
                      <IconButton icon="edit" label="Edit program" disabled={busy} onClick={() => setModal('edit')} />
                      <IconButton icon="copy" label="Copy program" disabled={busy} onClick={copyProgram} />
                      <IconButton icon="delete" label="Delete program" className="icon-danger" disabled={busy} onClick={() => {
                        setDeleteProgramId(selectedProgram.id);
                        setModal('delete');
                      }} />
                    </div>
                  </div>
                  {selectedProgram.notes && <p className="description">{selectedProgram.notes}</p>}
                  <div className="metadata">
                    <span>
                      <Icon name="calendar" />
                      {formatEventDates(selectedProgram)}
                    </span>
                    {selectedProgram.location && <span>{selectedProgram.location}</span>}
                  </div>
                  <div className="program-summary">
                    {selectedProgram.format && <span>Format <strong>{selectedProgram.format}</strong></span>}
                    {selectedProgram.category && <span>Category <strong>{selectedProgram.category}</strong></span>}
                    <span>Status <strong>{selectedProgram.status}</strong></span>
                    <span>Total budget <strong>{formatBudget(selectedProgram.budget)}</strong></span>
                  </div>
                  <div className="category-progress">
                    {propertyCategories.map((category) => {
                      const progress = getPreparationPercentage(selectedProgram, category);
                      return (
                        <div className="progresspanel" key={category}>
                          <div className="progress-label">
                            <strong>{category}</strong>
                            <span>{progress}%</span>
                          </div>
                          <progress aria-label={category + ' progress'} max={100} value={progress} />
                        </div>
                      );
                    })}
                  </div>
                  <div className="checktoolbar">
                    <div>
                      {(['all', 'pending', 'prepared'] as const).map((t) => (
                        <button
                          className={tab === t ? 'selectedtab' : ''}
                          key={t}
                          aria-pressed={tab === t}
                          onClick={() => setTab(t)}
                        >
                          {t === 'all'
                            ? 'All properties'
                            : t === 'pending'
                              ? 'To prepare'
                              : 'Prepared'}{' '}
                          <span className="property-count">
                            {
                              selectedProgram.items.filter(
                                (x) =>
                                  t === 'all' ||
                                  (t === 'pending' ? !x.done : x.done),
                              ).length
                            }
                          </span>
                        </button>
                      ))}
                    </div>
                    <IconButton className="icon-primary" icon="add" label="Add property" disabled={busy} onClick={() => openProperty()} />
                  </div>
                  <div className="checklists">
                    {propertyCategories.map((category) => (
                      <div className="group" key={category}>
                        <div className="grouptitle">
                          <h3>
                            {category}
                          </h3>
                        </div>
                        {selectedProgram.items
                          .filter(
                            (x) =>
                              x.category === category &&
                              (tab === 'all' ||
                                (tab === 'pending' ? !x.done : x.done)),
                          )
                          .map((item) => (
                            <div
                              className={'item ' + (item.done ? 'checked' : '')}
                              key={item.id}
                            >
                              <label>
                                <input
                                  type="checkbox"
                                  checked={item.done}
                                  disabled={busy}
                                  aria-label={'Mark ' + item.name + ' prepared'}
                                  onChange={() =>
                                    updateItems(
                                      selectedProgram.items.map((x) =>
                                        x.id === item.id
                                          ? {
                                              ...x,
                                              done: !x.done,
                                              progress: x.done ? 0 : 100,
                                            }
                                          : x,
                                      ),
                                    )
                                  }
                                />
                                <span>{item.name}</span>
                              </label>
                              {item.qty !== null && (
                                <span className="qty">
                                  {item.qty} {item.qty === 1 ? 'unit' : 'units'}
                                </span>
                              )}
                              <span className="item-progress" aria-label={item.progress + '% prepared'}>
                                {item.progress}%
                              </span>
                              <IconButton icon="edit" label={'Edit ' + item.name} disabled={busy}
                                onClick={() => openProperty(item)} />
                              <IconButton icon="delete" label={'Remove ' + item.name} className="icon-danger"
                                disabled={busy} onClick={() =>
                                  updateItems(selectedProgram.items.filter((x) => x.id !== item.id))
                                } />
                            </div>
                          ))}
                        {!selectedProgram.items.some(
                          (x) => x.category === category && (tab === 'all' || (tab === 'prepared' ? x.done : !x.done)),
                        ) && (
                          <p className="empty">
                            No properties in this view.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </main>
        {toast && (
          <div role="status" className="toast">
            ✓ {toast}
          </div>
        )}
        {error && (
          <div role="alert" className="error">
            {error}
            <IconButton icon="close" label="Dismiss error" onClick={() => setError('')} />
          </div>
        )}
        {modal && (
          <div className="overlay" onClick={() => { if (!busy) setModal(null); }}>
            <section
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-label={modal === 'delete' ? 'Delete program' : modal}
              onClick={(e) => e.stopPropagation()}
            >
              <IconButton className="close" icon="close" label="Close dialog" disabled={busy} onClick={() => setModal(null)} />
              {['program', 'edit', 'property'].includes(modal) ? (
                <>
                  <h2>
                    {modal === 'property'
                      ? propertyBeingEdited ? 'Edit property' : 'Add a property'
                      : modal === 'edit'
                        ? 'Edit program'
                        : 'Create a program'}
                  </h2>
                  <form onSubmit={handleSubmit}>
                    <label>
                      {modal === 'property' ? 'Property name' : 'Program name'}
                      <input
                        autoFocus
                        required
                        name="name"
                        maxLength={120}
                        defaultValue={
                          propertyBeingEdited?.name ?? programBeingEdited?.name ?? ''
                        }
                        // placeholder={
                        //   modal === 'property'
                        //     ? 'e.g. Name tag'
                        //     : 'Masukan Nama Program'
                        // }
                      />
                    </label>
                    {modal === 'property' ? (
                      <>
                        <label>
                          Property category
                          <select name="propertyCategory" defaultValue={propertyBeingEdited?.category ?? 'Program Preparation'}>
                            {propertyCategories.map((category) => <option key={category}>{category}</option>)}
                          </select>
                        </label>
                        <label>
                          Property type
                          <select name="kind" defaultValue={propertyBeingEdited?.kind ?? 'mandatory'}>
                            <option value="mandatory">Mandatory</option>
                            <option value="custom">Custom</option>
                          </select>
                        </label>
                        <div className="formrow">
                          <label>
                            Quantity (optional)
                            <input name="qty" type="number" min="1" max="100000" step="1"
                              defaultValue={propertyBeingEdited?.qty ?? ''} />
                          </label>
                          <label>
                            Progress (%)
                            <input name="progress" type="number" min="0" max="100" step="1"
                              defaultValue={propertyBeingEdited?.progress ?? 0} required />
                          </label>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="formrow">
                          <label>
                            Event start date
                            <input type="date" name="date" defaultValue={programBeingEdited?.date ?? ''} />
                          </label>
                          <label>
                            Event end date (optional)
                            <input type="date" name="endDate" defaultValue={programBeingEdited?.endDate ?? ''} />
                          </label>
                        </div>
                        <div className="formrow">
                          <label>
                            Program format
                            <select name="format" defaultValue={programBeingEdited?.format ?? ''} required={modal === 'program'}>
                              <option value="" disabled={modal === 'program' || Boolean(programBeingEdited?.format)}>Select a format</option>
                              {programFormats.map((format) => <option key={format}>{format}</option>)}
                            </select>
                          </label>
                          <label>
                            Program category
                            <select name="category" defaultValue={programBeingEdited?.category ?? ''} required={modal === 'program'}>
                              <option value="" disabled={modal === 'program' || Boolean(programBeingEdited?.category)}>Select a category</option>
                              {programBeingEdited?.category &&
                                !programCategories.some((category) => category === programBeingEdited.category) && (
                                  <option value={programBeingEdited.category}>{programBeingEdited.category}</option>
                                )}
                              {programCategories.map((category) => <option key={category}>{category}</option>)}
                            </select>
                          </label>
                        </div>
                        <div className="formrow">
                          <label>
                            Program status
                            <input value={programBeingEdited?.status ?? 'Not Started'} readOnly />
                          </label>
                          <label>
                            Total budget (IDR)
                            <input name="budget" type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1"
                              defaultValue={programBeingEdited?.budget ?? ''} />
                          </label>
                        </div>
                        <label>
                          Location
                          <input
                            name="location"
                            // placeholder="e.g. Training room A"
                            defaultValue={
                              programBeingEdited?.location ?? ''
                            }
                          />
                        </label>
                        <label>
                          Notes
                          <textarea
                            name="notes"
                            // placeholder="What should the team know?"
                            defaultValue={
                              programBeingEdited?.notes ?? ''
                            }
                          />
                        </label>
                      </>
                    )}
                    <div className="modalactions">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => setModal(null)}
                      >
                        Cancel
                      </button>
                      <button className="primary" disabled={busy}>
                        {modal === 'property'
                          ? propertyBeingEdited ? 'Save property' : 'Add property'
                          : modal === 'edit'
                            ? 'Save changes'
                            : 'Create program'}
                      </button>
                    </div>
                  </form>
                </>
              ) : modal === 'delete' ? (
                programBeingDeleted && (
                  <>
                    <h2>Delete program?</h2>
                    <p>
                      This permanently deletes <strong>{programBeingDeleted.name}</strong> and all its properties.
                    </p>
                    <div className="modalactions">
                      <button className="secondary" autoFocus disabled={busy} onClick={() => setModal(null)}>
                        Cancel
                      </button>
                      <button className="danger" disabled={busy} onClick={() => deleteProgram(programBeingDeleted.id)}>
                        {busy ? 'Deleting…' : 'Delete program'}
                      </button>
                    </div>
                  </>
                )
              ) : modal === 'guide' ? (
                <>
                  <h2>Getting started</h2>
                  <p>1. Create a program with its event details.</p>
                  <p>2. Add properties to Logistics Box or Program Preparation.</p>
                  <p>3. Update each property’s progress as it gets prepared.</p>
                  <p>
                    4. Copy a program to reuse every property with a fresh
                    checklist.
                  </p>
                </>
              ) : (
                <>
                  <h2>Account</h2>
                  <p>{user.email}</p>
                  <div className="action-icons">
                    <IconButton icon="sync" label={busy ? 'Syncing workspace' : 'Sync workspace'} disabled={busy} onClick={syncWorkspace} />
                    <IconButton icon="signOut" label="Sign out" disabled={busy} onClick={signOut} />
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}
