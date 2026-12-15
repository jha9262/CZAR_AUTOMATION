import React, { useMemo, useState } from 'react';
import { Download, Sliders } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  REGIONS,
  REGION_KEYS,
  buildCsvContent,
  formatINRCompact,
  formatKL,
  formatNum,
  getPresetLabel,
  getScaledStation,
  getStationHealth,
  getStationIssueCount,
  getTankPct,
  getTankStatus,
} from '../data/fuelmasterEngine';
import {
  BulkActionBar,
  Button,
  FuelDot,
  PageHeader,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives';
import { CellText, DataTable } from '../components/ui/DataTable';
import { SalesTrendChart } from '../components/charts/SalesTrendChart';
import { TankInventoryCard } from '../components/charts/TankInventoryCard';

type SortKey = 'sales' | 'volume' | 'issues' | 'name';

export function NetworkAnalyticsPage() {
  const {
    selectedBranches,
    setSelectedBranches,
    openSingleBranch,
    period,
    thresholds,
    setOpsTab,
    setPage,
    showToast,
  } = useApp();

  const [shareUnit, setShareUnit] = useState<'amt' | 'vol'>('amt');
  const [sortBy, setSortBy] = useState<SortKey>('sales');
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [tablePage, setTablePage] = useState(1);
  const [siteCardPage, setSiteCardPage] = useState(1);
  const [siteChartType, setSiteChartType] = useState<'lines' | 'stacked'>('lines');
  const [siteMetric, setSiteMetric] = useState<'volume' | 'sales'>('volume');
  const [checkedRows, setCheckedRows] = useState<string[]>([]);

  const scaledList = useMemo(
    () => selectedBranches.map((c) => getScaledStation(c, period)),
    [selectedBranches, period]
  );

  // Top 5 + Others donut
  const donutData = useMemo(() => {
    const val = (s: typeof scaledList[number]) => (shareUnit === 'amt' ? s.sales : s.volume);
    const sorted = [...scaledList].sort((a, b) => val(b) - val(a));
    const total = sorted.reduce((a, s) => a + val(s), 0) || 1;
    const top5 = sorted.slice(0, 5);
    const rest = sorted.slice(5);
    const restVal = rest.reduce((a, s) => a + val(s), 0);
    const shades = ['#6246EA', '#7C5CFA', '#9B82FC', '#B8A6FD', '#D6CBFE'];
    const segs = [
      ...top5.map((s, i) => ({
        code: s.code,
        label: s.name,
        val: val(s),
        pct: Math.round((val(s) / total) * 100),
        color: shades[i],
      })),
      ...(rest.length
        ? [
            {
              code: '',
              label: `Others (${rest.length} branches)`,
              val: restVal,
              pct: Math.round((restVal / total) * 100),
              color: '#D1D5DB',
            },
          ]
        : []),
    ];
    return { segs, total };
  }, [scaledList, shareUnit]);

  // Filtered & sorted ranking rows
  const ranked = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scaledList
      .filter(
        (s) =>
          (regionFilter === 'all' || s.region === regionFilter) &&
          (!q ||
            s.code.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q) ||
            s.city.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const getV = (s: typeof a) =>
          sortBy === 'sales'
            ? s.sales
            : sortBy === 'volume'
            ? s.volume
            : sortBy === 'issues'
            ? getStationIssueCount(s, thresholds)
            : s.name;
        const va = getV(a);
        const vb = getV(b);
        return (va > vb ? 1 : va < vb ? -1 : 0) * sortDir;
      });
  }, [scaledList, query, regionFilter, sortBy, sortDir, thresholds]);

  const maxSales = useMemo(() => Math.max(1, ...scaledList.map((s) => s.sales)), [scaledList]);

  const perPage = 8;

  const sitePairPerPage = 2;
  const sitePairTotalPages = Math.max(1, Math.ceil(ranked.length / sitePairPerPage));
  const currentSitePair = ranked.slice(
    (siteCardPage - 1) * sitePairPerPage,
    siteCardPage * sitePairPerPage
  );

  const handleControlledSort = (next: { key: string; direction: 'asc' | 'desc' } | null) => {
    if (!next) {
      setSortBy('sales');
      setSortDir(-1);
    } else {
      setSortBy(next.key as SortKey);
      setSortDir(next.direction === 'asc' ? 1 : -1);
    }
    setTablePage(1);
    setSiteCardPage(1);
  };

  const exportBranchesCsv = (codes: string[]) => {
    const headers = ['Rank', 'Code', 'Branch', 'Region', 'Revenue (INR)', 'Volume (L)', 'Issues'];
    const rows = codes.map((c, i) => {
      const s = getScaledStation(c, period);
      return [i + 1, s.code, s.name, REGIONS[s.region], s.sales, s.volume, getStationIssueCount(s, thresholds)];
    });
    const csv = buildCsvContent(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelmaster-branch-ranking.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${codes.length} branches to CSV`);
  };

  const C = 2 * Math.PI * 56;
  let donutAcc = 0;

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Network Analytics"
        description={`Branch performance, revenue share, equipment uptime & tank levels across ${selectedBranches.length} retail outlets (${getPresetLabel(period)} · ${period.shift})`}
        actions={
          <Button variant="secondary" onClick={() => exportBranchesCsv(ranked.map((r) => r.code))}>
            <Download className="h-4 w-4 text-gray-500" />
            Export ranking
          </Button>
        }
      />

      {/* Top Row: Share Donut + Branch Ranking Table */}
      <section className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-5 items-start">
        {/* Share of Revenue / Volume Donut */}
        <div className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Branch share · Top 5 + others
              </div>
              <h2 className="text-sm font-semibold text-gray-900 mt-0.5">
                Share of {shareUnit === 'amt' ? 'revenue' : 'volume'}
              </h2>
            </div>
            <SegmentedTabs
              size="sm"
              value={shareUnit}
              onChange={setShareUnit}
              options={[
                { value: 'amt', label: '₹' },
                { value: 'vol', label: 'L' },
              ]}
            />
          </div>

          <div className="flex justify-center my-4">
            <div className="relative h-[152px] w-[152px]">
              <svg width="152" height="152" viewBox="0 0 152 152">
                {donutData.segs.map((seg, idx) => {
                  const frac = seg.val / donutData.total;
                  const dash = Math.max(C * frac - 2, 1);
                  const offset = -C * donutAcc;
                  donutAcc += frac;
                  return (
                    <circle
                      key={idx}
                      cx="76"
                      cy="76"
                      r="56"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={`${dash} ${C}`}
                      strokeDashoffset={offset}
                      transform="rotate(-90 76 76)"
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-base font-semibold text-gray-900 tabular-nums">
                  {shareUnit === 'amt'
                    ? formatINRCompact(donutData.total).replace(' lakh', 'L')
                    : formatKL(donutData.total)}
                </span>
                <span className="text-[10px] font-semibold uppercase text-gray-400">
                  {selectedBranches.length} branches
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 mt-4">
            {donutData.segs.map((seg, i) => (
              <div key={i} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="text-gray-700 truncate">
                    {seg.code && <span className="font-mono text-gray-400 mr-1">{seg.code.slice(4)}</span>}
                    {seg.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-semibold text-gray-900">
                    {shareUnit === 'amt' ? formatINRCompact(seg.val) : formatKL(seg.val)}
                  </span>
                  <span className="text-gray-400 w-8 text-right">{seg.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Branch Ranking Table */}
        <DataTable
          tableTestId="network-branch-table"
          data={ranked}
          getRowKey={(s) => s.code}
          search={{
            value: query,
            onChange: (val) => {
              setQuery(val);
              setTablePage(1);
            },
            placeholder: 'Filter branches by name or code...',
          }}
          toolbarRight={
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setRegionFilter('all');
                  setTablePage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  regionFilter === 'all'
                    ? 'bg-[#F3F0FF] text-[#5238D4]'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                All regions
              </button>
              {REGION_KEYS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRegionFilter(r);
                    setTablePage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    regionFilter === r
                      ? 'bg-[#F3F0FF] text-[#5238D4]'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {REGIONS[r]}
                </button>
              ))}
            </div>
          }
          sort={{ key: sortBy, direction: sortDir === 1 ? 'asc' : 'desc' }}
          onSortChange={handleControlledSort}
          selection={{
            selectedKeys: checkedRows,
            onChange: setCheckedRows,
            selectAllAriaLabel: 'Select visible branches',
            getAriaLabel: (s) => `Select ${s.name}`,
          }}
          pagination={{
            page: tablePage,
            perPage,
            onChange: setTablePage,
            label: 'branches',
          }}
          empty={{
            title: 'No branches match your filter',
            description: 'Try clearing the search query or choosing All regions.',
          }}
          columns={[
            {
              key: 'rank',
              header: '#',
              preset: 'index',
              width: 48,
              minWidth: 44,
              render: (_s, idx) => (
                <span className="font-mono text-gray-400">
                  {String((tablePage - 1) * perPage + idx + 1).padStart(2, '0')}
                </span>
              ),
            },
            {
              key: 'name',
              header: 'Branch',
              minWidth: 185,
              sortable: true,
              defaultSortDirection: 'asc',
              render: (s) => (
                <button
                  type="button"
                  onClick={() => openSingleBranch(s.code)}
                  className="text-left group cursor-pointer block"
                >
                  <CellText
                    text={s.name}
                    maxWidthClass="max-w-[200px]"
                    className="font-medium text-gray-900 group-hover:text-[#6246EA]"
                  />
                  <div className="text-[11px] font-mono text-gray-400">
                    {s.code} · {s.city}
                  </div>
                </button>
              ),
            },
            {
              key: 'region',
              header: 'Region',
              minWidth: 120,
              nowrap: true,
              render: (s) => <span className="text-gray-600">{REGIONS[s.region]}</span>,
            },
            {
              key: 'sales',
              header: 'Revenue',
              numeric: true,
              minWidth: 145,
              sortable: true,
              defaultSortDirection: 'desc',
              render: (s) => (
                <div className="inline-flex items-center gap-2 justify-end">
                  <div className="w-12 h-1.5 bg-gray-100 rounded-full overflow-hidden hidden sm:block">
                    <div
                      className="h-full bg-[#6246EA] rounded-full"
                      style={{ width: `${(s.sales / maxSales) * 100}%` }}
                    />
                  </div>
                  <span className="font-semibold text-gray-900">{formatINRCompact(s.sales)}</span>
                </div>
              ),
            },
            {
              key: 'volume',
              header: 'Volume',
              numeric: true,
              minWidth: 110,
              sortable: true,
              defaultSortDirection: 'desc',
              cellClassName: 'text-gray-700',
              render: (s) => `${formatNum(s.volume)} L`,
            },
            {
              key: 'equipment',
              header: 'Equipment',
              numeric: true,
              minWidth: 96,
              cellClassName: (s) => {
                const eqOn = s.nozzles[1] + s.du[1] + s.atg[1];
                const eqTot = s.nozzles[0] + s.du[0] + s.atg[0];
                return eqOn < eqTot ? 'text-amber-700 font-semibold' : 'text-gray-700';
              },
              render: (s) => {
                const eqOn = s.nozzles[1] + s.du[1] + s.atg[1];
                const eqTot = s.nozzles[0] + s.du[0] + s.atg[0];
                return `${eqOn}/${eqTot}`;
              },
            },
            {
              key: 'lowestTank',
              header: 'Lowest Tank',
              minWidth: 130,
              nowrap: true,
              render: (s) => {
                const lowestTank = s.tanks.reduce((a, t) => (t.s / t.c < a.s / a.c ? t : a));
                const lowestPct = getTankPct(lowestTank);
                const lowestSt = getTankStatus(lowestPct, thresholds);
                return (
                  <span className="inline-flex items-center gap-1.5">
                    <FuelDot fuel={lowestTank.f} />
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        lowestSt.severity === 'bad'
                          ? 'text-red-600'
                          : lowestSt.severity === 'warn'
                          ? 'text-amber-700'
                          : 'text-gray-700'
                      }`}
                    >
                      {lowestPct}%
                    </span>
                  </span>
                );
              },
            },
            {
              key: 'issues',
              header: 'Issues',
              preset: 'status',
              align: 'right',
              minWidth: 105,
              sortable: true,
              defaultSortDirection: 'desc',
              render: (s) => {
                const health = getStationHealth(s, thresholds);
                const ic = getStationIssueCount(s, thresholds);
                return ic > 0 ? (
                  <StatusBadge tone={health === 'bad' ? 'danger' : 'warning'}>
                    {ic} issue{ic > 1 ? 's' : ''}
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="success">Healthy</StatusBadge>
                );
              },
            },
          ]}
        />
      </section>

      {/* Per-Site Detail Comparison (2 per page in ranking order) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Per-Site Sales Trend &amp; Tank Inventory</h2>
            <p className="text-xs text-gray-500">
              Showing sites {ranked.length ? (siteCardPage - 1) * 2 + 1 : 0}–
              {Math.min(siteCardPage * 2, ranked.length)} of {ranked.length} in current ranking order
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SegmentedTabs
              size="sm"
              value={siteChartType}
              onChange={setSiteChartType}
              options={[
                { value: 'lines', label: 'Lines' },
                { value: 'stacked', label: 'Stacked' },
              ]}
            />
            <SegmentedTabs
              size="sm"
              value={siteMetric}
              onChange={setSiteMetric}
              options={[
                { value: 'sales', label: '₹' },
                { value: 'volume', label: 'L' },
              ]}
            />
            <div className="flex items-center gap-1 ml-1">
              <Button
                size="sm"
                variant="secondary"
                disabled={siteCardPage <= 1}
                onClick={() => setSiteCardPage((p) => Math.max(1, p - 1))}
              >
                ‹ Prev
              </Button>
              <span className="text-xs font-mono text-gray-500 px-1.5">
                {siteCardPage}/{sitePairTotalPages}
              </span>
              <Button
                size="sm"
                variant="secondary"
                disabled={siteCardPage >= sitePairTotalPages}
                onClick={() => setSiteCardPage((p) => Math.min(sitePairTotalPages, p + 1))}
              >
                Next ›
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {currentSitePair.map((s) => {
            const rankIdx = ranked.findIndex((x) => x.code === s.code) + 1;
            const health = getStationHealth(s, thresholds);
            return (
              <div
                key={s.code}
                className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] space-y-4"
              >
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#6246EA]">#{rankIdx}</span>
                      <h3 className="text-sm font-semibold text-gray-900">{s.name}</h3>
                      <StatusBadge
                        tone={health === 'bad' ? 'danger' : health === 'warn' ? 'warning' : 'success'}
                      >
                        {health === 'bad' ? 'Fault' : health === 'warn' ? 'Attention' : 'Healthy'}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 font-mono">
                      {s.code} · {s.city} · {REGIONS[s.region]}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => openSingleBranch(s.code)}>
                    Open site →
                  </Button>
                </div>

                <SalesTrendChart
                  codes={[s.code]}
                  period={period}
                  height={190}
                  compact
                  chartType={siteChartType}
                  metric={siteMetric}
                />

                <div className="pt-3 border-t border-gray-100">
                  <TankInventoryCard station={BASE_STATIONS[s.code]} thresholds={thresholds} compact />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bulk Action Toolbar matching reference screenshot */}
      <BulkActionBar
        count={checkedRows.length}
        onClear={() => setCheckedRows([])}
        actions={[
          {
            label: 'Export CSV',
            icon: <Download className="h-3.5 w-3.5" />,
            onClick: () => exportBranchesCsv(checkedRows),
          },
          {
            label: 'Scope to Selected',
            icon: <Sliders className="h-3.5 w-3.5" />,
            onClick: () => {
              setSelectedBranches(checkedRows);
              setCheckedRows([]);
              showToast(`Scoped dashboard to ${checkedRows.length} branches`);
            },
          },
          {
            label: 'Push Price',
            onClick: () => {
              setSelectedBranches(checkedRows);
              setCheckedRows([]);
              setOpsTab('price');
              setPage('operations');
            },
          },
        ]}
      />
    </div>
  );
}
