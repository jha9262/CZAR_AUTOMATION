import test from 'node:test';
import assert from 'node:assert/strict';
import {
  paginateTableRows,
  resolveColumnStyle,
  sortTableRows,
  togglePageSelection,
  toggleRowSelection,
  toggleSortState,
} from './dataTableUtils';

test('resolveColumnStyle applies semantic width presets and respects explicit overrides', () => {
  assert.deepEqual(resolveColumnStyle({ preset: 'id' }), { minWidth: '104px' });
  assert.deepEqual(resolveColumnStyle({ preset: 'actions' }), {
    width: '116px',
    minWidth: '104px',
  });
  assert.deepEqual(resolveColumnStyle({ preset: 'name', width: 220, minWidth: 180 }), {
    width: '220px',
    minWidth: '180px',
  });
});

test('sortTableRows handles numbers, strings, and keeps null values last in both directions', () => {
  const rows = [
    { id: 'DEC-2', qty: 8000, variance: null as number | null },
    { id: 'DEC-10', qty: 12000, variance: -40 },
    { id: 'DEC-1', qty: 6000, variance: 15 },
  ];

  const ascVar = sortTableRows(rows, { key: 'variance', direction: 'asc' }, (r) => r.variance);
  assert.deepEqual(
    ascVar.map((r) => r.id),
    ['DEC-10', 'DEC-1', 'DEC-2']
  );

  const descVar = sortTableRows(rows, { key: 'variance', direction: 'desc' }, (r) => r.variance);
  assert.deepEqual(
    descVar.map((r) => r.id),
    ['DEC-1', 'DEC-10', 'DEC-2']
  );

  const naturalId = sortTableRows(rows, { key: 'id', direction: 'asc' }, (r) => r.id);
  assert.deepEqual(
    naturalId.map((r) => r.id),
    ['DEC-1', 'DEC-2', 'DEC-10']
  );
});

test('toggleSortState cycles asc -> desc -> null cleanly', () => {
  const s1 = toggleSortState(null, 'sales', 'desc');
  assert.deepEqual(s1, { key: 'sales', direction: 'desc' });
  const s2 = toggleSortState(s1, 'sales', 'desc');
  assert.deepEqual(s2, { key: 'sales', direction: 'asc' });
  const s3 = toggleSortState(s2, 'sales', 'desc');
  assert.equal(s3, null);
});

test('paginateTableRows clamps out-of-range page and selection helpers update sets deterministically', () => {
  const rows = [1, 2, 3, 4, 5];
  const res = paginateTableRows(rows, 99, 2);
  assert.equal(res.page, 3);
  assert.equal(res.totalPages, 3);
  assert.deepEqual(res.items, [5]);
  assert.equal(res.from, 5);
  assert.equal(res.to, 5);

  const sel1 = toggleRowSelection(['a'], 'b');
  assert.deepEqual(sel1, ['a', 'b']);
  const sel2 = togglePageSelection(sel1, ['b', 'c'], true);
  assert.deepEqual(sel2, ['a', 'b', 'c']);
  const sel3 = togglePageSelection(sel2, ['b', 'c'], false);
  assert.deepEqual(sel3, ['a']);
});
