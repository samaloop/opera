import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createId,
  initialPrograms,
  getPreparationPercentage,
  getProgramStatus,
  matchesEventDates,
  formatEventDates,
  formatBudget,
  getTotalBudget,
  validatePrograms,
} from '../app/lib/programs';

test('totals program budgets in whole rupiah, including sums above the safe integer limit', () => {
  assert.equal(formatBudget(getTotalBudget([])), 'Rp\u00a00');
  assert.equal(
    formatBudget(getTotalBudget([{ budget: 150_000 }, { budget: null }, { budget: 250_000 }])),
    'Rp\u00a0400.000',
  );
  assert.equal(
    formatBudget(getTotalBudget([{ budget: Number.MAX_SAFE_INTEGER }, { budget: 2 }])),
    'Rp\u00a09.007.199.254.740.993',
  );
});

test('recalculates the total as programs are added, edited, and removed', () => {
  const programs = [{ budget: 150_000 }];
  assert.equal(getTotalBudget(programs), BigInt(150_000));
  programs.push({ budget: 250_000 });
  assert.equal(getTotalBudget(programs), BigInt(400_000));
  programs[1] = { budget: 300_000 };
  assert.equal(getTotalBudget(programs), BigInt(450_000));
  programs.shift();
  assert.equal(getTotalBudget(programs), BigInt(300_000));
});

test('restores seeded programs and an empty workspace', () => {
  assert.deepEqual(
    validatePrograms(structuredClone(initialPrograms)),
    initialPrograms,
  );
  assert.deepEqual(validatePrograms([]), []);
});

test('rejects malformed saved data before it reaches the page', () => {
  for (const value of [null, {}, [{ id: 'broken' }]]) {
    assert.throws(() => validatePrograms(value));
  }
  const invalidItems = structuredClone(initialPrograms);
  Object.assign(invalidItems[0], { items: null });
  assert.throws(() => validatePrograms(invalidItems));
  const invalidQuantity = structuredClone(initialPrograms);
  invalidQuantity[0].items[0].qty = -1;
  assert.throws(() => validatePrograms(invalidQuantity));
});

test('rejects duplicate identifiers that would update multiple rows', () => {
  assert.throws(() =>
    validatePrograms([initialPrograms[0], initialPrograms[0]]),
  );
  const programs = structuredClone(initialPrograms);
  programs[0].items.push(programs[0].items[0]);
  assert.throws(() => validatePrograms(programs));
});

test('calculates empty, partial and complete preparation', () => {
  assert.equal(getPreparationPercentage({ items: [] }), 0);
  assert.equal(getPreparationPercentage(initialPrograms[0]), 38);
  assert.equal(getPreparationPercentage(initialPrograms[2]), 100);
});

test('creates UUIDs on HTTP origins where randomUUID is unavailable', () => {
  const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  assert.ok(originalCrypto);
  const cryptoSource = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { getRandomValues: cryptoSource.getRandomValues.bind(cryptoSource) },
  });
  try {
    const first = createId();
    assert.match(
      first,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    assert.notEqual(first, createId());
  } finally {
    Object.defineProperty(globalThis, 'crypto', originalCrypto);
  }
});

test('preserves legacy checklist completion and supplies defaults for new fields', () => {
  const [program] = validatePrograms([{
    id: 'legacy',
    name: 'Legacy program',
    category: 'General',
    date: '2026-11-20',
    location: '',
    notes: '',
    items: [
      { id: '1', name: 'Pen', qty: 2, done: true, kind: 'mandatory' },
      { id: '2', name: 'Notebook', qty: 1, done: false, kind: 'custom' },
    ],
  }]);
  assert.equal(program.status, 'In Progress');
  assert.equal(program.endDate, '');
  assert.equal(program.budget, null);
  assert.deepEqual(program.items.map(({ category, progress }) => [category, progress]), [
    ['Program Preparation', 100],
    ['Program Preparation', 0],
  ]);
});

test('derives status from checklist progress as items are completed, reopened, or removed', () => {
  const statuses = [
    [],
    [0, 0],
    [25, 0],
    [100, 0],
    [100, 100],
    [100, 0],
    [0],
    [],
  ].map((progress) => getProgramStatus(progress.map((value) => ({ progress: value }))));

  assert.deepEqual(statuses, [
    'Not Started',
    'Not Started',
    'In Progress',
    'In Progress',
    'Completed',
    'In Progress',
    'Not Started',
    'Not Started',
  ]);
});

test('loads items with an optional quantity and recalculates a stale program status', () => {
  const program = initialPrograms[0];
  const item = program.items[0];
  const [saved] = validatePrograms([{
    ...program,
    status: 'Completed',
    items: [{ ...item, qty: null }, { ...item, id: 'new', qty: undefined, progress: 0 }],
  }]);

  assert.equal(saved.status, 'In Progress');
  assert.deepEqual(saved.items.map(({ qty }) => qty), [null, null]);
});

test('calculates category progress independently and reserves 100% for completion', () => {
  const program = structuredClone(initialPrograms[0]);
  program.items[0].category = 'Logistics Box';
  program.items[0].progress = 75;
  program.items[1].category = 'Logistics Box';
  program.items[1].progress = 25;
  assert.equal(getPreparationPercentage(program, 'Logistics Box'), 50);
  assert.equal(getPreparationPercentage(program, 'Program Preparation'), 17);

  const almostReady = structuredClone(initialPrograms[2]);
  almostReady.items[0].progress = 99;
  assert.equal(getPreparationPercentage(almostReady, 'Program Preparation'), 99);
  assert.equal(getPreparationPercentage(almostReady, 'Logistics Box'), 0);
});

test('filters property history by inclusive event dates', () => {
  assert.equal(matchesEventDates({ date: '2026-11-20', endDate: '' }, '2026-11-20', '2026-11-20'), true);
  assert.equal(matchesEventDates({ date: '2026-11-19', endDate: '' }, '2026-11-20', ''), false);
  assert.equal(matchesEventDates({ date: '2026-11-21', endDate: '' }, '', '2026-11-20'), false);
  assert.equal(matchesEventDates({ date: '', endDate: '' }, '2026-11-20', ''), false);
  assert.equal(matchesEventDates({ date: '', endDate: '' }, '', ''), true);
});

test('matches any overlap with a multi-day event and formats both dates', () => {
  const event = { date: '2026-11-20', endDate: '2026-11-24' };
  assert.equal(matchesEventDates(event, '2026-11-22', '2026-11-22'), true);
  assert.equal(matchesEventDates(event, '2026-11-24', ''), true);
  assert.equal(matchesEventDates(event, '', '2026-11-19'), false);
  assert.equal(matchesEventDates(event, '2026-11-25', ''), false);
  assert.equal(matchesEventDates(event, '2026-11-23', '2026-11-21'), false);
  assert.equal(formatEventDates(event), '20 Nov 2026 – 24 Nov 2026');
  assert.equal(formatEventDates({ ...event, endDate: '' }), '20 Nov 2026');
});

test('loads old program formats and categories into separate fields', () => {
  const program = initialPrograms[0];
  const [online, inhouse, publik] = validatePrograms([
    { ...program, category: 'Online', format: undefined },
    { ...program, id: 'inhouse', category: 'Inhouse', format: undefined },
    { ...program, id: 'publik', category: 'Publik', format: 'Onsite' },
  ]);
  assert.deepEqual(
    [online, inhouse, publik].map(({ format, category }) => [format, category]),
    [['Online', ''], ['', 'Inhouse'], ['Onsite', 'Publik']],
  );
});
