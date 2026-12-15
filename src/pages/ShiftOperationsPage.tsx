import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Fuel,
  IndianRupee,
  Play,
  PowerOff,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  FUELS,
  LIVE_SHIFT_INFO,
  formatHoursAgo,
  formatINR,
  formatNum,
  getLiveNozzles,
  getPumpTestStatus,
} from '../data/fuelmasterEngine';
import type { FuelKey, LiveNozzleRow } from '../types/fuelmaster';
import {
  Button,
  FuelDot,
  KpiCard,
  Modal,
  PageHeader,
  Pagination,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives';
import { CellText, DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { NozzleControlModal, nozzleStatusTone } from './DispensersDevicesPage';

function PumpTestIndicator({ hours }: { hours: number }) {
  const { thresholds } = useApp();
  const st = getPumpTestStatus(hours, thresholds);
  const title = `Last ${thresholds.pumpTestVolume}L pump test ${hours.toFixed(1)}h ago (${formatHoursAgo(hours)})`;

  if (st === 'ok') {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1 text-xs font-medium text-[#027A48] tabular-nums"
      >
        <CheckCircle2 className="h-3.5 w-3.5 text-[#12B76A] shrink-0" />
        {hours.toFixed(1)}h
      </span>
    );
  }
  if (st === 'soon') {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1 text-xs font-medium text-[#B54708] tabular-nums"
      >
        <Clock className="h-3.5 w-3.5 text-[#F79009] shrink-0" />
        {hours.toFixed(1)}h
      </span>
    );
  }
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 text-xs font-medium text-[#B42318] tabular-nums"
    >
      <AlertTriangle className="h-3.5 w-3.5 text-[#F04438] shrink-0" />
      {hours.toFixed(1)}h
    </span>
  );
}

export function ShiftLiveTable({ siteCode, compact = false }: { siteCode: string; compact?: boolean }) {
  const {
    nozzleOverrides,
    attendantOverrides,
    shiftResetSites,
    endCurrentShift,
    setPage,
    setOpsTab,
  } = useApp();

  const [groupBy, setGroupBy] = useState<'dispenser' | 'attendant'>('dispenser');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [fuelFilter, setFuelFilter] = useState<'all' | FuelKey>('all');
  const [query, setQuery] = useState('');
  const [selectedNozzleKey, setSelectedNozzleKey] = useState<string | null>(null);
  const [confirmEndShift, setConfirmEndShift] = useState(false);

  const rows = useMemo(
    () => getLiveNozzles(siteCode, nozzleOverrides, attendantOverrides, shiftResetSites[siteCode]),
    [siteCode, nozzleOverrides, attendantOverrides, shiftResetSites]
  );

  const activeNozzle = useMemo(
    () => (selectedNozzleKey ? rows.find((r) => `${r.du}|${r.n}` === selectedNozzleKey) || null : null),
    [rows, selectedNozzleKey]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'All' && r.st !== statusFilter) return false;
      if (fuelFilter !== 'all' && r.f !== fuelFilter) return false;
      if (q && !`${r.du} ${r.n} ${r.who || 'Unassigned'} ${FUELS[r.f].name}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [rows, statusFilter, fuelFilter, query]);

  const attendantGroups = useMemo(() => {
    const map = new Map<string, LiveNozzleRow[]>();
    filtered.forEach((r) => {
      const key = r.who || 'Unassigned';
      const arr = map.get(key) || [];
      arr.push(r);
      map.set(key, arr);
    });
    return Array.from(map.entries()).sort((a, b) => {
      if (a[0] === 'Unassigned') return 1;
      if (b[0] === 'Unassigned') return -1;
      return a[0].localeCompare(b[0]);
    });
  }, [filtered]);

  const statusCounts = useMemo(() => {
    const order = ['Dispensing', 'Waiting', 'Idle', 'Locked', 'Offline', 'Unassigned'] as const;
    return order
      .map((st) => ({ st, count: filtered.filter((r) => r.st === st).length }))
      .filter((x) => x.count > 0);
  }, [filtered]);

  const totalVol = filtered.reduce((a, r) => a + r.vol, 0);
  const totalRev = filtered.reduce((a, r) => a + r.rev, 0);

  const avatarPalette = [
    'bg-[#4F46E5] text-white',
    'bg-[#7C3AED] text-white',
    'bg-[#16A34A] text-white',
    'bg-[#EA580C] text-white',
    'bg-[#0284C7] text-white',
    'bg-[#0D9488] text-white',
    'bg-[#D97706] text-white',
  ];

  const getAvatarTone = (name: string) => {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    return avatarPalette[hash % avatarPalette.length];
  };

  const getInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  const dispenserColumns: DataTableColumn<LiveNozzleRow>[] = [
    {
      key: 'dispenserNozzle',
      header: 'Dispenser · Nozzle',
      minWidth: 165,
      nowrap: true,
      sortable: true,
      sortValue: (r) => `${r.du}-${r.n}`,
      render: (r) => {
        const muted = r.st === 'Offline' || r.st === 'Unassigned';
        return (
          <span className="font-mono whitespace-nowrap">
            <span className={muted ? 'text-gray-400 font-medium' : 'font-semibold text-gray-900'}>
              {r.du}
            </span>
            <span className="text-gray-300 mx-1.5">·</span>
            <span
              className="inline-block h-2 w-2 rounded-full mr-1.5 align-middle"
              style={{ backgroundColor: FUELS[r.f].color }}
            />
            <span className={muted ? 'text-gray-400 font-medium' : 'font-semibold text-gray-800'}>
              {r.n}
            </span>
          </span>
        );
      },
    },
    {
      key: 'product',
      header: 'Product',
      minWidth: 110,
      nowrap: true,
      sortable: true,
      sortValue: (r) => FUELS[r.f].name,
      render: (r) => <FuelDot fuel={r.f} />,
    },
    {
      key: 'attendant',
      header: 'Attendant',
      minWidth: 165,
      sortable: true,
      sortValue: (r) => r.who || 'zzz',
      render: (r) =>
        r.who ? (
          <span className="inline-flex items-center gap-2 text-gray-800 font-medium">
            <span
              className={`h-6 w-6 rounded-full text-[10px] font-semibold inline-flex items-center justify-center shrink-0 ${getAvatarTone(
                r.who
              )}`}
            >
              {getInitials(r.who)}
            </span>
            <CellText text={r.who} maxWidthClass="max-w-[150px]" />
          </span>
        ) : (
          <span className="inline-flex items-center gap-2 text-gray-400">
            <span className="h-6 w-6 rounded-full border border-dashed border-gray-300 text-gray-400 text-[10px] font-semibold inline-flex items-center justify-center shrink-0">
              ?
            </span>
            <span>Unassigned</span>
          </span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      preset: 'status',
      minWidth: 120,
      sortable: true,
      sortValue: (r) => r.st,
      render: (r) => <StatusBadge tone={nozzleStatusTone(r.st)}>{r.st}</StatusBadge>,
    },
    {
      key: 'pumpTest',
      header: 'Pump Test',
      minWidth: 110,
      nowrap: true,
      sortable: true,
      sortValue: (r) => r.pt,
      render: (r) => <PumpTestIndicator hours={r.pt} />,
    },
    {
      key: 'sales',
      header: 'Sales',
      numeric: true,
      minWidth: 105,
      sortable: true,
      sortValue: (r) => r.vol,
      cellClassName: (r) =>
        r.st === 'Offline' || r.st === 'Unassigned' ? 'text-gray-400' : 'text-gray-800 font-medium',
      render: (r) => `${formatNum(r.vol, 1)} L`,
    },
    {
      key: 'revenue',
      header: 'Revenue',
      numeric: true,
      minWidth: 115,
      sortable: true,
      sortValue: (r) => r.rev,
      cellClassName: (r) =>
        r.st === 'Offline' || r.st === 'Unassigned' ? 'text-gray-400' : 'text-gray-900 font-semibold',
      render: (r) => formatINR(r.rev),
    },
  ];

  const attendantColumns: DataTableColumn<LiveNozzleRow>[] = [
    { key: 'attendant', header: 'Attendant', minWidth: 195, render: () => null },
    { key: 'dispenserNozzle', header: 'Dispenser · Nozzle', minWidth: 165, render: () => null },
    { key: 'product', header: 'Product', minWidth: 110, render: () => null },
    { key: 'status', header: 'Status', preset: 'status', minWidth: 120, render: () => null },
    { key: 'pumpTest', header: 'Pump Test', minWidth: 110, render: () => null },
    { key: 'sales', header: 'Sales', numeric: true, minWidth: 105, render: () => null },
    { key: 'revenue', header: 'Revenue', numeric: true, minWidth: 115, render: () => null },
  ];

  const panelTitle = (
    <div className="text-sm font-semibold text-gray-900 flex items-center gap-2 flex-wrap">
      <span>{compact ? 'Shift Operations' : `${siteCode} · ${BASE_STATIONS[siteCode].name}`}</span>
      <span className="text-xs font-normal text-gray-500">
        · {LIVE_SHIFT_INFO.shift} ({LIVE_SHIFT_INFO.start} – {LIVE_SHIFT_INFO.end})
      </span>
    </div>
  );

  const panelSubtitle = (
    <div className="text-xs text-gray-500 mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span>
        {filtered.length} nozzles · {filtered.filter((r) => r.st === 'Dispensing').length} dispensing · Elapsed{' '}
        {LIVE_SHIFT_INFO.elapsed}
      </span>
      <span className="hidden xl:inline text-gray-300">|</span>
      <span className="hidden xl:inline-flex items-center gap-2.5 text-[11px] text-gray-500">
        <span className="text-gray-400">Pump test:</span>
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3 text-[#12B76A]" /> &lt;22h
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3 text-[#F79009]" /> 22–24h
        </span>
        <span className="inline-flex items-center gap-1">
          <AlertTriangle className="h-3 w-3 text-[#F04438]" /> &gt;24h
        </span>
      </span>
    </div>
  );

  const panelHeaderRight = (
    <>
      <SegmentedTabs
        size="sm"
        value={groupBy}
        onChange={setGroupBy}
        options={[
          { value: 'dispenser', label: 'By Dispenser' },
          { value: 'attendant', label: 'By Attendant' },
        ]}
      />
      {compact ? (
        <Button size="sm" variant="secondary" onClick={() => setPage('shifts')}>
          Full shift view →
        </Button>
      ) : (
        <>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setOpsTab('shift-assign');
              setPage('operations');
            }}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Assign Shift
          </Button>
          <Button size="sm" variant="danger" onClick={() => setConfirmEndShift(true)}>
            <PowerOff className="h-3.5 w-3.5" />
            End Shift
          </Button>
        </>
      )}
    </>
  );

  const panelFilters = !compact ? (
    <>
      <select
        aria-label="Filter by status"
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
      >
        {['All', 'Dispensing', 'Waiting', 'Idle', 'Locked', 'Offline', 'Unassigned'].map((s) => (
          <option key={s} value={s}>
            Status: {s}
          </option>
        ))}
      </select>
      <select
        aria-label="Filter by fuel"
        value={fuelFilter}
        onChange={(e) => setFuelFilter(e.target.value as 'all' | FuelKey)}
        className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
      >
        <option value="all">Fuel: All</option>
        <option value="petrol">Petrol</option>
        <option value="diesel">Diesel</option>
        <option value="lpg">ALPG</option>
      </select>
    </>
  ) : undefined;

  const panelSummaryBar = (
    <div className="px-4 py-2.5 bg-[#F9FAFB] border-t border-gray-200 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {statusCounts.map(({ st, count }) => (
          <StatusBadge key={st} tone={nozzleStatusTone(st)}>
            {st} <strong className="ml-0.5 tabular-nums">{count}</strong>
          </StatusBadge>
        ))}
      </div>
      <div className="flex items-center gap-4 font-mono tabular-nums">
        <span className="font-sans text-gray-500">Shift total</span>
        <strong className="text-gray-900">{formatNum(totalVol, 1)} L</strong>
        <strong className="text-gray-900">{formatINR(totalRev)}</strong>
      </div>
    </div>
  );

  const attendantBody = (
    <tbody className="text-xs">
      {attendantGroups.map(([name, groupRows]) => {
        const isUnassigned = name === 'Unassigned';
        const gVol = groupRows.reduce((a, r) => a + r.vol, 0);
        const gRev = groupRows.reduce((a, r) => a + r.rev, 0);

        return groupRows.map((r, rowIdx) => {
          const isFirst = rowIdx === 0;
          const isLastInGroup = rowIdx === groupRows.length - 1;
          const muted = r.st === 'Offline' || r.st === 'Unassigned';

          return (
            <tr
              key={`${r.du}|${r.n}`}
              onClick={() => setSelectedNozzleKey(`${r.du}|${r.n}`)}
              className={`hover:bg-gray-50/90 transition-colors cursor-pointer ${
                isLastInGroup ? 'border-b border-gray-200/80' : 'border-b border-gray-100'
              }`}
            >
              {isFirst && (
                <td
                  rowSpan={groupRows.length}
                  className="py-2.5 pl-4 pr-3 align-middle bg-white border-r border-gray-100/80 whitespace-nowrap"
                >
                  <div className="flex items-center gap-2.5">
                    {isUnassigned ? (
                      <span className="h-7 w-7 rounded-full border border-dashed border-gray-300 text-gray-400 text-xs font-semibold inline-flex items-center justify-center shrink-0">
                        ?
                      </span>
                    ) : (
                      <span
                        className={`h-7 w-7 rounded-full text-[11px] font-semibold inline-flex items-center justify-center shrink-0 ${getAvatarTone(
                          name
                        )}`}
                      >
                        {getInitials(name)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-semibold ${
                          isUnassigned ? 'text-gray-400' : 'text-gray-900'
                        }`}
                      >
                        {name}
                      </div>
                      {!isUnassigned && (
                        <div className="text-[11px] text-gray-500 font-mono tabular-nums mt-0.5">
                          {formatNum(gVol, 1)} L · {formatINR(gRev)}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
              )}

              <td className="py-2.5 px-3 font-mono whitespace-nowrap align-middle">
                <span className={muted ? 'text-gray-400 font-medium' : 'font-semibold text-gray-900'}>
                  {r.du}
                </span>
                <span className="text-gray-300 mx-1.5">·</span>
                <span
                  className="inline-block h-2 w-2 rounded-full mr-1.5 align-middle"
                  style={{ backgroundColor: FUELS[r.f].color }}
                />
                <span className={muted ? 'text-gray-400 font-medium' : 'font-semibold text-gray-800'}>
                  {r.n}
                </span>
              </td>

              <td className="py-2.5 px-3 whitespace-nowrap align-middle">
                <FuelDot fuel={r.f} />
              </td>

              <td className="py-2.5 px-3 whitespace-nowrap align-middle">
                <StatusBadge tone={nozzleStatusTone(r.st)}>{r.st}</StatusBadge>
              </td>

              <td className="py-2.5 px-3 whitespace-nowrap align-middle">
                <PumpTestIndicator hours={r.pt} />
              </td>

              <td
                className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap align-middle ${
                  muted ? 'text-gray-400' : 'text-gray-800 font-medium'
                }`}
              >
                {formatNum(r.vol, 1)} L
              </td>

              <td
                className={`py-2.5 pl-3 pr-4 text-right font-mono tabular-nums whitespace-nowrap align-middle ${
                  muted ? 'text-gray-400' : 'text-gray-900 font-semibold'
                }`}
              >
                {formatINR(r.rev)}
              </td>
            </tr>
          );
        });
      })}
    </tbody>
  );

  return (
    <div data-testid="shift-operations-panel">
      {groupBy === 'dispenser' ? (
        <DataTable
          tableTestId="shift-dispenser-table"
          data={filtered}
          columns={dispenserColumns}
          getRowKey={(r) => `${r.du}|${r.n}`}
          title={panelTitle}
          subtitle={panelSubtitle}
          headerRight={panelHeaderRight}
          search={
            !compact
              ? {
                  value: query,
                  onChange: setQuery,
                  placeholder: 'Search dispenser, nozzle, attendant...',
                }
              : undefined
          }
          filters={panelFilters}
          onRowClick={(r) => setSelectedNozzleKey(`${r.du}|${r.n}`)}
          summaryBar={panelSummaryBar}
          empty={{
            title: 'No nozzles match your filter',
            description: 'Try resetting status, fuel, or search filters.',
          }}
        />
      ) : (
        <DataTable
          tableTestId="shift-attendant-table"
          data={filtered}
          columns={attendantColumns}
          getRowKey={(r) => `${r.du}|${r.n}`}
          title={panelTitle}
          subtitle={panelSubtitle}
          headerRight={panelHeaderRight}
          search={
            !compact
              ? {
                  value: query,
                  onChange: setQuery,
                  placeholder: 'Search dispenser, nozzle, attendant...',
                }
              : undefined
          }
          filters={panelFilters}
          customBody={filtered.length > 0 ? attendantBody : undefined}
          summaryBar={panelSummaryBar}
          empty={{
            title: 'No nozzles match your filter',
            description: 'Try resetting status, fuel, or search filters.',
          }}
        />
      )}

      <NozzleControlModal nozzle={activeNozzle} onClose={() => setSelectedNozzleKey(null)} />

      <Modal
        open={confirmEndShift}
        onClose={() => setConfirmEndShift(false)}
        title={`End Morning Shift · ${siteCode}`}
        subtitle="Shift Handover Confirmation"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmEndShift(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                endCurrentShift(siteCode);
                setConfirmEndShift(false);
              }}
            >
              Confirm End Shift
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-gray-700">
          <p>
            Closing the current <strong>{LIVE_SHIFT_INFO.shift}</strong> shift for{' '}
            <strong>
              {siteCode} · {BASE_STATIONS[siteCode].name}
            </strong>{' '}
            will record closing totalisers ({formatNum(totalVol, 1)} L · {formatINR(totalRev)}) to the
            handover log and reset live shift counters to 0.
          </p>
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            Make sure any active dispensing sales have been settled before completing shift handover.
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function ShiftOperationsPage() {
  const {
    selectedBranches,
    nozzleOverrides,
    attendantOverrides,
    shiftResetSites,
    shiftHandovers,
    setPage,
    setOpsTab,
  } = useApp();

  const [sitePage, setSitePage] = useState(1);
  const perPage = 2;

  const allLive = useMemo(
    () =>
      selectedBranches.flatMap((c) =>
        getLiveNozzles(c, nozzleOverrides, attendantOverrides, shiftResetSites[c])
      ),
    [selectedBranches, nozzleOverrides, attendantOverrides, shiftResetSites]
  );

  const totalVolume = allLive.reduce((a, r) => a + r.vol, 0);
  const totalRevenue = allLive.reduce((a, r) => a + r.rev, 0);
  const dispensingNow = allLive.filter((r) => r.st === 'Dispensing').length;

  const topAttendant = useMemo(() => {
    const map = new Map<string, number>();
    allLive.forEach((r) => {
      if (!r.who) return;
      map.set(r.who, (map.get(r.who) || 0) + r.rev);
    });
    let bestName = '—';
    let bestRev = 0;
    map.forEach((rev, name) => {
      if (rev > bestRev) {
        bestRev = rev;
        bestName = name;
      }
    });
    return { name: bestName, rev: bestRev };
  }, [allLive]);

  const visibleSites = selectedBranches.slice((sitePage - 1) * perPage, sitePage * perPage);
  const scopedHandovers = shiftHandovers.filter((h) => selectedBranches.includes(h.site));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shift Operations"
        description={`Live ${LIVE_SHIFT_INFO.shift} shift (${LIVE_SHIFT_INFO.start} – ${LIVE_SHIFT_INFO.end}) · Now ${LIVE_SHIFT_INFO.now} · ${selectedBranches.length} branch${selectedBranches.length > 1 ? 'es' : ''}`}
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setOpsTab('shift-assign');
              setPage('operations');
            }}
          >
            <Users className="h-4 w-4" />
            Manage Shift Assignment
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Live Shift Volume"
          icon={<Fuel className="h-3.5 w-3.5" />}
          value={`${formatNum(totalVolume, 1)} L`}
          footerLeft={`${allLive.length} nozzles across ${selectedBranches.length} site(s)`}
          footerRight={LIVE_SHIFT_INFO.elapsed}
        />
        <KpiCard
          label="Live Shift Revenue"
          icon={<IndianRupee className="h-3.5 w-3.5" />}
          value={formatINR(totalRevenue)}
          footerLeft="Running morning shift total"
          footerRight={LIVE_SHIFT_INFO.now}
        />
        <KpiCard
          label="Dispensing Now"
          icon={<Play className="h-3.5 w-3.5" />}
          value={dispensingNow}
          footerLeft={`${allLive.filter((r) => r.st === 'Waiting').length} waiting · ${allLive.filter((r) => r.st === 'Offline').length} offline`}
          footerRight="Live FCC"
        />
        <KpiCard
          label="Top Attendant"
          icon={<Award className="h-3.5 w-3.5" />}
          value={<span className="text-xl">{topAttendant.name}</span>}
          footerLeft={formatINR(topAttendant.rev)}
          footerRight="Highest revenue"
        />
      </div>

      <div className="space-y-4">
        {visibleSites.map((site) => (
          <ShiftLiveTable key={site} siteCode={site} />
        ))}
        {selectedBranches.length > perPage && (
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <Pagination
              page={sitePage}
              totalItems={selectedBranches.length}
              perPage={perPage}
              onChange={setSitePage}
              label="branches"
            />
          </div>
        )}
      </div>

      {/* Shift Handover Log */}
      <DataTable
        tableTestId="shift-handovers-table"
        data={scopedHandovers}
        getRowKey={(h) => h.id}
        title="Recent Shift Handovers"
        subtitle="Closed shift snapshots recorded at handover"
        headerRight={
          <span className="text-xs text-gray-500 tabular-nums">{scopedHandovers.length} records</span>
        }
        pageSize={10}
        paginationLabel="handovers"
        empty={{
          title: 'No shift handovers recorded',
          description: 'Completed shift closures for the selected branches will appear here.',
        }}
        columns={[
          {
            key: 'id',
            header: 'Handover ID',
            preset: 'id',
            minWidth: 120,
            sortable: true,
            sortValue: (h) => h.id,
            render: (h) => <span className="font-mono font-semibold text-gray-900">{h.id}</span>,
          },
          {
            key: 'branch',
            header: 'Branch',
            minWidth: 200,
            sortable: true,
            sortValue: (h) => `${h.site} ${BASE_STATIONS[h.site].name}`,
            render: (h) => (
              <CellText
                text={`${h.site} · ${BASE_STATIONS[h.site].name}`}
                maxWidthClass="max-w-[230px]"
                className="text-gray-800 font-medium"
              />
            ),
          },
          {
            key: 'shift',
            header: 'Shift',
            minWidth: 130,
            nowrap: true,
            sortable: true,
            sortValue: (h) => h.shift,
            render: (h) => <span className="text-gray-700">{h.shift}</span>,
          },
          {
            key: 'supervisor',
            header: 'Supervisor',
            minWidth: 150,
            sortable: true,
            sortValue: (h) => h.supervisor,
            render: (h) => <CellText text={h.supervisor} maxWidthClass="max-w-[160px]" className="text-gray-700" />,
          },
          {
            key: 'endedAt',
            header: 'Ended At',
            preset: 'date',
            minWidth: 150,
            nowrap: true,
            sortable: true,
            sortValue: (h) => h.endedAt,
            render: (h) => <span className="text-gray-600 tabular-nums">{h.endedAt}</span>,
          },
          {
            key: 'volume',
            header: 'Volume',
            numeric: true,
            minWidth: 115,
            sortable: true,
            sortValue: (h) => h.totalVolume,
            cellClassName: 'text-gray-800',
            render: (h) => `${formatNum(h.totalVolume, 1)} L`,
          },
          {
            key: 'revenue',
            header: 'Revenue',
            numeric: true,
            minWidth: 120,
            sortable: true,
            sortValue: (h) => h.totalRevenue,
            cellClassName: 'font-semibold text-gray-900',
            render: (h) => formatINR(h.totalRevenue),
          },
        ]}
      />
    </div>
  );
}
