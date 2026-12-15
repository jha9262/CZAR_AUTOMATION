import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileClock,
  Info,
  KeyRound,
  Loader2,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  FUELS,
  buildCsvContent,
  formatNum,
  isDecantationMismatch,
  type DecantationFilterGroup,
} from '../data/fuelmasterEngine';
import {
  buildDefaultSupplement,
  extractDeliveryDayNum,
  type DecantationDraft,
  type DecantationSupplement,
} from '../data/decantationWorkflow';
import type { DecantationRecord, DecantationStatus, FuelKey } from '../types/fuelmaster';
import {
  Button,
  FuelDot,
  KpiCard,
  PageHeader,
  StatusBadge,
  type BadgeTone,
} from '../components/ui/Primitives';
import { CellText, DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DecantationWorkflowPanel } from '../components/decantation/DecantationWorkflowPanel';
import { DeliveryDetailsPanel } from '../components/decantation/DeliveryDetailsPanel';

const DRAFTS_STORAGE_KEY = 'fm.decantation.drafts.v1';
const SUPPLEMENTS_STORAGE_KEY = 'fm.decantation.supplements.v1';

const DEC_STATUS_META: Record<DecantationStatus, { label: string; tone: BadgeTone }> = {
  disp: { label: 'Open', tone: 'info' },
  unl: { label: 'In-Progress', tone: 'warning' },
  otp: { label: 'Awaiting Auth', tone: 'purple' },
  closed: { label: 'Completed', tone: 'success' },
  mis: { label: 'Mismatched', tone: 'danger' },
};

type DateRangeFilter = 'all' | 'today' | '3d' | '7d';

export function DecantationPage() {
  const {
    role,
    assignedSite,
    selectedBranches,
    decantations,
    thresholds,
    showToast,
    decantationFilter: groupFilter,
    setDecantationFilter: setGroupFilter,
  } = useApp();

  const isRO = role === 'Site In-charge';

  // Page sub-view routing
  const [viewMode, setViewMode] = useState<'list' | 'workflow' | 'details'>('list');
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [activeDraft, setActiveDraft] = useState<DecantationDraft | null>(null);

  // Filters
  const [siteFilter, setSiteFilter] = useState<string>('all');
  const [fuelFilter, setFuelFilter] = useState<'all' | FuelKey>('all');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [query, setQuery] = useState('');

  // Persisted drafts & supplementary delivery metadata
  const [drafts, setDrafts] = useState<DecantationDraft[]>(() => {
    try {
      const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [supplements, setSupplements] = useState<Record<string, DecantationSupplement>>(() => {
    try {
      const raw = localStorage.getItem(SUPPLEMENTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // ignore storage quota errors
    }
  }, [drafts]);

  useEffect(() => {
    try {
      localStorage.setItem(SUPPLEMENTS_STORAGE_KEY, JSON.stringify(supplements));
    } catch {
      // ignore storage quota errors
    }
  }, [supplements]);

  const scoped = useMemo(
    () => decantations.filter((d) => selectedBranches.includes(d.site)),
    [decantations, selectedBranches]
  );

  const visibleDrafts = useMemo(
    () => drafts.filter((dr) => selectedBranches.includes(dr.site)),
    [drafts, selectedBranches]
  );

  const counts = useMemo(() => {
    const open = scoped.filter((d) => d.st === 'disp');
    const inProgress = scoped.filter((d) => d.st === 'unl');
    const awaitingAuth = scoped.filter((d) => d.st === 'otp');
    const completed = scoped.filter((d) => d.st === 'closed');
    const mismatched = scoped.filter((d) => d.st === 'mis');
    return { open, inProgress, awaitingAuth, completed, mismatched };
  }, [scoped]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped.filter((d) => {
      if (siteFilter !== 'all' && d.site !== siteFilter) return false;
      if (fuelFilter !== 'all' && !d.ch.some((c) => c.f === fuelFilter)) return false;

      if (dateRange !== 'all') {
        const day = extractDeliveryDayNum(d.created);
        if (dateRange === 'today' && day !== 13) return false;
        if (dateRange === '3d' && day < 11) return false;
        if (dateRange === '7d' && day < 7) return false;
      }

      if (groupFilter === 'open' && d.st !== 'disp') return false;
      if (groupFilter === 'in_progress' && d.st !== 'unl') return false;
      if (groupFilter === 'otp' && d.st !== 'otp') return false;
      if (groupFilter === 'closed' && d.st !== 'closed') return false;
      if (groupFilter === 'mis' && d.st !== 'mis') return false;

      if (
        q &&
        !`${d.id} ${d.site} ${BASE_STATIONS[d.site]?.name || ''} ${d.inv} ${d.veh} ${d.depot} ${d.tr} ${d.ch
          .map((c) => `${c.tank} ${FUELS[c.f].name}`)
          .join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [scoped, siteFilter, fuelFilter, dateRange, groupFilter, query]);

  const activeRecord = useMemo(
    () => (activeRecordId ? decantations.find((d) => d.id === activeRecordId) || null : null),
    [activeRecordId, decantations]
  );

  const getSupplementFor = (recordId: string): DecantationSupplement => {
    if (supplements[recordId]) return supplements[recordId];
    const rec = decantations.find((d) => d.id === recordId);
    if (!rec) {
      return { documents: [], auditTrail: [] };
    }
    return buildDefaultSupplement(rec);
  };

  const handleUpdateSupplement = (
    recordId: string,
    updater: (prev: DecantationSupplement) => DecantationSupplement
  ) => {
    setSupplements((prev) => {
      const existing = prev[recordId] || getSupplementFor(recordId);
      return {
        ...prev,
        [recordId]: updater(existing),
      };
    });
  };

  const handleSaveDraft = (draft: DecantationDraft) => {
    setDrafts((prev) => {
      const exists = prev.some((d) => d.draftId === draft.draftId);
      return exists
        ? prev.map((d) => (d.draftId === draft.draftId ? draft : d))
        : [draft, ...prev];
    });
    showToast(`Draft saved for ${draft.invoiceNo || draft.site} (Stage ${draft.stage})`);
  };

  const handleDiscardDraft = (draftId: string) => {
    setDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
    showToast('Saved delivery draft discarded');
  };

  const handleWorkflowCompleted = (
    recordId: string,
    supplement: DecantationSupplement,
    completedDraftId?: string
  ) => {
    setSupplements((prev) => ({ ...prev, [recordId]: supplement }));
    if (completedDraftId) {
      setDrafts((prev) => prev.filter((d) => d.draftId !== completedDraftId));
    }
    setActiveDraft(null);
    setActiveRecordId(recordId);
    setViewMode('details');
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(
      [
        'Delivery ID',
        'Delivery Date',
        'Retail Outlet',
        'Supply Depot',
        'Fuel Type',
        'Receiving Tank',
        'Invoice Number',
        'Declared Qty (L)',
        'Measured Qty (L)',
        'Variance (L)',
        'Status',
      ],
      filtered.map((d) => {
        const inv = d.ch.reduce((a, c) => a + c.inv, 0);
        const recv = d.ch.every((c) => c.recv != null)
          ? d.ch.reduce((a, c) => a + (c.recv || 0), 0)
          : null;
        return [
          d.id,
          d.created,
          `${d.site} · ${BASE_STATIONS[d.site]?.name || ''}`,
          d.depot,
          Array.from(new Set(d.ch.map((c) => FUELS[c.f].name))).join(' / '),
          d.ch.map((c) => c.tank).join(', '),
          d.inv,
          inv,
          recv != null ? recv : 'Pending',
          recv != null ? recv - inv : 'Pending',
          DEC_STATUS_META[d.st].label,
        ];
      })
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelmaster-decantations-${filtered.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} delivery records`);
  };

  // Sub-view 1: Full Responsive 4-Stage Create / Resume Delivery Workflow
  if (viewMode === 'workflow') {
    return (
      <DecantationWorkflowPanel
        initialDraft={activeDraft}
        onBack={() => {
          setActiveDraft(null);
          setViewMode('list');
        }}
        onSaveDraft={handleSaveDraft}
        onCompleted={handleWorkflowCompleted}
      />
    );
  }

  // Sub-view 2: Full Delivery Details & Variance Investigation View
  if (viewMode === 'details' && activeRecord) {
    return (
      <DeliveryDetailsPanel
        record={activeRecord}
        supplement={getSupplementFor(activeRecord.id)}
        onBack={() => {
          setActiveRecordId(null);
          setViewMode('list');
        }}
        onUpdateSupplement={handleUpdateSupplement}
      />
    );
  }

  // Sub-view 3: Delivery Management List View
  return (
    <div className="space-y-5">
      <PageHeader
        title="Decantation Management"
        description={
          isRO
            ? `${assignedSite} · ${BASE_STATIONS[assignedSite].name} · Tanker deliveries, ATG verification, OTP closure & variance tracking`
            : `Managing tanker deliveries across ${selectedBranches.length} branch${
                selectedBranches.length > 1 ? 'es' : ''
              } · Variance tolerance ±${thresholds.reconTolerance}%`
        }
        actions={
          <>
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-4 w-4 text-gray-500" />
              Export CSV
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setActiveDraft(null);
                setViewMode('workflow');
              }}
              data-testid="create-delivery-btn"
            >
              <Plus className="h-4 w-4" />
              Create Delivery
            </Button>
          </>
        }
      />

      {/* 5 Status Summary KPI Cards */}
      <section
        aria-label="Delivery status summary"
        className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3"
      >
        <button
          type="button"
          onClick={() => setGroupFilter(groupFilter === 'open' ? 'all' : 'open')}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            groupFilter === 'open' ? 'ring-2 ring-[#6246EA]/45' : ''
          }`}
        >
          <KpiCard
            label="Open"
            icon={<Truck className="h-3.5 w-3.5" />}
            value={counts.open.length}
            subValue="Dispatched tankers"
            footerLeft="Awaiting arrival"
            footerRight={groupFilter === 'open' ? 'Filtered' : 'Filter'}
          />
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter(groupFilter === 'in_progress' ? 'all' : 'in_progress')}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            groupFilter === 'in_progress' ? 'ring-2 ring-[#6246EA]/45' : ''
          }`}
        >
          <KpiCard
            label="In-Progress"
            icon={<Loader2 className="h-3.5 w-3.5" />}
            value={
              <span className={counts.inProgress.length > 0 ? 'text-amber-700' : ''}>
                {counts.inProgress.length}
              </span>
            }
            subValue="Unloading in progress"
            footerLeft="Capture closing dip"
            footerRight={groupFilter === 'in_progress' ? 'Filtered' : 'Filter'}
          />
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter(groupFilter === 'otp' ? 'all' : 'otp')}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            groupFilter === 'otp' ? 'ring-2 ring-[#6246EA]/45' : ''
          }`}
        >
          <KpiCard
            label="Awaiting Auth"
            icon={<KeyRound className="h-3.5 w-3.5" />}
            value={
              <span className={counts.awaitingAuth.length > 0 ? 'text-[#6246EA]' : ''}>
                {counts.awaitingAuth.length}
              </span>
            }
            subValue="Pending closure OTP"
            footerLeft={counts.awaitingAuth.length > 0 ? 'Action needed' : 'Queue clear'}
            footerRight={groupFilter === 'otp' ? 'Filtered' : 'Filter'}
          />
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter(groupFilter === 'closed' ? 'all' : 'closed')}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            groupFilter === 'closed' ? 'ring-2 ring-[#6246EA]/45' : ''
          }`}
        >
          <KpiCard
            label="Completed"
            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
            value={<span className="text-emerald-700">{counts.completed.length}</span>}
            subValue={`Within ±${thresholds.reconTolerance}% tolerance`}
            footerLeft="Posted to stock"
            footerRight={groupFilter === 'closed' ? 'Filtered' : 'Filter'}
          />
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter(groupFilter === 'mis' ? 'all' : 'mis')}
          className={`text-left rounded-xl transition-all cursor-pointer col-span-2 md:col-span-1 ${
            groupFilter === 'mis' ? 'ring-2 ring-[#6246EA]/45' : ''
          }`}
        >
          <KpiCard
            label="Mismatched"
            icon={<AlertTriangle className="h-3.5 w-3.5" />}
            value={
              <span className={counts.mismatched.length > 0 ? 'text-red-600' : 'text-emerald-700'}>
                {counts.mismatched.length}
              </span>
            }
            subValue={`Exceeds ±${thresholds.reconTolerance}%`}
            footerLeft={counts.mismatched.length > 0 ? 'Needs investigation' : 'No alerts'}
            footerRight={groupFilter === 'mis' ? 'Filtered' : 'Filter'}
          />
        </button>
      </section>

      {/* Saved Drafts Banner */}
      {visibleDrafts.length > 0 && (
        <section
          aria-label="Saved delivery drafts"
          className="bg-[#F4F3FF]/60 border border-[#6246EA]/25 rounded-xl p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#5238D4]">
              <FileClock className="h-4 w-4" />
              Saved Delivery Drafts ({visibleDrafts.length})
            </div>
            <span className="text-[11px] text-gray-500">Resume in-progress delivery forms</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visibleDrafts.map((dr) => (
              <div
                key={dr.draftId}
                className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-gray-900 truncate">
                    <span className="font-mono text-[#6246EA]">{dr.invoiceNo || 'Untitled Draft'}</span> ·{' '}
                    {dr.site} ({dr.tankId})
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Stage {dr.stage} of 4 · Saved {dr.savedAt} by {dr.savedBy}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="primary"
                    data-testid={`resume-draft-${dr.draftId}`}
                    onClick={() => {
                      setActiveDraft(dr);
                      setViewMode('workflow');
                    }}
                  >
                    Resume Draft
                  </Button>
                  <button
                    type="button"
                    aria-label={`Discard draft ${dr.invoiceNo}`}
                    onClick={() => handleDiscardDraft(dr.draftId)}
                    className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Delivery History & Active Queue Table */}
      <DataTable<DecantationRecord>
        tableTestId="decantation-table"
        density="compact"
        data={filtered}
        getRowKey={(d) => d.id}
        pageSize={12}
        paginationLabel="deliveries"
        onRowClick={(d) => {
          setActiveRecordId(d.id);
          setViewMode('details');
        }}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: 'Search ID, invoice, depot, tank, outlet...',
          ariaLabel: 'Search deliveries',
        }}
        toolbarRight={
          <>
            {selectedBranches.length > 1 && (
              <select
                value={siteFilter}
                onChange={(e) => setSiteFilter(e.target.value)}
                aria-label="Filter by retail outlet"
                className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
              >
                <option value="all">All outlets ({selectedBranches.length})</option>
                {selectedBranches.map((c) => (
                  <option key={c} value={c}>
                    {c} · {BASE_STATIONS[c].name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value as 'all' | FuelKey)}
              aria-label="Filter by fuel type"
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All fuels</option>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="lpg">ALPG</option>
            </select>

            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
              aria-label="Filter by date range"
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All dates</option>
              <option value="today">Today (13 Dec)</option>
              <option value="3d">Last 3 days</option>
              <option value="7d">Last 7 days</option>
            </select>
          </>
        }
        subToolbar={
          <div className="px-4 py-2.5 bg-[#F9FAFB]/70 border-b border-gray-100 flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex max-w-full overflow-x-auto items-center gap-0.5 bg-[#F4F5F7] p-1 rounded-lg border border-gray-200/70">
              {(
                [
                  ['all', `All (${scoped.length})`],
                  ['open', `Open (${counts.open.length})`],
                  ['in_progress', `In-Progress (${counts.inProgress.length})`],
                  ['otp', `Awaiting Auth (${counts.awaitingAuth.length})`],
                  ['closed', `Completed (${counts.completed.length})`],
                  ['mis', `Mismatched (${counts.mismatched.length})`],
                ] as Array<[DecantationFilterGroup, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGroupFilter(key)}
                  className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    groupFilter === key
                      ? 'bg-white text-gray-900 shadow-xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-gray-500 tabular-nums">
              {filtered.length} of {scoped.length} deliveries · Click any row for full details
            </span>
          </div>
        }
        columns={
          [
            {
              key: 'id',
              header: 'Delivery ID',
              minWidth: 92,
              nowrap: true,
              sortable: true,
              sortValue: (d) => d.id,
              render: (d) => (
                <span className="font-mono font-semibold text-[#6246EA]">{d.id}</span>
              ),
            },
            {
              key: 'date',
              header: 'Date',
              minWidth: 68,
              nowrap: true,
              sortable: true,
              sortValue: (d) => extractDeliveryDayNum(d.created),
              render: (d) => {
                const [datePart, timePart] = d.created.split(',').map((s) => s.trim());
                return (
                  <div className="tabular-nums">
                    <div className="font-medium text-gray-800">{datePart || d.created}</div>
                    {timePart && <div className="text-[11px] text-gray-400">{timePart}</div>}
                  </div>
                );
              },
            },
            {
              key: 'outlet',
              header: 'Retail Outlet',
              minWidth: 112,
              sortable: true,
              sortValue: (d) => d.site,
              render: (d) => (
                <div>
                  <div className="font-mono text-gray-900 font-medium leading-tight">{d.site}</div>
                  <CellText
                    text={BASE_STATIONS[d.site]?.name || ''}
                    maxWidthClass="max-w-[104px]"
                    className="text-[11px] text-gray-500"
                  />
                </div>
              ),
            },
            {
              key: 'depot',
              header: 'Depot',
              minWidth: 88,
              render: (d) => (
                <CellText text={d.depot} maxWidthClass="max-w-[84px]" className="text-gray-600" />
              ),
            },
            {
              key: 'fuel',
              header: 'Fuel',
              minWidth: 74,
              nowrap: true,
              render: (d) => {
                const uniqueFuels = Array.from(new Set(d.ch.map((c) => c.f)));
                return (
                  <div className="flex flex-col gap-0.5">
                    {uniqueFuels.map((fk) => (
                      <FuelDot key={fk} fuel={fk} />
                    ))}
                  </div>
                );
              },
            },
            {
              key: 'tank',
              header: 'Tank',
              minWidth: 54,
              nowrap: true,
              render: (d) => (
                <span className="font-mono text-gray-700">
                  {d.ch.map((c) => c.tank).join(', ')}
                </span>
              ),
            },
            {
              key: 'invoice',
              header: 'Invoice',
              minWidth: 78,
              nowrap: true,
              render: (d) => <span className="font-mono text-gray-900">{d.inv}</span>,
            },
            {
              key: 'declared',
              header: 'Declared',
              minWidth: 84,
              numeric: true,
              sortable: true,
              sortValue: (d) => d.ch.reduce((a, c) => a + c.inv, 0),
              render: (d) => {
                const invTotal = d.ch.reduce((a, c) => a + c.inv, 0);
                return <span className="text-gray-800">{formatNum(invTotal)} L</span>;
              },
            },
            {
              key: 'measured',
              header: 'Measured',
              minWidth: 86,
              numeric: true,
              sortable: true,
              sortValue: (d) =>
                d.ch.every((c) => c.recv != null)
                  ? d.ch.reduce((a, c) => a + (c.recv || 0), 0)
                  : null,
              render: (d) => {
                const hasRecv = d.ch.every((c) => c.recv != null);
                const recvTotal = hasRecv
                  ? d.ch.reduce((a, c) => a + (c.recv || 0), 0)
                  : null;
                return recvTotal != null ? (
                  <span className="text-gray-900 font-medium">{formatNum(recvTotal)} L</span>
                ) : (
                  <span className="font-sans text-gray-400">Pending</span>
                );
              },
            },
            {
              key: 'variance',
              header: 'Variance',
              minWidth: 82,
              numeric: true,
              sortable: true,
              sortValue: (d) => {
                if (!d.ch.every((c) => c.recv != null)) return null;
                const invTotal = d.ch.reduce((a, c) => a + c.inv, 0);
                const recvTotal = d.ch.reduce((a, c) => a + (c.recv || 0), 0);
                return recvTotal - invTotal;
              },
              render: (d) => {
                const invTotal = d.ch.reduce((a, c) => a + c.inv, 0);
                const hasRecv = d.ch.every((c) => c.recv != null);
                const recvTotal = hasRecv
                  ? d.ch.reduce((a, c) => a + (c.recv || 0), 0)
                  : null;
                const diff = recvTotal != null ? recvTotal - invTotal : null;
                const diffPct = diff != null && invTotal > 0 ? (diff / invTotal) * 100 : null;
                const isMis =
                  d.st === 'mis' ||
                  isDecantationMismatch(d.ch, thresholds.reconTolerance) ||
                  (diffPct != null && Math.abs(diffPct) > thresholds.reconTolerance);
                return diff != null && diffPct != null ? (
                  <div className={isMis ? 'text-red-600 font-semibold' : 'text-emerald-700 font-medium'}>
                    <div>
                      {diff >= 0 ? '+' : ''}
                      {formatNum(diff)} L
                    </div>
                    <div className="text-[11px] opacity-85">
                      {diffPct >= 0 ? '+' : ''}
                      {diffPct.toFixed(2)}%
                    </div>
                  </div>
                ) : (
                  <span className="text-gray-400">—</span>
                );
              },
            },
            {
              key: 'status',
              header: 'Status',
              preset: 'status',
              minWidth: 102,
              render: (d) => {
                const meta = DEC_STATUS_META[d.st];
                return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
              },
            },
            {
              key: 'action',
              header: 'Action',
              preset: 'actions',
              minWidth: 92,
              align: 'right',
              render: (d) => (
                <Button
                  size="sm"
                  variant={d.st === 'otp' ? 'primary' : 'secondary'}
                  onClick={() => {
                    setActiveRecordId(d.id);
                    setViewMode('details');
                  }}
                >
                  {d.st === 'disp'
                    ? 'Unload'
                    : d.st === 'unl'
                    ? 'Record'
                    : d.st === 'otp'
                    ? 'Authorize'
                    : d.st === 'mis'
                    ? 'Investigate'
                    : 'Details'}
                </Button>
              ),
            },
          ] satisfies DataTableColumn<DecantationRecord>[]
        }
        empty={{
          title: 'No deliveries match these filters',
          description:
            'Adjust the status, fuel type, date range, or search query, or create a new delivery.',
          action: (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setGroupFilter('all');
                setFuelFilter('all');
                setDateRange('all');
                setSiteFilter('all');
                setQuery('');
              }}
            >
              Reset Filters
            </Button>
          ),
        }}
      />

      {/* Subtle Backend Capability Scope Note */}
      <div className="rounded-xl border border-gray-200/80 bg-[#F8F9FA] px-4 py-2.5 flex items-start gap-2.5 text-[11px] text-gray-500">
        <Info className="h-3.5 w-3.5 text-gray-400 shrink-0 mt-0.5" />
        <span>
          <strong>Integration Note:</strong> Delivery drafts, uploaded document metadata, and
          variance investigation history are currently persisted locally in browser storage; live
          SMS OTP dispatch, cloud object storage for attachments, and server-side audit/investigation
          endpoints will connect directly to these workflows when provisioned on the backend API.
        </span>
      </div>
    </div>
  );
}
