import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  History,
  KeyRound,
  Plus,
  Send,
  Tag,
  Trash2,
  Truck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ATTENDANT_POOL,
  BASE_STATIONS,
  FUELS,
  SUPERVISORS,
  TRANSPORTERS,
  buildCsvContent,
  formatINR,
  formatNum,
  getDepotForStation,
  getLiveNozzles,
  getPriceSyncStatus,
  isDecantationMismatch,
} from '../data/fuelmasterEngine';
import type {
  DecantationChamber,
  DecantationRecord,
  DecantationStatus,
  FuelKey,
  ShiftAssignmentRow,
} from '../types/fuelmaster';
import {
  Button,
  FuelDot,
  KpiCard,
  Modal,
  PageHeader,
  SegmentedTabs,
  StatusBadge,
  type BadgeTone,
} from '../components/ui/Primitives';
import { CellText, DataTable, type DataTableColumn } from '../components/ui/DataTable';

const DEC_STATUS_META: Record<DecantationStatus, { label: string; tone: BadgeTone }> = {
  disp: { label: 'Dispatched', tone: 'info' },
  unl: { label: 'Unloading', tone: 'warning' },
  otp: { label: 'Awaiting OTP', tone: 'purple' },
  closed: { label: 'Closed', tone: 'success' },
  mis: { label: 'Mismatch', tone: 'danger' },
};

// ---------------- PRICE PUSH TAB ----------------
function PricePushTab() {
  const { role, selectedBranches, pricePushes, schedulePricePush } = useApp();
  const isRM = role === 'Regional Manager';

  const [effectiveAll, setEffectiveAll] = useState('2026-12-14T06:00');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, { petrol: string; diesel: string; lpg: string }>>(() => {
    const init: Record<string, { petrol: string; diesel: string; lpg: string }> = {};
    Object.values(BASE_STATIONS).forEach((s) => {
      init[s.code] = {
        petrol: s.prices.petrol.toFixed(2),
        diesel: s.prices.diesel.toFixed(2),
        lpg: s.split.lpg > 0 ? s.prices.lpg.toFixed(2) : '',
      };
    });
    return init;
  });
  const [confirmPush, setConfirmPush] = useState(false);

  const changedBranches = useMemo(
    () =>
      selectedBranches.filter((code) => {
        const s = BASE_STATIONS[code];
        const d = priceDrafts[code];
        if (!d) return false;
        const pDiff = Number(d.petrol) !== s.prices.petrol;
        const dDiff = Number(d.diesel) !== s.prices.diesel;
        const lDiff = s.split.lpg > 0 && Number(d.lpg) !== s.prices.lpg;
        return pDiff || dDiff || lDiff;
      }),
    [selectedBranches, priceDrafts]
  );

  const applyDeltaToAll = (fuel: FuelKey, delta: number) => {
    setPriceDrafts((prev) => {
      const next = { ...prev };
      selectedBranches.forEach((code) => {
        const s = BASE_STATIONS[code];
        if (fuel === 'lpg' && s.split.lpg <= 0) return;
        const cur = Number(prev[code]?.[fuel] || s.prices[fuel]);
        next[code] = {
          ...prev[code],
          [fuel]: Math.max(1, cur + delta).toFixed(2),
        };
      });
      return next;
    });
  };

  const singleSync = getPriceSyncStatus(selectedBranches[0] || 'STN-001');

  return (
    <div className="space-y-5">
      {isRM ? (
        <DataTable<string>
          tableTestId="ops-price-push-table"
          title="Schedule Fuel Price Push"
          subtitle="Edit per-outlet rates and push via FCC to price totems and dispensers."
          headerRight={
            <>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-gray-500">Effective:</span>
                <input
                  type="datetime-local"
                  value={effectiveAll}
                  onChange={(e) => setEffectiveAll(e.target.value)}
                  className="h-8 rounded-lg border border-gray-200 px-2.5 text-xs text-gray-800"
                />
              </div>
              <Button size="sm" variant="secondary" onClick={() => applyDeltaToAll('petrol', 0.25)}>
                +₹0.25 Petrol
              </Button>
              <Button size="sm" variant="secondary" onClick={() => applyDeltaToAll('diesel', 0.2)}>
                +₹0.20 Diesel
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => setConfirmPush(true)}
                data-testid="schedule-price-push-btn"
              >
                <Send className="h-3.5 w-3.5" />
                Push to {changedBranches.length || selectedBranches.length} Branch
                {(changedBranches.length || selectedBranches.length) > 1 ? 'es' : ''}
              </Button>
            </>
          }
          data={selectedBranches}
          getRowKey={(code) => code}
          stickyHeader
          maxHeight={380}
          density="compact"
          columns={[
            {
              key: 'branch',
              header: 'Branch',
              preset: 'name',
              minWidth: 180,
              sortable: true,
              sortValue: (code) => code,
              render: (code) => (
                <div>
                  <div className="font-mono font-semibold text-gray-900">{code}</div>
                  <CellText
                    text={BASE_STATIONS[code].name}
                    maxWidthClass="max-w-[180px]"
                    className="text-[11px] text-gray-500"
                  />
                </div>
              ),
            },
            {
              key: 'depot',
              header: 'Depot',
              minWidth: 140,
              render: (code) => (
                <CellText
                  text={getDepotForStation(code)}
                  maxWidthClass="max-w-[150px]"
                  className="text-gray-600"
                />
              ),
            },
            {
              key: 'petrol',
              header: 'Petrol (₹/L)',
              align: 'right',
              minWidth: 150,
              render: (code) => {
                const s = BASE_STATIONS[code];
                const d = priceDrafts[code];
                return (
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <span className="text-[11px] text-gray-400 font-mono tabular-nums">
                      {s.prices.petrol.toFixed(2)} →
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      aria-label={`Petrol rate for ${code}`}
                      value={d.petrol}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({
                          ...prev,
                          [code]: { ...prev[code], petrol: e.target.value },
                        }))
                      }
                      className="w-20 h-7 px-2 rounded border border-gray-200 font-mono text-xs text-right tabular-nums focus:outline-none focus:border-[#6246EA]"
                    />
                  </div>
                );
              },
            },
            {
              key: 'diesel',
              header: 'Diesel (₹/L)',
              align: 'right',
              minWidth: 150,
              render: (code) => {
                const s = BASE_STATIONS[code];
                const d = priceDrafts[code];
                return (
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <span className="text-[11px] text-gray-400 font-mono tabular-nums">
                      {s.prices.diesel.toFixed(2)} →
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      aria-label={`Diesel rate for ${code}`}
                      value={d.diesel}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({
                          ...prev,
                          [code]: { ...prev[code], diesel: e.target.value },
                        }))
                      }
                      className="w-20 h-7 px-2 rounded border border-gray-200 font-mono text-xs text-right tabular-nums focus:outline-none focus:border-[#6246EA]"
                    />
                  </div>
                );
              },
            },
            {
              key: 'lpg',
              header: 'ALPG (₹/L)',
              align: 'right',
              minWidth: 150,
              render: (code) => {
                const s = BASE_STATIONS[code];
                const d = priceDrafts[code];
                return s.split.lpg > 0 ? (
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <span className="text-[11px] text-gray-400 font-mono tabular-nums">
                      {s.prices.lpg.toFixed(2)} →
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      aria-label={`ALPG rate for ${code}`}
                      value={d.lpg}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({
                          ...prev,
                          [code]: { ...prev[code], lpg: e.target.value },
                        }))
                      }
                      className="w-20 h-7 px-2 rounded border border-gray-200 font-mono text-xs text-right tabular-nums focus:outline-none focus:border-[#6246EA]"
                    />
                  </div>
                ) : (
                  <span className="text-gray-400">—</span>
                );
              },
            },
            {
              key: 'sync',
              header: 'Last Sync',
              preset: 'status',
              minWidth: 112,
              render: (code) => {
                const sync = getPriceSyncStatus(code);
                return (
                  <StatusBadge
                    tone={
                      sync.worstState === 'ok'
                        ? 'success'
                        : sync.worstState === 'retry'
                        ? 'warning'
                        : 'danger'
                    }
                  >
                    {sync.worstState === 'ok'
                      ? 'Synced'
                      : sync.worstState === 'retry'
                      ? 'Retrying'
                      : 'Failed'}
                  </StatusBadge>
                );
              },
            },
          ]}
        />
      ) : (
        /* Site In-charge Read-only Price Sync View */
        <DataTable
          tableTestId="ops-ro-price-sync-table"
          title={`Forecourt Price Sync Status · ${singleSync.site}`}
          subtitle={`Prices are pushed centrally by the Regional Manager · Effective ${singleSync.effectiveAt}`}
          headerRight={
            <StatusBadge tone={singleSync.displayState === 'ok' ? 'success' : 'danger'}>
              LED Totem: {singleSync.displayState === 'ok' ? 'Synced' : 'Sync Failed'}
            </StatusBadge>
          }
          data={singleSync.nozzles}
          getRowKey={(n) => `${n.du}|${n.n}`}
          columns={[
            {
              key: 'nozzle',
              header: 'Dispenser · Nozzle',
              preset: 'id',
              minWidth: 148,
              nowrap: true,
              render: (n) => (
                <span className="font-mono font-semibold text-gray-900">
                  {n.du} · {n.n}
                </span>
              ),
            },
            {
              key: 'product',
              header: 'Product',
              minWidth: 120,
              render: (n) => <FuelDot fuel={n.f} />,
            },
            {
              key: 'rate',
              header: 'Active Rate',
              preset: 'quantity',
              minWidth: 120,
              numeric: true,
              render: (n) => (
                <span className="font-medium text-gray-900">
                  ₹{BASE_STATIONS[singleSync.site].prices[n.f].toFixed(2)}/L
                </span>
              ),
            },
            {
              key: 'state',
              header: 'Sync State',
              preset: 'status',
              minWidth: 118,
              render: (n) => (
                <StatusBadge tone={n.ps === 'ok' ? 'success' : n.ps === 'retry' ? 'warning' : 'danger'}>
                  {n.ps === 'ok' ? 'Applied' : n.ps === 'retry' ? 'Retrying' : 'Failed'}
                </StatusBadge>
              ),
            },
            {
              key: 'tries',
              header: 'Retries',
              preset: 'compact',
              minWidth: 88,
              numeric: true,
              render: (n) => <span className="text-gray-600">{n.tries}</span>,
            },
          ]}
        />
      )}

      {/* Price Push History */}
      <DataTable
        tableTestId="ops-price-history-table"
        title="Price Push History"
        data={pricePushes}
        getRowKey={(p) => p.id}
        columns={[
          {
            key: 'id',
            header: 'Push ID',
            preset: 'id',
            minWidth: 116,
            nowrap: true,
            render: (p) => <span className="font-mono font-semibold text-gray-900">{p.id}</span>,
          },
          {
            key: 'by',
            header: 'Triggered By',
            preset: 'name',
            minWidth: 160,
            render: (p) => <span className="text-gray-700">{p.by}</span>,
          },
          {
            key: 'eff',
            header: 'Effective Time',
            preset: 'date',
            minWidth: 150,
            nowrap: true,
            render: (p) => <span className="text-gray-700 tabular-nums">{p.eff}</span>,
          },
          {
            key: 'branches',
            header: 'Branches',
            preset: 'compact',
            minWidth: 96,
            numeric: true,
            render: (p) => <span className="font-medium text-gray-900">{p.branches}</span>,
          },
          {
            key: 'status',
            header: 'Delivery Status',
            minWidth: 180,
            render: (p) =>
              p.scheduled ? (
                <StatusBadge tone="purple">Scheduled</StatusBadge>
              ) : (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <StatusBadge tone="success">{p.ok} OK</StatusBadge>
                  {p.retrying > 0 && <StatusBadge tone="warning">{p.retrying} Retrying</StatusBadge>}
                  {p.failed > 0 && <StatusBadge tone="danger">{p.failed} Failed</StatusBadge>}
                </div>
              ),
          },
        ]}
      />

      <Modal
        open={confirmPush}
        onClose={() => setConfirmPush(false)}
        title="Confirm Fuel Price Push"
        subtitle="Central FCC Rate Broadcast"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmPush(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              data-testid="confirm-price-push-btn"
              onClick={() => {
                const formattedEff = effectiveAll.replace('T', ', ');
                schedulePricePush(formattedEff, changedBranches.length || selectedBranches.length);
                setConfirmPush(false);
              }}
            >
              Schedule Push
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-700">
          Schedule rate broadcast to{' '}
          <strong>{changedBranches.length || selectedBranches.length}</strong> outlet(s) effective{' '}
          <strong className="font-mono">{effectiveAll.replace('T', ', ')}</strong>? FCC will retry up to
          3 times if any dispenser or LED price totem is temporarily unreachable.
        </p>
      </Modal>
    </div>
  );
}

// ---------------- DECANTATION TAB ----------------
function DecantationTab() {
  const {
    role,
    selectedBranches,
    decantations,
    createDecantation,
    closeDecantationWithOtp,
    thresholds,
  } = useApp();
  const isRM = role === 'Regional Manager';

  const [statusFilter, setStatusFilter] = useState<'all' | DecantationStatus>('all');
  const [query, setQuery] = useState('');
  const [inspectDec, setInspectDec] = useState<DecantationRecord | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [delayReason, setDelayReason] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);

  // Create modal state (RM only)
  const [showCreate, setShowCreate] = useState(false);
  const [newSite, setNewSite] = useState(selectedBranches[0] || 'STN-001');
  const [newInvoice, setNewInvoice] = useState('INV-482910');
  const [newVehicle, setNewVehicle] = useState('MH04DK8812');
  const [newTransporter, setNewTransporter] = useState(TRANSPORTERS[0]);
  const [newPetrolL, setNewPetrolL] = useState('8000');
  const [newDieselL, setNewDieselL] = useState('12000');
  const [createdDec, setCreatedDec] = useState<DecantationRecord | null>(null);

  const scoped = useMemo(
    () => decantations.filter((d) => selectedBranches.includes(d.site)),
    [decantations, selectedBranches]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped.filter((d) => {
      if (statusFilter !== 'all' && d.st !== statusFilter) return false;
      if (q && !`${d.id} ${d.site} ${d.inv} ${d.veh} ${d.depot} ${d.tr}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [scoped, statusFilter, query]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const st = BASE_STATIONS[newSite];
    const pTank = st.tanks.find((t) => t.f === 'petrol')?.id || 'T1';
    const dTank = st.tanks.find((t) => t.f === 'diesel')?.id || 'T2';
    const chambers: DecantationChamber[] = [];
    if (Number(newPetrolL) > 0) {
      chambers.push({ f: 'petrol', tank: pTank, inv: Number(newPetrolL), recv: null, dens: 743.2, temp: 28.1 });
    }
    if (Number(newDieselL) > 0) {
      chambers.push({ f: 'diesel', tank: dTank, inv: Number(newDieselL), recv: null, dens: 833.5, temp: 27.9 });
    }
    const created = createDecantation({
      site: newSite,
      depot: getDepotForStation(newSite),
      inv: newInvoice.trim() || 'INV-482910',
      veh: newVehicle.trim().toUpperCase() || 'MH04DK8812',
      tr: newTransporter,
      ch: chambers,
      created: '13 Dec, 11:10',
      arr: null,
      start: null,
      end: null,
      delay: '',
    });
    setCreatedDec(created);
  };

  const handleCloseWithOtp = () => {
    if (!inspectDec) return;
    if (otpInput.trim() !== inspectDec.otp) {
      setOtpError(`OTP does not match. Expected 6-digit OTP (${inspectDec.otp} in demo).`);
      return;
    }
    closeDecantationWithOtp(inspectDec.id, delayReason);
    setInspectDec(null);
    setOtpInput('');
    setDelayReason('');
    setOtpError(null);
  };

  return (
    <div className="space-y-4">
      <DataTable<DecantationRecord>
        tableTestId="ops-decantation-table"
        data={filtered}
        getRowKey={(d) => d.id}
        pageSize={10}
        paginationLabel="decantations"
        search={{
          value: query,
          onChange: setQuery,
          placeholder: 'Search DEC ID, invoice, tanker, depot...',
          ariaLabel: 'Search decantations',
        }}
        toolbarRight={
          <>
            {(['all', 'disp', 'unl', 'otp', 'closed', 'mis'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-[#6246EA] text-white'
                    : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70'
                }`}
              >
                {st === 'all' ? 'All' : DEC_STATUS_META[st].label}
              </button>
            ))}
            {isRM && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setCreatedDec(null);
                  setShowCreate(true);
                }}
                data-testid="new-decantation-btn"
              >
                <Plus className="h-3.5 w-3.5" />
                New Decantation
              </Button>
            )}
          </>
        }
        onRowClick={(d) => {
          setInspectDec(d);
          setOtpInput('');
          setDelayReason(d.delay);
          setOtpError(null);
        }}
        columns={[
          {
            key: 'id',
            header: 'Decantation ID',
            preset: 'id',
            minWidth: 130,
            sortable: true,
            sortValue: (d) => d.id,
            render: (d) => (
              <div>
                <div className="font-mono font-semibold text-[#6246EA]">{d.id}</div>
                <div className="text-[11px] text-gray-500 tabular-nums">{d.created}</div>
              </div>
            ),
          },
          {
            key: 'branch',
            header: 'Branch & Depot',
            preset: 'name',
            minWidth: 165,
            sortable: true,
            sortValue: (d) => d.site,
            render: (d) => (
              <div>
                <div className="font-mono font-medium text-gray-900">{d.site}</div>
                <CellText text={d.depot} maxWidthClass="max-w-[160px]" className="text-[11px] text-gray-500" />
              </div>
            ),
          },
          {
            key: 'invoice',
            header: 'Invoice & Tanker',
            preset: 'name',
            minWidth: 190,
            render: (d) => (
              <div>
                <div className="font-mono text-gray-800">{d.inv}</div>
                <CellText
                  text={`${d.veh} · ${d.tr}`}
                  maxWidthClass="max-w-[200px]"
                  className="text-[11px] text-gray-500"
                />
              </div>
            ),
          },
          {
            key: 'invQty',
            header: 'Invoice Qty',
            preset: 'quantity',
            minWidth: 112,
            numeric: true,
            sortable: true,
            sortValue: (d) => d.ch.reduce((a, c) => a + c.inv, 0),
            render: (d) => (
              <span className="font-medium text-gray-800">
                {formatNum(d.ch.reduce((a, c) => a + c.inv, 0))} L
              </span>
            ),
          },
          {
            key: 'atgRecv',
            header: 'ATG Received',
            preset: 'quantity',
            minWidth: 116,
            numeric: true,
            sortable: true,
            sortValue: (d) =>
              d.ch.every((c) => c.recv != null) ? d.ch.reduce((a, c) => a + (c.recv || 0), 0) : null,
            render: (d) => {
              const recvTotal = d.ch.every((c) => c.recv != null)
                ? d.ch.reduce((a, c) => a + (c.recv || 0), 0)
                : null;
              return recvTotal != null ? (
                <span className="font-medium text-gray-900">{formatNum(recvTotal)} L</span>
              ) : (
                <span className="font-sans text-gray-400">Pending</span>
              );
            },
          },
          {
            key: 'status',
            header: 'Status',
            preset: 'status',
            minWidth: 122,
            render: (d) => {
              const meta = DEC_STATUS_META[d.st];
              return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
            },
          },
          {
            key: 'action',
            header: 'Action',
            preset: 'actions',
            width: 112,
            minWidth: 108,
            align: 'right',
            render: (d) => (
              <Button
                size="sm"
                variant={d.st === 'otp' && !isRM ? 'primary' : 'secondary'}
                onClick={() => {
                  setInspectDec(d);
                  setOtpInput('');
                  setDelayReason(d.delay);
                  setOtpError(null);
                }}
              >
                {d.st === 'otp' && !isRM ? 'Verify OTP' : 'Inspect'}
              </Button>
            ),
          },
        ]}
        empty={{
          title: 'No decantations found',
          description: 'Try another status or search term.',
        }}
      />

      {/* Inspect & OTP Close Modal */}
      {inspectDec && (
        <Modal
          open={Boolean(inspectDec)}
          onClose={() => setInspectDec(null)}
          subtitle={`${inspectDec.site} · ${inspectDec.depot}`}
          title={`${inspectDec.id} · ${inspectDec.inv}`}
          headerRight={
            <StatusBadge tone={DEC_STATUS_META[inspectDec.st].tone}>
              {DEC_STATUS_META[inspectDec.st].label}
            </StatusBadge>
          }
          maxWidth="max-w-xl"
          footer={
            inspectDec.st === 'otp' ? (
              <>
                <Button variant="secondary" onClick={() => setInspectDec(null)}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={handleCloseWithOtp} data-testid="close-decantation-otp-btn">
                  <KeyRound className="h-4 w-4" />
                  Verify OTP & Close
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => setInspectDec(null)}>
                Close
              </Button>
            )
          }
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
                <div className="text-[11px] text-gray-500">Tanker</div>
                <div className="font-mono font-semibold text-gray-900 mt-0.5">{inspectDec.veh}</div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
                <div className="text-[11px] text-gray-500">Transporter</div>
                <div className="font-medium text-gray-900 mt-0.5 truncate">{inspectDec.tr}</div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
                <div className="text-[11px] text-gray-500">Unloading Window</div>
                <div className="font-mono text-gray-900 mt-0.5">
                  {inspectDec.start || '—'} → {inspectDec.end || '—'}
                </div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
                <div className="text-[11px] text-gray-500">Closure OTP</div>
                <div className="font-mono font-semibold text-[#6246EA] mt-0.5">{inspectDec.otp}</div>
              </div>
            </div>

            <DataTable<DecantationChamber>
              embedded
              density="compact"
              title={`Invoice vs ATG Verification (±${thresholds.reconTolerance}% tolerance)`}
              data={inspectDec.ch}
              getRowKey={(c, idx) => `${c.tank}-${idx}`}
              columns={[
                {
                  key: 'product',
                  header: 'Product · Tank',
                  minWidth: 120,
                  render: (c) => <FuelDot fuel={c.f} suffix={c.tank} />,
                },
                {
                  key: 'inv',
                  header: 'Invoice (L)',
                  numeric: true,
                  minWidth: 92,
                  render: (c) => <span className="font-medium text-gray-800">{formatNum(c.inv)}</span>,
                },
                {
                  key: 'recv',
                  header: 'ATG Recv (L)',
                  numeric: true,
                  minWidth: 98,
                  render: (c) => (
                    <span className="font-medium text-gray-900">
                      {c.recv != null ? formatNum(c.recv) : '—'}
                    </span>
                  ),
                },
                {
                  key: 'diff',
                  header: 'Diff',
                  numeric: true,
                  minWidth: 126,
                  render: (c) => {
                    const diff = c.recv != null ? c.recv - c.inv : null;
                    const diffPct = diff != null && c.inv > 0 ? (diff / c.inv) * 100 : null;
                    const bad = diffPct != null && Math.abs(diffPct) > thresholds.reconTolerance;
                    return (
                      <span className={`font-semibold ${bad ? 'text-red-600' : 'text-emerald-700'}`}>
                        {diff != null ? `${diff >= 0 ? '+' : ''}${diff} L (${diffPct?.toFixed(2)}%)` : '—'}
                      </span>
                    );
                  },
                },
                {
                  key: 'dens',
                  header: 'Density / Temp',
                  numeric: true,
                  minWidth: 128,
                  render: (c) => (
                    <span className="text-gray-600">
                      {c.dens ? `${c.dens} kg/m³` : '—'} · {c.temp}°C
                    </span>
                  ),
                },
              ]}
            />

            {isDecantationMismatch(inspectDec.ch, thresholds.reconTolerance) && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-red-800 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <span>
                  Short/excess variance exceeds ±{thresholds.reconTolerance}%. Closing will flag this
                  decantation as Mismatch for depot audit.
                </span>
              </div>
            )}

            {inspectDec.st === 'otp' && (
              <div className="space-y-2.5 bg-[#F8F7FF] border border-[#6246EA]/20 rounded-xl p-3.5">
                <div className="font-semibold text-gray-900">Enter Site Closure OTP</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-gray-600 mb-1">
                      6-Digit OTP (Reference: <span className="font-mono font-semibold">{inspectDec.otp}</span>)
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => {
                        setOtpInput(e.target.value);
                        setOtpError(null);
                      }}
                      placeholder="Enter 6-digit OTP"
                      className="w-full h-9 px-3 rounded-lg border border-gray-200 bg-white font-mono text-sm tracking-widest focus:outline-none focus:border-[#6246EA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-600 mb-1">Delay / Remark (optional)</label>
                    <input
                      type="text"
                      value={delayReason}
                      onChange={(e) => setDelayReason(e.target.value)}
                      placeholder="e.g., On time"
                      className="w-full h-9 px-3 rounded-lg border border-gray-200 bg-white text-xs focus:outline-none focus:border-[#6246EA]"
                    />
                  </div>
                </div>
                {otpError && <div className="text-xs text-red-600">{otpError}</div>}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Create Decantation Modal (RM) */}
      <Modal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        title={createdDec ? `Decantation ${createdDec.id} Created` : 'New Fuel Decantation'}
        subtitle="Depot Dispatch & OTP Generation"
        maxWidth="max-w-lg"
        footer={
          createdDec ? (
            <Button variant="primary" onClick={() => setShowCreate(false)}>
              Done
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" form="new-dec-form" data-testid="submit-new-dec-btn">
                Lock Details & Generate OTP
              </Button>
            </>
          )
        }
      >
        {createdDec ? (
          <div className="space-y-4 text-center py-2">
            <div className="h-11 w-11 rounded-full bg-emerald-50 text-emerald-600 inline-flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">
                Dispatch locked for {createdDec.site} ({createdDec.depot})
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Share this 6-digit OTP with the Site In-charge to verify and close unloading against ATG.
              </p>
            </div>
            <div className="inline-block rounded-xl bg-[#F4F3FF] border border-[#6246EA]/30 px-6 py-3">
              <div className="text-[10px] uppercase tracking-widest text-[#5925DC] font-semibold">
                Closure OTP
              </div>
              <div className="text-2xl font-mono font-bold tracking-[0.25em] text-[#5925DC] mt-0.5">
                {createdDec.otp}
              </div>
            </div>
          </div>
        ) : (
          <form id="new-dec-form" onSubmit={handleCreate} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-600 font-medium mb-1">Destination Outlet</label>
                <select
                  value={newSite}
                  onChange={(e) => setNewSite(e.target.value)}
                  className="w-full h-9 rounded-lg border border-gray-200 px-2.5 bg-white"
                >
                  {selectedBranches.map((c) => (
                    <option key={c} value={c}>
                      {c} · {BASE_STATIONS[c].name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-gray-600 font-medium mb-1">Supply Depot</label>
                <input
                  readOnly
                  value={getDepotForStation(newSite)}
                  className="w-full h-9 rounded-lg border border-gray-200 px-3 bg-[#F8F9FA] text-gray-600"
                />
              </div>
              <div>
                <label className="block text-gray-600 font-medium mb-1">Invoice Number</label>
                <input
                  required
                  value={newInvoice}
                  onChange={(e) => setNewInvoice(e.target.value)}
                  className="w-full h-9 rounded-lg border border-gray-200 px-3 font-mono"
                />
              </div>
              <div>
                <label className="block text-gray-600 font-medium mb-1">Tanker Vehicle</label>
                <input
                  required
                  value={newVehicle}
                  onChange={(e) => setNewVehicle(e.target.value)}
                  className="w-full h-9 rounded-lg border border-gray-200 px-3 font-mono uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-gray-600 font-medium mb-1">Transporter</label>
                <select
                  value={newTransporter}
                  onChange={(e) => setNewTransporter(e.target.value)}
                  className="w-full h-9 rounded-lg border border-gray-200 px-2.5 bg-white"
                >
                  {TRANSPORTERS.map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-gray-600 font-medium mb-1">Chamber 1 · Petrol (L)</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={newPetrolL}
                  onChange={(e) => setNewPetrolL(e.target.value)}
                  className="w-full h-9 rounded-lg border border-gray-200 px-3 font-mono"
                />
              </div>
              <div>
                <label className="block text-gray-600 font-medium mb-1">Chamber 2 · Diesel (L)</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={newDieselL}
                  onChange={(e) => setNewDieselL(e.target.value)}
                  className="w-full h-9 rounded-lg border border-gray-200 px-3 font-mono"
                />
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// ---------------- SHIFT ASSIGNMENT TAB ----------------
function ShiftAssignmentTab() {
  const {
    role,
    selectedBranches,
    nozzleOverrides,
    attendantOverrides,
    shiftAssignments,
    saveShiftAssignment,
  } = useApp();
  const canEdit = role === 'Site In-charge';

  const [siteCode, setSiteCode] = useState(selectedBranches[0] || 'STN-001');
  const activeSite = selectedBranches.includes(siteCode) ? siteCode : selectedBranches[0] || 'STN-001';

  const liveNozzles = useMemo(
    () => getLiveNozzles(activeSite, nozzleOverrides, attendantOverrides),
    [activeSite, nozzleOverrides, attendantOverrides]
  );

  const initialRows = useMemo<ShiftAssignmentRow[]>(() => {
    const saved = shiftAssignments[activeSite];
    if (saved) return saved.rows;
    const map = new Map<string, string[]>();
    liveNozzles.forEach((r) => {
      if (!r.who) return;
      const arr = map.get(r.who) || [];
      arr.push(`${r.du}|${r.n}`);
      map.set(r.who, arr);
    });
    return Array.from(map.entries()).map(([who, nozzles]) => ({ who, nozzles }));
  }, [activeSite, liveNozzles, shiftAssignments]);

  const [shift, setShift] = useState<'Morning' | 'Evening' | 'Night'>('Morning');
  const [supervisor, setSupervisor] = useState(SUPERVISORS[0]);
  const [rows, setRows] = useState<ShiftAssignmentRow[]>(initialRows);
  const [newOperator, setNewOperator] = useState(ATTENDANT_POOL[6]);

  React.useEffect(() => {
    setRows(initialRows);
  }, [activeSite]);

  const toggleNozzle = (opIndex: number, nozzleKey: string) => {
    if (!canEdit) return;
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx === opIndex) {
          const exists = row.nozzles.includes(nozzleKey);
          return {
            ...row,
            nozzles: exists
              ? row.nozzles.filter((k) => k !== nozzleKey)
              : [...row.nozzles, nozzleKey],
          };
        }
        // Remove from any other operator so each nozzle has at most one operator
        return {
          ...row,
          nozzles: row.nozzles.filter((k) => k !== nozzleKey),
        };
      })
    );
  };

  const addOperatorRow = () => {
    if (!newOperator || rows.some((r) => r.who === newOperator)) return;
    setRows((prev) => [...prev, { who: newOperator, nozzles: [] }]);
  };

  const matrixColumns: DataTableColumn<ShiftAssignmentRow>[] = [
    {
      key: 'operator',
      header: 'Operator',
      preset: 'name',
      minWidth: 184,
      render: (row) => (
        <div>
          <div className="font-medium text-gray-900">{row.who}</div>
          <div className="text-[11px] text-gray-500">{row.nozzles.length} assigned</div>
        </div>
      ),
    },
    ...liveNozzles.map<DataTableColumn<ShiftAssignmentRow>>((n) => {
      const key = `${n.du}|${n.n}`;
      return {
        key,
        align: 'center',
        minWidth: 66,
        header: (
          <div className="font-mono leading-tight">
            <div>{n.du.replace('DISP-', 'D')}</div>
            <div className="text-[10px] text-gray-400 font-normal">
              {n.n} · {FUELS[n.f].ab}
            </div>
          </div>
        ),
        render: (row, idx) => {
          const active = row.nozzles.includes(key);
          return (
            <button
              type="button"
              disabled={!canEdit}
              aria-label={`Assign ${row.who} to ${n.du} ${n.n}`}
              onClick={() => toggleNozzle(idx, key)}
              className={`h-7 w-7 rounded-md border text-[11px] font-semibold transition-colors inline-flex items-center justify-center ${
                active
                  ? 'bg-[#6246EA] border-[#6246EA] text-white'
                  : 'bg-white border-gray-200 text-gray-300 hover:border-[#6246EA]/50'
              } ${canEdit ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
            >
              {active ? '✓' : '·'}
            </button>
          );
        },
      };
    }),
    ...(canEdit
      ? [
          {
            key: 'remove',
            header: 'Remove',
            preset: 'actions' as const,
            width: 84,
            minWidth: 84,
            align: 'right' as const,
            render: (row: ShiftAssignmentRow, idx: number) => (
              <button
                type="button"
                onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                className="h-7 w-7 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50 inline-flex items-center justify-center cursor-pointer"
                aria-label={`Remove ${row.who}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <DataTable<ShiftAssignmentRow>
      tableTestId="ops-shift-matrix-table"
      title={`Operator → Nozzle Assignment Matrix · ${activeSite}`}
      subtitle={
        canEdit
          ? 'Tap nozzle cells to assign or reassign operators. Each nozzle is bound to one operator at a time.'
          : 'Read-only view for Regional Manager. Switch to Site In-charge role to edit shift roster.'
      }
      headerRight={
        <>
          {selectedBranches.length > 1 && (
            <select
              value={activeSite}
              onChange={(e) => setSiteCode(e.target.value)}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs"
            >
              {selectedBranches.map((c) => (
                <option key={c} value={c}>
                  {c} · {BASE_STATIONS[c].name}
                </option>
              ))}
            </select>
          )}
          <select
            disabled={!canEdit}
            value={shift}
            onChange={(e) => setShift(e.target.value as 'Morning' | 'Evening' | 'Night')}
            className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs disabled:bg-gray-50"
          >
            <option value="Morning">Morning (06:00 – 14:00)</option>
            <option value="Evening">Evening (14:00 – 22:00)</option>
            <option value="Night">Night (22:00 – 06:00)</option>
          </select>
          <select
            disabled={!canEdit}
            value={supervisor}
            onChange={(e) => setSupervisor(e.target.value)}
            className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs disabled:bg-gray-50"
          >
            {SUPERVISORS.map((sup) => (
              <option key={sup} value={sup}>
                Sup: {sup}
              </option>
            ))}
          </select>
          {canEdit && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => saveShiftAssignment({ site: activeSite, shift, supervisor, rows })}
            >
              Save Assignment
            </Button>
          )}
        </>
      }
      data={rows}
      getRowKey={(row) => row.who}
      columns={matrixColumns}
      summaryBar={
        canEdit ? (
          <div className="px-4 py-3 bg-[#F9FAFB] border-t border-gray-100 flex items-center gap-2 flex-wrap">
            <select
              value={newOperator}
              onChange={(e) => setNewOperator(e.target.value)}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs"
            >
              {ATTENDANT_POOL.filter((p) => !rows.some((r) => r.who === p)).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <Button size="sm" variant="secondary" onClick={addOperatorRow}>
              <UserPlus className="h-3.5 w-3.5" />
              Add Operator
            </Button>
          </div>
        ) : undefined
      }
    />
  );
}

// ---------------- OPERATION HISTORY TAB ----------------
function OperationHistoryTab() {
  const { pricePushes, decantations, shiftHandovers, selectedBranches, showToast } = useApp();
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const out: Array<{
      id: string;
      type: 'Price Push' | 'Decantation' | 'Shift Handover';
      scope: string;
      actor: string;
      time: string;
      summary: string;
      tone: BadgeTone;
    }> = [];

    pricePushes.forEach((p) =>
      out.push({
        id: p.id,
        type: 'Price Push',
        scope: `${p.branches} branches`,
        actor: p.by,
        time: p.eff,
        summary: p.scheduled
          ? 'Scheduled rate push'
          : `${p.ok} OK · ${p.retrying} retrying · ${p.failed} failed`,
        tone: p.scheduled ? 'purple' : p.failed > 0 ? 'danger' : 'success',
      })
    );

    decantations
      .filter((d) => selectedBranches.includes(d.site))
      .slice(0, 15)
      .forEach((d) =>
        out.push({
          id: d.id,
          type: 'Decantation',
          scope: `${d.site} · ${d.depot}`,
          actor: d.tr,
          time: d.created,
          summary: `${d.inv} · ${d.veh} · ${DEC_STATUS_META[d.st].label}`,
          tone: DEC_STATUS_META[d.st].tone,
        })
      );

    shiftHandovers
      .filter((h) => selectedBranches.includes(h.site))
      .forEach((h) =>
        out.push({
          id: h.id,
          type: 'Shift Handover',
          scope: h.site,
          actor: h.supervisor,
          time: h.endedAt,
          summary: `${h.shift} · ${formatNum(h.totalVolume, 1)} L · ${formatINR(h.totalRevenue)}`,
          tone: 'neutral',
        })
      );

    const q = query.trim().toLowerCase();
    return q
      ? out.filter((i) => `${i.id} ${i.type} ${i.scope} ${i.actor} ${i.summary}`.toLowerCase().includes(q))
      : out;
  }, [pricePushes, decantations, shiftHandovers, selectedBranches, query]);

  const exportCsv = () => {
    const csv = buildCsvContent(
      ['Ref ID', 'Operation', 'Scope', 'Actor', 'Timestamp', 'Summary'],
      items.map((i) => [i.id, i.type, i.scope, i.actor, i.time, i.summary])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelmaster-operations-history.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${items.length} operation records to CSV`);
  };

  return (
    <DataTable
      tableTestId="ops-history-table"
      data={items}
      getRowKey={(item) => `${item.type}-${item.id}`}
      pageSize={15}
      paginationLabel="audit entries"
      search={{
        value: query,
        onChange: setQuery,
        placeholder: 'Filter audit history...',
        ariaLabel: 'Filter audit history',
      }}
      toolbarRight={
        <Button size="sm" variant="secondary" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" />
          Export Audit CSV
        </Button>
      }
      columns={[
        {
          key: 'id',
          header: 'Reference',
          preset: 'id',
          minWidth: 112,
          nowrap: true,
          sortable: true,
          sortValue: (i) => i.id,
          render: (i) => <span className="font-mono font-semibold text-gray-900">{i.id}</span>,
        },
        {
          key: 'type',
          header: 'Operation',
          preset: 'status',
          minWidth: 132,
          sortable: true,
          sortValue: (i) => i.type,
          render: (i) => <StatusBadge tone={i.tone}>{i.type}</StatusBadge>,
        },
        {
          key: 'scope',
          header: 'Scope',
          minWidth: 120,
          nowrap: true,
          render: (i) => <span className="font-medium text-gray-800">{i.scope}</span>,
        },
        {
          key: 'actor',
          header: 'Actor / Partner',
          preset: 'name',
          minWidth: 156,
          render: (i) => <CellText text={i.actor} maxWidthClass="max-w-[180px]" className="text-gray-600" />,
        },
        {
          key: 'time',
          header: 'Timestamp',
          preset: 'date',
          minWidth: 136,
          nowrap: true,
          render: (i) => <span className="text-gray-600 tabular-nums">{i.time}</span>,
        },
        {
          key: 'summary',
          header: 'Summary',
          preset: 'wide',
          minWidth: 240,
          render: (i) => (
            <CellText text={i.summary} maxWidthClass="max-w-[340px]" className="text-gray-700" />
          ),
        },
      ]}
      empty={{
        title: 'No audit records match',
        description: 'Clear the search filter to view all recent operational actions.',
      }}
    />
  );
}

// ---------------- MAIN OPERATIONS PAGE ----------------
export function OperationsPage() {
  const { opsTab, setOpsTab, selectedBranches, decantations, pricePushes } = useApp();

  const scopedDecs = decantations.filter((d) => selectedBranches.includes(d.site));
  const awaitingOtp = scopedDecs.filter((d) => d.st === 'otp').length;
  const mismatches = scopedDecs.filter((d) => d.st === 'mis').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Operations"
        description="Central fuel price pushes, tanker decantation verification, shift rosters, and operational audit log"
        actions={
          <SegmentedTabs
            value={opsTab}
            onChange={setOpsTab}
            options={[
              { value: 'price', label: 'Price Push', count: pricePushes.length },
              { value: 'decantation', label: 'Decantation', count: scopedDecs.length },
              { value: 'shift-assign', label: 'Shift Assignment' },
              { value: 'history', label: 'Operation History' },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Price Pushes"
          icon={<Tag className="h-3.5 w-3.5" />}
          value={pricePushes.length}
          footerLeft={`Latest: ${pricePushes[0]?.id || '—'}`}
          footerRight={pricePushes[0]?.scheduled ? 'Scheduled' : 'Synced'}
        />
        <KpiCard
          label="Awaiting OTP"
          icon={<Truck className="h-3.5 w-3.5" />}
          value={awaitingOtp}
          footerLeft="Unloading done, pending OTP"
          footerRight="Decantation"
        />
        <KpiCard
          label="ATG Mismatches"
          icon={<ClipboardList className="h-3.5 w-3.5" />}
          value={mismatches}
          footerLeft={mismatches > 0 ? <span className="text-red-600 font-medium">Exceeds ±1% tolerance</span> : 'Within tolerance'}
          footerRight="Audit"
        />
        <KpiCard
          label="Active Scope"
          icon={<History className="h-3.5 w-3.5" />}
          value={`${selectedBranches.length} Branch${selectedBranches.length > 1 ? 'es' : ''}`}
          footerLeft="Role-governed controls"
          footerRight="Live"
        />
      </div>

      {opsTab === 'price' && <PricePushTab />}
      {opsTab === 'decantation' && <DecantationTab />}
      {opsTab === 'shift-assign' && <ShiftAssignmentTab />}
      {opsTab === 'history' && <OperationHistoryTab />}
    </div>
  );
}
