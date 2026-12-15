import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gauge,
  KeyRound,
  Paperclip,
  Radio,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  BASE_STATIONS,
  FUELS,
  TRANSPORTERS,
  formatNum,
  getDepotForStation,
  getTankAtgReading,
} from '../../data/fuelmasterEngine';
import {
  canAuthorizeDecantation,
  computeDeliveryQuantities,
  validateStage1DeliveryDetails,
  validateStage2StockMeasurement,
  validateStage3Verification,
  verifyDecantationAuthorization,
  type DecantationAuditEvent,
  type DecantationDocument,
  type DecantationDraft,
  type DecantationSupplement,
  type ReadingSource,
} from '../../data/decantationWorkflow';
import type { DecantationChamber, FuelKey } from '../../types/fuelmaster';
import { Button, FuelDot, StatusBadge } from '../ui/Primitives';
import { DataTable } from '../ui/DataTable';

interface DecantationWorkflowPanelProps {
  initialDraft?: DecantationDraft | null;
  onBack: () => void;
  onSaveDraft: (draft: DecantationDraft) => void;
  onCompleted: (recordId: string, supplement: DecantationSupplement, draftId?: string) => void;
}

const STAGES: Array<{
  num: 1 | 2 | 3 | 4;
  title: string;
  stepsLabel: string;
  subSteps: string[];
}> = [
  {
    num: 1,
    title: 'Delivery Details',
    stepsLabel: 'Steps 1–3',
    subSteps: ['1. Create delivery', '2. Select tank & fuel', '3. Tanker & invoice info'],
  },
  {
    num: 2,
    title: 'Stock Measurement',
    stepsLabel: 'Steps 4–6',
    subSteps: ['4. Opening stock', '5. Received quantity', '6. Closing stock'],
  },
  {
    num: 3,
    title: 'Delivery Verification',
    stepsLabel: 'Step 7',
    subSteps: ['7. Compare declared, expected & measured'],
  },
  {
    num: 4,
    title: 'Authorization & Closure',
    stepsLabel: 'Step 8',
    subSteps: ['8. OTP authorization & closure'],
  },
];

function nowTimeLabel(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `13 Dec 2026, ${hh}:${mm}`;
}

export function DecantationWorkflowPanel({
  initialDraft,
  onBack,
  onSaveDraft,
  onCompleted,
}: DecantationWorkflowPanelProps) {
  const {
    currentUser,
    role,
    assignedSite,
    selectedBranches,
    decantations,
    createDecantation,
    updateDecantation,
    closeDecantationWithOtp,
    thresholds,
    showToast,
  } = useApp();

  const isRO = role === 'Site In-charge';
  const defaultSite = initialDraft?.site || (isRO ? assignedSite : selectedBranches[0] || 'STN-001');
  const initialStation = BASE_STATIONS[defaultSite] || BASE_STATIONS['STN-001'];
  const initialTank =
    initialStation.tanks.find((t) => t.id === initialDraft?.tankId) || initialStation.tanks[0];

  const [draftId] = useState<string>(() => initialDraft?.draftId || `DRF-${Date.now()}`);
  const [stage, setStage] = useState<1 | 2 | 3 | 4>(initialDraft?.stage || 1);

  // Stage 1: Delivery Details (Steps 1–3)
  const [site, setSite] = useState<string>(defaultSite);
  const [tankId, setTankId] = useState<string>(initialTank.id);
  const [invoiceNo, setInvoiceNo] = useState<string>(
    initialDraft?.invoiceNo ?? `INV-${483200 + decantations.length * 11}`
  );
  const [vehicleNo, setVehicleNo] = useState<string>(initialDraft?.vehicleNo ?? 'MH04DK8812');
  const [transporter, setTransporter] = useState<string>(initialDraft?.transporter ?? TRANSPORTERS[0]);
  const [declaredQty, setDeclaredQty] = useState<string>(initialDraft?.declaredQty ?? '8000');

  // Stage 2: Stock Measurement (Steps 4–6)
  const [openingStock, setOpeningStock] = useState<string>(
    initialDraft?.openingStock ?? String(initialTank.s)
  );
  const [openingSource, setOpeningSource] = useState<ReadingSource>(
    initialDraft?.openingSource ?? 'ATG'
  );
  const [openingCapturedAt, setOpeningCapturedAt] = useState<string>(
    initialDraft?.openingCapturedAt ?? '13 Dec 2026, 11:10'
  );
  const [dispensedDuringDelivery, setDispensedDuringDelivery] = useState<string>(
    initialDraft?.dispensedDuringDelivery ?? '140'
  );
  const [closingStock, setClosingStock] = useState<string>(
    initialDraft?.closingStock ??
      String(Math.min(initialTank.c, initialTank.s + 8000 - 140))
  );
  const [closingSource, setClosingSource] = useState<ReadingSource>(
    initialDraft?.closingSource ?? 'ATG'
  );
  const [closingCapturedAt, setClosingCapturedAt] = useState<string>(
    initialDraft?.closingCapturedAt ?? '13 Dec 2026, 11:46'
  );
  const [useDirectAtgDelivery, setUseDirectAtgDelivery] = useState<boolean>(
    initialDraft?.useDirectAtgDelivery ?? false
  );
  const [measuredReceivedQty, setMeasuredReceivedQty] = useState<string>(
    initialDraft?.measuredReceivedQty ?? '7985'
  );
  const [density, setDensity] = useState<string>(
    initialDraft?.density ??
      (initialTank.f === 'lpg' ? '' : initialTank.f === 'petrol' ? '743.2' : '833.4')
  );
  const [temp, setTemp] = useState<string>(initialDraft?.temp ?? '28.1');

  // Stage 3: Verification & Discrepancy
  const [delayRemarks, setDelayRemarks] = useState<string>(initialDraft?.delayRemarks ?? '');
  const [discrepancyReason, setDiscrepancyReason] = useState<string>(
    initialDraft?.discrepancyReason ?? ''
  );

  // Documents
  const [documents, setDocuments] = useState<DecantationDocument[]>(initialDraft?.documents ?? []);
  const [docCategory, setDocCategory] =
    useState<DecantationDocument['category']>('Invoice');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Stage 4: Authorization & Closure
  const [createdRecordId, setCreatedRecordId] = useState<string | null>(
    initialDraft?.createdRecordId ?? null
  );
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpDispatchedAt, setOtpDispatchedAt] = useState<string | null>(null);
  const [confirmChecked, setConfirmChecked] = useState<boolean>(false);

  // Field validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const station = BASE_STATIONS[site] || BASE_STATIONS['STN-001'];
  const tank = station.tanks.find((t) => t.id === tankId) || station.tanks[0];
  const fuel: FuelKey = tank?.f || 'petrol';
  const depot = getDepotForStation(site);
  const atgTelemetry = useMemo(() => getTankAtgReading(site, tank.id), [site, tank.id]);

  const createdRecord = useMemo(
    () => (createdRecordId ? decantations.find((d) => d.id === createdRecordId) || null : null),
    [createdRecordId, decantations]
  );

  const verification = useMemo(
    () =>
      computeDeliveryQuantities({
        declaredQty: Number(declaredQty) || 0,
        openingStock: Number(openingStock) || 0,
        closingStock: Number(closingStock) || 0,
        dispensedDuringDelivery: Number(dispensedDuringDelivery) || 0,
        directMeasuredQty: useDirectAtgDelivery ? Number(measuredReceivedQty) || 0 : null,
        tankCapacity: tank.c,
        tolerancePct: thresholds.reconTolerance,
      }),
    [
      closingStock,
      declaredQty,
      dispensedDuringDelivery,
      measuredReceivedQty,
      openingStock,
      tank.c,
      thresholds.reconTolerance,
      useDirectAtgDelivery,
    ]
  );

  const authPermission = useMemo(
    () => canAuthorizeDecantation(currentUser, role, site),
    [currentUser, role, site]
  );

  const handleSiteChange = (nextSite: string) => {
    setSite(nextSite);
    const nextTank = BASE_STATIONS[nextSite].tanks[0];
    setTankId(nextTank.id);
    setOpeningStock(String(nextTank.s));
    setOpeningSource('ATG');
    setOpeningCapturedAt(nowTimeLabel());
    const qtyNum = Number(declaredQty) || 0;
    const dispNum = Number(dispensedDuringDelivery) || 0;
    setClosingStock(String(Math.min(nextTank.c, nextTank.s + qtyNum - dispNum)));
    setDensity(nextTank.f === 'lpg' ? '' : nextTank.f === 'petrol' ? '743.2' : '833.4');
    setErrors({});
  };

  const handleTankChange = (nextTankId: string) => {
    setTankId(nextTankId);
    const nextTank = station.tanks.find((t) => t.id === nextTankId);
    if (!nextTank) return;
    setOpeningStock(String(nextTank.s));
    setOpeningSource('ATG');
    setOpeningCapturedAt(nowTimeLabel());
    const qtyNum = Number(declaredQty) || 0;
    const dispNum = Number(dispensedDuringDelivery) || 0;
    setClosingStock(String(Math.min(nextTank.c, nextTank.s + qtyNum - dispNum)));
    setDensity(nextTank.f === 'lpg' ? '' : nextTank.f === 'petrol' ? '743.2' : '833.4');
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.tankId;
      delete copy.declaredQty;
      return copy;
    });
  };

  const handleCaptureOpeningAtg = () => {
    setOpeningStock(String(tank.s));
    setOpeningSource('ATG');
    setOpeningCapturedAt(nowTimeLabel());
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.openingStock;
      return copy;
    });
    showToast(`Captured live ATG opening dip for ${tank.id}: ${formatNum(tank.s)} L`);
  };

  const handleCaptureClosingAtg = () => {
    const openVal = Number(openingStock) || tank.s;
    const declVal = Number(declaredQty) || 0;
    const dispVal = Number(dispensedDuringDelivery) || 0;
    const simulatedClosing = Math.min(tank.c, Math.max(openVal, openVal + declVal - dispVal - 12));
    setClosingStock(String(simulatedClosing));
    setClosingSource('ATG');
    setClosingCapturedAt(nowTimeLabel());
    setErrors((prev) => {
      const copy = { ...prev };
      delete copy.closingStock;
      return copy;
    });
    showToast(`Captured live ATG closing dip for ${tank.id}: ${formatNum(simulatedClosing)} L`);
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added: DecantationDocument[] = Array.from(files).map((file, idx) => ({
      id: `DOC-${Date.now()}-${idx}`,
      name: file.name,
      category: docCategory,
      sizeLabel:
        file.size >= 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`,
      uploadedAt: nowTimeLabel(),
      uploadedBy: currentUser?.name || 'Site Operator',
    }));
    setDocuments((prev) => [...added, ...prev]);
    showToast(`Attached ${added.length} document${added.length > 1 ? 's' : ''} (${docCategory})`);
    e.target.value = '';
  };

  const handleAddSampleDocument = () => {
    const name = `${invoiceNo.trim() || 'DELIVERY'}_${docCategory.replace(/\s+/g, '_')}.pdf`;
    const doc: DecantationDocument = {
      id: `DOC-${Date.now()}`,
      name,
      category: docCategory,
      sizeLabel: '184 KB',
      uploadedAt: nowTimeLabel(),
      uploadedBy: currentUser?.name || 'Site Operator',
    };
    setDocuments((prev) => [doc, ...prev]);
    showToast(`Attached ${name}`);
  };

  const buildCurrentDraft = (overrideStage?: 1 | 2 | 3 | 4): DecantationDraft => ({
    draftId,
    savedAt: nowTimeLabel(),
    savedBy: currentUser?.name || 'Site Operations',
    stage: overrideStage ?? stage,
    site,
    tankId: tank.id,
    invoiceNo,
    vehicleNo,
    transporter,
    declaredQty,
    openingStock,
    openingSource,
    openingCapturedAt,
    closingStock,
    closingSource,
    closingCapturedAt,
    dispensedDuringDelivery,
    measuredReceivedQty,
    useDirectAtgDelivery,
    density,
    temp,
    delayRemarks,
    discrepancyReason,
    documents,
    createdRecordId,
  });

  const handleSaveDraftClick = () => {
    onSaveDraft(buildCurrentDraft());
  };

  const validateCurrentStage = (targetStage: 1 | 2 | 3): boolean => {
    if (targetStage === 1) {
      const stageErrors = validateStage1DeliveryDetails({
        site,
        tankId: tank.id,
        invoiceNo,
        vehicleNo,
        transporter,
        declaredQty,
        existingRecords: decantations,
        excludeRecordId: createdRecordId,
      });
      setErrors(stageErrors);
      return Object.keys(stageErrors).length === 0;
    }
    if (targetStage === 2) {
      const stageErrors = validateStage2StockMeasurement({
        openingStock,
        closingStock,
        dispensedDuringDelivery,
        measuredReceivedQty,
        useDirectAtgDelivery,
        tankCapacity: tank.c,
        fuel,
        density,
        temp,
      });
      setErrors(stageErrors);
      return Object.keys(stageErrors).length === 0;
    }
    const stageErrors = validateStage3Verification({
      isMismatch: verification.isMismatch,
      discrepancyReason,
    });
    setErrors(stageErrors);
    return Object.keys(stageErrors).length === 0;
  };

  const handleNext = () => {
    if (stage === 1) {
      if (!validateCurrentStage(1)) return;
      // Refresh sensible closing estimate if untouched
      if (!initialDraft) {
        const openVal = Number(openingStock) || tank.s;
        const declVal = Number(declaredQty) || 0;
        const dispVal = Number(dispensedDuringDelivery) || 0;
        setClosingStock(String(Math.min(tank.c, Math.max(openVal, openVal + declVal - dispVal))));
      }
      setStage(2);
      return;
    }
    if (stage === 2) {
      if (!validateCurrentStage(2)) return;
      setStage(3);
      return;
    }
    if (stage === 3) {
      if (!validateCurrentStage(3)) return;
      const chamber: DecantationChamber[] = [
        {
          f: fuel,
          tank: tank.id,
          inv: verification.declaredQty,
          recv: verification.measuredReceivedQty,
          dens: fuel === 'lpg' ? null : Number(density) || 743.0,
          temp: Number(temp) || 28.0,
        },
      ];
      if (!createdRecordId) {
        const created = createDecantation({
          site,
          depot,
          inv: invoiceNo.trim().toUpperCase(),
          veh: vehicleNo.trim().toUpperCase(),
          tr: transporter,
          ch: chamber,
          created: '13 Dec, 11:12',
          arr: openingCapturedAt,
          start: '11:14',
          end: '11:48',
          delay: verification.isMismatch ? discrepancyReason.trim() : delayRemarks.trim(),
        });
        updateDecantation(created.id, {
          st: 'otp',
          ch: chamber,
          delay: verification.isMismatch ? discrepancyReason.trim() : delayRemarks.trim(),
        });
        setCreatedRecordId(created.id);
      } else {
        updateDecantation(createdRecordId, {
          st: 'otp',
          ch: chamber,
          delay: verification.isMismatch ? discrepancyReason.trim() : delayRemarks.trim(),
        });
      }
      setOtpDispatchedAt(nowTimeLabel());
      setOtpInput('');
      setOtpError(null);
      setStage(4);
    }
  };

  const handleAuthorizeAndClose = () => {
    if (!createdRecord) return;
    if (!confirmChecked) {
      setOtpError('Confirm that delivery quantities and stock readings have been verified.');
      return;
    }
    const result = verifyDecantationAuthorization({
      record: createdRecord,
      otpInput,
      user: currentUser,
      role,
      tolerancePct: thresholds.reconTolerance,
      discrepancyReason: verification.isMismatch ? discrepancyReason.trim() : delayRemarks.trim(),
    });
    if (!result.ok) {
      setOtpError(result.error);
      return;
    }

    closeDecantationWithOtp(
      createdRecord.id,
      verification.isMismatch ? discrepancyReason.trim() : delayRemarks.trim()
    );

    const actor = currentUser?.name || 'Site Operator';
    const auditTrail: DecantationAuditEvent[] = [
      {
        id: `${createdRecord.id}-a1`,
        timestamp: '13 Dec 2026, 11:12',
        actor,
        role,
        action: 'Delivery Created',
        detail: `Invoice ${createdRecord.inv} created for ${site} (${tank.id} · ${FUELS[fuel].name}) via ${createdRecord.veh}.`,
      },
      {
        id: `${createdRecord.id}-a2`,
        timestamp: openingCapturedAt,
        actor,
        role,
        action: `Opening Stock Recorded (${openingSource})`,
        detail: `Opening stock ${formatNum(verification.openingStock)} L captured via ${openingSource}.`,
      },
      {
        id: `${createdRecord.id}-a3`,
        timestamp: closingCapturedAt,
        actor,
        role,
        action: `Closing Stock & Receipt Recorded (${closingSource})`,
        detail: `Closing stock ${formatNum(verification.closingStock)} L · Concurrent dispensing ${formatNum(
          verification.dispensedDuringDelivery
        )} L · Measured receipt ${formatNum(verification.measuredReceivedQty)} L.`,
      },
      result.auditEntry,
    ];

    const supplement: DecantationSupplement = {
      openingReading: {
        value: verification.openingStock,
        source: openingSource,
        capturedAt: openingCapturedAt,
        capturedBy: openingSource === 'ATG' ? 'ATG Controller' : actor,
      },
      closingReading: {
        value: verification.closingStock,
        source: closingSource,
        capturedAt: closingCapturedAt,
        capturedBy: closingSource === 'ATG' ? 'ATG Controller' : actor,
      },
      dispensedDuringDelivery: verification.dispensedDuringDelivery,
      readingMethodNote: useDirectAtgDelivery
        ? 'Direct ATG delivery meter reading recorded'
        : 'Computed from closing − opening stock plus concurrent dispensing',
      documents:
        documents.length > 0
          ? documents
          : [
              {
                id: `${createdRecord.id}-auto-inv`,
                name: `${createdRecord.inv}_Invoice_Ref.pdf`,
                category: 'Invoice',
                sizeLabel: '196 KB',
                uploadedAt: nowTimeLabel(),
                uploadedBy: actor,
              },
            ],
      investigation:
        result.nextStatus === 'mis'
          ? {
              reason: discrepancyReason.trim(),
              status: 'Pending Review',
              reviewerName: null,
              reviewerRole: null,
              reviewedAt: null,
              resolutionHistory: [
                {
                  id: `${createdRecord.id}-inv-0`,
                  status: 'Pending Review',
                  note: `Escalated automatically because variance (${verification.variancePct.toFixed(
                    2
                  )}%) exceeded ±${thresholds.reconTolerance}% policy threshold.`,
                  actor,
                  role,
                  timestamp: nowTimeLabel(),
                },
              ],
            }
          : undefined,
      auditTrail,
      authorizedBy: actor,
      authorizedAt: nowTimeLabel(),
    };

    onCompleted(createdRecord.id, supplement, initialDraft?.draftId);
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Button variant="secondary" size="sm" onClick={onBack} aria-label="Back to Deliveries">
            <ArrowLeft className="h-3.5 w-3.5" />
            Deliveries
          </Button>
          <div>
            <h1 className="text-xl font-semibold text-gray-900 tracking-tight">
              {initialDraft ? 'Resume Delivery Workflow' : 'Create Fuel Delivery'}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              4-stage guided decantation covering all 8 FuelMaster operational steps
              {createdRecordId ? ` · Record ${createdRecordId}` : ''}
            </p>
          </div>
        </div>
        {stage < 4 && (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleSaveDraftClick}
              data-testid="save-draft-btn"
            >
              <Save className="h-3.5 w-3.5 text-gray-500" />
              Save Draft
            </Button>
          </div>
        )}
      </div>

      {/* 4-Stage Visual Progress Bar (grouping all 8 business steps) */}
      <nav
        aria-label="Delivery workflow stages"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        {STAGES.map((st) => {
          const isComplete = st.num < stage;
          const isCurrent = st.num === stage;
          const canJump = st.num < stage || (st.num === 4 && Boolean(createdRecordId));
          return (
            <button
              key={st.num}
              type="button"
              disabled={!canJump && !isCurrent}
              onClick={() => {
                if (canJump) setStage(st.num);
              }}
              className={`rounded-xl border p-3 text-left transition-all ${
                isCurrent
                  ? 'bg-[#F4F3FF] border-[#6246EA] shadow-[0_1px_2px_rgba(98,70,234,0.12)]'
                  : isComplete
                  ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50 cursor-pointer'
                  : 'bg-white border-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-gray-500">
                  Stage {st.num} · {st.stepsLabel}
                </span>
                <span
                  className={`h-5 w-5 rounded-full inline-flex items-center justify-center text-[11px] font-semibold ${
                    isCurrent
                      ? 'bg-[#6246EA] text-white'
                      : isComplete
                      ? 'bg-emerald-600 text-white'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {isComplete ? <Check className="h-3 w-3" /> : st.num}
                </span>
              </div>
              <div
                className={`text-sm font-semibold mt-1 ${
                  isCurrent ? 'text-[#5238D4]' : isComplete ? 'text-gray-900' : 'text-gray-500'
                }`}
              >
                {st.title}
              </div>
              <div className="mt-1 space-y-0.5">
                {st.subSteps.map((sub) => (
                  <div key={sub} className="text-[11px] text-gray-500 truncate">
                    {sub}
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </nav>

      {/* Main Responsive Split: Left Workflow Form + Right Persistent Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
        <div className="bg-white border border-gray-200/90 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6246EA]">
                Stage {stage} of 4 · {STAGES[stage - 1].stepsLabel}
              </div>
              <h2 className="text-base font-semibold text-gray-900 mt-0.5">
                {STAGES[stage - 1].title}
              </h2>
            </div>
            <StatusBadge tone={verification.isMismatch && stage >= 3 ? 'danger' : 'purple'}>
              {stage === 4
                ? 'Awaiting OTP'
                : verification.isMismatch && stage >= 3
                ? 'Variance Flagged'
                : 'In Progress'}
            </StatusBadge>
          </div>

          <div className="p-5 space-y-6">
            {/* STAGE 1: DELIVERY DETAILS (STEPS 1-3) */}
            {stage === 1 && (
              <>
                {/* Step 1: Retail Outlet & Depot */}
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                    <span className="h-5 w-5 rounded-md bg-gray-100 text-gray-700 inline-flex items-center justify-center font-mono text-[11px]">
                      1
                    </span>
                    Retail Outlet & Supply Depot
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="wf-site" className="block text-xs font-medium text-gray-700 mb-1">
                        Retail Outlet <span className="text-red-500">*</span>
                      </label>
                      <select
                        id="wf-site"
                        value={site}
                        disabled={isRO}
                        onChange={(e) => handleSiteChange(e.target.value)}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs bg-white disabled:bg-gray-50 focus:outline-none focus:border-[#6246EA]"
                      >
                        {(isRO ? [assignedSite] : selectedBranches).map((c) => (
                          <option key={c} value={c}>
                            {c} · {BASE_STATIONS[c].name}
                          </option>
                        ))}
                      </select>
                      {errors.site && <p className="text-[11px] text-red-600 mt-1">{errors.site}</p>}
                    </div>
                    <div>
                      <label htmlFor="wf-depot" className="block text-xs font-medium text-gray-700 mb-1">
                        Supply Depot
                      </label>
                      <input
                        id="wf-depot"
                        type="text"
                        readOnly
                        value={depot}
                        className="w-full h-9 rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs text-gray-700"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2: Select Receiving Tank & Fuel */}
                <div className="space-y-3 pt-4 border-t border-gray-100">
                  <div className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                    <span className="h-5 w-5 rounded-md bg-gray-100 text-gray-700 inline-flex items-center justify-center font-mono text-[11px]">
                      2
                    </span>
                    Select Receiving Tank & Fuel Product
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {station.tanks.map((t) => {
                      const pct = Math.round((t.s / t.c) * 100);
                      const ullage = Math.max(0, t.c - t.s);
                      const active = t.id === tank.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleTankChange(t.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[#6246EA] bg-[#F4F3FF]/60 ring-1 ring-[#6246EA]/25'
                              : 'border-gray-200 bg-white hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <FuelDot fuel={t.f} suffix={t.id} />
                            <span className="font-mono text-xs font-semibold text-gray-800 tabular-nums">
                              {pct}% full
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, pct)}%`,
                                backgroundColor: FUELS[t.f].color,
                              }}
                            />
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-gray-500 font-mono tabular-nums">
                            <span>
                              Stock {formatNum(t.s)} / {formatNum(t.c)} L
                            </span>
                            <span className="text-gray-700 font-medium">
                              Ullage {formatNum(ullage)} L
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {errors.tankId && <p className="text-[11px] text-red-600">{errors.tankId}</p>}
                </div>

                {/* Step 3: Tanker & Invoice Information */}
                <div className="space-y-3 pt-4 border-t border-gray-100">
                  <div className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                    <span className="h-5 w-5 rounded-md bg-gray-100 text-gray-700 inline-flex items-center justify-center font-mono text-[11px]">
                      3
                    </span>
                    Tanker & Invoice Information
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="wf-invoice" className="block text-xs font-medium text-gray-700 mb-1">
                        Invoice Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wf-invoice"
                        type="text"
                        value={invoiceNo}
                        onChange={(e) => {
                          setInvoiceNo(e.target.value);
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.invoiceNo;
                            return copy;
                          });
                        }}
                        placeholder="e.g. INV-483210"
                        className={`w-full h-9 rounded-lg border px-3 text-xs font-mono uppercase focus:outline-none ${
                          errors.invoiceNo
                            ? 'border-red-400 bg-red-50/40'
                            : 'border-gray-200 focus:border-[#6246EA]'
                        }`}
                      />
                      {errors.invoiceNo && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">
                          {errors.invoiceNo}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="wf-declared" className="block text-xs font-medium text-gray-700 mb-1">
                        Invoice Declared Quantity (L) <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wf-declared"
                        type="number"
                        min={1}
                        step={500}
                        value={declaredQty}
                        onChange={(e) => {
                          setDeclaredQty(e.target.value);
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.declaredQty;
                            return copy;
                          });
                        }}
                        className={`w-full h-9 rounded-lg border px-3 text-xs font-mono focus:outline-none ${
                          errors.declaredQty
                            ? 'border-red-400 bg-red-50/40'
                            : 'border-gray-200 focus:border-[#6246EA]'
                        }`}
                      />
                      <div className="text-[11px] text-gray-400 mt-1 tabular-nums">
                        Tank {tank.id} capacity {formatNum(tank.c)} L · Available ullage{' '}
                        {formatNum(Math.max(0, tank.c - tank.s))} L
                      </div>
                      {errors.declaredQty && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">
                          {errors.declaredQty}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="wf-vehicle" className="block text-xs font-medium text-gray-700 mb-1">
                        Tanker Vehicle Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wf-vehicle"
                        type="text"
                        value={vehicleNo}
                        onChange={(e) => {
                          setVehicleNo(e.target.value);
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.vehicleNo;
                            return copy;
                          });
                        }}
                        placeholder="MH04DK8812"
                        className={`w-full h-9 rounded-lg border px-3 text-xs font-mono uppercase focus:outline-none ${
                          errors.vehicleNo
                            ? 'border-red-400 bg-red-50/40'
                            : 'border-gray-200 focus:border-[#6246EA]'
                        }`}
                      />
                      {errors.vehicleNo && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">
                          {errors.vehicleNo}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="wf-transporter" className="block text-xs font-medium text-gray-700 mb-1">
                        Transporter <span className="text-red-500">*</span>
                      </label>
                      <select
                        id="wf-transporter"
                        value={transporter}
                        onChange={(e) => setTransporter(e.target.value)}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs bg-white focus:outline-none focus:border-[#6246EA]"
                      >
                        {TRANSPORTERS.map((tr) => (
                          <option key={tr} value={tr}>
                            {tr}
                          </option>
                        ))}
                      </select>
                      {errors.transporter && (
                        <p className="text-[11px] text-red-600 mt-1">{errors.transporter}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Supporting Documents Upload */}
                <div className="space-y-2.5 pt-4 border-t border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-gray-900 flex items-center gap-1.5">
                      <Paperclip className="h-3.5 w-3.5 text-gray-500" />
                      Delivery Documents (Invoice / Challan)
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Document category"
                        value={docCategory}
                        onChange={(e) =>
                          setDocCategory(e.target.value as DecantationDocument['category'])
                        }
                        className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-xs text-gray-700"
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
                        onChange={handleFileAttach}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="h-3.5 w-3.5 text-gray-500" />
                        Upload File
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleAddSampleDocument}
                      >
                        + Attach Sample PDF
                      </Button>
                    </div>
                  </div>
                  {documents.length > 0 ? (
                    <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
                      {documents.map((doc) => (
                        <li
                          key={doc.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-[#F9FAFB]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-3.5 w-3.5 text-[#6246EA] shrink-0" />
                            <span className="font-medium text-gray-800 truncate">{doc.name}</span>
                            <span className="text-[11px] text-gray-500 shrink-0">
                              {doc.category} · {doc.sizeLabel}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${doc.name}`}
                            onClick={() =>
                              setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
                            }
                            className="text-gray-400 hover:text-red-600 p-1 rounded cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-gray-500">
                      Optional in this step. Upload depot invoice or delivery challan for audit traceability.
                    </p>
                  )}
                </div>
              </>
            )}

            {/* STAGE 2: STOCK MEASUREMENT (STEPS 4-6) */}
            {stage === 2 && (
              <>
                <div className="rounded-xl bg-[#F8F9FA] border border-gray-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Radio
                      className={`h-3.5 w-3.5 ${
                        atgTelemetry.online ? 'text-emerald-600' : 'text-red-500'
                      }`}
                    />
                    <span className="font-medium text-gray-800">
                      {atgTelemetry.deviceId} ({tank.id} · {FUELS[fuel].name})
                    </span>
                    <StatusBadge tone={atgTelemetry.online ? 'success' : 'danger'}>
                      {atgTelemetry.online ? 'ATG Online' : 'ATG Offline — Manual Dip'}
                    </StatusBadge>
                  </div>
                  <span className="text-[11px] text-gray-500 font-mono tabular-nums">
                    Probe temp {atgTelemetry.probeTempC}°C · Last poll {atgTelemetry.lastReading}
                  </span>
                </div>

                {/* Step 4: Opening Stock */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                      <span className="h-5 w-5 rounded-md bg-gray-100 text-gray-700 inline-flex items-center justify-center font-mono text-[11px]">
                        4
                      </span>
                      Capture Opening Stock
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={openingSource === 'ATG' ? 'primary' : 'secondary'}
                        onClick={handleCaptureOpeningAtg}
                      >
                        <Gauge className="h-3.5 w-3.5" />
                        Capture Live ATG
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={openingSource === 'Manual' ? 'primary' : 'secondary'}
                        onClick={() => {
                          setOpeningSource('Manual');
                          setOpeningCapturedAt(nowTimeLabel());
                        }}
                      >
                        Manual Dip
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="wf-opening" className="block text-xs font-medium text-gray-700 mb-1">
                        Opening Tank Stock (L) <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wf-opening"
                        type="number"
                        min={0}
                        max={tank.c}
                        value={openingStock}
                        onChange={(e) => {
                          setOpeningStock(e.target.value);
                          setOpeningSource('Manual');
                          setOpeningCapturedAt(nowTimeLabel());
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.openingStock;
                            return copy;
                          });
                        }}
                        className={`w-full h-9 rounded-lg border px-3 text-xs font-mono focus:outline-none ${
                          errors.openingStock
                            ? 'border-red-400 bg-red-50/40'
                            : 'border-gray-200 focus:border-[#6246EA]'
                        }`}
                      />
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-gray-500">
                        <StatusBadge tone={openingSource === 'ATG' ? 'info' : 'warning'}>
                          Source: {openingSource}
                        </StatusBadge>
                        <span className="tabular-nums">Captured {openingCapturedAt}</span>
                      </div>
                      {errors.openingStock && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">
                          {errors.openingStock}
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg bg-[#F8F9FA] border border-gray-200/80 p-3 text-xs flex flex-col justify-center">
                      <div className="text-gray-500">Available Ullage at Opening</div>
                      <div className="font-mono font-semibold text-gray-900 text-sm mt-0.5 tabular-nums">
                        {formatNum(verification.availableUllage)} L
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        Capacity {formatNum(tank.c)} L · Invoice {formatNum(verification.declaredQty)} L
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 5 & 6: Concurrent Dispensing, Closing Stock & Received Qty */}
                <div className="space-y-3 pt-4 border-t border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                      <span className="h-5 w-5 rounded-md bg-gray-100 text-gray-700 inline-flex items-center justify-center font-mono text-[11px]">
                        5–6
                      </span>
                      Closing Stock, Concurrent Dispensing & Received Quantity
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={closingSource === 'ATG' ? 'primary' : 'secondary'}
                        onClick={handleCaptureClosingAtg}
                      >
                        <Gauge className="h-3.5 w-3.5" />
                        Capture Closing ATG
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={closingSource === 'Manual' ? 'primary' : 'secondary'}
                        onClick={() => {
                          setClosingSource('Manual');
                          setClosingCapturedAt(nowTimeLabel());
                        }}
                      >
                        Manual Dip
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label htmlFor="wf-closing" className="block text-xs font-medium text-gray-700 mb-1">
                        Closing Tank Stock (L) <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wf-closing"
                        type="number"
                        min={0}
                        max={tank.c}
                        value={closingStock}
                        onChange={(e) => {
                          setClosingStock(e.target.value);
                          setClosingSource('Manual');
                          setClosingCapturedAt(nowTimeLabel());
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.closingStock;
                            return copy;
                          });
                        }}
                        className={`w-full h-9 rounded-lg border px-3 text-xs font-mono focus:outline-none ${
                          errors.closingStock
                            ? 'border-red-400 bg-red-50/40'
                            : 'border-gray-200 focus:border-[#6246EA]'
                        }`}
                      />
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-gray-500">
                        <StatusBadge tone={closingSource === 'ATG' ? 'info' : 'warning'}>
                          {closingSource}
                        </StatusBadge>
                        <span className="truncate">{closingCapturedAt}</span>
                      </div>
                      {errors.closingStock && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">
                          {errors.closingStock}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="wf-dispensed" className="block text-xs font-medium text-gray-700 mb-1">
                        Dispensed During Delivery (L)
                      </label>
                      <input
                        id="wf-dispensed"
                        type="number"
                        min={0}
                        value={dispensedDuringDelivery}
                        onChange={(e) => {
                          setDispensedDuringDelivery(e.target.value);
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.dispensedDuringDelivery;
                            return copy;
                          });
                        }}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs font-mono focus:outline-none focus:border-[#6246EA]"
                      />
                      <div className="text-[11px] text-gray-500 mt-1">
                        Forecourt sales metered while unloading
                      </div>
                      {errors.dispensedDuringDelivery && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">
                          {errors.dispensedDuringDelivery}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="wf-measured" className="block text-xs font-medium text-gray-700 mb-1">
                        Measured Received Qty (L)
                      </label>
                      <input
                        id="wf-measured"
                        type="number"
                        min={0}
                        disabled={!useDirectAtgDelivery}
                        value={
                          useDirectAtgDelivery
                            ? measuredReceivedQty
                            : String(verification.adjustedTankReceipt)
                        }
                        onChange={(e) => {
                          setMeasuredReceivedQty(e.target.value);
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.measuredReceivedQty;
                            return copy;
                          });
                        }}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs font-mono disabled:bg-gray-50 disabled:text-gray-700 focus:outline-none focus:border-[#6246EA]"
                      />
                      <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-gray-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useDirectAtgDelivery}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setUseDirectAtgDelivery(checked);
                            if (checked) {
                              setMeasuredReceivedQty(String(verification.adjustedTankReceipt));
                            }
                          }}
                          className="rounded border-gray-300 text-[#6246EA]"
                        />
                        Use direct ATG delivery meter reading
                      </label>
                      {errors.measuredReceivedQty && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">
                          {errors.measuredReceivedQty}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Sample Density & Temp */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
                    {fuel !== 'lpg' && (
                      <div>
                        <label htmlFor="wf-density" className="block text-xs font-medium text-gray-700 mb-1">
                          Hydrometer Density (kg/m³) <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="wf-density"
                          type="number"
                          step="0.1"
                          value={density}
                          onChange={(e) => {
                            setDensity(e.target.value);
                            setErrors((prev) => {
                              const copy = { ...prev };
                              delete copy.density;
                              return copy;
                            });
                          }}
                          className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs font-mono focus:outline-none focus:border-[#6246EA]"
                        />
                        {errors.density && (
                          <p role="alert" className="text-[11px] text-red-600 mt-1">
                            {errors.density}
                          </p>
                        )}
                      </div>
                    )}
                    <div>
                      <label htmlFor="wf-temp" className="block text-xs font-medium text-gray-700 mb-1">
                        Sample Temperature (°C) <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wf-temp"
                        type="number"
                        step="0.1"
                        value={temp}
                        onChange={(e) => {
                          setTemp(e.target.value);
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.temp;
                            return copy;
                          });
                        }}
                        className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs font-mono focus:outline-none focus:border-[#6246EA]"
                      />
                      {errors.temp && (
                        <p role="alert" className="text-[11px] text-red-600 mt-1">{errors.temp}</p>
                      )}
                    </div>
                    <div className="rounded-lg bg-[#F8F9FA] border border-gray-200/80 p-2.5 text-xs">
                      <div className="text-gray-500">Projected Closing Utilization</div>
                      <div className="font-mono font-semibold text-gray-900 mt-0.5 tabular-nums">
                        {verification.closingFillPct}% ({formatNum(verification.closingStock)} /{' '}
                        {formatNum(tank.c)} L)
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* STAGE 3: DELIVERY VERIFICATION (STEP 7) */}
            {stage === 3 && (
              <>
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-gray-900 flex items-center gap-2">
                    <span className="h-5 w-5 rounded-md bg-gray-100 text-gray-700 inline-flex items-center justify-center font-mono text-[11px]">
                      7
                    </span>
                    Quantity Verification Breakdown (Tolerance ±{thresholds.reconTolerance}%)
                  </div>

                  <DataTable
                    embedded
                    density="compact"
                    tableTestId="workflow-verification-table"
                    data={[
                      {
                        id: 'declared',
                        metric: 'Invoice Declared Quantity',
                        metricCls: 'font-medium text-gray-800',
                        basis: <span className="text-gray-500 font-mono">{invoiceNo}</span>,
                        qty: `${formatNum(verification.declaredQty)} L`,
                        qtyCls: 'font-semibold text-gray-900',
                        rowCls: '',
                      },
                      {
                        id: 'opening',
                        metric: 'Opening Tank Stock',
                        metricCls: 'text-gray-700',
                        basis: (
                          <span className="text-gray-500 inline-flex items-center gap-1.5 flex-wrap">
                            <StatusBadge tone={openingSource === 'ATG' ? 'info' : 'warning'}>
                              {openingSource}
                            </StatusBadge>
                            <span className="text-[11px]">{openingCapturedAt}</span>
                          </span>
                        ),
                        qty: `${formatNum(verification.openingStock)} L`,
                        qtyCls: 'text-gray-800',
                        rowCls: '',
                      },
                      {
                        id: 'closing',
                        metric: 'Closing Tank Stock',
                        metricCls: 'text-gray-700',
                        basis: (
                          <span className="text-gray-500 inline-flex items-center gap-1.5 flex-wrap">
                            <StatusBadge tone={closingSource === 'ATG' ? 'info' : 'warning'}>
                              {closingSource}
                            </StatusBadge>
                            <span className="text-[11px]">{closingCapturedAt}</span>
                          </span>
                        ),
                        qty: `${formatNum(verification.closingStock)} L`,
                        qtyCls: 'text-gray-800',
                        rowCls: '',
                      },
                      {
                        id: 'dispensing',
                        metric: 'Dispensing During Delivery (Adjustment)',
                        metricCls: 'text-gray-700',
                        basis: (
                          <span className="text-gray-500">
                            Metered forecourt sales while unloading
                          </span>
                        ),
                        qty: `+${formatNum(verification.dispensedDuringDelivery)} L`,
                        qtyCls: 'text-gray-800',
                        rowCls: '',
                      },
                      {
                        id: 'expected',
                        metric: 'Expected Closing Stock',
                        metricCls: 'text-gray-700',
                        basis: (
                          <span className="text-gray-500">
                            Opening + Declared − Concurrent Dispensing
                          </span>
                        ),
                        qty: `${formatNum(verification.expectedClosingStock)} L`,
                        qtyCls: 'text-gray-800',
                        rowCls: '',
                      },
                      {
                        id: 'measured',
                        metric: 'Measured Received Quantity',
                        metricCls: 'font-semibold text-gray-900',
                        basis: (
                          <span className="text-gray-500">
                            {useDirectAtgDelivery
                              ? 'Direct ATG Delivery Meter'
                              : `Net tank gain (${formatNum(verification.netTankGain)} L) + dispensing`}
                          </span>
                        ),
                        qty: `${formatNum(verification.measuredReceivedQty)} L`,
                        qtyCls: 'font-semibold text-[#5238D4]',
                        rowCls: 'bg-[#F8F9FA]',
                      },
                      {
                        id: 'variance',
                        metric: 'Quantity Variance (L & %)',
                        metricCls: 'font-semibold text-gray-900',
                        basis: (
                          <StatusBadge tone={verification.isMismatch ? 'danger' : 'success'}>
                            {verification.isMismatch
                              ? `Exceeds ±${thresholds.reconTolerance}% Tolerance`
                              : `Within ±${thresholds.reconTolerance}% Tolerance`}
                          </StatusBadge>
                        ),
                        qty: `${verification.varianceL >= 0 ? '+' : ''}${formatNum(verification.varianceL)} L (${
                          verification.variancePct >= 0 ? '+' : ''
                        }${verification.variancePct.toFixed(2)}%)`,
                        qtyCls: `font-bold ${
                          verification.isMismatch ? 'text-red-600' : 'text-emerald-700'
                        }`,
                        rowCls: verification.isMismatch ? 'bg-red-50/60' : 'bg-emerald-50/40',
                      },
                    ]}
                    getRowKey={(r) => r.id}
                    rowClassName={(r) => r.rowCls}
                    columns={[
                      {
                        key: 'metric',
                        header: 'Metric',
                        minWidth: 210,
                        render: (r) => <span className={r.metricCls}>{r.metric}</span>,
                      },
                      {
                        key: 'basis',
                        header: 'Source / Basis',
                        minWidth: 220,
                        render: (r) => r.basis,
                      },
                      {
                        key: 'qty',
                        header: 'Quantity',
                        numeric: true,
                        minWidth: 155,
                        cellClassName: (r) => r.qtyCls,
                        render: (r) => r.qty,
                      },
                    ]}
                  />
                </div>

                {verification.isMismatch ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50/70 p-4 space-y-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <div className="font-semibold text-red-900">
                          Variance Discrepancy Detected — Will Not Be Silently Approved
                        </div>
                        <p className="text-red-800 mt-0.5">
                          Measured receipt deviates by{' '}
                          <strong className="font-mono">
                            {verification.variancePct >= 0 ? '+' : ''}
                            {verification.variancePct.toFixed(2)}%
                          </strong>{' '}
                          (threshold ±{thresholds.reconTolerance}%). Completing OTP closure will flag
                          this delivery as <strong>Mismatched</strong> and open a Regional Manager
                          Variance Investigation.
                        </p>
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="wf-discrepancy-reason"
                        className="block text-xs font-medium text-red-900 mb-1"
                      >
                        Discrepancy Reason for Investigation <span className="text-red-600">*</span>
                      </label>
                      <textarea
                        id="wf-discrepancy-reason"
                        rows={3}
                        value={discrepancyReason}
                        onChange={(e) => {
                          setDiscrepancyReason(e.target.value);
                          setErrors((prev) => {
                            const copy = { ...prev };
                            delete copy.discrepancyReason;
                            return copy;
                          });
                        }}
                        placeholder="Document seal condition, dip check observations, chamber compartment variance, or depot invoice discrepancy..."
                        className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-gray-900 focus:outline-none focus:border-red-500"
                      />
                      {errors.discrepancyReason && (
                        <p className="text-[11px] text-red-700 font-medium mt-1">
                          {errors.discrepancyReason}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="wf-remarks" className="block text-xs font-medium text-gray-700 mb-1">
                      Operational / Unloading Remarks (optional)
                    </label>
                    <input
                      id="wf-remarks"
                      type="text"
                      value={delayRemarks}
                      onChange={(e) => setDelayRemarks(e.target.value)}
                      placeholder="Optional note on tanker arrival, seal check, or unloading delay..."
                      className="w-full h-9 rounded-lg border border-gray-200 px-3 text-xs focus:outline-none focus:border-[#6246EA]"
                    />
                  </div>
                )}
              </>
            )}

            {/* STAGE 4: AUTHORIZATION & CLOSURE (STEP 8) */}
            {stage === 4 && createdRecord && (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#F8F9FA] border border-gray-200 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-gray-900 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[#6246EA]" />
                      Submission Confirmation · {createdRecord.id}
                    </span>
                    <StatusBadge tone={verification.isMismatch ? 'danger' : 'success'}>
                      {verification.isMismatch
                        ? 'Will Flag for Investigation'
                        : 'Ready for Stock Posting'}
                    </StatusBadge>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                    <div>
                      <span className="text-gray-500 block">Outlet & Tank</span>
                      <span className="font-medium text-gray-900">
                        {site} · {tank.id} ({FUELS[fuel].ab})
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Invoice</span>
                      <span className="font-mono font-medium text-gray-900">{createdRecord.inv}</span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Declared / Measured</span>
                      <span className="font-mono font-medium text-gray-900">
                        {formatNum(verification.declaredQty)} / {formatNum(verification.measuredReceivedQty)} L
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block">Approver Identity</span>
                      <span className="font-medium text-gray-900">
                        {currentUser?.name || 'Authorized User'} ({role})
                      </span>
                    </div>
                  </div>
                </div>

                {!authPermission.allowed ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
                  >
                    <strong>Authorization Restricted:</strong> {authPermission.reason}
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#6246EA]/25 bg-[#F4F3FF]/50 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#5238D4] flex items-center gap-1.5">
                          <KeyRound className="h-3.5 w-3.5" />
                          8. Configured OTP Authorization
                        </div>
                        <p className="text-[11px] text-gray-600 mt-0.5">
                          A 6-digit closure OTP has been dispatched to the registered approver mobile
                          (+91 ••••• ••412){otpDispatchedAt ? ` at ${otpDispatchedAt}` : ''}. OTP
                          values are never written to logs or audit trails.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setOtpDispatchedAt(nowTimeLabel());
                            showToast(`OTP dispatch refreshed for ${createdRecord.id}`);
                          }}
                        >
                          Resend OTP
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          data-testid="simulate-otp-btn"
                          onClick={() => {
                            setOtpInput(createdRecord.otp);
                            setOtpError(null);
                            showToast('Sandbox OTP received into masked verification input');
                          }}
                        >
                          <Sparkles className="h-3.5 w-3.5 text-[#6246EA]" />
                          Receive Test OTP
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="wf-otp-input" className="block text-xs font-medium text-gray-700 mb-1">
                        6-Digit Closure OTP <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="wf-otp-input"
                        type="password"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => {
                          setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                          setOtpError(null);
                        }}
                        placeholder="••••••"
                        data-testid="workflow-otp-input"
                        className="w-full sm:max-w-xs h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm font-mono tracking-[0.35em] focus:outline-none focus:border-[#6246EA]"
                      />
                    </div>

                    <label className="flex items-start gap-2 text-xs text-gray-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={confirmChecked}
                        onChange={(e) => {
                          setConfirmChecked(e.target.checked);
                          setOtpError(null);
                        }}
                        data-testid="workflow-confirm-checkbox"
                        className="mt-0.5 rounded border-gray-300 text-[#6246EA]"
                      />
                      <span>
                        I confirm that opening/closing stock readings ({openingSource} /{' '}
                        {closingSource}) and delivery quantities have been physically verified for{' '}
                        <strong>{createdRecord.inv}</strong>.
                      </span>
                    </label>

                    {otpError && (
                      <p role="alert" className="text-xs text-red-600 font-medium">
                        {otpError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Action Bar */}
          <div className="px-5 py-3.5 bg-[#F9FAFB] border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              {stage > 1 && stage < 4 ? (
                <Button variant="secondary" onClick={() => setStage((s) => (s - 1) as 1 | 2 | 3)}>
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Previous Stage
                </Button>
              ) : (
                <Button variant="secondary" onClick={onBack}>
                  Cancel
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {stage < 4 && (
                <Button variant="secondary" onClick={handleSaveDraftClick}>
                  <Save className="h-3.5 w-3.5 text-gray-500" />
                  Save Draft
                </Button>
              )}
              {stage < 3 && (
                <Button variant="primary" onClick={handleNext} data-testid="workflow-next-btn">
                  Continue to Stage {stage + 1}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
              {stage === 3 && (
                <Button
                  variant="primary"
                  onClick={handleNext}
                  data-testid="workflow-to-auth-btn"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  Proceed to OTP Authorization
                </Button>
              )}
              {stage === 4 && (
                <Button
                  variant="primary"
                  disabled={!authPermission.allowed}
                  onClick={handleAuthorizeAndClose}
                  data-testid="workflow-authorize-btn"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {verification.isMismatch
                    ? 'Authorize & Flag Mismatch'
                    : 'Confirm & Close Delivery'}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Persistent Right-Hand Delivery Summary */}
        <aside
          aria-label="Delivery summary"
          className="bg-white border border-gray-200/90 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] p-4 space-y-4 xl:sticky xl:top-20"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Delivery Summary</h3>
              <p className="text-[11px] text-gray-500">Live workflow snapshot</p>
            </div>
            <FuelDot fuel={fuel} suffix={tank.id} />
          </div>

          <dl className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-gray-500">Retail Outlet</dt>
              <dd className="font-medium text-gray-900 text-right truncate">
                {site} · {station.name}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-gray-500">Supply Depot</dt>
              <dd className="text-gray-800 text-right truncate">{depot}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-gray-500">Invoice No.</dt>
              <dd className="font-mono font-medium text-gray-900">{invoiceNo || '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-gray-500">Tanker</dt>
              <dd className="font-mono text-gray-800">{vehicleNo.toUpperCase() || '—'}</dd>
            </div>
          </dl>

          <div className="rounded-lg bg-[#F8F9FA] border border-gray-200/80 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Invoice Declared</span>
              <span className="font-mono font-semibold text-gray-900 tabular-nums">
                {formatNum(verification.declaredQty)} L
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Opening ({openingSource})</span>
              <span className="font-mono text-gray-800 tabular-nums">
                {formatNum(verification.openingStock)} L
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Closing ({closingSource})</span>
              <span className="font-mono text-gray-800 tabular-nums">
                {formatNum(verification.closingStock)} L
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Concurrent Disp.</span>
              <span className="font-mono text-gray-800 tabular-nums">
                +{formatNum(verification.dispensedDuringDelivery)} L
              </span>
            </div>
            <div className="pt-2 border-t border-gray-200/80 flex items-center justify-between">
              <span className="font-medium text-gray-800">Measured Receipt</span>
              <span className="font-mono font-semibold text-[#5238D4] tabular-nums">
                {formatNum(verification.measuredReceivedQty)} L
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-gray-800">Variance</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  verification.isMismatch ? 'text-red-600' : 'text-emerald-700'
                }`}
              >
                {verification.varianceL >= 0 ? '+' : ''}
                {formatNum(verification.varianceL)} L ({verification.variancePct >= 0 ? '+' : ''}
                {verification.variancePct.toFixed(2)}%)
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-gray-100 space-y-1.5 text-xs">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Checklist
            </div>
            {STAGES.map((st) => {
              const done = st.num < stage;
              const active = st.num === stage;
              return (
                <div key={st.num} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={active ? 'font-semibold text-[#5238D4]' : 'text-gray-600'}>
                    Stage {st.num}: {st.title}
                  </span>
                  <span
                    className={
                      done
                        ? 'text-emerald-600 font-medium'
                        : active
                        ? 'text-[#6246EA] font-medium'
                        : 'text-gray-400'
                    }
                  >
                    {done ? 'Done' : active ? 'Active' : 'Pending'}
                  </span>
                </div>
              );
            })}
            <div className="pt-2 flex items-center justify-between text-[11px] text-gray-500">
              <span>Supporting documents</span>
              <span className="font-mono font-medium text-gray-800">{documents.length} attached</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
