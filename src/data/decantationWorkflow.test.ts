import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDeliveryQuantities,
  isDuplicateInvoice,
  validateStage1DeliveryDetails,
  validateStage2StockMeasurement,
  validateStage3Verification,
  verifyDecantationAuthorization,
  canResolveMismatch,
} from './decantationWorkflow';
import { DEFAULT_THRESHOLDS, getInitialDecantations } from './fuelmasterEngine';
import type { AuthenticatedUser } from '../types/fuelmaster';

const roUser: AuthenticatedUser = {
  id: 'E010',
  userId: 'RO-001',
  name: 'Mahesh Patil',
  email: 'mahesh.patil@fuelmaster.in',
  role: 'Site In-charge',
  department: 'Site Operations',
  assignedSite: 'STN-001',
};

const rmUser: AuthenticatedUser = {
  id: 'E002',
  userId: 'RM-001',
  name: 'Sunita Deshpande',
  email: 'sunita.deshpande@fuelmaster.in',
  role: 'Regional Manager',
  department: 'Regional Management',
};

test('quantity verification accounts for concurrent dispensing during unloading', () => {
  // Tank opened at 10,000 L, closed at 17,850 L, with 150 L dispensed during unloading -> 8,000 L actual receipt
  const res = computeDeliveryQuantities({
    declaredQty: 8000,
    openingStock: 10000,
    closingStock: 17850,
    dispensedDuringDelivery: 150,
    tankCapacity: 32000,
    tolerancePct: 1,
  });
  assert.equal(res.netTankGain, 7850);
  assert.equal(res.adjustedTankReceipt, 8000);
  assert.equal(res.measuredReceivedQty, 8000);
  assert.equal(res.expectedClosingStock, 17850);
  assert.equal(res.varianceL, 0);
  assert.equal(res.variancePct, 0);
  assert.equal(res.isMismatch, false);

  // Shortage of 180 L on 8,000 L (-2.25%) flags mismatch
  const mis = computeDeliveryQuantities({
    declaredQty: 8000,
    openingStock: 10000,
    closingStock: 17670,
    dispensedDuringDelivery: 150,
    tankCapacity: 32000,
    tolerancePct: 1,
  });
  assert.equal(mis.measuredReceivedQty, 7820);
  assert.equal(mis.varianceL, -180);
  assert.equal(mis.variancePct, -2.25);
  assert.equal(mis.isMismatch, true);
});

test('duplicate invoice and tank capacity validations catch invalid entries', () => {
  const existing = getInitialDecantations();
  const sampleInv = existing[0].inv;

  assert.equal(isDuplicateInvoice(sampleInv, existing), true);
  assert.equal(isDuplicateInvoice(sampleInv, existing, existing[0].id), false);
  assert.equal(isDuplicateInvoice('INV-999991', existing), false);

  const stage1Errors = validateStage1DeliveryDetails({
    site: 'STN-001',
    tankId: 'T1',
    invoiceNo: sampleInv,
    vehicleNo: 'INVALID',
    transporter: 'Bharat Tankers',
    declaredQty: '95000', // exceeds T1 32,000 L capacity
    existingRecords: existing,
  });
  assert.ok(stage1Errors.invoiceNo, 'duplicate invoice must be flagged');
  assert.ok(stage1Errors.vehicleNo, 'invalid vehicle number must be flagged');
  assert.ok(stage1Errors.declaredQty, 'tank over-capacity must be flagged');

  const stage2Errors = validateStage2StockMeasurement({
    openingStock: '25000',
    closingStock: '35000', // exceeds 32,000 L
    dispensedDuringDelivery: '0',
    measuredReceivedQty: '10000',
    useDirectAtgDelivery: false,
    tankCapacity: 32000,
    fuel: 'petrol',
    density: '743.2',
    temp: '28.0',
  });
  assert.ok(stage2Errors.closingStock, 'closing stock over capacity must be flagged');

  const stage3Errors = validateStage3Verification({
    isMismatch: true,
    discrepancyReason: 'short',
  });
  assert.ok(stage3Errors.discrepancyReason, 'mismatch requires discrepancy reason');
});

test('OTP authorization never exposes OTP in errors or audit records and never silently approves mismatches', () => {
  const existing = getInitialDecantations();
  const stn1Rec = existing.find((d) => d.site === 'STN-001')!;

  // Wrong OTP must NOT leak expected OTP
  const wrong = verifyDecantationAuthorization({
    record: stn1Rec,
    otpInput: stn1Rec.otp === '111111' ? '222222' : '111111',
    user: roUser,
    role: 'Site In-charge',
    tolerancePct: DEFAULT_THRESHOLDS.reconTolerance,
  });
  assert.equal(wrong.ok, false);
  if (!wrong.ok) {
    assert.equal(wrong.error.includes(stn1Rec.otp), false, 'error message must never contain OTP');
  }

  // Wrong site permission blocked for Site In-charge
  const otherSiteRec = existing.find((d) => d.site === 'STN-002')!;
  const forbidden = verifyDecantationAuthorization({
    record: otherSiteRec,
    otpInput: otherSiteRec.otp,
    user: roUser,
    role: 'Site In-charge',
    tolerancePct: DEFAULT_THRESHOLDS.reconTolerance,
  });
  assert.equal(forbidden.ok, false);

  // Mismatched delivery with valid OTP must NEVER silently become closed; must route to 'mis'
  const mismatchRecord = {
    ...stn1Rec,
    ch: [{ f: 'petrol' as const, tank: 'T1', inv: 10000, recv: 9750, dens: 743.2, temp: 28 }],
  };
  const noReason = verifyDecantationAuthorization({
    record: mismatchRecord,
    otpInput: mismatchRecord.otp,
    user: roUser,
    role: 'Site In-charge',
    tolerancePct: 1,
    discrepancyReason: '',
  });
  assert.equal(noReason.ok, false, 'mismatch without reason must be blocked');

  const withReason = verifyDecantationAuthorization({
    record: mismatchRecord,
    otpInput: mismatchRecord.otp,
    user: roUser,
    role: 'Site In-charge',
    tolerancePct: 1,
    discrepancyReason: 'Observed 250 L dip shortage after settling; seal intact.',
  });
  assert.equal(withReason.ok, true);
  if (withReason.ok) {
    assert.equal(withReason.nextStatus, 'mis', 'mismatched delivery must never silently approve as closed');
    assert.equal(withReason.auditEntry.detail.includes(mismatchRecord.otp), false, 'audit log must never contain OTP');
  }

  // Only Regional Manager can resolve variance mismatches
  assert.equal(canResolveMismatch('Site In-charge').allowed, false);
  assert.equal(canResolveMismatch('Regional Manager').allowed, true);
  assert.equal(rmUser.role, 'Regional Manager');
});
