import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Fuel,
  IndianRupee,
  Info,
  Printer,
  Scale,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  FUELS,
  PAYMENT_MODES,
  buildCsvContent,
  formatDayMonth,
  formatINR,
  formatINRCompact,
  formatNum,
  getAggregatedSeries,
  getPresetLabel,
  getReconciliationRows,
  getSalesReportRows,
  isNonSale,
} from '../data/fuelmasterEngine';
import type { FuelKey } from '../types/fuelmaster';
import {
  Button,
  FuelDot,
  KpiCard,
  PageHeader,
  SegmentedTabs,
  StatusBadge,
} from '../components/ui/Primitives';
import { CellText, DataTable } from '../components/ui/DataTable';

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------- REPORTS OVERVIEW ----------------
function ReportsOverview() {
  const { setReportsTab, selectedBranches, period, thresholds, isFavourite, toggleFavourite } = useApp();

  const salesRows = useMemo(() => getSalesReportRows(selectedBranches, period), [selectedBranches, period]);
  const reconRows = useMemo(
    () => getReconciliationRows(selectedBranches, 'daily', period),
    [selectedBranches, period]
  );
  const mismatches = reconRows.filter(
    (r) => !r.isSubtotal && Math.abs(r.variancePct) > thresholds.reconTolerance
  ).length;
  const totalSalesRev = salesRows.filter((r) => !isNonSale(r.pay)).reduce((a, r) => a + r.amt, 0);

  const cards = [
    {
      key: 'sales' as const,
      favKey: 'reports:sales',
      title: 'Sales Report',
      desc: 'Complete transaction ledger across dispensers, products, payment modes, pump tests, and self-use entries.',
      metric: formatINRCompact(totalSalesRev),
      meta: `${formatNum(salesRows.length)} ledger entries`,
      icon: <FileSpreadsheet className="h-5 w-5 text-[#6246EA]" />,
    },
    {
      key: 'reconciliation' as const,
      favKey: 'reports:reconciliation',
      title: 'Reconciliation Report',
      desc: 'Daily, Monthly, and Custom tank reconciliation comparing book closing stock against live ATG closing readings.',
      metric: `${mismatches} Mismatch${mismatches === 1 ? '' : 'es'}`,
      meta: `Tolerance ±${thresholds.reconTolerance}% · ${reconRows.filter((r) => !r.isSubtotal).length} tank rows`,
      icon: <Scale className="h-5 w-5 text-[#6246EA]" />,
    },
    {
      key: 'summary' as const,
      favKey: 'reports:summary',
      title: 'Summary Report',
      desc: 'Day-wise fuel volume and revenue roll-up across selected outlets for period sign-off and management review.',
      metric: getPresetLabel(period),
      meta: `${selectedBranches.length} branch${selectedBranches.length > 1 ? 'es' : ''} in scope`,
      icon: <BarChart3 className="h-5 w-5 text-[#6246EA]" />,
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {cards.map((c) => {
        const pinned = isFavourite(c.favKey);
        return (
          <div
            key={c.key}
            className="bg-white border border-gray-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="h-10 w-10 rounded-lg bg-[#F4F3FF] flex items-center justify-center">
                  {c.icon}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    toggleFavourite({ key: c.favKey, label: c.title, page: 'reports', subTab: c.key })
                  }
                  title={pinned ? 'Remove from favourites' : 'Pin to favourites'}
                  className={`h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                    pinned ? 'text-amber-500 bg-amber-50' : 'text-gray-400 hover:bg-gray-100'
                  }`}
                >
                  <Star className={`h-4 w-4 ${pinned ? 'fill-amber-400' : ''}`} />
                </button>
              </div>
              <h2 className="text-base font-semibold text-gray-900 mt-3">{c.title}</h2>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{c.desc}</p>
            </div>

            <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
              <div className="text-lg font-semibold text-gray-900 tabular-nums">{c.metric}</div>
              <div className="text-[11px] text-gray-500 mt-0.5">{c.meta}</div>
            </div>

            <Button variant="secondary" onClick={() => setReportsTab(c.key)} className="w-full justify-between">
              <span>Open {c.title}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}

// ---------------- SALES REPORT TAB ----------------
function SalesReportTab() {
  const { selectedBranches, period, showToast } = useApp();
  const [siteFilter, setSiteFilter] = useState('all');
  const [fuelFilter, setFuelFilter] = useState<'all' | FuelKey>('all');
  const [payFilter, setPayFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const allRows = useMemo(() => getSalesReportRows(selectedBranches, period), [selectedBranches, period]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((r) => {
      if (siteFilter !== 'all' && r.site !== siteFilter) return false;
      if (fuelFilter !== 'all' && r.f !== fuelFilter) return false;
      if (payFilter === 'sales' && isNonSale(r.pay)) return false;
      if (payFilter === 'nonsale' && !isNonSale(r.pay)) return false;
      if (payFilter !== 'all' && payFilter !== 'sales' && payFilter !== 'nonsale' && r.pay !== payFilter) {
        return false;
      }
      if (q && !`${r.id} ${r.site} ${r.du} ${r.n} ${r.attendant} ${r.veh}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allRows, siteFilter, fuelFilter, payFilter, query]);

  const saleRows = filtered.filter((r) => !isNonSale(r.pay));
  const totalVol = saleRows.reduce((a, r) => a + r.qty, 0);
  const totalRev = saleRows.reduce((a, r) => a + r.amt, 0);
  const pumpTestVol = filtered.filter((r) => r.pay === 'Pump Test').reduce((a, r) => a + r.qty, 0);
  const selfUseVol = filtered.filter((r) => r.pay === 'Self Use').reduce((a, r) => a + r.qty, 0);

  const perPage = 14;

  const handleExport = () => {
    downloadCsv(
      `fuelmaster-sales-report-${filtered.length}.csv`,
      ['Date', 'Time', 'Txn ID', 'Branch', 'Shift', 'Dispenser', 'Nozzle', 'Attendant', 'Product', 'Qty (L)', 'Price', 'Amount (INR)', 'Payment', 'Vehicle'],
      filtered.map((r) => [
        r.dateStr,
        r.time,
        r.id,
        r.site,
        r.shift,
        r.du,
        r.n,
        r.attendant,
        FUELS[r.f].name,
        r.qty.toFixed(2),
        r.price.toFixed(2),
        r.amt.toFixed(2),
        r.pay,
        r.veh,
      ])
    );
    showToast(`Exported ${filtered.length} sales report rows to CSV`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard label="Transactions" value={formatNum(filtered.length)} footerLeft={`${saleRows.length} billed`} />
        <KpiCard label="Volume Sold" icon={<Fuel className="h-3.5 w-3.5" />} value={`${formatNum(totalVol, 1)} L`} footerLeft="Net customer sales" />
        <KpiCard label="Revenue" icon={<IndianRupee className="h-3.5 w-3.5" />} value={formatINRCompact(totalRev)} footerLeft={formatINR(totalRev)} />
        <KpiCard label="Pump Test" value={`${formatNum(pumpTestVol, 1)} L`} footerLeft="Returned to tank" />
        <KpiCard label="Self Use" value={`${formatNum(selfUseVol, 1)} L`} footerLeft="DG & site ops" />
      </div>

      <DataTable
        tableTestId="reports-sales-table"
        density="compact"
        data={filtered}
        getRowKey={(r, idx) => `${r.id}-${idx}`}
        search={{
          value: query,
          onChange: (val) => {
            setQuery(val);
            setPage(1);
          },
          placeholder: 'Search Txn ID, attendant, vehicle...',
        }}
        filters={
          <>
            {selectedBranches.length > 1 && (
              <select
                aria-label="Filter by branch"
                value={siteFilter}
                onChange={(e) => {
                  setSiteFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
              >
                <option value="all">All branches</option>
                {selectedBranches.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
            <select
              aria-label="Filter by fuel"
              value={fuelFilter}
              onChange={(e) => {
                setFuelFilter(e.target.value as 'all' | FuelKey);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All fuels</option>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="lpg">ALPG</option>
            </select>
            <select
              aria-label="Filter by payment mode"
              value={payFilter}
              onChange={(e) => {
                setPayFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All modes</option>
              <option value="sales">Sales only</option>
              <option value="nonsale">Non-sale only</option>
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </>
        }
        toolbarRight={
          <>
            <Button size="sm" variant="secondary" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </Button>
          </>
        }
        pagination={{
          page,
          perPage,
          onChange: setPage,
          label: 'entries',
        }}
        empty={{
          title: 'No sales rows match',
          description: 'Adjust filters or period range.',
        }}
        footerRow={
          <tr className="bg-[#F9FAFB] border-t border-gray-200 text-xs font-semibold text-gray-900">
            <td colSpan={6} className="py-2.5 pl-3.5 pr-2">
              Billed Sales Total ({saleRows.length} sales · {filtered.length - saleRows.length} non-sale excl.)
            </td>
            <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
              {formatNum(totalVol, 2)} L
            </td>
            <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
              {formatINR(totalRev, 2)}
            </td>
            <td className="py-2.5 pl-2 pr-3.5" />
          </tr>
        }
        columns={[
          {
            key: 'dateTime',
            header: 'Date & Time',
            preset: 'date',
            minWidth: 145,
            nowrap: true,
            sortable: true,
            sortValue: (r) => `${r.dateStr} ${r.time}`,
            render: (r) => (
              <span className="tabular-nums text-gray-600">
                {r.dateStr} · {r.time}
              </span>
            ),
          },
          {
            key: 'id',
            header: 'Txn ID',
            preset: 'id',
            minWidth: 115,
            sortable: true,
            sortValue: (r) => r.id,
            render: (r) => <span className="font-mono font-medium text-gray-900">{r.id}</span>,
          },
          {
            key: 'branchShift',
            header: 'Branch · Shift',
            minWidth: 145,
            nowrap: true,
            sortable: true,
            sortValue: (r) => `${r.site} ${r.shift}`,
            render: (r) => (
              <span>
                <span className="font-medium text-gray-900">{r.site}</span>
                <span className="text-gray-400"> · {r.shift}</span>
              </span>
            ),
          },
          {
            key: 'nozzle',
            header: 'Nozzle',
            minWidth: 110,
            nowrap: true,
            sortable: true,
            sortValue: (r) => `${r.du}-${r.n}`,
            render: (r) => (
              <span className="font-mono text-gray-700">
                {r.du} · {r.n}
              </span>
            ),
          },
          {
            key: 'attendant',
            header: 'Attendant',
            minWidth: 140,
            sortable: true,
            sortValue: (r) => r.attendant,
            render: (r) => <CellText text={r.attendant} maxWidthClass="max-w-[150px]" className="text-gray-700" />,
          },
          {
            key: 'product',
            header: 'Product',
            minWidth: 105,
            nowrap: true,
            sortable: true,
            sortValue: (r) => FUELS[r.f].name,
            render: (r) => <FuelDot fuel={r.f} />,
          },
          {
            key: 'qty',
            header: 'Qty (L)',
            numeric: true,
            minWidth: 95,
            sortable: true,
            sortValue: (r) => r.qty,
            cellClassName: 'text-gray-800',
            render: (r) => r.qty.toFixed(2),
          },
          {
            key: 'amount',
            header: 'Amount',
            numeric: true,
            minWidth: 115,
            sortable: true,
            sortValue: (r) => r.amt,
            cellClassName: (r) =>
              `font-medium ${isNonSale(r.pay) ? 'line-through text-gray-400' : 'text-gray-900'}`,
            render: (r) => formatINR(r.amt, 2),
          },
          {
            key: 'payment',
            header: 'Payment',
            preset: 'status',
            minWidth: 115,
            sortable: true,
            sortValue: (r) => r.pay,
            render: (r) => (
              <StatusBadge tone={isNonSale(r.pay) ? 'warning' : 'neutral'}>{r.pay}</StatusBadge>
            ),
          },
        ]}
      />
    </div>
  );
}

// ---------------- RECONCILIATION REPORT TAB ----------------
function ReconciliationReportTab() {
  const { selectedBranches, period, thresholds, showToast } = useApp();
  const [mode, setMode] = useState<'daily' | 'monthly' | 'custom'>('daily');
  const [siteFilter, setSiteFilter] = useState<string>(selectedBranches.length > 1 ? 'all' : selectedBranches[0] || 'STN-001');
  const [fuelFilter, setFuelFilter] = useState<'all' | FuelKey>('all');
  const [onlyMismatch, setOnlyMismatch] = useState(false);
  const [page, setPage] = useState(1);

  const scopeCodes = useMemo(() => {
    if (siteFilter !== 'all' && selectedBranches.includes(siteFilter)) return [siteFilter];
    return selectedBranches.slice(0, 8);
  }, [siteFilter, selectedBranches]);

  const rawRows = useMemo(
    () => getReconciliationRows(scopeCodes, mode, period),
    [scopeCodes, mode, period]
  );

  const filtered = useMemo(
    () =>
      rawRows.filter((r) => {
        if (fuelFilter !== 'all' && r.fuel !== fuelFilter) return false;
        if (onlyMismatch && Math.abs(r.variancePct) <= thresholds.reconTolerance) return false;
        return true;
      }),
    [rawRows, fuelFilter, onlyMismatch, thresholds.reconTolerance]
  );

  const tankOnly = filtered.filter((r) => !r.isSubtotal);
  const netSales = tankOnly.reduce((a, r) => a + r.sales, 0);
  const totalRecv = tankOnly.reduce((a, r) => a + r.recv, 0);
  const netVariance = tankOnly.reduce((a, r) => a + r.variance, 0);
  const mismatchCount = tankOnly.filter((r) => Math.abs(r.variancePct) > thresholds.reconTolerance).length;

  const perPage = 16;

  const handleExport = () => {
    downloadCsv(
      `fuelmaster-reconciliation-${mode}.csv`,
      ['Branch', 'Period', 'Tank', 'Product', 'Opening', 'Received', 'Dispensed', 'Pump Test', 'Self Use', 'Net Sales', 'Book Closing', 'ATG Closing', 'Variance (L)', 'Variance %'],
      filtered.map((r) => [
        r.site,
        r.bucket,
        r.tankId,
        FUELS[r.fuel].name,
        r.open,
        r.recv,
        r.disp,
        r.ptest,
        r.su,
        r.sales,
        r.book,
        r.atg,
        r.variance,
        r.variancePct.toFixed(2) + '%',
      ])
    );
    showToast(`Exported ${filtered.length} reconciliation rows to CSV`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Net Sales"
          icon={<Fuel className="h-3.5 w-3.5" />}
          value={`${formatNum(netSales)} L`}
          footerLeft="Dispensed − Pump test − Self use"
        />
        <KpiCard
          label="Stock Received"
          value={`${formatNum(totalRecv)} L`}
          footerLeft="ATG-verified decantations"
        />
        <KpiCard
          label="Net Variance"
          icon={<Scale className="h-3.5 w-3.5" />}
          value={`${netVariance >= 0 ? '+' : ''}${formatNum(netVariance)} L`}
          footerLeft={`Book = Open + Recv − Disp + Pump test`}
        />
        <KpiCard
          label="Mismatch Flags"
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
          value={mismatchCount}
          footerLeft={
            mismatchCount > 0 ? (
              <span className="text-red-600 font-medium">Exceeds ±{thresholds.reconTolerance}% tolerance</span>
            ) : (
              <span className="text-emerald-700 font-medium">All tanks within tolerance</span>
            )
          }
        />
      </div>

      <DataTable
        tableTestId="reports-reconciliation-table"
        density="compact"
        data={filtered}
        getRowKey={(r, idx) => `${r.site}-${r.bucket}-${r.tankId}-${r.fuel}-${idx}`}
        filters={
          <SegmentedTabs
            size="sm"
            value={mode}
            onChange={(v) => {
              setMode(v);
              setPage(1);
            }}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'custom', label: 'Custom Range' },
            ]}
          />
        }
        toolbarRight={
          <>
            {selectedBranches.length > 1 && (
              <select
                aria-label="Filter by branch"
                value={siteFilter}
                onChange={(e) => {
                  setSiteFilter(e.target.value);
                  setPage(1);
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
              aria-label="Filter by fuel"
              value={fuelFilter}
              onChange={(e) => {
                setFuelFilter(e.target.value as 'all' | FuelKey);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All fuels</option>
              <option value="petrol">Petrol</option>
              <option value="diesel">Diesel</option>
              <option value="lpg">ALPG</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer px-2">
              <input
                type="checkbox"
                checked={onlyMismatch}
                onChange={(e) => {
                  setOnlyMismatch(e.target.checked);
                  setPage(1);
                }}
                className="accent-[#6246EA]"
              />
              Mismatches only
            </label>
            <Button size="sm" variant="secondary" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
        rowClassName={(r) => {
          const bad = Math.abs(r.variancePct) > thresholds.reconTolerance;
          return r.isSubtotal
            ? 'bg-[#F8F9FA] font-semibold text-gray-900'
            : bad
            ? 'bg-red-50/40 hover:bg-red-50/70'
            : '';
        }}
        pagination={{
          page,
          perPage,
          onChange: setPage,
          label: 'rows',
        }}
        empty={{
          title: 'No reconciliation rows',
          description: 'Try clearing the mismatch or fuel filter.',
        }}
        columns={[
          {
            key: 'branchPeriod',
            header: 'Site · Date',
            minWidth: 112,
            nowrap: true,
            sortable: true,
            sortValue: (r) => `${r.site}-${r.bucket}`,
            render: (r) => (
              <span>
                <span className="font-medium text-gray-900">{r.site}</span>
                <span className="text-gray-400"> · {r.bucket}</span>
              </span>
            ),
          },
          {
            key: 'tankProduct',
            header: 'Tank · Fuel',
            minWidth: 90,
            nowrap: true,
            sortable: true,
            sortValue: (r) => `${FUELS[r.fuel].name}-${r.tankId}`,
            render: (r) => <FuelDot fuel={r.fuel} suffix={r.tankId} />,
          },
          {
            key: 'open',
            header: 'Opening',
            numeric: true,
            minWidth: 66,
            sortable: true,
            sortValue: (r) => r.open,
            cellClassName: 'text-gray-700',
            render: (r) => formatNum(r.open),
          },
          {
            key: 'recv',
            header: 'Recv',
            numeric: true,
            minWidth: 60,
            sortable: true,
            sortValue: (r) => r.recv,
            cellClassName: 'text-gray-700',
            render: (r) => formatNum(r.recv),
          },
          {
            key: 'disp',
            header: 'Disp.',
            numeric: true,
            minWidth: 60,
            sortable: true,
            sortValue: (r) => r.disp,
            cellClassName: 'text-gray-800',
            render: (r) => formatNum(r.disp),
          },
          {
            key: 'ptest',
            header: 'Test',
            numeric: true,
            minWidth: 54,
            sortable: true,
            sortValue: (r) => r.ptest,
            cellClassName: 'text-gray-600',
            render: (r) => formatNum(r.ptest),
          },
          {
            key: 'su',
            header: 'Self Use',
            numeric: true,
            minWidth: 66,
            sortable: true,
            sortValue: (r) => r.su,
            cellClassName: 'text-gray-600',
            render: (r) => formatNum(r.su),
          },
          {
            key: 'sales',
            header: 'Net Sales',
            numeric: true,
            minWidth: 74,
            sortable: true,
            sortValue: (r) => r.sales,
            cellClassName: 'font-medium text-gray-900',
            render: (r) => formatNum(r.sales),
          },
          {
            key: 'book',
            header: 'Book',
            numeric: true,
            minWidth: 64,
            sortable: true,
            sortValue: (r) => r.book,
            cellClassName: 'text-gray-700',
            render: (r) => formatNum(r.book),
          },
          {
            key: 'atg',
            header: 'ATG',
            numeric: true,
            minWidth: 62,
            sortable: true,
            sortValue: (r) => r.atg,
            cellClassName: 'font-medium text-gray-900',
            render: (r) => formatNum(r.atg),
          },
          {
            key: 'variance',
            header: 'Variance',
            align: 'right',
            nowrap: true,
            minWidth: 116,
            sortable: true,
            sortValue: (r) => Math.abs(r.variancePct),
            render: (r) => {
              const bad = Math.abs(r.variancePct) > thresholds.reconTolerance;
              return (
                <StatusBadge tone={bad ? 'danger' : 'success'}>
                  {r.variance >= 0 ? '+' : ''}
                  {formatNum(r.variance)} L ({r.variancePct.toFixed(2)}%)
                </StatusBadge>
              );
            },
          },
        ]}
      />
    </div>
  );
}

// ---------------- SUMMARY REPORT TAB ----------------
function SummaryReportTab() {
  const { selectedBranches, period, showToast } = useApp();

  const dailyRows = useMemo(() => {
    const volSeries = getAggregatedSeries(selectedBranches, period, 'volume');
    const revSeries = getAggregatedSeries(selectedBranches, period, 'sales');
    if (!volSeries.length) return [];
    const dates = volSeries[0].dates;
    return dates.map((d, i) => {
      const petrolL = Math.round(volSeries.find((s) => s.key === 'petrol')?.vals[i] || 0);
      const dieselL = Math.round(volSeries.find((s) => s.key === 'diesel')?.vals[i] || 0);
      const lpgL = Math.round(volSeries.find((s) => s.key === 'lpg')?.vals[i] || 0);
      const totalRev = Math.round(revSeries.reduce((a, s) => a + (s.vals[i] || 0), 0));
      return {
        label:
          dates.length <= 24 && d.getHours() !== 0
            ? `${formatDayMonth(d)} ${String(d.getHours()).padStart(2, '0')}:00`
            : `${formatDayMonth(d)} 2026`,
        petrolL,
        dieselL,
        lpgL,
        totalL: petrolL + dieselL + lpgL,
        totalRev,
      };
    });
  }, [selectedBranches, period]);

  const handleExport = () => {
    downloadCsv(
      `fuelmaster-summary-report.csv`,
      ['Period Bucket', 'Petrol (L)', 'Diesel (L)', 'ALPG (L)', 'Total Volume (L)', 'Total Revenue (INR)'],
      dailyRows.map((r) => [r.label, r.petrolL, r.dieselL, r.lpgL, r.totalL, r.totalRev])
    );
    showToast('Exported Summary Report to CSV');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-indigo-200 bg-[#F4F3FF] px-4 py-3 flex items-start gap-2.5 text-xs text-[#4338CA]">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>Day-wise Fuel Summary:</strong> Showing standard product volume and revenue totals from
          live FuelMaster outlet data. Custom dealer-specific summary columns will be mapped once final
          sample sheets are confirmed.
        </div>
      </div>

      <DataTable
        tableTestId="reports-summary-table"
        data={dailyRows}
        getRowKey={(r, idx) => `${r.label}-${idx}`}
        title={`Period Summary · ${getPresetLabel(period)}`}
        subtitle={`${selectedBranches.length} branch${selectedBranches.length > 1 ? 'es' : ''} · ${period.shift}`}
        headerRight={
          <Button size="sm" variant="secondary" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        }
        empty={{
          title: 'No summary buckets available',
          description: 'Select at least one branch and period to generate summary rows.',
        }}
        footerRow={
          <tr className="bg-[#F9FAFB] border-t border-gray-200 text-xs font-semibold text-gray-900 font-mono tabular-nums">
            <td className="py-2.5 pl-4 pr-3 font-sans">Period Total</td>
            <td className="py-2.5 px-3 text-right whitespace-nowrap">
              {formatNum(dailyRows.reduce((a, r) => a + r.petrolL, 0))}
            </td>
            <td className="py-2.5 px-3 text-right whitespace-nowrap">
              {formatNum(dailyRows.reduce((a, r) => a + r.dieselL, 0))}
            </td>
            <td className="py-2.5 px-3 text-right whitespace-nowrap">
              {formatNum(dailyRows.reduce((a, r) => a + r.lpgL, 0))}
            </td>
            <td className="py-2.5 px-3 text-right whitespace-nowrap">
              {formatNum(dailyRows.reduce((a, r) => a + r.totalL, 0))}
            </td>
            <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
              {formatINR(dailyRows.reduce((a, r) => a + r.totalRev, 0))}
            </td>
          </tr>
        }
        columns={[
          {
            key: 'label',
            header: 'Date / Bucket',
            minWidth: 165,
            nowrap: true,
            sortable: true,
            sortValue: (r) => r.label,
            render: (r) => <span className="font-medium text-gray-900">{r.label}</span>,
          },
          {
            key: 'petrol',
            header: 'Petrol (L)',
            numeric: true,
            minWidth: 110,
            sortable: true,
            sortValue: (r) => r.petrolL,
            cellClassName: 'text-gray-700',
            render: (r) => formatNum(r.petrolL),
          },
          {
            key: 'diesel',
            header: 'Diesel (L)',
            numeric: true,
            minWidth: 110,
            sortable: true,
            sortValue: (r) => r.dieselL,
            cellClassName: 'text-gray-700',
            render: (r) => formatNum(r.dieselL),
          },
          {
            key: 'alpg',
            header: 'ALPG (L)',
            numeric: true,
            minWidth: 105,
            sortable: true,
            sortValue: (r) => r.lpgL,
            cellClassName: 'text-gray-700',
            render: (r) => formatNum(r.lpgL),
          },
          {
            key: 'totalVol',
            header: 'Total Volume (L)',
            numeric: true,
            minWidth: 135,
            sortable: true,
            sortValue: (r) => r.totalL,
            cellClassName: 'font-medium text-gray-900',
            render: (r) => formatNum(r.totalL),
          },
          {
            key: 'totalRev',
            header: 'Total Revenue',
            numeric: true,
            minWidth: 135,
            sortable: true,
            sortValue: (r) => r.totalRev,
            cellClassName: 'font-semibold text-gray-900',
            render: (r) => formatINR(r.totalRev),
          },
        ]}
      />
    </div>
  );
}

// ---------------- MAIN REPORTS PAGE ----------------
export function ReportsPage() {
  const { reportsTab, setReportsTab, period } = useApp();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description={`Sales ledgers, book vs ATG stock reconciliation, and period summaries · ${getPresetLabel(period)}`}
        actions={
          <SegmentedTabs
            value={reportsTab}
            onChange={setReportsTab}
            options={[
              { value: 'overview', label: 'Overview' },
              { value: 'sales', label: 'Sales Report' },
              { value: 'reconciliation', label: 'Reconciliation' },
              { value: 'summary', label: 'Summary Report' },
            ]}
          />
        }
      />

      {reportsTab === 'overview' && <ReportsOverview />}
      {reportsTab === 'sales' && <SalesReportTab />}
      {reportsTab === 'reconciliation' && <ReconciliationReportTab />}
      {reportsTab === 'summary' && <SummaryReportTab />}
    </div>
  );
}
