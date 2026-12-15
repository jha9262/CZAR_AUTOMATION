export type DataTableSortDirection = 'asc' | 'desc';

export interface DataTableSortState {
  key: string;
  direction: DataTableSortDirection;
}

export type ColumnWidthPreset =
  | 'checkbox'
  | 'index'
  | 'id'
  | 'date'
  | 'name'
  | 'quantity'
  | 'status'
  | 'actions'
  | 'compact'
  | 'wide';

export interface ColumnSizingSpec {
  preset?: ColumnWidthPreset;
  width?: number | string;
  minWidth?: number | string;
  maxWidth?: number | string;
}

const PRESET_SPECS: Record<
  ColumnWidthPreset,
  { width?: number | string; minWidth?: number | string; maxWidth?: number | string }
> = {
  checkbox: { width: 42, minWidth: 42 },
  index: { width: 44, minWidth: 44 },
  id: { minWidth: 104 },
  date: { minWidth: 120 },
  name: { minWidth: 160 },
  quantity: { minWidth: 100 },
  status: { minWidth: 112 },
  actions: { width: 116, minWidth: 104 },
  compact: { minWidth: 84 },
  wide: { minWidth: 200 },
};

function toCssSize(v?: number | string): string | undefined {
  if (v == null) return undefined;
  return typeof v === 'number' ? `${v}px` : v;
}

export function resolveColumnStyle(spec: ColumnSizingSpec): {
  width?: string;
  minWidth?: string;
  maxWidth?: string;
} {
  const base = spec.preset ? PRESET_SPECS[spec.preset] : {};
  const width = toCssSize(spec.width ?? base.width);
  const minWidth = toCssSize(spec.minWidth ?? base.minWidth);
  const maxWidth = toCssSize(spec.maxWidth ?? base.maxWidth);
  const style: { width?: string; minWidth?: string; maxWidth?: string } = {};
  if (width) style.width = width;
  if (minWidth) style.minWidth = minWidth;
  if (maxWidth) style.maxWidth = maxWidth;
  return style;
}

export function toggleSortState(
  current: DataTableSortState | null,
  key: string,
  defaultDirection: DataTableSortDirection = 'asc'
): DataTableSortState | null {
  if (!current || current.key !== key) {
    return { key, direction: defaultDirection };
  }
  if (current.direction === defaultDirection) {
    return { key, direction: defaultDirection === 'asc' ? 'desc' : 'asc' };
  }
  return null;
}

export type SortablePrimitive = string | number | boolean | Date | null | undefined;

export function compareSortValues(
  a: SortablePrimitive,
  b: SortablePrimitive,
  direction: DataTableSortDirection
): number {
  const aEmpty = a == null || a === '';
  const bEmpty = b == null || b === '';
  if (aEmpty && bEmpty) return 0;
  // Always keep null/empty values at the bottom regardless of sort direction
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  let cmp = 0;
  if (typeof a === 'number' && typeof b === 'number') {
    cmp = a - b;
  } else if (a instanceof Date && b instanceof Date) {
    cmp = a.getTime() - b.getTime();
  } else if (typeof a === 'boolean' && typeof b === 'boolean') {
    cmp = Number(a) - Number(b);
  } else {
    cmp = String(a).localeCompare(String(b), 'en-IN', { numeric: true, sensitivity: 'base' });
  }

  return direction === 'asc' ? cmp : -cmp;
}

export function sortTableRows<T>(
  rows: readonly T[],
  sortState: DataTableSortState | null,
  getSortValue: (row: T, key: string) => SortablePrimitive
): T[] {
  if (!sortState) return [...rows];
  return [...rows].sort((a, b) =>
    compareSortValues(getSortValue(a, sortState.key), getSortValue(b, sortState.key), sortState.direction)
  );
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  from: number;
  to: number;
}

export function paginateTableRows<T>(
  rows: readonly T[],
  page: number,
  perPage: number
): PaginatedResult<T> {
  const safePerPage = Math.max(1, Math.floor(perPage));
  const totalPages = Math.max(1, Math.ceil(rows.length / safePerPage));
  const clampedPage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const start = (clampedPage - 1) * safePerPage;
  const items = rows.slice(start, start + safePerPage);
  return {
    items,
    page: clampedPage,
    totalPages,
    from: rows.length === 0 ? 0 : start + 1,
    to: Math.min(start + safePerPage, rows.length),
  };
}

export function toggleRowSelection(selectedKeys: readonly string[], key: string): string[] {
  return selectedKeys.includes(key)
    ? selectedKeys.filter((k) => k !== key)
    : [...selectedKeys, key];
}

export function togglePageSelection(
  selectedKeys: readonly string[],
  pageKeys: readonly string[],
  checked: boolean
): string[] {
  if (checked) {
    return Array.from(new Set([...selectedKeys, ...pageKeys]));
  }
  const pageSet = new Set(pageKeys);
  return selectedKeys.filter((k) => !pageSet.has(k));
}
