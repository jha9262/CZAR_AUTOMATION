import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  History,
  KeyRound,
  Lock,
  Paperclip,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  BASE_STATIONS,
  formatNum,
  getTankAtgReading,
  isDecantationMismatch,
} from '../../data/fuelmasterEngine';
import {
  canAuthorizeDecantation,
  canResolveMismatch,
  computeDeliveryQuantities,
  verifyDecantationAuthorization,
  type DecantationDocument,
  type DecantationSupplement,
  type InvestigationStatus,
  type ReadingSource,
} from '../../data/decantationWorkflow';
import type { DecantationRecord, DecantationStatus } from '../../types/fuelmaster';
import { Button, FuelDot, StatusBadge, type BadgeTone } from '../ui/Primitives';
import { DataTable } from '../ui/DataTable';

const STATUS_META: Record<DecantationStatus, { label: string; tone: BadgeTone }> = {
  disp: { label: 'Open (Dispatched)', tone: 'info' },
  unl: { label: 'In-Progress', tone: 'warning' },
  otp: { label: 'Awaiting Authorization', tone: 'purple' },
  closed: { label: 'Completed', tone: 'success' },
  mis: { label: 'Mismatched', tone: 'danger' },
};

const INVESTIGATION_TONE: Record<InvestigationStatus, BadgeTone> = {
  'Pending Review': 'warning',
  'Under Investigation': 'purple',
  'Approved with Variance': 'success',
  'Claim Raised': 'danger',
};

function currentStamp(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `13 Dec 2026, ${hh}:${mm}`;
}

interface DeliveryDetailsPanelProps {
  record: DecantationRecord;
  supplement: DecantationSupplement;
  onBack: () => void;
  onUpdateSupplement: (
    recordId: string,
    updater: (prev: DecantationSupplement) => DecantationSupplement
  ) => void;
}

export function DeliveryDetailsPanel({
  record,
  supplement,
  onBack,
  onUpdateSupplement,
}: DeliveryDetailsPanelProps) {
  const {
    currentUser,
    role,
    updateDecantation,
    closeDecantationWithOtp,
    thresholds,
    showToast,
  } = useApp();

  const station = BASE_STATIONS[record.site];
  const primaryChamber = record.ch[0];
  const primaryTank =
    station?.tanks.find((t) => t.id === primaryChamber?.tank) || station?.tanks[0];
  const receivingTanks = useMemo(() => {
    const seen = new Set<string>();
    return record.ch
      .map((c) => {
        if (seen.has(c.tank)) return null;
        seen.add(c.tank);
        const found = station?.tanks.find((t) => t.id === c.tank);
        return {
          tankId: c.tank,
          fuel: c.f,
          capacity: found?.c ?? 25000,
          liveStock: found?.s ?? 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [record.ch, station?.tanks]);
  const combinedTankCapacity = receivingTanks.reduce((a, t) => a + t.capacity, 0) || 25000;
  const combinedLiveStock = receivingTanks.reduce((a, t) => a + t.liveStock, 0);
  const atgReading = useMemo(
    () => (primaryTank ? getTankAtgReading(record.site, primaryTank.id) : null),
    [primaryTank, record.site]
  );

  // Interactive unloading measurement state (used when record.st === 'unl')
  const [recvDrafts, setRecvDrafts] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    record.ch.forEach((c, idx) => {
      map[idx] = c.recv != null ? String(c.recv) : String(c.inv);
    });
    return map;
  });
  const [closingReadingInput, setClosingReadingInput] = useState<string>(() =>
    String(
      supplement.closingReading?.value ??
        Math.min(
          primaryTank?.c ?? 25000,
          (supplement.openingReading?.value ?? primaryTank?.s ?? 8000) +
            (primaryChamber?.inv ?? 6000)
        )
    )
  );
  const [closingSourceInput, setClosingSourceInput] = useState<ReadingSource>(
    supplement.closingReading?.source ?? 'ATG'
  );
  const [dispensedInput, setDispensedInput] = useState<string>(
    String(supplement.dispensedDuringDelivery ?? 120)
  );

  // OTP Authorization state (used when record.st === 'otp')
  const [otpInput, setOtpInput] = useState('');
  const [discrepancyReason, setDiscrepancyReason] = useState(record.delay || '');
  const [otpError, setOtpError] = useState<string | null>(null);

  // Variance Investigation update state (Regional Manager only)
  const [invStatus, setInvStatus] = useState<InvestigationStatus>(
    supplement.investigation?.status || 'Under Investigation'
  );
  const [invNote, setInvNote] = useState('');
  const [invError, setInvError] = useState<string | null>(null);

  // Document upload
  const [docCategory, setDocCategory] =
    useState<DecantationDocument['category']>('Variance Evidence');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const declaredTotal = record.ch.reduce((a, c) => a + c.inv, 0);
  const hasMeasured = record.ch.every((c) => c.recv != null);
  const measuredTotal = hasMeasured
    ? record.ch.reduce((a, c) => a + (c.recv || 0), 0)
    : null;

  const verification = useMemo(
    () =>
      computeDeliveryQuantities({
        declaredQty: declaredTotal,
        openingStock: supplement.openingReading?.value ?? combinedLiveStock,
        closingStock:
          supplement.closingReading?.value ??
          (measuredTotal != null
            ? (supplement.openingReading?.value ?? combinedLiveStock) +
              measuredTotal -
              (supplement.dispensedDuringDelivery ?? 0)
            : supplement.openingReading?.value ?? combinedLiveStock),
        dispensedDuringDelivery: supplement.dispensedDuringDelivery ?? 0,
        directMeasuredQty: measuredTotal,
        tankCapacity: combinedTankCapacity,
        tolerancePct: thresholds.reconTolerance,
      }),
    [
      combinedLiveStock,
      combinedTankCapacity,
      declaredTotal,
      measuredTotal,
      supplement.closingReading?.value,
      supplement.dispensedDuringDelivery,
      supplement.openingReading?.value,
      thresholds.reconTolerance,
    ]
  );

  const isMismatch =
    record.st === 'mis' ||
    isDecantationMismatch(record.ch, thresholds.reconTolerance) ||
    (measuredTotal != null && verification.isMismatch);

  const authPerm = canAuthorizeDecantation(currentUser, role, record.site);
  const resolvePerm = canResolveMismatch(role);

  const handleStartUnloading = () => {
    const stamp = currentStamp();
    const openVal = primaryTank?.s ?? 9000;
    updateDecantation(record.id, {
      st: 'unl',
      arr: record.arr || stamp,
      start: record.start || stamp.split(', ')[1] || '11:18',
    });
    onUpdateSupplement(record.id, (prev) => ({
      ...prev,
      openingReading: prev.openingReading || {
        value: openVal,
        source: atgReading?.online ? 'ATG' : 'Manual',
        capturedAt: stamp,
        capturedBy: atgReading?.online ? 'ATG Controller' : currentUser?.name || 'Site Operator',
      },
      auditTrail: [
        ...prev.auditTrail,
        {
          id: `AUD-${Date.now()}`,
          timestamp: stamp,
          actor: currentUser?.name || 'Site Operator',
          role,
          action: 'Unloading Started',
          detail: `Tanker arrived; opening stock ${formatNum(openVal)} L captured (${
            atgReading?.online ? 'ATG' : 'Manual'
          }).`,
        },
      ],
    }));
    showToast(`${record.id} moved to In-Progress · record closing stock & received quantity`);
  };

  const handleSaveMeasurements = () => {
    const stamp = currentStamp();
    const updatedChambers = record.ch.map((c, idx) => ({
      ...c,
      recv: Number(recvDrafts[idx]) >= 0 ? Math.round(Number(recvDrafts[idx])) : c.inv,
    }));
    const closeVal = Math.max(0, Math.round(Number(closingReadingInput) || 0));
    const dispVal = Math.max(0, Math.round(Number(dispensedInput) || 0));
    const recvSum = updatedChambers.reduce((a, c) => a + (c.recv || 0), 0);

    updateDecantation(record.id, {
      st: 'otp',
      ch: updatedChambers,
      end: stamp.split(', ')[1] || '11:50',
      delay: discrepancyReason.trim() || record.delay,
    });
    onUpdateSupplement(record.id, (prev) => ({
      ...prev,
      closingReading: {
        value: closeVal,
        source: closingSourceInput,
        capturedAt: stamp,
        capturedBy:
          closingSourceInput === 'ATG' ? 'ATG Controller' : currentUser?.name || 'Site Operator',
      },
      dispensedDuringDelivery: dispVal,
      auditTrail: [
        ...prev.auditTrail,
        {
          id: `AUD-${Date.now()}`,
          timestamp: stamp,
          actor: currentUser?.name || 'Site Operator',
          role,
          action: `Measurements Recorded (${closingSourceInput})`,
          detail: `Closing stock ${formatNum(closeVal)} L · Dispensed during delivery ${formatNum(
            dispVal
          )} L · Measured receipt ${formatNum(recvSum)} L.`,
        },
      ],
    }));
    showToast(`${record.id} measurements saved · ready for OTP authorization`);
  };

  const handleAuthorizeOtp = () => {
    const res = verifyDecantationAuthorization({
      record,
      otpInput,
      user: currentUser,
      role,
      tolerancePct: thresholds.reconTolerance,
      discrepancyReason: discrepancyReason.trim() || record.delay,
    });
    if (!res.ok) {
      setOtpError(res.error);
      return;
    }

    closeDecantationWithOtp(record.id, discrepancyReason.trim() || record.delay);
    const stamp = currentStamp();
    const actor = currentUser?.name || 'Authorized User';

    onUpdateSupplement(record.id, (prev) => ({
      ...prev,
      authorizedBy: actor,
      authorizedAt: stamp,
      auditTrail: [...prev.auditTrail, res.auditEntry],
      investigation:
        res.nextStatus === 'mis'
          ? prev.investigation || {
              reason:
                discrepancyReason.trim() ||
                record.delay ||
                'Measured quantity exceeded variance tolerance during delivery closure.',
              status: 'Pending Review',
              reviewerName: null,
              reviewerRole: null,
              reviewedAt: null,
              resolutionHistory: [
                {
                  id: `INV-${Date.now()}`,
                  status: 'Pending Review',
                  note: 'Automatically escalated on OTP closure due to variance threshold breach.',
                  actor,
                  role,
                  timestamp: stamp,
                },
              ],
            }
          : prev.investigation,
    }));
    setOtpInput('');
    setOtpError(null);
  };

  const handleUpdateInvestigation = () => {
    if (!resolvePerm.allowed) return;
    if (invNote.trim().length < 6) {
      setInvError('Enter a brief investigation or resolution note (at least 6 characters).');
      return;
    }
    const stamp = currentStamp();
    const actor = currentUser?.name || 'Regional Manager';

    onUpdateSupplement(record.id, (prev) => {
      const baseInv = prev.investigation || {
        reason: record.delay || 'Delivery variance exceeded tolerance.',
        status: 'Pending Review' as InvestigationStatus,
        reviewerName: null,
        reviewerRole: null,
        reviewedAt: null,
        resolutionHistory: [],
      };
      return {
        ...prev,
        investigation: {
          ...baseInv,
          status: invStatus,
          reviewerName: actor,
          reviewerRole: role,
          reviewedAt: stamp,
          resolutionHistory: [
            {
              id: `RES-${Date.now()}`,
              status: invStatus,
              note: invNote.trim(),
              actor,
              role,
              timestamp: stamp,
            },
            ...baseInv.resolutionHistory,
          ],
        },
        auditTrail: [
          ...prev.auditTrail,
          {
            id: `AUD-${Date.now()}`,
            timestamp: stamp,
            actor,
            role,
            action: `Variance Investigation → ${invStatus}`,
            detail: invNote.trim(),
          },
        ],
      };
    });
    setInvNote('');
    setInvError(null);
    showToast(`Variance investigation updated to "${invStatus}"`);
  };

  const handleDocumentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const stamp = currentStamp();
    const actor = currentUser?.name || 'Site Operator';
    const added: DecantationDocument[] = Array.from(files).map((f, idx) => ({
      id: `DOC-${Date.now()}-${idx}`,
      name: f.name,
      category: docCategory,
      sizeLabel:
        f.size >= 1024 * 1024
          ? `${(f.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(f.size / 1024))} KB`,
      uploadedAt: stamp,
      uploadedBy: actor,
    }));
    onUpdateSupplement(record.id, (prev) => ({
      ...prev,
      documents: [...added, ...prev.documents],
      auditTrail: [
        ...prev.auditTrail,
        {
          id: `AUD-${Date.now()}`,
          timestamp: stamp,
          actor,
          role,
          action: 'Supporting Document Uploaded',
          detail: `Uploaded ${added.map((a) => `${a.name} (${a.category})`).join(', ')}.`,
        },
      ],
    }));
    showToast(`Uploaded ${added.length} document${added.length > 1 ? 's' : ''}`);
    e.target.value = '';
  };

  const meta = STATUS_META[record.st];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button variant="secondary" size="sm" onClick={onBack} aria-label="Back to Deliveries">
            <ArrowLeft className="h-3.5 w-3.5" />
            Deliveries
          </Button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-semibold text-gray-900 tracking-tight font-mono">
                {record.id}
              </h1>
              <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
              {isMismatch && record.st !== 'mis' && (
                <StatusBadge tone="danger">Variance Exceeds ±{thresholds.reconTolerance}%</StatusBadge>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {record.site} · {station?.name} · {record.depot} · Created {record.created}
            </p>
          </div>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 items-start">
        <div className="space-y-5">
          {/* 1. Delivery, Tanker, Supplier & Invoice Info */}
          <section className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
              Delivery, Tanker & Invoice Information
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                <div className="text-[11px] text-gray-500">Invoice Number</div>
                <div className="font-mono font-semibold text-gray-900 mt-0.5">{record.inv}</div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  Declared {formatNum(declaredTotal)} L
                </div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                <div className="text-[11px] text-gray-500">Tanker Vehicle</div>
                <div className="font-mono font-semibold text-gray-900 mt-0.5">{record.veh}</div>
                <div className="text-[11px] text-gray-500 mt-0.5 truncate">{record.tr}</div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                <div className="text-[11px] text-gray-500">Supply Depot</div>
                <div className="font-medium text-gray-900 mt-0.5 truncate">{record.depot}</div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  Outlet {record.site}
                </div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                <div className="text-[11px] text-gray-500">Unloading Window</div>
                <div className="font-mono font-medium text-gray-900 mt-0.5">
                  {record.start || '—'} → {record.end || '—'}
                </div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  Arrival: {record.arr || 'Pending'}
                </div>
              </div>
            </div>
          </section>

          {/* 2. Tank Details & Stock Readings */}
          <section className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Receiving Tank & Stock Readings
              </h2>
              {atgReading && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-gray-600">
                  <Radio
                    className={`h-3 w-3 ${atgReading.online ? 'text-emerald-600' : 'text-red-500'}`}
                  />
                  {atgReading.deviceId} · {atgReading.online ? 'Online' : 'Offline'} ·{' '}
                  {atgReading.probeTempC}°C
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-gray-200/80 p-3">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] text-gray-500">
                    {receivingTanks.length > 1
                      ? `Receiving Tanks (${receivingTanks.length})`
                      : 'Receiving Tank'}
                  </span>
                  <span className="font-mono text-[11px] text-gray-500 tabular-nums">
                    Cap {formatNum(combinedTankCapacity)} L
                  </span>
                </div>
                <div className="space-y-1">
                  {receivingTanks.map((rt) => (
                    <div key={rt.tankId} className="flex items-center justify-between gap-2">
                      <FuelDot fuel={rt.fuel} suffix={rt.tankId} />
                      <span className="font-mono text-[11px] text-gray-500 tabular-nums">
                        {formatNum(rt.liveStock)} / {formatNum(rt.capacity)} L
                      </span>
                    </div>
                  ))}
                </div>
                {receivingTanks.length === 1 && primaryTank && (
                  <div className="text-[11px] text-gray-500 mt-1.5 font-mono tabular-nums">
                    Live Fill: {Math.round((primaryTank.s / primaryTank.c) * 100)}%
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-gray-200/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-gray-500">Opening Stock</span>
                  {supplement.openingReading && (
                    <StatusBadge
                      tone={supplement.openingReading.source === 'ATG' ? 'info' : 'warning'}
                    >
                      {supplement.openingReading.source}
                    </StatusBadge>
                  )}
                </div>
                <div className="font-mono font-semibold text-sm text-gray-900 mt-1 tabular-nums">
                  {supplement.openingReading
                    ? `${formatNum(supplement.openingReading.value)} L`
                    : 'Not captured'}
                </div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  {supplement.openingReading
                    ? `${supplement.openingReading.capturedAt} · ${supplement.openingReading.capturedBy}`
                    : 'Awaiting tanker arrival'}
                </div>
              </div>

              <div className="rounded-lg border border-gray-200/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-gray-500">Closing Stock</span>
                  {supplement.closingReading && (
                    <StatusBadge
                      tone={supplement.closingReading.source === 'ATG' ? 'info' : 'warning'}
                    >
                      {supplement.closingReading.source}
                    </StatusBadge>
                  )}
                </div>
                <div className="font-mono font-semibold text-sm text-gray-900 mt-1 tabular-nums">
                  {supplement.closingReading
                    ? `${formatNum(supplement.closingReading.value)} L`
                    : 'Not captured'}
                </div>
                <div className="text-[11px] text-gray-500 mt-0.5">
                  {supplement.closingReading
                    ? `${supplement.closingReading.capturedAt} · ${supplement.closingReading.capturedBy}`
                    : 'Pending unloading completion'}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Chamber Receipt & Quantity Verification Table */}
          <DataTable
            tableTestId="delivery-chambers-table"
            data={record.ch}
            getRowKey={(c, idx) => `${c.tank}-${idx}`}
            title={
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Received Quantities &amp; Variance Calculation
              </h2>
            }
            headerRight={
              <span className="text-[11px] text-gray-500">
                Tolerance ±{thresholds.reconTolerance}% · Concurrent dispensing{' '}
                <strong className="font-mono text-gray-800">
                  {formatNum(supplement.dispensedDuringDelivery ?? 0)} L
                </strong>
              </span>
            }
            summaryBar={
              measuredTotal != null ? (
                <div className="px-4 py-3 bg-[#F8F9FA] border-t border-gray-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-[11px] text-gray-500 block">Expected Closing</span>
                    <span className="font-mono font-semibold text-gray-900 tabular-nums">
                      {formatNum(verification.expectedClosingStock)} L
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">Net Tank Gain</span>
                    <span className="font-mono font-semibold text-gray-900 tabular-nums">
                      {formatNum(verification.netTankGain)} L
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">Dispensing Adj.</span>
                    <span className="font-mono font-semibold text-gray-900 tabular-nums">
                      +{formatNum(verification.dispensedDuringDelivery)} L
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500 block">Total Variance</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        isMismatch ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {verification.varianceL >= 0 ? '+' : ''}
                      {formatNum(verification.varianceL)} L ({verification.variancePct >= 0 ? '+' : ''}
                      {verification.variancePct.toFixed(2)}%)
                    </span>
                  </div>
                </div>
              ) : undefined
            }
            columns={[
              {
                key: 'chamber',
                header: 'Chamber & Tank',
                minWidth: 165,
                nowrap: true,
                render: (c) => <FuelDot fuel={c.f} suffix={c.tank} />,
              },
              {
                key: 'declared',
                header: 'Declared (L)',
                numeric: true,
                minWidth: 115,
                render: (c) => `${formatNum(c.inv)} L`,
              },
              {
                key: 'measured',
                header: 'Measured (L)',
                numeric: true,
                minWidth: 120,
                cellClassName: 'font-medium',
                render: (c, idx) =>
                  record.st === 'unl' ? (
                    <input
                      type="number"
                      aria-label={`Measured received quantity for ${c.tank}`}
                      value={recvDrafts[idx] ?? ''}
                      onChange={(e) =>
                        setRecvDrafts((prev) => ({ ...prev, [idx]: e.target.value }))
                      }
                      className="w-24 h-7 rounded border border-gray-300 px-2 text-right font-mono text-xs bg-white"
                    />
                  ) : c.recv != null ? (
                    `${formatNum(c.recv)} L`
                  ) : (
                    <span className="font-sans text-gray-400">Pending</span>
                  ),
              },
              {
                key: 'varianceL',
                header: 'Variance (L)',
                numeric: true,
                minWidth: 115,
                cellClassName: (c) => {
                  const diff = c.recv != null ? c.recv - c.inv : null;
                  const pct = diff != null && c.inv > 0 ? (diff / c.inv) * 100 : null;
                  const chMis = pct != null && Math.abs(pct) > thresholds.reconTolerance;
                  return `font-semibold ${
                    diff == null ? 'text-gray-400' : chMis ? 'text-red-600' : 'text-emerald-700'
                  }`;
                },
                render: (c) => {
                  const diff = c.recv != null ? c.recv - c.inv : null;
                  return diff != null ? `${diff >= 0 ? '+' : ''}${formatNum(diff)} L` : '—';
                },
              },
              {
                key: 'variancePct',
                header: 'Variance (%)',
                numeric: true,
                minWidth: 115,
                cellClassName: (c) => {
                  const diff = c.recv != null ? c.recv - c.inv : null;
                  const pct = diff != null && c.inv > 0 ? (diff / c.inv) * 100 : null;
                  const chMis = pct != null && Math.abs(pct) > thresholds.reconTolerance;
                  return `font-semibold ${
                    pct == null ? 'text-gray-400' : chMis ? 'text-red-600' : 'text-emerald-700'
                  }`;
                },
                render: (c) => {
                  const diff = c.recv != null ? c.recv - c.inv : null;
                  const pct = diff != null && c.inv > 0 ? (diff / c.inv) * 100 : null;
                  return pct != null ? `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%` : '—';
                },
              },
              {
                key: 'densityTemp',
                header: 'Density / Temp',
                numeric: true,
                minWidth: 135,
                cellClassName: 'text-[11px] text-gray-500',
                render: (c) => `${c.dens != null ? `${c.dens} kg/m³ · ` : ''}${c.temp}°C`,
              },
            ]}
          />

          {/* 4. Interactive Operational Action Panel (Open / In-Progress / Awaiting Auth) */}
          {record.st === 'disp' && (
            <section className="bg-white border border-gray-200/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-semibold text-gray-900">Ready for Tanker Arrival</div>
                <p className="text-gray-500 mt-0.5">
                  Confirm tanker arrival to capture opening ATG dip and begin unloading.
                </p>
              </div>
              <Button variant="primary" onClick={handleStartUnloading} data-testid="details-start-unload-btn">
                <Truck className="h-4 w-4" />
                Mark Arrived & Start Unloading
              </Button>
            </section>
          )}

          {record.st === 'unl' && (
            <section className="bg-white border border-gray-200/90 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-gray-900">
                Complete Stock Measurement & Move to OTP Authorization
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label htmlFor="det-closing" className="block text-gray-600 mb-1">
                    Closing Stock (L)
                  </label>
                  <input
                    id="det-closing"
                    type="number"
                    value={closingReadingInput}
                    onChange={(e) => setClosingReadingInput(e.target.value)}
                    className="w-full h-8.5 rounded-lg border border-gray-200 px-2.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="det-source" className="block text-gray-600 mb-1">
                    Reading Source
                  </label>
                  <select
                    id="det-source"
                    value={closingSourceInput}
                    onChange={(e) => setClosingSourceInput(e.target.value as ReadingSource)}
                    className="w-full h-8.5 rounded-lg border border-gray-200 px-2.5 bg-white text-xs"
                  >
                    <option value="ATG">ATG Live Dip</option>
                    <option value="Manual">Manual Dip</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="det-disp" className="block text-gray-600 mb-1">
                    Dispensed During Delivery (L)
                  </label>
                  <input
                    id="det-disp"
                    type="number"
                    min={0}
                    value={dispensedInput}
                    onChange={(e) => setDispensedInput(e.target.value)}
                    className="w-full h-8.5 rounded-lg border border-gray-200 px-2.5 font-mono text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button variant="primary" onClick={handleSaveMeasurements}>
                  <ClipboardCheck className="h-4 w-4" />
                  Save Readings & Request OTP
                </Button>
              </div>
            </section>
          )}

          {record.st === 'otp' && (
            <section className="bg-[#F4F3FF]/50 border border-[#6246EA]/25 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-semibold text-[#5238D4] flex items-center gap-1.5">
                    <KeyRound className="h-3.5 w-3.5" />
                    Awaiting 6-Digit Authorization OTP
                  </h2>
                  <p className="text-[11px] text-gray-600 mt-0.5">
                    Verify the OTP dispatched to the registered approver mobile (+91 ••••• ••412).
                    OTP values are masked and never logged.
                  </p>
                </div>
                {authPerm.allowed && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-testid="details-simulate-otp-btn"
                    onClick={() => {
                      setOtpInput(record.otp);
                      setOtpError(null);
                      showToast('Sandbox OTP entered into masked verification field');
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#6246EA]" />
                    Receive Test OTP
                  </Button>
                )}
              </div>

              {!authPerm.allowed ? (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                  {authPerm.reason}
                </div>
              ) : (
                <div className="space-y-3">
                  {isMismatch && (
                    <div>
                      <label
                        htmlFor="det-mismatch-reason"
                        className="block text-xs font-medium text-red-900 mb-1"
                      >
                        Discrepancy Reason (Required — Variance exceeds ±{thresholds.reconTolerance}
                        %)
                      </label>
                      <input
                        id="det-mismatch-reason"
                        type="text"
                        value={discrepancyReason}
                        onChange={(e) => setDiscrepancyReason(e.target.value)}
                        placeholder="Describe observed shortage/excess for Regional investigation..."
                        className="w-full h-9 rounded-lg border border-red-300 bg-white px-3 text-xs"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-end gap-2.5">
                    <div>
                      <label htmlFor="det-otp" className="block text-xs font-medium text-gray-700 mb-1">
                        6-Digit Closure OTP
                      </label>
                      <input
                        id="det-otp"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => {
                          setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                          setOtpError(null);
                        }}
                        placeholder="••••••"
                        data-testid="details-otp-input"
                        className="w-44 h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm font-mono tracking-[0.35em]"
                      />
                    </div>
                    <Button
                      variant="primary"
                      onClick={handleAuthorizeOtp}
                      data-testid="details-verify-otp-btn"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      {isMismatch ? 'Authorize & Escalate Mismatch' : 'Verify OTP & Close'}
                    </Button>
                  </div>
                  {otpError && (
                    <p role="alert" className="text-xs text-red-600 font-medium">
                      {otpError}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 5. Variance Investigation Panel (Strictly Permission-Gated for Resolution) */}
          {(record.st === 'mis' || supplement.investigation) && (
            <section
              aria-label="Variance investigation"
              className="bg-white border border-red-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
            >
              <div className="px-4 py-3 bg-red-50/60 border-b border-red-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-red-600" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-red-900">
                    Variance Investigation & Resolution
                  </h2>
                </div>
                <StatusBadge
                  tone={
                    INVESTIGATION_TONE[supplement.investigation?.status || 'Pending Review']
                  }
                >
                  {supplement.investigation?.status || 'Pending Review'}
                </StatusBadge>
              </div>

              <div className="p-4 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100 sm:col-span-2">
                    <div className="text-[11px] text-gray-500">Recorded Discrepancy Reason</div>
                    <p className="text-gray-900 font-medium mt-1">
                      {supplement.investigation?.reason ||
                        record.delay ||
                        'Variance exceeded configured tolerance on delivery closure.'}
                    </p>
                  </div>
                  <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                    <div className="text-[11px] text-gray-500">Reviewer Information</div>
                    <div className="font-medium text-gray-900 mt-1">
                      {supplement.investigation?.reviewerName || 'Unassigned'}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {supplement.investigation?.reviewedAt
                        ? `${supplement.investigation.reviewerRole} · ${supplement.investigation.reviewedAt}`
                        : 'Awaiting Regional Management review'}
                    </div>
                  </div>
                </div>

                {/* Role-gated resolution form */}
                {resolvePerm.allowed ? (
                  <div className="rounded-lg border border-gray-200 bg-[#F9FAFB] p-3.5 space-y-3">
                    <div className="text-xs font-semibold text-gray-900">
                      Regional Management Review Action
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="inv-status" className="block text-[11px] text-gray-600 mb-1">
                          Review Status
                        </label>
                        <select
                          id="inv-status"
                          value={invStatus}
                          onChange={(e) => setInvStatus(e.target.value as InvestigationStatus)}
                          data-testid="investigation-status-select"
                          className="w-full h-8.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs"
                        >
                          <option value="Pending Review">Pending Review</option>
                          <option value="Under Investigation">Under Investigation</option>
                          <option value="Approved with Variance">Approved with Variance</option>
                          <option value="Claim Raised">Claim Raised</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="inv-note" className="block text-[11px] text-gray-600 mb-1">
                          Investigation / Resolution Note <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="inv-note"
                          type="text"
                          value={invNote}
                          onChange={(e) => {
                            setInvNote(e.target.value);
                            setInvError(null);
                          }}
                          placeholder="Enter calibration check result, transporter claim ID, or approval justification..."
                          data-testid="investigation-note-input"
                          className="w-full h-8.5 rounded-lg border border-gray-200 bg-white px-2.5 text-xs"
                        />
                      </div>
                    </div>
                    {invError && <p className="text-[11px] text-red-600">{invError}</p>}
                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={handleUpdateInvestigation}
                        data-testid="save-investigation-btn"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Save Investigation Decision
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    role="note"
                    data-testid="investigation-readonly-notice"
                    className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 flex items-start gap-2 text-xs text-amber-900"
                  >
                    <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      <strong>Read-Only Permission:</strong> {resolvePerm.reason} Site Operations
                      can upload supporting variance evidence below, but cannot approve or clear
                      mismatches.
                    </span>
                  </div>
                )}

                {/* Resolution History */}
                {supplement.investigation && supplement.investigation.resolutionHistory.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                      Resolution History
                    </div>
                    <ol className="space-y-2">
                      {supplement.investigation.resolutionHistory.map((entry) => (
                        <li
                          key={entry.id}
                          className="rounded-lg border border-gray-100 bg-white p-2.5 flex flex-col gap-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <StatusBadge tone={INVESTIGATION_TONE[entry.status]}>
                              {entry.status}
                            </StatusBadge>
                            <span className="text-[11px] text-gray-500 tabular-nums">
                              {entry.actor} ({entry.role}) · {entry.timestamp}
                            </span>
                          </div>
                          <p className="text-gray-700">{entry.note}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right Sidebar: Documents & Audit Trail */}
        <aside className="space-y-5">
          {/* Uploaded Documents */}
          <section className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5" />
                Documents ({supplement.documents.length})
              </h2>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Upload document type"
                value={docCategory}
                onChange={(e) =>
                  setDocCategory(e.target.value as DecantationDocument['category'])
                }
                className="flex-1 h-8 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-700"
              >
                <option value="Invoice">Invoice</option>
                <option value="Delivery Challan">Delivery Challan</option>
                <option value="ATG Dip Slip">ATG Dip Slip</option>
                <option value="Variance Evidence">Variance Evidence</option>
              </select>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={handleDocumentUpload}
                className="hidden"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload
              </Button>
            </div>

            <ul className="divide-y divide-gray-100 border border-gray-200/80 rounded-lg overflow-hidden">
              {supplement.documents.map((doc) => (
                <li key={doc.id} className="p-2.5 text-xs bg-[#F9FAFB]/70">
                  <div className="flex items-start gap-2">
                    <FileText className="h-3.5 w-3.5 text-[#6246EA] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-gray-900 truncate">{doc.name}</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {doc.category} · {doc.sizeLabel} · {doc.uploadedAt}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Authorization History & Audit Trail */}
          <section className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" />
              Authorization & Audit Trail
            </h2>

            {supplement.authorizedBy && (
              <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-semibold">Authorized by {supplement.authorizedBy}</div>
                  <div className="text-[11px] text-emerald-800">{supplement.authorizedAt}</div>
                </div>
              </div>
            )}

            <ol className="space-y-3 border-l-2 border-gray-100 pl-3 ml-1.5">
              {supplement.auditTrail.map((ev) => (
                <li key={ev.id} className="relative text-xs">
                  <span
                    className="absolute -left-[17px] top-1 h-2 w-2 rounded-full bg-[#6246EA] ring-2 ring-white"
                    aria-hidden="true"
                  />
                  <div className="font-medium text-gray-900">{ev.action}</div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {ev.actor} ({ev.role}) · <span className="tabular-nums">{ev.timestamp}</span>
                  </div>
                  <p className="text-[11px] text-gray-600 mt-1 leading-relaxed">{ev.detail}</p>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
