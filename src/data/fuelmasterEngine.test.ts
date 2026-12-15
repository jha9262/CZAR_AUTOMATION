import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_STATIONS,
  DEFAULT_THRESHOLDS,
  DEMO_AUTH_PASSWORD,
  END_DATE,
  STATION_CODES,
  aggregateStations,
  authenticateFuelMasterAccount,
  buildCsvContent,
  buildOperationalAttentionItems,
  formatDayMonth,
  formatINRCompact,
  formatMobile,
  formatVehicle,
  getInitialDecantations,
  getLiveNozzles,
  getNozzleActions,
  getPresetRange,
  getReconciliationRows,
  getReconciliationStatus,
  getTankAtgReading,
  isDecantationMismatch,
  validateMobile,
  validateVehicle,
} from './fuelmasterEngine';
import type { PeriodState } from '../types/fuelmaster';

const defaultPeriod: PeriodState = {
  preset: '7d',
  shift: 'All shifts',
  start: getPresetRange('7d')[0],
  end: getPresetRange('7d')[1],
};

test('generates all 25 stations with STN-001..STN-025 and valid tank capacities', () => {
  assert.equal(STATION_CODES.length, 25);
  assert.equal(BASE_STATIONS['STN-001'].tanks.length, 4);
  assert.equal(BASE_STATIONS['STN-002'].du[0], 12);
  assert.equal(BASE_STATIONS['STN-002'].nozzles[0], 24);
  for (const code of STATION_CODES) {
    const s = BASE_STATIONS[code];
    assert.ok(s.volume > 0);
    assert.ok(s.sales > 0);
    assert.ok(s.tanks.length >= 2);
  }
});

test('Indian currency compact formatting uses lakh and Cr correctly', () => {
  assert.equal(formatINRCompact(95000), '₹95,000');
  assert.equal(formatINRCompact(5223020), '₹52.23 lakh');
  assert.equal(formatINRCompact(12500000), '₹1.25 Cr');
});

test('mobile and vehicle number validation enforces Indian formats', () => {
  assert.equal(validateMobile('9820145678').value, '9820145678');
  assert.equal(validateMobile('+91 98201-45678').value, '9820145678');
  assert.equal(validateMobile('1234567890').value, null);
  assert.ok(validateMobile('1234567890').error);
  assert.equal(formatMobile('9820145678'), '98201 45678');

  assert.equal(validateVehicle('MH12AB1234').value, 'MH12AB1234');
  assert.equal(validateVehicle('22bh1234aa').value, '22BH1234AA');
  assert.equal(validateVehicle('INVALID99').value, null);
  assert.equal(formatVehicle('MH12AB1234'), 'MH 12 AB 1234');
});

test('nozzle state machine enforces authorise, stop, lock, and unlock rules', () => {
  const nozzles = getLiveNozzles('STN-001');
  const dispensing = nozzles.find((n) => n.st === 'Dispensing')!;
  const waiting = nozzles.find((n) => n.st === 'Waiting')!;
  const locked = nozzles.find((n) => n.st === 'Locked')!;
  const offline = nozzles.find((n) => n.st === 'Offline')!;

  const waitActs = Object.fromEntries(getNozzleActions(waiting).map((a) => [a.key, a.eligible]));
  assert.equal(waitActs.auth, true);
  assert.equal(waitActs.stop, true);
  assert.equal(waitActs.lock, true);

  const dispActs = Object.fromEntries(getNozzleActions(dispensing).map((a) => [a.key, a.eligible]));
  assert.equal(dispActs.auth, false);
  assert.equal(dispActs.stop, true);
  assert.equal(dispActs.lock, false);

  const lockActs = Object.fromEntries(getNozzleActions(locked).map((a) => [a.key, a.eligible]));
  assert.equal(lockActs.unlock, true);
  assert.equal(lockActs.auth, false);

  const offActs = getNozzleActions(offline);
  assert.ok(offActs.every((a) => !a.eligible));
});

test('reconciliation book closing formula and product subtotals are exact', () => {
  const rows = getReconciliationRows(['STN-001'], 'daily', defaultPeriod);
  const tankRows = rows.filter((r) => !r.isSubtotal);
  assert.ok(tankRows.length > 0);
  for (const r of tankRows) {
    assert.equal(r.sales, Math.max(1, r.disp - r.ptest - r.su));
    assert.equal(r.book, r.open + r.recv - r.disp + r.ptest);
    assert.equal(r.variance, r.atg - r.book);
  }
  const petrolSubtotals = rows.filter((r) => r.isSubtotal && r.fuel === 'petrol');
  assert.ok(petrolSubtotals.length > 0, 'STN-001 has 2 petrol tanks so subtotals must appear');
});

test('decantation mismatch detection flags variance > 1%', () => {
  const decs = getInitialDecantations();
  assert.ok(decs.length >= 25);
  assert.equal(
    isDecantationMismatch([{ f: 'petrol', tank: 'T1', inv: 10000, recv: 9850, dens: 742, temp: 28 }], 1),
    true
  );
  assert.equal(
    isDecantationMismatch([{ f: 'petrol', tank: 'T1', inv: 10000, recv: 9950, dens: 742, temp: 28 }], 1),
    false
  );
});

test('period aggregation sums sales and litres across selected branches', () => {
  const agg = aggregateStations(['STN-001', 'STN-002'], defaultPeriod);
  assert.equal(agg.volume, BASE_STATIONS['STN-001'].volume + BASE_STATIONS['STN-002'].volume);
  assert.ok(agg.sales > 0);
  const csv = buildCsvContent(['A', 'B'], [['hello, world', 42]]);
  assert.equal(csv, 'A,B\n"hello, world",42');
  assert.equal(DEFAULT_THRESHOLDS.reorder, 40);
});

test('authentication API resolves Regional Management and Site Operations roles automatically', () => {
  const rm = authenticateFuelMasterAccount('RM-001', DEMO_AUTH_PASSWORD);
  assert.equal(rm.ok, true);
  if (rm.ok) {
    assert.equal(rm.user.role, 'Regional Manager');
    assert.equal(rm.user.department, 'Regional Management');
    assert.equal(rm.user.assignedSite, undefined);
  }

  const ro1 = authenticateFuelMasterAccount('RO-001', DEMO_AUTH_PASSWORD);
  assert.equal(ro1.ok, true);
  if (ro1.ok) {
    assert.equal(ro1.user.role, 'Site In-charge');
    assert.equal(ro1.user.department, 'Site Operations');
    assert.equal(ro1.user.assignedSite, 'STN-001');
  }

  const ro2 = authenticateFuelMasterAccount('ro-002', DEMO_AUTH_PASSWORD);
  assert.equal(ro2.ok, true);
  if (ro2.ok) {
    assert.equal(ro2.user.role, 'Site In-charge');
    assert.equal(ro2.user.assignedSite, 'STN-002');
  }

  const badPw = authenticateFuelMasterAccount('RM-001', 'wrongpassword');
  assert.equal(badPw.ok, false);

  const op = authenticateFuelMasterAccount('E100', DEMO_AUTH_PASSWORD);
  assert.equal(op.ok, false);
});

test('reconciliation status classifier distinguishes within tolerance, mismatch, pending reading, and not reconciled', () => {
  const sampleRow = getReconciliationRows(['STN-001'], 'daily', defaultPeriod).find(
    (r) => !r.isSubtotal
  )!;
  assert.equal(
    getReconciliationStatus({ ...sampleRow, variancePct: 0.4 }, 1),
    'within_tolerance'
  );
  assert.equal(
    getReconciliationStatus({ ...sampleRow, variancePct: -1.45 }, 1),
    'mismatch'
  );
  assert.equal(
    getReconciliationStatus({ ...sampleRow, variancePct: 0.1 }, 1, { atgOffline: true }),
    'pending_reading'
  );
  assert.equal(
    getReconciliationStatus(
      { ...sampleRow, bucket: formatDayMonth(END_DATE), variancePct: 0.2 },
      1,
      { shift: 'Evening' }
    ),
    'not_reconciled'
  );
});

test('operational attention reports only active problems and maps to filtered routes', () => {
  const decs = getInitialDecantations();
  const items = buildOperationalAttentionItems(['STN-001'], defaultPeriod, decs, DEFAULT_THRESHOLDS);
  assert.ok(items.length >= 1, 'STN-001 should surface genuine active operational issues');
  const ids = new Set(items.map((i) => i.id));
  assert.equal(ids.size, items.length, 'must never produce duplicate category alerts');
  for (const item of items) {
    assert.ok(item.count > 0);
    if (item.id === 'decantation') {
      assert.equal(item.targetPage, 'decantation');
      assert.ok(item.decantationFilter);
    }
    if (item.id === 'reconciliation') {
      assert.equal(item.targetPage, 'reconciliation');
      assert.ok(item.reconciliationStatusFilter);
    }
    if (item.id === 'equipment') {
      assert.equal(item.targetPage, 'dispensers');
      assert.ok(item.dispTab === 'devices' || item.dispTab === 'details');
    }
  }

  // Empty branch scope produces zero alerts
  const emptyItems = buildOperationalAttentionItems([], defaultPeriod, decs, DEFAULT_THRESHOLDS);
  assert.equal(emptyItems.length, 0);
});

test('live tank ATG readings remain independent of sales date filters', () => {
  const t1 = BASE_STATIONS['STN-001'].tanks[0];
  const reading = getTankAtgReading('STN-001', t1.id);
  assert.equal(reading.deviceId, `ATG-${t1.id}`);
  assert.ok(reading.lastReading.length > 0);
  assert.ok(reading.probeTempC > 20 && reading.probeTempC < 45);
});

