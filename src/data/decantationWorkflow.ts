import type {
  AuthenticatedUser,
  DecantationRecord,
  FuelKey,
  UserRole,
} from '../types/fuelmaster';
import {
  BASE_STATIONS,
  validateVehicle,
} from './fuelmasterEngine';

export type ReadingSource = 'ATG' | 'Manual';

export interface StockReadingRecord {
  value: number;
  source: ReadingSource;
  capturedAt: string;
  capturedBy: string;
}

export interface DecantationDocument {
  id: string;
  name: string;
  category: 'Invoice' | 'Delivery Challan' | 'ATG Dip Slip' | 'Variance Evidence';
  sizeLabel: string;
  uploadedAt: string;
  uploadedBy: string;
}

export type InvestigationStatus =
  | 'Pending Review'
  | 'Under Investigation'
  | 'Approved with Variance'
  | 'Claim Raised';

export interface InvestigationResolutionEntry {
  id: string;
  status: InvestigationStatus;
  note: string;
  actor: string;
  role: UserRole;
  timestamp: string;
}

export interface VarianceInvestigation {
  reason: string;
  status: InvestigationStatus;
  reviewerName: string | null;
  reviewerRole: UserRole | null;
  reviewedAt: string | null;
  resolutionHistory: InvestigationResolutionEntry[];
}

export interface DecantationAuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  detail: string;
}

export interface DecantationSupplement {
  openingReading?: StockReadingRecord;
  closingReading?: StockReadingRecord;
  dispensedDuringDelivery?: number;
  readingMethodNote?: string;
  documents: DecantationDocument[];
  investigation?: VarianceInvestigation;
  auditTrail: DecantationAuditEvent[];
  authorizedBy?: string;
  authorizedAt?: string;
}

export interface DecantationDraft {
  draftId: string;
  savedAt: string;
  savedBy: string;
  stage: 1 | 2 | 3 | 4;
  site: string;
  tankId: string;
  invoiceNo: string;
  vehicleNo: string;
  transporter: string;
  declaredQty: string;
  openingStock: string;
  openingSource: ReadingSource;
  openingCapturedAt: string;
  closingStock: string;
  closingSource: ReadingSource;
  closingCapturedAt: string;
  dispensedDuringDelivery: string;
  measuredReceivedQty: string;
  useDirectAtgDelivery: boolean;
  density: string;
  temp: string;
  delayRemarks: string;
  discrepancyReason: string;
  documents: DecantationDocument[];
  createdRecordId: string | null;
}

export interface QuantityVerificationResult {
  declaredQty: number;
  openingStock: number;
  closingStock: number;
  dispensedDuringDelivery: number;
  netTankGain: number;
  adjustedTankReceipt: number;
  measuredReceivedQty: number;
  expectedClosingStock: number;
  expectedQuantity: number;
  varianceL: number;
  variancePct: number;
  isMismatch: boolean;
  tankCapacity: number;
  availableUllage: number;
  closingFillPct: number;
  exceedsCapacity: boolean;
}

/**
 * Computes delivery quantities using FuelMaster's variance rules without assuming
 * measured receipt is always simply closing - opening (accounts for concurrent dispensing
 * during unloading and direct ATG delivery readings).
 */
export function computeDeliveryQuantities(params: {
  declaredQty: number;
  openingStock: number;
  closingStock: number;
  dispensedDuringDelivery: number;
  directMeasuredQty?: number | null;
  tankCapacity: number;
  tolerancePct: number;
}): QuantityVerificationResult {
  const declaredQty = Math.max(0, Math.round(params.declaredQty || 0));
  const openingStock = Math.max(0, Math.round(params.openingStock || 0));
  const closingStock = Math.max(0, Math.round(params.closingStock || 0));
  const dispensedDuringDelivery = Math.max(0, Math.round(params.dispensedDuringDelivery || 0));
  const tankCapacity = Math.max(1, Math.round(params.tankCapacity || 1));

  const netTankGain = closingStock - openingStock;
  const adjustedTankReceipt = Math.max(0, netTankGain + dispensedDuringDelivery);
  const measuredReceivedQty =
    params.directMeasuredQty != null && Number.isFinite(params.directMeasuredQty)
      ? Math.max(0, Math.round(params.directMeasuredQty))
      : adjustedTankReceipt;

  // Expected closing stock accounts for declared invoice receipt minus sales dispensed during unloading
  const expectedClosingStock = Math.max(0, openingStock + declaredQty - dispensedDuringDelivery);
  const expectedQuantity = declaredQty;
  const varianceL = measuredReceivedQty - declaredQty;
  const variancePct = declaredQty > 0 ? +((varianceL / declaredQty) * 100).toFixed(2) : 0;
  const isMismatch = declaredQty > 0 && Math.abs(variancePct) > params.tolerancePct;
  const availableUllage = Math.max(0, tankCapacity - openingStock);
  const closingFillPct = Math.round((closingStock / tankCapacity) * 100);
  const exceedsCapacity = closingStock > tankCapacity || openingStock > tankCapacity;

  return {
    declaredQty,
    openingStock,
    closingStock,
    dispensedDuringDelivery,
    netTankGain,
    adjustedTankReceipt,
    measuredReceivedQty,
    expectedClosingStock,
    expectedQuantity,
    varianceL,
    variancePct,
    isMismatch,
    tankCapacity,
    availableUllage,
    closingFillPct,
    exceedsCapacity,
  };
}

export function isDuplicateInvoice(
  invoiceNo: string,
  existing: DecantationRecord[],
  excludeRecordId?: string | null
): boolean {
  const norm = invoiceNo.trim().toUpperCase();
  if (!norm) return false;
  return existing.some(
    (d) => d.id !== excludeRecordId && d.inv.trim().toUpperCase() === norm
  );
}

export function validateStage1DeliveryDetails(params: {
  site: string;
  tankId: string;
  invoiceNo: string;
  vehicleNo: string;
  transporter: string;
  declaredQty: string;
  existingRecords: DecantationRecord[];
  excludeRecordId?: string | null;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const station = BASE_STATIONS[params.site];
  if (!station) {
    errors.site = 'Select a valid retail outlet.';
  }
  const tank = station?.tanks.find((t) => t.id === params.tankId);
  if (!tank) {
    errors.tankId = 'Select a valid receiving tank.';
  }

  const inv = params.invoiceNo.trim();
  if (!inv) {
    errors.invoiceNo = 'Invoice number is required.';
  } else if (inv.length < 4) {
    errors.invoiceNo = 'Invoice number must be at least 4 characters.';
  } else if (isDuplicateInvoice(inv, params.existingRecords, params.excludeRecordId)) {
    errors.invoiceNo = `Invoice ${inv.toUpperCase()} already exists in delivery records.`;
  }

  const vehCheck = validateVehicle(params.vehicleNo);
  if (!params.vehicleNo.trim()) {
    errors.vehicleNo = 'Tanker vehicle number is required.';
  } else if (!vehCheck.value) {
    errors.vehicleNo = vehCheck.error || 'Enter a valid Indian registration number (e.g. MH04DK8812).';
  }

  if (!params.transporter.trim()) {
    errors.transporter = 'Select a transporter.';
  }

  const qty = Number(params.declaredQty);
  if (!params.declaredQty.trim() || !Number.isFinite(qty) || qty <= 0) {
    errors.declaredQty = 'Enter a valid invoice declared quantity (> 0 L).';
  } else if (tank && qty > tank.c) {
    errors.declaredQty = `Declared quantity (${qty.toLocaleString('en-IN')} L) exceeds tank ${tank.id} total capacity (${tank.c.toLocaleString('en-IN')} L).`;
  } else if (tank && qty > tank.c - tank.s + 2000) {
    // Allow small operational buffer for dispensing during unloading, flag severe overfill
    errors.declaredQty = `Declared quantity exceeds tank ${tank.id} current ullage (${(tank.c - tank.s).toLocaleString('en-IN')} L available).`;
  }

  return errors;
}

export function validateStage2StockMeasurement(params: {
  openingStock: string;
  closingStock: string;
  dispensedDuringDelivery: string;
  measuredReceivedQty: string;
  useDirectAtgDelivery: boolean;
  tankCapacity: number;
  fuel: FuelKey;
  density: string;
  temp: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  const open = Number(params.openingStock);
  const close = Number(params.closingStock);
  const disp = Number(params.dispensedDuringDelivery || '0');
  const direct = Number(params.measuredReceivedQty);
  const temp = Number(params.temp);

  if (!params.openingStock.trim() || !Number.isFinite(open) || open < 0) {
    errors.openingStock = 'Opening stock must be 0 L or greater.';
  } else if (open > params.tankCapacity) {
    errors.openingStock = `Opening stock cannot exceed tank capacity (${params.tankCapacity.toLocaleString('en-IN')} L).`;
  }

  if (!params.closingStock.trim() || !Number.isFinite(close) || close < 0) {
    errors.closingStock = 'Closing stock must be 0 L or greater.';
  } else if (close > params.tankCapacity) {
    errors.closingStock = `Closing stock exceeds safe tank capacity (${params.tankCapacity.toLocaleString('en-IN')} L).`;
  } else if (Number.isFinite(open) && close + (Number.isFinite(disp) ? disp : 0) < open) {
    errors.closingStock = 'Closing stock plus concurrent dispensing cannot be lower than opening stock.';
  }

  if (!Number.isFinite(disp) || disp < 0) {
    errors.dispensedDuringDelivery = 'Dispensing during delivery cannot be negative.';
  }

  if (params.useDirectAtgDelivery) {
    if (!params.measuredReceivedQty.trim() || !Number.isFinite(direct) || direct <= 0) {
      errors.measuredReceivedQty = 'Enter a valid measured received quantity (> 0 L).';
    } else if (direct > params.tankCapacity) {
      errors.measuredReceivedQty = `Measured quantity cannot exceed tank capacity (${params.tankCapacity.toLocaleString('en-IN')} L).`;
    }
  }

  if (params.fuel !== 'lpg') {
    const dens = Number(params.density);
    if (!params.density.trim() || !Number.isFinite(dens) || dens < 650 || dens > 900) {
      errors.density = 'Enter a valid hydrometer density (650–900 kg/m³).';
    }
  }

  if (!params.temp.trim() || !Number.isFinite(temp) || temp < 0 || temp > 60) {
    errors.temp = 'Enter a valid sample temperature (0–60 °C).';
  }

  return errors;
}

export function validateStage3Verification(params: {
  isMismatch: boolean;
  discrepancyReason: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (params.isMismatch && params.discrepancyReason.trim().length < 8) {
    errors.discrepancyReason =
      'Discrepancy exceeds tolerance. Enter a detailed reason (at least 8 characters) for investigation before proceeding.';
  }
  return errors;
}

export function canAuthorizeDecantation(
  user: AuthenticatedUser | null,
  role: UserRole,
  siteCode: string
): { allowed: boolean; reason?: string } {
  if (!user) {
    return { allowed: false, reason: 'Active authenticated session is required.' };
  }
  if (role === 'Regional Manager') {
    return { allowed: true };
  }
  if (role === 'Site In-charge') {
    if (user.assignedSite && user.assignedSite !== siteCode) {
      return {
        allowed: false,
        reason: `You are only authorized to close deliveries for assigned site ${user.assignedSite}.`,
      };
    }
    return { allowed: true };
  }
  return { allowed: false, reason: 'Insufficient permissions for delivery authorization.' };
}

export function canResolveMismatch(role: UserRole): { allowed: boolean; reason?: string } {
  if (role === 'Regional Manager') {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: 'Only Regional Management can approve or resolve variance discrepancies.',
  };
}

/**
 * Verifies delivery closure OTP and enforces non-silent mismatch policy.
 * Never returns or logs the expected OTP value in error messages or audit entries.
 */
export function verifyDecantationAuthorization(params: {
  record: DecantationRecord;
  otpInput: string;
  user: AuthenticatedUser | null;
  role: UserRole;
  tolerancePct: number;
  discrepancyReason?: string;
}):
  | {
      ok: true;
      nextStatus: 'closed' | 'mis';
      auditEntry: DecantationAuditEvent;
    }
  | {
      ok: false;
      error: string;
    } {
  const perm = canAuthorizeDecantation(params.user, params.role, params.record.site);
  if (!perm.allowed) {
    return { ok: false, error: perm.reason || 'Not authorized to close this delivery.' };
  }

  const trimmed = params.otpInput.trim();
  if (!/^\d{6}$/.test(trimmed)) {
    return { ok: false, error: 'Enter the 6-digit numeric authorization OTP.' };
  }

  if (trimmed !== params.record.otp) {
    // Security rule: NEVER expose the expected OTP in error messages or logs
    return {
      ok: false,
      error: 'Authorization OTP could not be verified. Check the code sent to the authorized approver and try again.',
    };
  }

  const hasMismatch = params.record.ch.some((c) => {
    if (c.recv == null || c.inv <= 0) return false;
    return Math.abs(((c.recv - c.inv) / c.inv) * 100) > params.tolerancePct;
  });

  if (hasMismatch && !(params.discrepancyReason || params.record.delay || '').trim()) {
    return {
      ok: false,
      error: 'A discrepancy reason is required before closing a delivery that exceeds variance tolerance.',
    };
  }

  const nextStatus: 'closed' | 'mis' = hasMismatch ? 'mis' : 'closed';
  const nowLabel = '13 Dec 2026, 11:15';
  const actor = params.user?.name || 'Authorized User';

  return {
    ok: true,
    nextStatus,
    auditEntry: {
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: nowLabel,
      actor,
      role: params.role,
      action: hasMismatch ? 'Closed with Variance Flagged' : 'Authorized & Closed',
      detail: hasMismatch
        ? `OTP verified via authorized channel; variance exceeds ±${params.tolerancePct}% and was routed for investigation (never silently approved).`
        : `OTP verified via authorized channel; invoice reconciled within ±${params.tolerancePct}% tolerance.`,
    },
  };
}

export function buildDefaultSupplement(record: DecantationRecord): DecantationSupplement {
  const station = BASE_STATIONS[record.site];
  const primaryChamber = record.ch[0];
  const tank = station?.tanks.find((t) => t.id === primaryChamber?.tank) || station?.tanks[0];
  const recvTotal = record.ch.every((c) => c.recv != null)
    ? record.ch.reduce((a, c) => a + (c.recv || 0), 0)
    : null;
  const openEst = tank ? Math.max(1200, tank.s - (recvTotal ? Math.min(tank.s - 1200, Math.round(recvTotal * 0.45)) : 0)) : 8000;
  const dispensedDuring = record.start && record.end ? 145 : 0;
  const closeEst = recvTotal != null ? Math.min(tank?.c ?? openEst + recvTotal, openEst + recvTotal - dispensedDuring) : openEst;

  const auditTrail: DecantationAuditEvent[] = [
    {
      id: `${record.id}-a1`,
      timestamp: record.created,
      actor: 'Depot Dispatch System',
      role: 'Supply Integration',
      action: 'Delivery Created',
      detail: `Invoice ${record.inv} dispatched from ${record.depot} via ${record.veh} (${record.tr}).`,
    },
  ];

  if (record.arr) {
    auditTrail.push({
      id: `${record.id}-a2`,
      timestamp: record.arr,
      actor: 'Site Operations',
      role: 'Site In-charge',
      action: 'Tanker Arrived & Opening Dip Captured',
      detail: `ATG opening stock recorded before unloading (${openEst.toLocaleString('en-IN')} L).`,
    });
  }

  if (record.end && recvTotal != null) {
    auditTrail.push({
      id: `${record.id}-a3`,
      timestamp: `${record.created.split(',')[0]}, ${record.end}`,
      actor: 'ATG Telemetry / Site Ops',
      role: 'Site In-charge',
      action: 'Closing Dip & Received Qty Recorded',
      detail: `Measured receipt ${recvTotal.toLocaleString('en-IN')} L recorded (${dispensedDuring} L concurrent dispensing adjusted).`,
    });
  }

  if (record.st === 'closed') {
    auditTrail.push({
      id: `${record.id}-a4`,
      timestamp: `${record.created.split(',')[0]}, ${record.end || '11:45'}`,
      actor: 'Mahesh Patil',
      role: 'Site In-charge',
      action: 'Authorized & Closed',
      detail: '6-digit authorization OTP verified via registered channel; stock posted.',
    });
  } else if (record.st === 'mis') {
    auditTrail.push({
      id: `${record.id}-a4`,
      timestamp: `${record.created.split(',')[0]}, ${record.end || '11:45'}`,
      actor: 'Mahesh Patil',
      role: 'Site In-charge',
      action: 'Flagged as Variance Mismatch',
      detail: 'OTP verified; delivery variance exceeded tolerance and escalated for Regional review.',
    });
  }

  const documents: DecantationDocument[] = [
    {
      id: `${record.id}-doc-1`,
      name: `${record.inv}_Tax_Invoice.pdf`,
      category: 'Invoice',
      sizeLabel: '248 KB',
      uploadedAt: record.created,
      uploadedBy: record.depot,
    },
  ];
  if (record.end) {
    documents.push({
      id: `${record.id}-doc-2`,
      name: `${record.id}_ATG_Delivery_Slip.pdf`,
      category: 'ATG Dip Slip',
      sizeLabel: '112 KB',
      uploadedAt: `${record.created.split(',')[0]}, ${record.end}`,
      uploadedBy: 'ATG Controller',
    });
  }

  return {
    openingReading: record.arr
      ? {
          value: openEst,
          source: 'ATG',
          capturedAt: record.arr,
          capturedBy: 'ATG-Auto',
        }
      : undefined,
    closingReading:
      record.end && recvTotal != null
        ? {
            value: closeEst,
            source: 'ATG',
            capturedAt: `${record.created.split(',')[0]}, ${record.end}`,
            capturedBy: 'ATG-Auto',
          }
        : undefined,
    dispensedDuringDelivery: dispensedDuring,
    documents,
    investigation:
      record.st === 'mis'
        ? {
            reason:
              record.delay ||
              'Shortage observed between depot invoice and ATG delivery report; awaiting calibration & seal check.',
            status: 'Pending Review',
            reviewerName: null,
            reviewerRole: null,
            reviewedAt: null,
            resolutionHistory: [
              {
                id: `${record.id}-inv-1`,
                status: 'Pending Review',
                note: 'Automatically escalated on closure because variance exceeded configured tolerance.',
                actor: 'FuelMaster Policy Engine',
                role: 'Site In-charge',
                timestamp: `${record.created.split(',')[0]}, ${record.end || '11:45'}`,
              },
            ],
          }
        : undefined,
    auditTrail,
    authorizedBy: record.st === 'closed' || record.st === 'mis' ? 'Mahesh Patil' : undefined,
    authorizedAt:
      record.st === 'closed' || record.st === 'mis'
        ? `${record.created.split(',')[0]}, ${record.end || '11:45'}`
        : undefined,
  };
}

export function extractDeliveryDayNum(created: string): number {
  const m = created.match(/^(\d{1,2})\s+Dec/i);
  return m ? Number(m[1]) : 13;
}
