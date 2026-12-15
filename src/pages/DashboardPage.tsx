import React, { useMemo, useState } from 'react';
import {
  IndianRupee,
  Droplets,
  Gauge,
  Activity,
  ArrowUpRight,
  Download,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Scale,
  RefreshCw,
  BellRing,
  Clock,
  ChevronRight,
  Tag,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  FUELS,
  FUEL_KEYS,
  LIVE_SHIFT_INFO,
  STD_PRICES,
  aggregateStations,
  buildCsvContent,
  buildOperationalAttentionItems,
  formatDayMonth,
  formatINR,
  formatINRCompact,
  formatKL,
  formatNum,
  getDevicesForSite,
  getLiveNozzles,
  getPeriodDays,
  getPresetLabel,
  getPriceSyncStatus,
  getReconciliationRows,
  getReconciliationStatus,
  getScaledStation,
  getTransactions,
  isNonSale,
  type OperationalAttentionItem,
} from '../data/fuelmasterEngine';
import {
  Button,
  EmptyState,
  ErrorBanner,
  FuelDot,
  KpiCard,
  LoadingTableSkeleton,
  PageHeader,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives';
import { SalesTrendChart } from '../components/charts/SalesTrendChart';
import { TankInventoryCard } from '../components/charts/TankInventoryCard';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { DispenserLiveGrid } from './DispensersDevicesPage';
import { ShiftLiveTable } from './ShiftOperationsPage';

export function DashboardPage() {
  const {
    role,
    assignedSite,
    selectedBranches,
    setSelectedBranches,
    period,
    thresholds,
    decantations,
    txnEdits,
    nozzleOverrides,
    attendantOverrides,
    shiftResetSites,
    roSubView,
    setRoSubView,
    setPage,
    setOpsTab,
    setDispTab,
    setReportsTab,
    setDecantationFilter,
    setReconciliationStatusFilter,
    setReconciliationFuelFilter,
    setDeviceStateFilter,
    setDeviceTypeFilter,
    showToast,
  } = useApp();

  const [salesUnit, setSalesUnit] = useState<'amt' | 'vol'>('amt');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isRO = role === 'Site In-charge';
  const validBranches = useMemo(
    () => selectedBranches.filter((c) => Boolean(BASE_STATIONS[c])),
    [selectedBranches]
  );
  const hasInvalidScope = selectedBranches.length > 0 && validBranches.length === 0;

  const singleCode = validBranches.length === 1 ? validBranches[0] : null;
  const singleBaseStation = singleCode ? BASE_STATIONS[singleCode] : null;
  const singleScaledStation = useMemo(
    () => (singleCode ? getScaledStation(singleCode, period) : null),
    [singleCode, period]
  );

  // Compute each dataset ONCE and reuse across all 5 dashboard sections (no duplicate calls)
  const agg = useMemo(
    () => aggregateStations(validBranches, period),
    [validBranches, period]
  );

  const devicesList = useMemo(
    () => validBranches.flatMap((c) => getDevicesForSite(c)),
    [validBranches]
  );

  const equipmentSummary = useMemo(() => {
    const nozzles: [number, number] = [0, 0];
    const du: [number, number] = [0, 0];
    const atg: [number, number] = [0, 0];
    const issues: string[] = [];
    validBranches.forEach((c) => {
      const s = BASE_STATIONS[c];
      nozzles[0] += s.nozzles[0];
      nozzles[1] += s.nozzles[1];
      du[0] += s.du[0];
      du[1] += s.du[1];
      atg[0] += s.atg[0];
      atg[1] += s.atg[1];
      s.issues.forEach((iss) => issues.push(validBranches.length > 1 ? `${c} · ${iss}` : iss));
    });
    const online = nozzles[1] + du[1] + atg[1];
    const total = nozzles[0] + du[0] + atg[0];
    const offlineDevices = devicesList.filter((d) => !d.on).length;
    return { nozzles, du, atg, online, total, issues, offlineDevices };
  }, [validBranches, devicesList]);

  const priceBoard = useMemo(() => {
    const stations = validBranches.map((c) => BASE_STATIONS[c]);
    const rows = FUEL_KEYS.map((f) => {
      const vals = stations.filter((s) => s.split[f] > 0).map((s) => ({ code: s.code, price: s.prices[f] }));
      if (!vals.length) return { fuel: f, std: STD_PRICES[f], lo: null, hi: null, spread: 0 };
      const lo = vals.reduce((a, b) => (b.price < a.price ? b : a));
      const hi = vals.reduce((a, b) => (b.price > a.price ? b : a));
      return { fuel: f, std: STD_PRICES[f], lo, hi, spread: hi.price - lo.price };
    });
    const exceptions = stations.flatMap((s) =>
      FUEL_KEYS.filter((f) => s.split[f] > 0 && s.prices[f] !== STD_PRICES[f]).map((f) => ({
        code: s.code,
        name: s.name,
        fuel: f,
        price: s.prices[f],
        diff: s.prices[f] - STD_PRICES[f],
      }))
    );
    return { rows, exceptions };
  }, [validBranches]);

  const priceSyncSummary = useMemo(() => {
    const list = validBranches.map((c) => getPriceSyncStatus(c));
    const ok = list.filter((x) => x.worstState === 'ok').length;
    const retry = list.filter((x) => x.worstState === 'retry').length;
    const fail = list.filter((x) => x.worstState === 'fail').length;
    const single = singleCode ? list[0] ?? null : null;
    return { list, ok, retry, fail, single };
  }, [validBranches, singleCode]);

  const decSummary = useMemo(() => {
    const list = decantations.filter((d) => validBranches.includes(d.site));
    const open = list.filter((d) => d.st !== 'closed' && d.st !== 'mis');
    const awaitingOtp = list.filter((d) => d.st === 'otp');
    const mismatch = list.filter((d) => d.st === 'mis');
    return { list, open, awaitingOtp, mismatch };
  }, [decantations, validBranches]);

  const reconSummary = useMemo(() => {
    const todayLabel = formatDayMonth(period.end);
    const todayRows = getReconciliationRows(validBranches, 'daily', period).filter(
      (r) => !r.isSubtotal && r.bucket === todayLabel
    );
    const mismatched = todayRows.filter((r) => {
      const station = BASE_STATIONS[r.site];
      const atgOffline = Boolean(station && station.atg[1] < station.atg[0] && r.tankId === 'T2');
      return getReconciliationStatus(r, thresholds.reconTolerance, { shift: period.shift, atgOffline }) === 'mismatch';
    });
    const pending = todayRows.filter((r) => {
      const station = BASE_STATIONS[r.site];
      const atgOffline = Boolean(station && station.atg[1] < station.atg[0] && r.tankId === 'T2');
      return getReconciliationStatus(r, thresholds.reconTolerance, { shift: period.shift, atgOffline }) === 'pending_reading';
    });
    return { total: todayRows.length, todayRows, mismatched, pending, todayLabel };
  }, [validBranches, period, thresholds.reconTolerance]);

  const attentionItems = useMemo(
    () =>
      buildOperationalAttentionItems(validBranches, period, decantations, thresholds, {
        priceSyncList: priceSyncSummary.list,
        devicesList,
        reconTodayRows: reconSummary.todayRows,
      }),
    [validBranches, period, decantations, thresholds, priceSyncSummary.list, devicesList, reconSummary.todayRows]
  );

  // Live shift summary for multi-branch Regional view
  const networkShiftSummary = useMemo(() => {
    if (isRO) return null;
    const allLive = validBranches.flatMap((c) =>
      getLiveNozzles(c, nozzleOverrides, attendantOverrides, shiftResetSites[c])
    );
    return {
      totalNozzles: allLive.length,
      dispensing: allLive.filter((r) => r.st === 'Dispensing').length,
      volume: allLive.reduce((a, r) => a + r.vol, 0),
      revenue: allLive.reduce((a, r) => a + r.rev, 0),
    };
  }, [isRO, validBranches, nozzleOverrides, attendantOverrides, shiftResetSites]);

  const recentTxns = useMemo(
    () => getTransactions(validBranches, period, txnEdits).slice(0, 5),
    [validBranches, period, txnEdits]
  );

  const handleAttentionNavigate = (item: OperationalAttentionItem) => {
    if (item.targetPage === 'operations' && item.opsTab) {
      setOpsTab(item.opsTab);
      setPage('operations');
      return;
    }
    if (item.targetPage === 'decantation') {
      setDecantationFilter(item.decantationFilter ?? 'all');
      setPage('decantation');
      return;
    }
    if (item.targetPage === 'reconciliation') {
      setReconciliationFuelFilter('all');
      setReconciliationStatusFilter(item.reconciliationStatusFilter ?? 'all');
      setPage('reconciliation');
      return;
    }
    if (item.targetPage === 'dispensers') {
      setDispTab(item.dispTab ?? 'devices');
      setDeviceTypeFilter('all');
      setDeviceStateFilter(item.deviceStateFilter ?? 'offline');
      setPage('dispensers');
    }
  };

  const handleRefreshTelemetry = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      showToast('Live forecourt telemetry refreshed');
    }, 280);
  };

  const exportSummaryCsv = () => {
    const headers = ['Branch Code', 'Branch Name', 'City', 'Sales (INR)', 'Volume (L)', 'Nozzles Online'];
    const rows = validBranches.map((c) => {
      const s = getScaledStation(c, period);
      return [s.code, s.name, s.city, s.sales, s.volume, `${s.nozzles[1]}/${s.nozzles[0]}`];
    });
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelmaster-summary-${period.preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported summary for ${validBranches.length} branch(es)`);
  };

  if (hasInvalidScope) {
    return (
      <ErrorBanner
        title="Unable to load site data"
        message="The selected branch scope could not be resolved. Reset to the default outlet to continue."
        onRetry={() => setSelectedBranches([assignedSite || 'STN-001'])}
      />
    );
  }

  if (validBranches.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl">
        <EmptyState
          title="No branches selected"
          description="Use the branch scope selector in the top navigation bar to select one or more retail outlets."
          action={
            <Button variant="primary" onClick={() => setSelectedBranches(['STN-001'])}>
              Open Bandra West Highway (STN-001)
            </Button>
          }
        />
      </div>
    );
  }

  const days = getPeriodDays(period);
  const fuelMixRows = FUEL_KEYS.filter((f) => agg.litres[f] > 0).map((f) => ({
    fuel: f,
    val: salesUnit === 'amt' ? formatINRCompact(agg.revenue[f]) : `${formatNum(agg.litres[f])} L`,
    pct:
      salesUnit === 'amt'
        ? Math.round((agg.revenue[f] / (agg.sales || 1)) * 100)
        : Math.round((agg.litres[f] / (agg.volume || 1)) * 100),
    weight: salesUnit === 'amt' ? agg.revenue[f] : agg.litres[f],
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isRO
            ? `${BASE_STATIONS[assignedSite].name}`
            : singleScaledStation
            ? singleScaledStation.name
            : 'Regional Manager Dashboard'
        }
        description={
          isRO
            ? `${assignedSite} · ${BASE_STATIONS[assignedSite].loc}`
            : singleScaledStation
            ? `${singleScaledStation.code} · ${singleScaledStation.loc} · Single outlet view`
            : `${validBranches.length} authorized retail outlets · ${getPresetLabel(period)} (${period.shift})`
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleRefreshTelemetry}
              aria-label="Refresh live telemetry"
              title="Refresh live telemetry"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-gray-500 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="secondary" onClick={exportSummaryCsv}>
              <Download className="h-4 w-4 text-gray-500" />
              Export
            </Button>
            {isRO ? (
              <Button
                variant="primary"
                onClick={() => {
                  setOpsTab('shift-assign');
                  setPage('operations');
                }}
              >
                <Plus className="h-4 w-4" />
                Assign shift
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => {
                  setOpsTab('price');
                  setPage('operations');
                }}
              >
                <Plus className="h-4 w-4" />
                Push price
              </Button>
            )}
          </>
        }
      />

      {/* RO View Sub-Switch */}
      {isRO && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F7F7F8] border border-gray-200/80 rounded-xl px-4 py-2">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">RO View</span>
            <SegmentedTabs
              size="sm"
              value={roSubView}
              onChange={setRoSubView}
              options={[
                { value: 'summary', label: 'Summary' },
                { value: 'dispensers', label: 'Dispenser View' },
              ]}
            />
          </div>
          <span className="text-xs text-gray-500">
            Site <strong className="font-mono text-gray-800">{assignedSite}</strong> · {LIVE_SHIFT_INFO.shift} shift
          </span>
        </div>
      )}

      {isRefreshing ? (
        <div className="space-y-4" aria-busy="true" aria-label="Refreshing dashboard telemetry">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-[146px] bg-white border border-gray-200 rounded-xl p-4 animate-pulse">
                <div className="h-3 w-24 bg-gray-200 rounded mb-4" />
                <div className="h-7 w-32 bg-gray-200 rounded mb-3" />
                <div className="h-2.5 w-full bg-gray-100 rounded" />
              </div>
            ))}
          </div>
          <LoadingTableSkeleton rows={4} cols={6} />
        </div>
      ) : isRO && roSubView === 'dispensers' ? (
        <DispenserLiveGrid siteCode={assignedSite} />
      ) : (
        <>
          {/* ==================== SECTION 1: SITE OVERVIEW ==================== */}
          <section
            aria-label="Site Overview"
            data-testid="section-site-overview"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
          >
            {/* 1. Total Revenue / Volume */}
            <KpiCard
              label={salesUnit === 'amt' ? 'Total Revenue' : 'Volume Dispensed'}
              icon={
                salesUnit === 'amt' ? (
                  <IndianRupee className="h-3.5 w-3.5" />
                ) : (
                  <Droplets className="h-3.5 w-3.5" />
                )
              }
              headerRight={
                <div className="inline-flex rounded-md bg-gray-100 p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setSalesUnit('amt')}
                    aria-label="Show revenue in rupees"
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      salesUnit === 'amt' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                    }`}
                  >
                    ₹
                  </button>
                  <button
                    type="button"
                    onClick={() => setSalesUnit('vol')}
                    aria-label="Show volume in litres"
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      salesUnit === 'vol' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                    }`}
                  >
                    L
                  </button>
                </div>
              }
            >
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setReportsTab('sales');
                    setPage('reports');
                  }}
                  className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246EA] rounded"
                >
                  <div className="text-[28px] font-semibold text-gray-900 group-hover:text-[#6246EA] transition-colors tabular-nums tracking-tight leading-tight inline-flex items-baseline gap-1">
                    <span>{salesUnit === 'amt' ? formatINRCompact(agg.sales) : formatKL(agg.volume)}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-gray-300 group-hover:text-[#6246EA] transition-colors self-center" />
                  </div>
                </button>
                <div className="text-xs text-gray-500 mt-1 tabular-nums">
                  {salesUnit === 'amt'
                    ? `${formatNum(agg.volume)} L · ${period.shift}`
                    : `≈ ${formatNum(Math.round(agg.volume / days))} L/day · ${period.shift}`}
                </div>
              </div>
              <div className="mt-3 space-y-1.5">
                <div className="flex h-1.5 rounded-full overflow-hidden gap-0.5 bg-gray-200">
                  {fuelMixRows.map((r) => (
                    <div
                      key={r.fuel}
                      style={{ flex: r.weight || 0.01, backgroundColor: FUELS[r.fuel].color }}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] text-gray-500">
                  <span className="truncate">
                    {fuelMixRows.map((r) => `${FUELS[r.fuel].ab} ${r.pct}%`).join(' · ')}
                  </span>
                  <span className="text-gray-400 shrink-0 ml-1">{getPresetLabel(period)}</span>
                </div>
              </div>
            </KpiCard>

            {/* 2. Equipment Health */}
            <KpiCard
              label="Equipment Health"
              icon={<Activity className="h-3.5 w-3.5" />}
              headerRight={
                <button
                  type="button"
                  onClick={() => {
                    setDispTab('devices');
                    setDeviceTypeFilter('all');
                    setDeviceStateFilter('all');
                    setPage('dispensers');
                  }}
                  className="text-[11px] font-medium text-[#6246EA] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  Devices <ArrowUpRight className="h-3 w-3" />
                </button>
              }
            >
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setDispTab('devices');
                    setDeviceTypeFilter('all');
                    setDeviceStateFilter(equipmentSummary.offlineDevices > 0 ? 'offline' : 'all');
                    setPage('dispensers');
                  }}
                  className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246EA] rounded"
                >
                  <div className="text-[28px] font-semibold text-gray-900 group-hover:text-[#6246EA] transition-colors tabular-nums tracking-tight leading-tight">
                    {equipmentSummary.online}
                    <span className="text-base font-normal text-gray-400">/{equipmentSummary.total}</span>
                  </div>
                </button>
                <div className="text-xs text-gray-500 mt-1 tabular-nums">
                  Nozzles {equipmentSummary.nozzles[1]}/{equipmentSummary.nozzles[0]} · DU {equipmentSummary.du[1]}/
                  {equipmentSummary.du[0]} · ATG {equipmentSummary.atg[1]}/{equipmentSummary.atg[0]}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                {equipmentSummary.offlineDevices > 0 || equipmentSummary.issues.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDispTab('devices');
                      setDeviceTypeFilter('all');
                      setDeviceStateFilter('offline');
                      setPage('dispensers');
                    }}
                    className="text-red-600 hover:underline font-medium truncate cursor-pointer"
                  >
                    {equipmentSummary.offlineDevices || equipmentSummary.issues.length} offline / fault
                  </button>
                ) : (
                  <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> All units online
                  </span>
                )}
                <span className="text-[11px] text-gray-400 shrink-0">Live</span>
              </div>
            </KpiCard>

            {/* 3. Today's Price Board */}
            <KpiCard
              label={singleBaseStation ? "Today's Price Board" : 'Network Price Board'}
              icon={<Gauge className="h-3.5 w-3.5" />}
              headerRight={
                <button
                  type="button"
                  onClick={() => {
                    setOpsTab('price');
                    setPage('operations');
                  }}
                  className="text-[11px] font-medium text-[#6246EA] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  {isRO ? 'Sync' : 'Push'} <ArrowUpRight className="h-3 w-3" />
                </button>
              }
            >
              {singleBaseStation ? (
                <div className="space-y-2">
                  {FUEL_KEYS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        setOpsTab('price');
                        setPage('operations');
                      }}
                      className="w-full flex items-center justify-between text-xs hover:text-[#6246EA] transition-colors cursor-pointer"
                    >
                      <FuelDot fuel={f} />
                      <span className="font-mono text-[13px] font-semibold text-gray-900 tabular-nums">
                        ₹{singleBaseStation.prices[f].toFixed(2)}
                        <span className="text-[10px] font-normal text-gray-400"> /L</span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {priceBoard.rows.map((r) => (
                    <div key={r.fuel} className="flex items-center justify-between text-xs">
                      <FuelDot fuel={r.fuel} />
                      <div className="font-mono tabular-nums text-right">
                        <span className="font-semibold text-gray-900">₹{r.std.toFixed(2)}</span>
                        <span className="text-[10.5px] text-gray-400 ml-1.5">
                          spread ₹{r.spread.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="pt-1.5 mt-1 border-t border-gray-200/70 flex items-center justify-between text-[11px]">
                    <span className="text-gray-500">Off standard rate</span>
                    <strong className="text-amber-700 tabular-nums">
                      {priceBoard.exceptions.length} exception{priceBoard.exceptions.length === 1 ? '' : 's'}
                    </strong>
                  </div>
                </div>
              )}
            </KpiCard>

            {/* 4. Operations Status */}
            <KpiCard
              label="Operations Status"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              headerRight={
                <button
                  type="button"
                  onClick={() => {
                    setDecantationFilter('all');
                    setPage('decantation');
                  }}
                  className="text-[11px] font-medium text-[#6246EA] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  Open <ArrowUpRight className="h-3 w-3" />
                </button>
              }
            >
              <div className="space-y-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOpsTab('price');
                    setPage('operations');
                  }}
                  className="w-full flex items-center justify-between py-0.5 rounded hover:text-[#6246EA] transition-colors cursor-pointer"
                >
                  <span className="text-gray-600">Price synced</span>
                  <span className="font-mono font-semibold text-gray-900 tabular-nums">
                    {priceSyncSummary.ok}/{validBranches.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDecantationFilter(decSummary.awaitingOtp.length > 0 ? 'otp' : 'open');
                    setPage('decantation');
                  }}
                  className="w-full flex items-center justify-between py-0.5 rounded hover:text-[#6246EA] transition-colors cursor-pointer"
                >
                  <span className="text-gray-600">Decantations awaiting OTP</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      decSummary.awaitingOtp.length > 0 ? 'text-[#6246EA]' : 'text-gray-700'
                    }`}
                  >
                    {decSummary.awaitingOtp.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReconciliationFuelFilter('all');
                    setReconciliationStatusFilter(reconSummary.mismatched.length > 0 ? 'mismatch' : 'all');
                    setPage('reconciliation');
                  }}
                  className="w-full flex items-center justify-between py-0.5 rounded hover:text-[#6246EA] transition-colors cursor-pointer"
                >
                  <span className="text-gray-600">Recon mismatch (&gt;±{thresholds.reconTolerance}%)</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      reconSummary.mismatched.length > 0 ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    {reconSummary.mismatched.length}
                  </span>
                </button>
              </div>
            </KpiCard>
          </section>

          {/* ==================== SECTION 2: OPERATIONAL ATTENTION ==================== */}
          <section
            aria-label="Operational Attention"
            data-testid="section-operational-attention"
            className="bg-white border border-gray-200/90 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-gray-500" />
                <h2 className="text-sm font-semibold text-gray-900">Operational Attention</h2>
                {attentionItems.length > 0 ? (
                  <span className="inline-flex items-center rounded-md bg-[#FEF3F2] text-[#B42318] px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                    {attentionItems.length} action{attentionItems.length > 1 ? 's' : ''} required
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-md bg-[#ECFDF3] text-[#027A48] px-2 py-0.5 text-[11px] font-medium">
                    All clear
                  </span>
                )}
              </div>
              <span className="text-xs text-gray-400">
                Active exceptions across price sync, decantation, reconciliation &amp; devices
              </span>
            </div>

            {attentionItems.length === 0 ? (
              <div className="px-4 py-3.5 flex items-center gap-2.5 text-xs text-emerald-800 bg-[#ECFDF3]/40">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  No pending price sync failures, decantation holds, reconciliation mismatches, or offline equipment faults.
                </span>
              </div>
            ) : (
              <div
                className={`grid grid-cols-1 divide-y md:divide-y-0 md:divide-x divide-gray-100 ${
                  attentionItems.length === 1
                    ? 'md:grid-cols-1'
                    : attentionItems.length === 2
                    ? 'md:grid-cols-2'
                    : attentionItems.length === 3
                    ? 'md:grid-cols-3'
                    : 'md:grid-cols-2 xl:grid-cols-4'
                }`}
              >
                {attentionItems.map((item) => {
                  const iconEl =
                    item.id === 'price-sync' ? (
                      <Tag className="h-4 w-4" />
                    ) : item.id === 'decantation' ? (
                      <Truck className="h-4 w-4" />
                    ) : item.id === 'reconciliation' ? (
                      <Scale className="h-4 w-4" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" />
                    );
                  const toneClasses =
                    item.severity === 'danger'
                      ? 'bg-red-50 text-red-600'
                      : item.severity === 'purple'
                      ? 'bg-[#F4F3FF] text-[#6246EA]'
                      : 'bg-amber-50 text-amber-600';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`attention-item-${item.id}`}
                      onClick={() => handleAttentionNavigate(item)}
                      className="group p-4 text-left hover:bg-[#F9FAFB] transition-colors flex flex-col justify-between gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#6246EA]"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`h-8 w-8 rounded-lg inline-flex items-center justify-center shrink-0 ${toneClasses}`}
                        >
                          {iconEl}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                            {item.category}
                          </div>
                          <div className="text-xs font-semibold text-gray-900 mt-0.5 leading-snug">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5 truncate font-mono">
                            {item.detail}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-end text-xs font-medium text-[#6246EA] group-hover:underline">
                        <span>{item.actionLabel}</span>
                        <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* ==================== SECTIONS 3 & 4: SALES PERFORMANCE & TANK INVENTORY ==================== */}
          {singleBaseStation ? (
            <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-4 items-stretch">
              <section aria-label="Sales Performance" data-testid="section-sales-performance" className="min-w-0">
                <SalesTrendChart codes={[singleBaseStation.code]} period={period} />
              </section>
              <section aria-label="Tank Inventory" data-testid="section-tank-inventory" className="min-w-0">
                <TankInventoryCard
                  station={singleBaseStation}
                  thresholds={thresholds}
                  siteDevices={devicesList}
                  onOpenDecantation={() => {
                    setDecantationFilter('all');
                    setPage('decantation');
                  }}
                  onOpenReconciliation={(fuel) => {
                    setReconciliationStatusFilter('all');
                    setReconciliationFuelFilter(fuel);
                    setPage('reconciliation');
                  }}
                  onOpenAtgDevices={() => {
                    setDispTab('devices');
                    setDeviceTypeFilter('atg');
                    setDeviceStateFilter('all');
                    setPage('dispensers');
                  }}
                />
              </section>
            </div>
          ) : (
            <section aria-label="Sales Performance" data-testid="section-sales-performance" className="space-y-3">
              <SalesTrendChart codes={validBranches} period={period} />
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FA] border border-gray-200/80 rounded-xl px-4 py-3">
                <div className="text-xs text-gray-600">
                  Aggregated across <strong className="text-gray-900">{validBranches.length} branches</strong>. Compare outlet rankings and tank levels in Network Analytics.
                </div>
                <Button size="sm" variant="secondary" onClick={() => setPage('network')}>
                  Open Network Analytics →
                </Button>
              </div>
            </section>
          )}

          {/* ==================== SECTION 5: OPERATIONAL SUMMARIES ==================== */}
          <section
            aria-label="Operational Summaries"
            data-testid="section-operational-summaries"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Operational Summaries</h2>
                <p className="text-xs text-gray-500">
                  Concise status across forecourt workflows — open full pages for detailed actions
                </p>
              </div>
            </div>

            {/* 5A: Price Sync · Decantation · Reconciliation */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
              {/* Price Sync Summary */}
              <div className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 inline-flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-gray-400" /> Price Sync
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpsTab('price');
                        setPage('operations');
                      }}
                      className="text-xs font-medium text-[#6246EA] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {isRO ? 'Price sync →' : 'Push price →'}
                    </button>
                  </div>

                  {priceSyncSummary.single ? (
                    (() => {
                      const ps = priceSyncSummary.single;
                      const okN = ps.nozzles.filter((n) => n.ps === 'ok').length;
                      const duEntries = Object.entries(
                        ps.nozzles.reduce<Record<string, typeof ps.nozzles>>((acc, n) => {
                          acc[n.du] = acc[n.du] || [];
                          acc[n.du].push(n);
                          return acc;
                        }, {})
                      );
                      return (
                        <>
                          <div className="flex items-baseline justify-between gap-2 mb-3">
                            <span className="text-lg font-semibold text-gray-900 tabular-nums">
                              {okN}/{ps.nozzles.length}{' '}
                              <span className="text-xs font-normal text-gray-500">nozzles synced</span>
                            </span>
                            <span className="text-[11px] text-gray-400">{ps.effectiveAt}</span>
                          </div>
                          <div className="space-y-1.5 text-xs">
                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F8F9FA]">
                              <span className="font-medium text-gray-700">LED Price Totem</span>
                              <StatusBadge tone={ps.displayState === 'ok' ? 'success' : 'danger'}>
                                {ps.displayState === 'ok' ? 'Synced' : 'Failed'}
                              </StatusBadge>
                            </div>
                            {duEntries.slice(0, 2).map(([du, list]) => {
                              const fail = list.some((x) => x.ps === 'fail');
                              const retry = list.some((x) => x.ps === 'retry');
                              return (
                                <div
                                  key={du}
                                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-gray-100"
                                >
                                  <span className="font-mono font-medium text-gray-800">{du}</span>
                                  <StatusBadge tone={fail ? 'danger' : retry ? 'warning' : 'success'}>
                                    {fail ? 'Failed 3/3' : retry ? 'Retrying' : 'Synced'}
                                  </StatusBadge>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      );
                    })()
                  ) : (
                    <>
                      <div className="text-lg font-semibold text-gray-900 mb-3 tabular-nums">
                        {priceSyncSummary.ok}/{validBranches.length}{' '}
                        <span className="text-xs font-normal text-gray-500">branches synced</span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        {priceSyncSummary.list.filter((x) => x.worstState !== 'ok').length === 0 ? (
                          <div className="px-3 py-2 rounded-lg bg-[#ECFDF3] text-[#027A48] font-medium flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            All selected branches on latest rates
                          </div>
                        ) : (
                          priceSyncSummary.list
                            .filter((x) => x.worstState !== 'ok')
                            .slice(0, 3)
                            .map((x) => (
                              <div
                                key={x.site}
                                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F8F9FA]"
                              >
                                <span className="truncate">
                                  <strong className="font-mono text-gray-900 mr-1.5">{x.site}</strong>
                                  <span className="text-gray-600">{BASE_STATIONS[x.site].name}</span>
                                </span>
                                <StatusBadge tone={x.worstState === 'fail' ? 'danger' : 'warning'}>
                                  {x.worstState === 'fail' ? 'Failed' : 'Retrying'}
                                </StatusBadge>
                              </div>
                            ))
                        )}
                      </div>
                    </>
                  )}
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 text-[11px] text-gray-400">
                  Auto-retry every {thresholds.priceRetryInterval} min · alerts after {thresholds.priceRetriesBeforeAlert} failures
                </div>
              </div>

              {/* Decantation Summary */}
              <div className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 inline-flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5 text-gray-400" /> Decantation
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setDecantationFilter('all');
                        setPage('decantation');
                      }}
                      data-testid="dashboard-decantation-link"
                      className="text-xs font-medium text-[#6246EA] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Open decantation →
                    </button>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 mb-3">
                    <span className="text-lg font-semibold text-gray-900 tabular-nums">
                      {decSummary.open.length}{' '}
                      <span className="text-xs font-normal text-gray-500">
                        open · {decSummary.awaitingOtp.length} OTP · {decSummary.mismatch.length} mismatch
                      </span>
                    </span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {decSummary.list.length === 0 ? (
                      <div className="px-3 py-2 rounded-lg bg-[#F9FAFB] text-gray-500 text-center">
                        No tanker deliveries recorded
                      </div>
                    ) : (
                      (decSummary.open.length ? decSummary.open : decSummary.list).slice(0, 3).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setDecantationFilter(
                              d.st === 'otp' ? 'otp' : d.st === 'mis' ? 'mis' : d.st === 'closed' ? 'closed' : 'open'
                            );
                            setPage('decantation');
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-gray-100 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                        >
                          <span className="truncate">
                            <strong className="font-mono text-gray-900 mr-1.5">{d.id}</strong>
                            <span className="text-gray-500">
                              {validBranches.length > 1 ? `${d.site} · ` : ''}
                              {d.ch.map((x) => `${FUELS[x.f].ab} ${x.tank}`).join(' + ')}
                            </span>
                          </span>
                          <StatusBadge
                            tone={
                              d.st === 'otp'
                                ? 'purple'
                                : d.st === 'unl'
                                ? 'warning'
                                : d.st === 'mis'
                                ? 'danger'
                                : d.st === 'closed'
                                ? 'success'
                                : 'info'
                            }
                          >
                            {d.st === 'otp'
                              ? 'Awaiting OTP'
                              : d.st === 'unl'
                              ? 'Unloading'
                              : d.st === 'mis'
                              ? 'Mismatch'
                              : d.st === 'closed'
                              ? 'Completed'
                              : 'Dispatched'}
                          </StatusBadge>
                        </button>
                      ))
                    )}
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 text-[11px] text-gray-400">
                  ATG delivery verification · tolerance ±{thresholds.reconTolerance}%
                </div>
              </div>

              {/* Reconciliation Summary */}
              <div className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 inline-flex items-center gap-1.5">
                      <Scale className="h-3.5 w-3.5 text-gray-400" /> Reconciliation · {reconSummary.todayLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReconciliationFuelFilter('all');
                        setReconciliationStatusFilter('all');
                        setPage('reconciliation');
                      }}
                      data-testid="dashboard-reconciliation-link"
                      className="text-xs font-medium text-[#6246EA] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Open reconciliation →
                    </button>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 mb-3">
                    <span className="text-lg font-semibold text-gray-900 tabular-nums">
                      {reconSummary.total - reconSummary.mismatched.length - reconSummary.pending.length}/
                      {reconSummary.total}{' '}
                      <span className="text-xs font-normal text-gray-500">within tolerance</span>
                    </span>
                    <span className="text-[11px] font-mono text-gray-400">±{thresholds.reconTolerance}%</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {reconSummary.mismatched.length === 0 && reconSummary.pending.length === 0 ? (
                      <div className="px-3 py-2 rounded-lg bg-[#ECFDF3] text-[#027A48] font-medium flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        All {reconSummary.total} tanks balanced within ±{thresholds.reconTolerance}%
                      </div>
                    ) : (
                      reconSummary.mismatched.slice(0, 3).map((r) => (
                        <button
                          key={`${r.site}-${r.tankId}`}
                          type="button"
                          onClick={() => {
                            setReconciliationFuelFilter(r.fuel);
                            setReconciliationStatusFilter('mismatch');
                            setPage('reconciliation');
                          }}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#FEF3F2] hover:bg-red-100/70 transition-colors cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                            <strong className="font-mono text-gray-900">{r.site}</strong>
                            <FuelDot fuel={r.fuel} suffix={r.tankId} />
                          </span>
                          <strong className="font-mono text-red-700 tabular-nums">
                            {r.variancePct.toFixed(2)}%
                          </strong>
                        </button>
                      ))
                    )}
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-gray-100 text-[11px] text-gray-400">
                  Book closing = Open + Recv − Disp + Pump test
                </div>
              </div>
            </div>

            {/* 5B: Shift Operations Summary */}
            {isRO ? (
              <ShiftLiveTable siteCode={assignedSite} compact />
            ) : (
              networkShiftSummary && (
                <div className="bg-white border border-gray-200/90 rounded-xl px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="h-9 w-9 rounded-lg bg-[#F4F3FF] text-[#6246EA] inline-flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-gray-900">
                        Shift Operations · {LIVE_SHIFT_INFO.shift} ({LIVE_SHIFT_INFO.start} – {LIVE_SHIFT_INFO.end})
                      </div>
                      <div className="text-xs text-gray-500 tabular-nums mt-0.5">
                        {networkShiftSummary.dispensing}/{networkShiftSummary.totalNozzles} nozzles dispensing ·{' '}
                        <strong className="text-gray-800">{formatNum(networkShiftSummary.volume, 1)} L</strong> ·{' '}
                        <strong className="text-gray-800">{formatINR(networkShiftSummary.revenue)}</strong>
                      </div>
                    </div>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setPage('shifts')}>
                    Open Shift Operations →
                  </Button>
                </div>
              )
            )}

            {/* 5C: Recent Transactions Preview */}
            <DataTable
              tableTestId="dashboard-recent-txns-table"
              data={recentTxns}
              getRowKey={(t) => `${t.site}-${t.id}`}
              title="Recent Transactions"
              subtitle={`${getPresetLabel(period)} · ${period.shift} · Latest 5 forecourt fills`}
              headerRight={
                <Button size="sm" variant="secondary" onClick={() => setPage('transactions')}>
                  All transactions →
                </Button>
              }
              onRowClick={() => setPage('transactions')}
              rowClassName={(t) => (isNonSale(t.pay) ? 'bg-gray-50/50' : '')}
              empty={{
                title: 'No transactions recorded',
                description: 'No transactions recorded for this period/shift yet.',
              }}
              columns={
                [
                  {
                    key: 'id',
                    header: 'Txn ID',
                    preset: 'id',
                    minWidth: 115,
                    render: (t) => <span className="font-mono font-semibold text-[#6246EA]">{t.id}</span>,
                  },
                  {
                    key: 'time',
                    header: 'Time',
                    minWidth: 85,
                    nowrap: true,
                    render: (t) => <span className="font-mono text-gray-500">{t.time}</span>,
                  },
                  ...(validBranches.length > 1
                    ? [
                        {
                          key: 'site',
                          header: 'Site',
                          minWidth: 95,
                          nowrap: true,
                          render: (t) => <span className="font-mono text-gray-700">{t.site}</span>,
                        } as DataTableColumn<(typeof recentTxns)[number]>,
                      ]
                    : []),
                  {
                    key: 'nozzle',
                    header: 'Dispenser · Nozzle',
                    minWidth: 145,
                    nowrap: true,
                    render: (t) => (
                      <span className="font-mono text-gray-700">
                        {t.du} · {t.n}
                      </span>
                    ),
                  },
                  {
                    key: 'product',
                    header: 'Product',
                    minWidth: 105,
                    nowrap: true,
                    render: (t) => <FuelDot fuel={t.f} />,
                  },
                  {
                    key: 'qty',
                    header: 'Qty',
                    numeric: true,
                    minWidth: 95,
                    cellClassName: 'text-gray-800',
                    render: (t) => `${formatNum(t.qty, 2)} L`,
                  },
                  {
                    key: 'amount',
                    header: 'Amount',
                    numeric: true,
                    minWidth: 115,
                    cellClassName: 'font-semibold text-gray-900',
                    render: (t) =>
                      isNonSale(t.pay) ? (
                        <span className="line-through text-gray-400">{formatINR(t.amt, 2)}</span>
                      ) : (
                        formatINR(t.amt, 2)
                      ),
                  },
                  {
                    key: 'payment',
                    header: 'Payment',
                    preset: 'status',
                    minWidth: 115,
                    render: (t) => (
                      <StatusBadge tone={isNonSale(t.pay) ? 'purple' : 'neutral'}>{t.pay}</StatusBadge>
                    ),
                  },
                ] as DataTableColumn<(typeof recentTxns)[number]>[]
              }
            />
          </section>
        </>
      )}
    </div>
  );
}
