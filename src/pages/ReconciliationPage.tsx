import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  FileWarning,
  Printer,
  Scale,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  FUELS,
  PRESETS,
  SHIFTS,
  buildCsvContent,
  formatNum,
  getPresetRange,
  getReconciliationRows,
  getReconciliationStatus,
} from '../data/fuelmasterEngine';
import type {
  FuelKey,
  PeriodPreset,
  ReconciliationRow,
  ReconciliationStatus,
  ShiftName,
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
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';

const RECON_STATUS_META: Record<
  ReconciliationStatus,
  { label: string; tone: BadgeTone; description: string }
> = {
  within_tolerance: {
    label: 'Within Tolerance',
    tone: 'success',
    description: 'Actual ATG closing aligns with calculated book closing within configured tolerance.',
  },
  mismatch: {
    label: 'Mismatch',
    tone: 'danger',
    description: 'Variance exceeds configured tolerance threshold; inspect decantations, pump tests, and ATG probe calibration.',
  },
  pending_reading: {
    label: 'Pending Reading',
    tone: 'warning',
    description: 'ATG telemetry for this site has an offline unit; awaiting valid probe reading.',
  },
  not_reconciled: {
    label: 'Not Reconciled',
    tone: 'neutral',
    description: 'Shift or period has not yet closed for final stock reconciliation.',
  },
};

export function ReconciliationPage() {
  const {
    role,
    assignedSite,
    selectedBranches,
    period,
    setPeriod,
    thresholds,
    decantations,
    setPage,
    setDispTab,
    showToast,
    reconciliationFuelFilter: fuelFilter,
    setReconciliationFuelFilter: setFuelFilter,
    reconciliationStatusFilter: statusFilter,
    setReconciliationStatusFilter: setStatusFilter,
  } = useApp();

  const isRO = role === 'Site In-charge';
  const [mode, setMode] = useState<'daily' | 'monthly' | 'custom'>('daily');
  const [siteFilter, setSiteFilter] = useState<string>(
    selectedBranches.length > 1 ? 'all' : selectedBranches[0] || assignedSite
  );
  const [page, setTablePage] = useState(1);
  const [inspectRow, setInspectRow] = useState<{
    row: ReconciliationRow;
    status: ReconciliationStatus;
  } | null>(null);

  const scopeCodes = useMemo(() => {
    if (isRO) return [assignedSite];
    if (siteFilter !== 'all' && selectedBranches.includes(siteFilter)) return [siteFilter];
    return selectedBranches.slice(0, 8);
  }, [isRO, assignedSite, siteFilter, selectedBranches]);

  // Uses exact existing getReconciliationRows calculations — zero formula changes
  const rawRows = useMemo(
    () => getReconciliationRows(scopeCodes, mode, period),
    [scopeCodes, mode, period]
  );

  const enrichedRows = useMemo(() => {
    return rawRows.map((row) => {
      const station = BASE_STATIONS[row.site];
      const atgOffline = Boolean(station && station.atg[1] < station.atg[0] && row.tankId === 'T2');
      const status = getReconciliationStatus(row, thresholds.reconTolerance, {
        shift: period.shift,
        atgOffline,
      });
      return { row, status };
    });
  }, [rawRows, thresholds.reconTolerance, period.shift]);

  const filtered = useMemo(() => {
    return enrichedRows.filter(({ row, status }) => {
      if (fuelFilter !== 'all' && row.fuel !== fuelFilter) return false;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      return true;
    });
  }, [enrichedRows, fuelFilter, statusFilter]);

  const tankOnly = useMemo(
    () => enrichedRows.filter(({ row }) => !row.isSubtotal),
    [enrichedRows]
  );

  const counts = useMemo(() => {
    const within = tankOnly.filter((x) => x.status === 'within_tolerance').length;
    const mismatch = tankOnly.filter((x) => x.status === 'mismatch').length;
    const pending = tankOnly.filter((x) => x.status === 'pending_reading').length;
    const notRecon = tankOnly.filter((x) => x.status === 'not_reconciled').length;
    return { within, mismatch, pending, notRecon, total: tankOnly.length };
  }, [tankOnly]);

  const filteredTankOnly = useMemo(
    () => filtered.filter(({ row }) => !row.isSubtotal),
    [filtered]
  );

  const netVarianceL = filteredTankOnly.reduce((a, x) => a + x.row.variance, 0);

  const perPage = 16;

  const handleDatePresetChange = (preset: PeriodPreset) => {
    if (preset === 'custom') return;
    const [start, end] = getPresetRange(preset);
    setPeriod({ ...period, preset, start, end });
    setTablePage(1);
  };

  const handleShiftChange = (shift: ShiftName) => {
    setPeriod({ ...period, shift });
    setTablePage(1);
  };

  const handleExportCsv = () => {
    const csv = buildCsvContent(
      [
        'Branch',
        'Period',
        'Tank',
        'Fuel',
        'Opening Stock (L)',
        'Received (L)',
        'Dispensed (L)',
        'Pump Test Adj (L)',
        'Calculated Book Closing (L)',
        'Actual ATG Closing (L)',
        'Variance (L)',
        'Variance (%)',
        'Tolerance Status',
      ],
      filtered.map(({ row, status }) => [
        row.site,
        row.bucket,
        row.tankId,
        FUELS[row.fuel].name,
        row.open,
        row.recv,
        row.disp,
        row.ptest,
        row.book,
        row.atg,
        row.variance,
        `${row.variancePct.toFixed(2)}%`,
        RECON_STATUS_META[status].label,
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelmaster-reconciliation-${mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} reconciliation rows to CSV`);
  };

  const relatedDecantations = useMemo(() => {
    if (!inspectRow) return [];
    return decantations
      .filter(
        (d) =>
          d.site === inspectRow.row.site &&
          d.ch.some((c) => c.tank === inspectRow.row.tankId || c.f === inspectRow.row.fuel)
      )
      .slice(0, 3);
  }, [decantations, inspectRow]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock Reconciliation"
        description={
          isRO
            ? `${assignedSite} · ${BASE_STATIONS[assignedSite].name} · Tank-wise book closing vs actual ATG closing (±${thresholds.reconTolerance}% tolerance)`
            : `Tank-wise reconciliation across ${scopeCodes.length} branch${scopeCodes.length > 1 ? 'es' : ''} · Tolerance ±${thresholds.reconTolerance}%`
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4 text-gray-500" />
              Print
            </Button>
            <Button variant="primary" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </>
        }
      />

      {/* 4-Card Tolerance Status Breakdown */}
      <section aria-label="Reconciliation status summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'within_tolerance' ? 'all' : 'within_tolerance');
            setTablePage(1);
          }}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            statusFilter === 'within_tolerance' ? 'ring-2 ring-[#6246EA]/40' : ''
          }`}
        >
          <KpiCard
            label="Within Tolerance"
            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
            value={<span className="text-emerald-700">{counts.within}</span>}
            subValue={`Of ${counts.total} tank periods (±${thresholds.reconTolerance}%)`}
            footerLeft="Matched book vs ATG"
            footerRight={statusFilter === 'within_tolerance' ? 'Filtered' : 'Filter'}
          />
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'mismatch' ? 'all' : 'mismatch');
            setTablePage(1);
          }}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            statusFilter === 'mismatch' ? 'ring-2 ring-[#6246EA]/40' : ''
          }`}
        >
          <KpiCard
            label="Mismatches"
            icon={<AlertTriangle className="h-3.5 w-3.5" />}
            value={<span className={counts.mismatch > 0 ? 'text-red-600' : 'text-emerald-700'}>{counts.mismatch}</span>}
            subValue={`Net variance: ${netVarianceL >= 0 ? '+' : ''}${formatNum(netVarianceL)} L`}
            footerLeft={counts.mismatch > 0 ? 'Click row to inspect' : 'Zero mismatches'}
            footerRight={statusFilter === 'mismatch' ? 'Filtered' : 'Filter'}
          />
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'pending_reading' ? 'all' : 'pending_reading');
            setTablePage(1);
          }}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            statusFilter === 'pending_reading' ? 'ring-2 ring-[#6246EA]/40' : ''
          }`}
        >
          <KpiCard
            label="Pending Reading"
            icon={<Clock className="h-3.5 w-3.5" />}
            value={<span className={counts.pending > 0 ? 'text-amber-700' : 'text-gray-900'}>{counts.pending}</span>}
            subValue="ATG probe telemetry delayed or offline"
            footerLeft="Awaiting closing dip"
            footerRight={statusFilter === 'pending_reading' ? 'Filtered' : 'Filter'}
          />
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter(statusFilter === 'not_reconciled' ? 'all' : 'not_reconciled');
            setTablePage(1);
          }}
          className={`text-left rounded-xl transition-all cursor-pointer ${
            statusFilter === 'not_reconciled' ? 'ring-2 ring-[#6246EA]/40' : ''
          }`}
        >
          <KpiCard
            label="Not Reconciled"
            icon={<FileWarning className="h-3.5 w-3.5" />}
            value={counts.notRecon}
            subValue="Active / unclosed shift buckets"
            footerLeft="Closes at shift handover"
            footerRight={statusFilter === 'not_reconciled' ? 'Filtered' : 'Filter'}
          />
        </button>
      </section>

      {/* Filter Bar & Tank-Wise Reconciliation Table */}
      <DataTable<{ row: ReconciliationRow; status: ReconciliationStatus }>
        tableTestId="reconciliation-table"
        density="compact"
        data={filtered}
        getRowKey={({ row }, idx) => `${row.site}-${row.bucket}-${row.tankId}-${row.fuel}-${idx}`}
        pagination={{
          page,
          perPage,
          onChange: setTablePage,
          label: 'tank rows',
        }}
        onRowClick={({ row, status }) => {
          if (!row.isSubtotal) setInspectRow({ row, status });
        }}
        rowClassName={({ row, status }) =>
          row.isSubtotal
            ? 'bg-[#F4F3FF]/50 font-semibold cursor-default'
            : status === 'mismatch'
            ? 'bg-red-50/40 hover:bg-red-50/75'
            : ''
        }
        filters={
          <>
            <SegmentedTabs
              size="sm"
              value={mode}
              onChange={(v) => {
                setMode(v);
                setTablePage(1);
              }}
              options={[
                { value: 'daily', label: 'Daily' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'custom', label: 'Custom Range' },
              ]}
            />

            <select
              aria-label="Date range preset"
              value={period.preset}
              onChange={(e) => handleDatePresetChange(e.target.value as PeriodPreset)}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              {PRESETS.filter(([k]) => k !== 'custom').map(([k, label]) => (
                <option key={k} value={k}>
                  Date: {label}
                </option>
              ))}
              {period.preset === 'custom' && <option value="custom">Date: Custom</option>}
            </select>

            <select
              aria-label="Shift filter"
              value={period.shift}
              onChange={(e) => handleShiftChange(e.target.value as ShiftName)}
              data-testid="recon-shift-filter"
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              {(Object.keys(SHIFTS) as ShiftName[]).map((sh) => (
                <option key={sh} value={sh}>
                  Shift: {sh}
                </option>
              ))}
            </select>
          </>
        }
        toolbarRight={
          <>
            {!isRO && selectedBranches.length > 1 && (
              <select
                aria-label="Branch filter"
                value={siteFilter}
                onChange={(e) => {
                  setSiteFilter(e.target.value);
                  setTablePage(1);
                }}
                className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
              >
                <option value="all">First 8 branches</option>
                {selectedBranches.map((c) => (
                  <option key={c} value={c}>
                    {c} · {BASE_STATIONS[c].name}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Fuel filter"
              value={fuelFilter}
              onChange={(e) => {
                setFuelFilter(e.target.value as 'all' | FuelKey);
                setTablePage(1);
              }}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All fuels</option>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="lpg">ALPG</option>
            </select>

            <select
              aria-label="Tolerance status filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | ReconciliationStatus);
                setTablePage(1);
              }}
              data-testid="recon-status-filter"
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All statuses</option>
              <option value="within_tolerance">Within Tolerance</option>
              <option value="mismatch">Mismatch</option>
              <option value="pending_reading">Pending Reading</option>
              <option value="not_reconciled">Not Reconciled</option>
            </select>
          </>
        }
        subToolbar={
          <div className="px-4 py-2 bg-[#F9FAFB] border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
            <span>
              Formula:{' '}
              <strong className="font-mono text-gray-700">
                Book Closing = Opening + Received − Dispensed + Pump Test
              </strong>{' '}
              · <strong className="font-mono text-gray-700">Variance = Actual ATG − Book Closing</strong>
            </span>
            <span className="font-mono tabular-nums">Tolerance: ±{thresholds.reconTolerance}%</span>
          </div>
        }
        columns={
          [
            {
              key: 'period',
              header: 'Period',
              minWidth: 66,
              nowrap: true,
              sortable: true,
              sortValue: ({ row }) => row.bucket,
              render: ({ row }) => <span className="text-gray-600 tabular-nums">{row.bucket}</span>,
            },
            ...(!isRO
              ? [
                  {
                    key: 'site',
                    header: 'Site',
                    minWidth: 64,
                    nowrap: true,
                    sortable: true,
                    sortValue: ({ row }: { row: ReconciliationRow }) => row.site,
                    render: ({ row }: { row: ReconciliationRow }) => (
                      <span className="font-mono font-medium text-gray-800">{row.site}</span>
                    ),
                  },
                ]
              : []),
            {
              key: 'tank',
              header: 'Tank · Fuel',
              minWidth: 90,
              nowrap: true,
              render: ({ row }) => <FuelDot fuel={row.fuel} suffix={row.tankId} />,
            },
            {
              key: 'open',
              header: 'Opening',
              minWidth: 68,
              numeric: true,
              sortable: true,
              sortValue: ({ row }) => row.open,
              render: ({ row }) => <span className="text-gray-700">{formatNum(row.open)}</span>,
            },
            {
              key: 'recv',
              header: 'Recv',
              minWidth: 64,
              numeric: true,
              sortable: true,
              sortValue: ({ row }) => row.recv,
              render: ({ row }) => (
                <span className="text-gray-700">{row.recv > 0 ? `+${formatNum(row.recv)}` : '0'}</span>
              ),
            },
            {
              key: 'disp',
              header: 'Disp.',
              minWidth: 64,
              numeric: true,
              sortable: true,
              sortValue: ({ row }) => row.disp,
              render: ({ row }) => <span className="text-gray-700">{formatNum(row.disp)}</span>,
            },
            {
              key: 'ptest',
              header: 'Test',
              minWidth: 54,
              numeric: true,
              render: ({ row }) => <span className="text-gray-600">+{formatNum(row.ptest)}</span>,
            },
            {
              key: 'book',
              header: 'Book',
              minWidth: 68,
              numeric: true,
              sortable: true,
              sortValue: ({ row }) => row.book,
              render: ({ row }) => (
                <span className="font-semibold text-gray-900">{formatNum(row.book)}</span>
              ),
            },
            {
              key: 'atg',
              header: 'Actual ATG',
              minWidth: 78,
              numeric: true,
              sortable: true,
              sortValue: ({ row, status }) =>
                status === 'pending_reading' || status === 'not_reconciled' ? null : row.atg,
              render: ({ row, status }) =>
                status === 'pending_reading' || status === 'not_reconciled' ? (
                  <span className="font-sans text-gray-400 font-normal">Pending</span>
                ) : (
                  <span className="font-semibold text-gray-900">{formatNum(row.atg)}</span>
                ),
            },
            {
              key: 'varL',
              header: 'Var (L)',
              minWidth: 62,
              numeric: true,
              sortable: true,
              sortValue: ({ row, status }) =>
                status === 'pending_reading' || status === 'not_reconciled' ? null : row.variance,
              render: ({ row, status }) => (
                <span className={`font-semibold ${status === 'mismatch' ? 'text-red-700' : 'text-gray-800'}`}>
                  {status === 'pending_reading' || status === 'not_reconciled'
                    ? '—'
                    : `${row.variance >= 0 ? '+' : ''}${formatNum(row.variance)}`}
                </span>
              ),
            },
            {
              key: 'varPct',
              header: 'Var (%)',
              minWidth: 64,
              numeric: true,
              sortable: true,
              sortValue: ({ row, status }) =>
                status === 'pending_reading' || status === 'not_reconciled' ? null : row.variancePct,
              render: ({ row, status }) => (
                <span
                  className={`font-semibold ${status === 'mismatch' ? 'text-red-700' : 'text-emerald-700'}`}
                >
                  {status === 'pending_reading' || status === 'not_reconciled'
                    ? '—'
                    : `${row.variancePct >= 0 ? '+' : ''}${row.variancePct.toFixed(2)}%`}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              preset: 'status',
              minWidth: 112,
              render: ({ status }) => {
                const meta = RECON_STATUS_META[status];
                return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>;
              },
            },
          ] satisfies DataTableColumn<{ row: ReconciliationRow; status: ReconciliationStatus }>[]
        }
        empty={{
          title: 'No reconciliation records match',
          description: 'Adjust date range, shift, fuel, or status filters.',
        }}
      />

      {/* Tank Reconciliation Detail & Mismatch Resolution Modal */}
      {inspectRow && (
        <Modal
          open={Boolean(inspectRow)}
          onClose={() => setInspectRow(null)}
          title={`${inspectRow.row.site} · ${inspectRow.row.tankId} (${FUELS[inspectRow.row.fuel].name})`}
          subtitle={`Reconciliation Breakdown · ${inspectRow.row.bucket} · ${period.shift}`}
          headerRight={
            <StatusBadge tone={RECON_STATUS_META[inspectRow.status].tone}>
              {RECON_STATUS_META[inspectRow.status].label}
            </StatusBadge>
          }
          maxWidth="max-w-xl"
          footer={
            <Button variant="secondary" onClick={() => setInspectRow(null)}>
              Close
            </Button>
          }
        >
          <div className="space-y-4 text-xs">
            <p className="text-gray-600">{RECON_STATUS_META[inspectRow.status].description}</p>

            {/* Formula Calculation Ledger */}
            <div className="rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-3.5 py-2 bg-[#F9FAFB] border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Book Closing Calculation
              </div>
              <div className="divide-y divide-gray-100 font-mono tabular-nums">
                <div className="flex justify-between px-3.5 py-2">
                  <span className="font-sans text-gray-600">Opening Stock</span>
                  <span className="text-gray-900">{formatNum(inspectRow.row.open)} L</span>
                </div>
                <div className="flex justify-between px-3.5 py-2">
                  <span className="font-sans text-gray-600">+ Received (Decantation)</span>
                  <span className="text-emerald-700">+{formatNum(inspectRow.row.recv)} L</span>
                </div>
                <div className="flex justify-between px-3.5 py-2">
                  <span className="font-sans text-gray-600">− Dispensed (Totaliser)</span>
                  <span className="text-gray-900">−{formatNum(inspectRow.row.disp)} L</span>
                </div>
                <div className="flex justify-between px-3.5 py-2">
                  <span className="font-sans text-gray-600">+ Pump-Test Adjustment (Returned)</span>
                  <span className="text-gray-900">+{formatNum(inspectRow.row.ptest)} L</span>
                </div>
                <div className="flex justify-between px-3.5 py-2.5 bg-[#F9FAFB] font-semibold">
                  <span className="font-sans text-gray-900">= Calculated Book Closing</span>
                  <span className="text-gray-900">{formatNum(inspectRow.row.book)} L</span>
                </div>
                <div className="flex justify-between px-3.5 py-2.5 font-semibold">
                  <span className="font-sans text-gray-900">Actual ATG Closing</span>
                  <span className="text-gray-900">{formatNum(inspectRow.row.atg)} L</span>
                </div>
                <div className="flex justify-between px-3.5 py-2.5 bg-gray-50 font-semibold">
                  <span className="font-sans text-gray-900">Variance (ATG − Book)</span>
                  <span
                    className={
                      inspectRow.status === 'mismatch' ? 'text-red-700' : 'text-emerald-700'
                    }
                  >
                    {inspectRow.row.variance >= 0 ? '+' : ''}
                    {formatNum(inspectRow.row.variance)} L (
                    {inspectRow.row.variancePct >= 0 ? '+' : ''}
                    {inspectRow.row.variancePct.toFixed(2)}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Linked Resolution Procedures */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Resolution & Verification Procedures
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInspectRow(null);
                    setPage('decantation');
                  }}
                  className="p-2.5 rounded-lg border border-gray-200 bg-white hover:border-[#6246EA]/40 hover:bg-[#F8F7FF] text-left transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-gray-900 flex items-center justify-between">
                    Decantations
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#6246EA]" />
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Verify {relatedDecantations.length} tanker deliveries
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectRow(null);
                    setPage('shifts');
                  }}
                  className="p-2.5 rounded-lg border border-gray-200 bg-white hover:border-[#6246EA]/40 hover:bg-[#F8F7FF] text-left transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-gray-900 flex items-center justify-between">
                    5L Pump Tests
                    <Scale className="h-3.5 w-3.5 text-[#6246EA]" />
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Review nozzle calibration logs
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectRow(null);
                    setDispTab('devices');
                    setPage('dispensers');
                  }}
                  className="p-2.5 rounded-lg border border-gray-200 bg-white hover:border-[#6246EA]/40 hover:bg-[#F8F7FF] text-left transition-colors cursor-pointer"
                >
                  <div className="font-semibold text-gray-900 flex items-center justify-between">
                    ATG Probe Health
                    <Wrench className="h-3.5 w-3.5 text-[#6246EA]" />
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Inspect ATG device telemetry
                  </div>
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
