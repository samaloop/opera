'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getSupabaseClient } from '../lib/supabase';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  createId,
  getProgramStatus,
  isBudget,
  isPropertyCategory,
  matchesEventDates,
  programCategories,
  programFormats,
  validatePrograms,
  type Program,
  type ProgramProperty,
  type ProgramStatus,
} from '../lib/programs';

type ProgramFilter = 'All programs' | ProgramStatus;
type PropertyTab = 'all' | 'pending' | 'prepared';
type Modal = 'program' | 'edit' | 'property' | 'guide' | 'settings' | 'delete';
type FormSubmit = FormEvent<HTMLFormElement>;

const getMessage = (error: unknown) =>
  error && typeof error === 'object' && 'message' in error &&
  typeof error.message === 'string' && error.message
    ? error.message
    : 'Something went wrong. Please try again.';
const getText = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const toRows = (programs: Program[], userId: string) =>
  programs.map((program) => ({
    id: program.id,
    user_id: userId,
    payload: program,
  }));

export function usePrograms() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [selectedProgramId, setSelectedProgramId] = useState('lac');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ProgramFilter>('All programs');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [tab, setTab] = useState<PropertyTab>('all');
  const [modal, setModal] = useState<Modal | null>(null);
  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [authLoading, setAuthLoading] = useState(true);
  const [workspaceUserId, setWorkspaceUserId] = useState<string | null>(null);
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const workspaceReady = Boolean(user && workspaceUserId === user.id);
  const [error, setError] = useState('');
  const [working, setBusy] = useState(false);
  const [loadingPrograms, setLoadingPrograms] = useState(false);
  const busy = working || loadingPrograms;
  const saving = useRef(false);
  const visiblePrograms = programs.filter(
    (program) =>
      program.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      (filter === 'All programs' || program.status === filter) &&
      matchesEventDates(program, dateFrom, dateTo),
  );
  const selectedProgram =
    visiblePrograms.find((program) => program.id === selectedProgramId) ??
    visiblePrograms.at(0);
  const editingProperty = selectedProgram?.items.find(
    (item) => item.id === editingPropertyId,
  );

  function openProperty(item?: ProgramProperty) {
    setEditingPropertyId(item?.id ?? null);
    setModal('property');
  }

  useEffect(() => {
    try {
      const configuredClient = getSupabaseClient();
      setClient(configuredClient);
      if (!configuredClient) setAuthLoading(false);
    } catch (error) {
      setError(getMessage(error));
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!client) return;
    let active = true;
    let authChanged = false;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_, session) => {
      authChanged = true;
      if (active) {
        setUser(session?.user || null);
        setAuthLoading(false);
      }
    });
    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setError(getMessage(error));
        else if (!authChanged) setUser(data.session?.user || null);
        setAuthLoading(false);
      })
      .catch((error) => {
        if (active) {
          setError(getMessage(error));
          setAuthLoading(false);
        }
      });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client]);

  const userId = user?.id;
  useEffect(() => {
    setPrograms([]);
    setWorkspaceUserId(null);
    setModal(null);
    setQuery('');
    setFilter('All programs');
    setDateFrom('');
    setDateTo('');
    setTab('all');
    if (!client || !userId) {
      setLoadingPrograms(false);
      return;
    }
    let active = true;
    async function loadPrograms(client: SupabaseClient, userId: string) {
      setLoadingPrograms(true);
      try {
        const payloads: unknown[] = [];
        let lastId: string | undefined;
        while (active) {
          const page = client
            .from('programs')
            .select('id,payload')
            .eq('user_id', userId)
            .order('id')
            .limit(1000);
          if (lastId !== undefined) page.gt('id', lastId);
          const { data, error } = await page;
          if (error) throw error;
          if (!data.length) break;
          for (const row of data) payloads.push(row.payload);
          lastId = data[data.length - 1].id;
        }
        if (!active) return;
        const savedPrograms = validatePrograms(payloads);
        setPrograms(savedPrograms);
        setSelectedProgramId(savedPrograms[0]?.id || '');
        setWorkspaceUserId(userId);
      } catch (error) {
        if (active) setError(getMessage(error));
      } finally {
        if (active) setLoadingPrograms(false);
      }
    }
    loadPrograms(client, userId);
    return () => {
      active = false;
    };
  }, [client, userId]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  async function save(nextPrograms: Program[]) {
    if (!client || !user || !workspaceReady || saving.current || busy)
      return false;
    saving.current = true;
    try {
      if (client && user) {
        setBusy(true);
        const changed = nextPrograms.filter(
          (program) =>
            programs.find((previous) => previous.id === program.id) !== program,
        );
        if (changed.length) {
          const { error } = await client
            .from('programs')
            .upsert(toRows(changed, user.id), { onConflict: 'user_id,id' });
          if (error) throw error;
        }
      }
      setPrograms(nextPrograms);
      return true;
    } catch (error) {
      setError(getMessage(error));
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  async function deleteProgram(programId: string) {
    if (!client || !user || !workspaceReady || saving.current || busy) return;

    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const { error } = await client
        .from('programs')
        .delete()
        .eq('user_id', user.id)
        .eq('id', programId);
      if (error) throw error;

      setPrograms((previous) => previous.filter((program) => program.id !== programId));
      setTab('all');
      setModal(null);
      setToast('Program deleted');
    } catch (error) {
      setError(getMessage(error));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function updateItems(items: ProgramProperty[]) {
    if (!selectedProgram) return Promise.resolve(false);
    return save(
      programs.map((program) =>
        program.id === selectedProgram.id
          ? { ...program, items, status: getProgramStatus(items) }
          : program,
      ),
    );
  }

  function showProgram(id: string) {
    setQuery('');
    setFilter('All programs');
    setDateFrom('');
    setDateTo('');
    setTab('all');
    setSelectedProgramId(id);
  }

  async function copyProgram() {
    if (!selectedProgram) return;
    const copy: Program = {
      ...selectedProgram,
      id: createId(),
      name: `${selectedProgram.name} (copy)`,
      date: '',
      endDate: '',
      status: 'Not Started',
      items: selectedProgram.items.map((item) => ({
        ...item,
        id: createId(),
        done: false,
        progress: 0,
      })),
    };
    if (await save([...programs, copy])) {
      showProgram(copy.id);
      setToast('Program copied. A fresh checklist is ready.');
    }
  }

  async function handleSubmit(event: FormSubmit) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = getText(form, 'name');
    if (!name) {
      setError('Please enter a name.');
      return;
    }
    let success = false;
    if (modal === 'program' || modal === 'edit') {
      const budgetText = getText(form, 'budget');
      const budget = budgetText === '' ? null : Number(budgetText);
      if (budget !== null && !isBudget(budget)) {
        setError('Enter a non-negative whole rupiah budget.');
        return;
      }
      const date = getText(form, 'date');
      const endDate = getText(form, 'endDate');
      if (endDate && (!date || endDate < date)) {
        setError('Enter a start date and choose an end date on or after it.');
        return;
      }
      const category = String(form.get('category') ?? '');
      const formatValue = getText(form, 'format');
      const format = programFormats.find((option) => option === formatValue) ?? '';
      const keepsExistingCategory = modal === 'edit' && selectedProgram?.category === category;
      const keepsBlankFormat = modal === 'edit' && selectedProgram?.format === '' && !formatValue;
      if (!programCategories.some((option) => option === category) && !keepsExistingCategory) {
        setError('Choose Inhouse or Publik for the program category.');
        return;
      }
      if (!format && !keepsBlankFormat) {
        setError('Choose Online or Onsite for the program format.');
        return;
      }
      const details: Omit<Program, 'id' | 'items' | 'status'> = {
        format,
        budget,
        name,
        date,
        endDate,
        location: getText(form, 'location'),
        category,
        notes: getText(form, 'notes'),
      };
      if (modal === 'program') {
        const program: Program = { ...details, id: createId(), items: [], status: 'Not Started' };
        success = await save([...programs, program]);
        if (success) {
          showProgram(program.id);
          setToast('Program created');
        }
      } else if (selectedProgram) {
        success = await save(
          programs.map((program) =>
            program.id === selectedProgram.id
              ? { ...program, ...details }
              : program,
          ),
        );
      }
    } else if (modal === 'property' && selectedProgram) {
      const qtyText = getText(form, 'qty');
      const qty = qtyText === '' ? null : Number(qtyText);
      const kind = getText(form, 'kind');
      const category = getText(form, 'propertyCategory');
      const progress = Number(form.get('progress'));
      if (
        (qty !== null && (!Number.isInteger(qty) || qty < 1 || qty > 100000)) ||
        (kind !== 'mandatory' && kind !== 'custom') ||
        !isPropertyCategory(category) ||
        !Number.isInteger(progress) ||
        progress < 0 ||
        progress > 100
      ) {
        setError('Choose a property category and enter a whole progress percentage from 0 to 100. If you enter a quantity, use a whole number from 1 to 100000.');
        return;
      }
      const item: ProgramProperty = {
        id: editingProperty?.id ?? createId(),
        name,
        qty,
        kind,
        category,
        progress,
        done: progress === 100,
      };
      success = await updateItems(
        editingProperty
          ? selectedProgram.items.map((previous) =>
              previous.id === item.id ? item : previous,
            )
          : [...selectedProgram.items, item],
      );
      if (success) setToast(editingProperty ? 'Property updated' : 'Property added');
    }
    // Keep the form open when a save fails so the user can retry.
    if (success) setModal(null);
  }

  async function runAccountAction(
    action: (client: SupabaseClient) => PromiseLike<{ error: unknown }>,
    message: string,
  ) {
    if (!client || busy || saving.current) return;
    setBusy(true);
    setError('');
    try {
      const { error } = await action(client);
      if (error) throw error;
      if (message) setToast(message);
    } catch (error) {
      setError(getMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function syncWorkspace() {
    if (!user) return;
    return runAccountAction(
      (client) =>
        client
          .from('programs')
          .upsert(toRows(programs, user.id), { onConflict: 'user_id,id' }),
      'Programs synced',
    );
  }

  function signIn(event: FormSubmit) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    return runAccountAction(
      (client) =>
        client.auth.signInWithPassword({
          email: getText(form, 'email'),
          password: String(form.get('password') ?? ''),
        }),
      'Signed in',
    );
  }

  function signOut() {
    return runAccountAction((client) => client.auth.signOut(), 'Signed out');
  }

  function signUp(event: FormSubmit) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') ?? '');
    if (password !== String(form.get('confirmPassword') ?? '')) {
      setError('Passwords do not match.');
      return;
    }
    return runAccountAction(
      (client) =>
        client.auth.signUp({
          email: getText(form, 'email'),
          password,
          options: { emailRedirectTo: new URL('/login', window.location.origin).href },
        }),
      'Account request submitted. If email confirmation is required, check your inbox before signing in.',
    );
  }

  const totalItems = programs.reduce(
    (total, program) => total + program.items.length,
    0,
  );
  const totalProgress = programs.reduce(
    (total, program) => total + program.items.reduce((sum, item) => sum + item.progress, 0),
    0,
  );
  const preparedItems = programs.reduce(
    (total, program) =>
      total + program.items.filter((item) => item.done).length,
    0,
  );

  return {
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
    client,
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
    overallProgress: totalItems ? totalProgress / totalItems : 0,
    syncWorkspace,
    signIn,
    signOut,
    signUp,
    authLoading,
    workspaceReady,
  };
}
