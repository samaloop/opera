export const propertyCategories = ['Logistics Box', 'Program Preparation'] as const;
export const programFormats = ['Online', 'Onsite'] as const;
export const programCategories = ['Inhouse', 'Publik'] as const;
export const programStatuses = ['Not Started', 'In Progress', 'Completed'] as const;

export type PropertyCategory = (typeof propertyCategories)[number];
export type ProgramFormat = (typeof programFormats)[number];
export type ProgramStatus = (typeof programStatuses)[number];

export interface ProgramProperty {
  id: string;
  name: string;
  qty: number | null;
  kind: 'mandatory' | 'custom';
  category: PropertyCategory;
  progress: number;
  done: boolean;
}

export interface Program {
  id: string;
  name: string;
  category: string;
  format: ProgramFormat | '';
  date: string;
  endDate: string;
  location: string;
  notes: string;
  status: ProgramStatus;
  budget: number | null;
  items: ProgramProperty[];
}

export function isPropertyCategory(value: unknown): value is PropertyCategory {
  return propertyCategories.some((category) => category === value);
}

export function getProgramStatus(items: readonly Pick<ProgramProperty, 'progress'>[]): ProgramStatus {
  if (!items.some((item) => item.progress > 0)) return 'Not Started';
  if (items.every((item) => item.progress === 100)) return 'Completed';
  return 'In Progress';
}

export function isBudget(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatBudget(budget: Program['budget'] | bigint) {
  return budget === null ? 'Budget not set' : rupiah.format(budget);
}

export function getTotalBudget(programs: readonly Pick<Program, 'budget'>[]) {
  return programs.reduce(
    (total, { budget }) => isBudget(budget) ? total + BigInt(budget) : total,
    BigInt(0),
  );
}

export function matchesEventDates(
  { date, endDate }: Pick<Program, 'date' | 'endDate'>,
  from: string,
  to: string,
) {
  if (!from && !to) return true;
  if (!date || (from && to && from > to)) return false;
  return (!from || (endDate || date) >= from) && (!to || date <= to);
}

const eventDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatEventDates({ date, endDate }: Pick<Program, 'date' | 'endDate'>) {
  if (!date) return 'Date not set';
  const startDate = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(startDate.getTime())) return 'Date not set';
  const start = eventDateFormatter.format(startDate);
  if (!endDate || date === endDate) return start;
  return `${start} – ${eventDateFormatter.format(new Date(endDate + 'T00:00:00Z'))}`;
}

export function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  // randomUUID is unavailable when opening the app over plain HTTP on a LAN.
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const createChecklistItems = (names: string[], checked: number[] = []): ProgramProperty[] =>
  names.map((name, i) => ({
    id: String(i),
    name,
    qty: 1,
    done: checked.includes(i),
    progress: checked.includes(i) ? 100 : 0,
    category: 'Program Preparation',
    kind: i < 6 ? 'mandatory' : 'custom',
  }));

export const initialPrograms: Program[] = [
  {
    id: 'lac',
    name: 'LAC Program',
    category: 'Learning & development',
    format: '',
    endDate: '',
    date: '2026-11-20',
    location: 'Training room A',
    notes: 'Everything we need for a great learning experience.',
    status: 'In Progress',
    budget: null,
    items: createChecklistItems(
      [
        'Name tag',
        'Pen',
        'Marker pen',
        'Notebook',
        'Paper',
        'Module',
        'Welcome banner',
        'Certificate',
      ],
      [0, 1, 3],
    ),
  },
  {
    id: 'onboard',
    name: 'Team Onboarding',
    category: 'People & culture',
    format: '',
    endDate: '',
    date: '2026-11-24',
    location: 'Main office',
    notes: 'A warm welcome for our new team members.',
    status: 'In Progress',
    budget: null,
    items: createChecklistItems(
      [
        'Name tag',
        'Pen',
        'Welcome kit',
        'Notebook',
        'Agenda',
        'Employee handbook',
      ],
      [0],
    ),
  },
  {
    id: 'workshop',
    name: 'Leadership Workshop',
    category: 'Learning & development',
    format: '',
    endDate: '',
    date: '2026-11-28',
    location: 'Meeting room B',
    notes: 'Prepare the space for new ideas.',
    status: 'Completed',
    budget: null,
    items: createChecklistItems(
      ['Name tag', 'Pen', 'Marker pen', 'Notebook', 'Paper', 'Module'],
      [0, 1, 2, 3, 4, 5],
    ),
  },
];
export function getPreparationPercentage(
  program: Pick<Program, 'items'>,
  category?: PropertyCategory,
) {
  const items = category
    ? program.items.filter((item) => item.category === category)
    : program.items;
  if (!items.length) return 0;
  const sum = items.reduce((total, item) => total + item.progress, 0);
  // Reserve 100% for a fully prepared checklist.
  return sum === items.length * 100
    ? 100
    : Math.min(99, Math.round(sum / items.length));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// Normalize legacy payloads when loading. The next save persists the new fields.
export function validatePrograms(value: unknown): Program[] {
  if (!Array.isArray(value)) throw new Error('Saved programs must be a list.');
  const programIds = new Set<string>();
  return value.map((program: unknown) => {
    if (
      !isRecord(program) ||
      typeof program.id !== 'string' ||
      !program.id ||
      programIds.has(program.id) ||
      typeof program.name !== 'string' ||
      typeof program.category !== 'string' ||
      typeof program.date !== 'string' ||
      typeof program.location !== 'string' ||
      typeof program.notes !== 'string' ||
      !Array.isArray(program.items)
    ) {
      throw new Error('Saved program details are invalid.');
    }
    const savedCategory = program.category;
    const legacyFormat = programFormats.find((format) => format === savedCategory);
    const format = program.format ?? legacyFormat ?? '';
    if (format !== '' && format !== 'Online' && format !== 'Onsite') {
      throw new Error('Saved program format is invalid.');
    }
    const endDate = program.endDate ?? '';
    if (typeof endDate !== 'string' ||
      (endDate && (!program.date || endDate < program.date || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
        !Number.isFinite(Date.parse(endDate + 'T00:00:00Z'))))) {
      throw new Error('Saved event date range is invalid.');
    }
    const budget = program.budget ?? null;
    if (budget !== null && !isBudget(budget)) {
      throw new Error('Saved program budget is invalid.');
    }
    programIds.add(program.id);
    const itemIds = new Set<string>();
    const items = program.items.map((item: unknown): ProgramProperty => {
      if (
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        !item.id ||
        itemIds.has(item.id) ||
        typeof item.name !== 'string' ||
        typeof item.done !== 'boolean' ||
        (item.qty != null &&
          (typeof item.qty !== 'number' || !Number.isInteger(item.qty) || item.qty < 1)) ||
        (item.kind !== 'mandatory' && item.kind !== 'custom')
      ) {
        throw new Error('Saved checklist items are invalid.');
      }
      const category = item.category ?? 'Program Preparation';
      const progress = item.progress ?? (item.done ? 100 : 0);
      if (
        !isPropertyCategory(category) ||
        typeof progress !== 'number' ||
        !Number.isInteger(progress) ||
        progress < 0 ||
        progress > 100
      ) {
        throw new Error('Saved property category or progress is invalid.');
      }
      itemIds.add(item.id);
      return {
        ...item,
        id: item.id,
        name: item.name,
        qty: item.qty ?? null,
        kind: item.kind,
        category,
        progress,
        done: progress === 100,
      };
    });
    return {
      ...program,
      id: program.id,
      name: program.name,
      category: legacyFormat ? '' : savedCategory,
      format,
      date: program.date,
      endDate,
      location: program.location,
      notes: program.notes,
      status: getProgramStatus(items),
      budget,
      items,
    };
  });
}
