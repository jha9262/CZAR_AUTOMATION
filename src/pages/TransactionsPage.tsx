import React, { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Download,
  Edit3,
  Fuel,
  IndianRupee,
  Printer,
  Receipt,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  FUELS,
  PAYMENT_MODES,
  buildCsvContent,
  formatINR,
  formatMobile,
  formatNum,
  formatVehicle,
  getPresetLabel,
  getTransactionTelemetry,
  getTransactions,
  isNonSale,
  validateMobile,
  validateVehicle,
} from '../data/fuelmasterEngine';
import type { FuelKey, PaymentMode, TransactionRecord } from '../types/fuelmaster';
import {
  BulkActionBar,
  Button,
  FuelDot,
  KpiCard,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components/ui/Primitives';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';

const PAY_COLORS: Record<string, string> = {
  UPI: '#6246EA',
  Cash: '#12A150',
  'Credit Card': '#0EA5E9',
  'Fleet Card': '#F59E0B',
};

function buildThermalReceiptHtml(r: TransactionRecord): string {
  const st = BASE_STATIONS[r.site];
  const tel = getTransactionTelemetry(r);
  return `
    <div style="width: 280px; margin: 0 auto; font-family: monospace; font-size: 12px; color: #111; line-height: 1.45;">
      <div style="text-align:center; border-bottom: 1px dashed #333; padding-bottom: 8px; margin-bottom: 8px;">
        <div style="font-weight:700; font-size:14px;">FUELMASTER RETAIL OUTLET</div>
        <div>${st.code} · ${st.name}</div>
        <div>${st.loc}</div>
      </div>
      <div><strong>Receipt:</strong> ${r.id}</div>
      <div><strong>Date/Time:</strong> ${r.dateStr} ${r.time}</div>
      <div><strong>Shift:</strong> ${r.shift}</div>
      <div><strong>Dispenser:</strong> ${r.du} · Nozzle ${r.n}</div>
      <div><strong>Attendant:</strong> ${r.attendant}</div>
      <div><strong>FCC Seq:</strong> ${tel.fccSequence}</div>
      <div style="border-top: 1px dashed #333; border-bottom: 1px dashed #333; margin: 8px 0; padding: 6px 0;">
        <div><strong>Product:</strong> ${FUELS[r.f].name} (${FUELS[r.f].ab})</div>
        <div><strong>Rate:</strong> Rs. ${r.price.toFixed(2)} / L</div>
        <div><strong>Volume:</strong> ${r.qty.toFixed(2)} L</div>
        <div style="font-size:14px; font-weight:700; margin-top:4px;">TOTAL: Rs. ${r.amt.toFixed(2)}</div>
      </div>
      <div><strong>Payment:</strong> ${r.pay}${isNonSale(r.pay) ? ' (Non-Sale)' : ''}</div>
      ${r.veh ? `<div><strong>Vehicle:</strong> ${formatVehicle(r.veh)}</div>` : ''}
      ${r.mob ? `<div><strong>Mobile:</strong> ${formatMobile(r.mob)}</div>` : ''}
      <div style="text-align:center; margin-top:10px; border-top: 1px dashed #333; padding-top:8px;">
        Thank you · Drive Safely
      </div>
    </div>
  `;
}

function InlineEditableCell({
  value,
  formatted,
  placeholder,
  validate,
  onSave,
  testId,
}: {
  value: string;
  formatted: string;
  placeholder: string;
  validate: (v: string) => { value: string | null; error: string | null };
  onSave: (cleaned: string) => void;
  testId: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);

  const commit = () => {
    const res = validate(draft);
    if (res.error) {
      setError(res.error);
      return;
    }
    onSave(res.value ?? '');
    setError(null);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="space-y-1 min-w-[140px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1">
          <input
            autoFocus
            type="text"
            value={draft}
            data-testid={`${testId}-input`}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') {
                setEditing(false);
                setError(null);
              }
            }}
            placeholder={placeholder}
            className={`w-28 h-7 px-2 text-xs font-mono rounded border bg-white focus:outline-none ${
              error ? 'border-red-400' : 'border-[#6246EA]'
            }`}
          />
          <button
            type="button"
            onClick={commit}
            aria-label="Save"
            data-testid={`${testId}-save`}
            className="h-7 w-7 rounded bg-[#6246EA] text-white inline-flex items-center justify-center hover:bg-[#5238D4] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setError(null);
            }}
            aria-label="Cancel"
            className="h-7 w-7 rounded border border-gray-200 text-gray-500 inline-flex items-center justify-center hover:bg-gray-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        {error && <div className="text-[10px] text-red-600">{error}</div>}
      </div>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={(e) => {
        e.stopPropagation();
        setDraft(value);
        setError(null);
        setEditing(true);
      }}
      className="group inline-flex items-center gap-1 text-xs font-mono text-gray-700 hover:text-[#6246EA] cursor-pointer"
    >
      <span>{formatted || <span className="text-gray-400 font-sans">+ Add</span>}</span>
      <Edit3 className="h-3 w-3 opacity-0 group-hover:opacity-100 text-gray-400" />
    </button>
  );
}

export function TransactionsPage() {
  const {
    selectedBranches,
    period,
    txnEdits,
    updateTxnEdit,
    showToast,
    triggerPrintReceipt,
  } = useApp();

  const [query, setQuery] = useState('');
  const [siteFilter, setSiteFilter] = useState<string>('all');
  const [payFilter, setPayFilter] = useState<string>('all');
  const [fuelFilter, setFuelFilter] = useState<'all' | FuelKey>('all');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detailTxnId, setDetailTxnId] = useState<string | null>(null);
  const [receiptTxnId, setReceiptTxnId] = useState<string | null>(null);

  const allTxns = useMemo(
    () => getTransactions(selectedBranches, period, txnEdits),
    [selectedBranches, period, txnEdits]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTxns.filter((t) => {
      if (siteFilter !== 'all' && t.site !== siteFilter) return false;
      if (payFilter === 'sales' && isNonSale(t.pay)) return false;
      if (payFilter !== 'all' && payFilter !== 'sales' && t.pay !== payFilter) return false;
      if (fuelFilter !== 'all' && t.f !== fuelFilter) return false;
      if (
        q &&
        !`${t.id} ${t.site} ${t.du} ${t.n} ${t.veh} ${t.mob} ${t.attendant}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allTxns, query, siteFilter, payFilter, fuelFilter]);

  const saleRows = useMemo(() => filtered.filter((t) => !isNonSale(t.pay)), [filtered]);
  const nonSaleRows = useMemo(() => filtered.filter((t) => isNonSale(t.pay)), [filtered]);

  const completedSalesAmt = saleRows.reduce((a, t) => a + t.amt, 0);
  const volumeSold = saleRows.reduce((a, t) => a + t.qty, 0);
  const avgTicket = saleRows.length ? completedSalesAmt / saleRows.length : 0;
  const nonSaleVol = nonSaleRows.reduce((a, t) => a + t.qty, 0);

  const payMix = useMemo(() => {
    const modes: PaymentMode[] = ['UPI', 'Cash', 'Credit Card', 'Fleet Card'];
    return modes.map((m) => {
      const amt = saleRows.filter((t) => t.pay === m).reduce((a, t) => a + t.amt, 0);
      return { mode: m, amt, pct: completedSalesAmt ? (amt / completedSalesAmt) * 100 : 0 };
    });
  }, [saleRows, completedSalesAmt]);

  const perPage = 10;

  const detailTxn = useMemo(
    () => (detailTxnId ? allTxns.find((t) => t.id === detailTxnId) || null : null),
    [allTxns, detailTxnId]
  );
  const receiptTxn = useMemo(
    () => (receiptTxnId ? allTxns.find((t) => t.id === receiptTxnId) || null : null),
    [allTxns, receiptTxnId]
  );

  const exportCsv = (rows: TransactionRecord[]) => {
    const csv = buildCsvContent(
      ['Txn ID', 'Date', 'Time', 'Branch', 'Dispenser', 'Nozzle', 'Product', 'Qty (L)', 'Price', 'Amount (INR)', 'Payment', 'Mobile', 'Vehicle', 'Attendant'],
      rows.map((t) => [
        t.id,
        t.dateStr,
        t.time,
        t.site,
        t.du,
        t.n,
        FUELS[t.f].name,
        t.qty.toFixed(2),
        t.price.toFixed(2),
        t.amt.toFixed(2),
        t.pay,
        t.mob,
        t.veh,
        t.attendant,
      ])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelmaster-transactions-${rows.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} transactions to CSV`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transactions"
        description={`Forecourt sale ledger, inline customer tagging, payment reclassification, and thermal receipts · ${getPresetLabel(period)}`}
        actions={
          <Button variant="secondary" onClick={() => exportCsv(filtered)}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Completed Sales"
          icon={<IndianRupee className="h-3.5 w-3.5" />}
          value={<span data-testid="txn-completed-sales">{formatINR(completedSalesAmt)}</span>}
          footerLeft={`${saleRows.length} sale transactions`}
          footerRight={nonSaleRows.length ? `${nonSaleRows.length} non-sale excl.` : 'All sales'}
        />
        <KpiCard
          label="Volume Sold"
          icon={<Fuel className="h-3.5 w-3.5" />}
          value={`${formatNum(volumeSold, 1)} L`}
          footerLeft={nonSaleVol > 0 ? `+ ${formatNum(nonSaleVol, 1)} L non-sale` : 'No non-sale volume'}
          footerRight="Net billed"
        />
        <KpiCard
          label="Average Ticket"
          icon={<Receipt className="h-3.5 w-3.5" />}
          value={formatINR(avgTicket)}
          footerLeft={saleRows.length ? `${(volumeSold / saleRows.length).toFixed(1)} L avg fill` : '—'}
          footerRight="Per sale"
        />
        <KpiCard label="Payment Mix" icon={<CreditCard className="h-3.5 w-3.5" />}>
          <div className="space-y-2">
            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-gray-200">
              {payMix.map((m) =>
                m.pct > 0 ? (
                  <div
                    key={m.mode}
                    style={{ width: `${m.pct}%`, backgroundColor: PAY_COLORS[m.mode] }}
                    title={`${m.mode}: ${formatINR(m.amt)} (${m.pct.toFixed(1)}%)`}
                  />
                ) : null
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px]">
              {payMix.map((m) => (
                <div key={m.mode} className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-gray-600 truncate">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: PAY_COLORS[m.mode] }}
                    />
                    {m.mode}
                  </span>
                  <span className="font-medium text-gray-800 tabular-nums">{Math.round(m.pct)}%</span>
                </div>
              ))}
            </div>
          </div>
        </KpiCard>
      </div>

      {/* Filters & Table */}
      <DataTable
        tableTestId="transactions-table"
        density="compact"
        data={filtered}
        getRowKey={(t) => t.id}
        search={{
          value: query,
          onChange: (val) => {
            setQuery(val);
            setPage(1);
          },
          placeholder: 'Search Txn ID, vehicle, mobile...',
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
              aria-label="Filter by payment mode"
              value={payFilter}
              onChange={(e) => {
                setPayFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
            >
              <option value="all">All payments</option>
              <option value="sales">Sales only (excl. non-sale)</option>
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1">
              {(['all', 'petrol', 'diesel', 'lpg'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setFuelFilter(f);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    fuelFilter === f
                      ? 'bg-[#6246EA] text-white'
                      : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70'
                  }`}
                >
                  {f === 'all' ? 'All fuels' : FUELS[f].name}
                </button>
              ))}
            </div>
          </>
        }
        selection={{
          selectedKeys: selectedIds,
          onChange: setSelectedIds,
          selectAllAriaLabel: 'Select all transactions on page',
          getAriaLabel: (t) => `Select ${t.id}`,
        }}
        pagination={{
          page,
          perPage,
          onChange: setPage,
          label: 'transactions',
        }}
        empty={{
          title: 'No transactions found',
          description:
            'No forecourt sales match the current period, branch scope, or filter selection.',
        }}
        columns={
          [
            {
              key: 'id',
              header: 'Txn ID & Time',
              minWidth: 126,
              nowrap: true,
              sortable: true,
              sortValue: (t) => `${t.dateStr} ${t.time} ${t.id}`,
              render: (t) => (
                <div>
                  <button
                    type="button"
                    onClick={() => setDetailTxnId(t.id)}
                    data-testid={`txn-id-${t.id}`}
                    className="font-mono font-semibold text-[#6246EA] hover:underline cursor-pointer block"
                  >
                    {t.id}
                  </button>
                  <span className="text-[11px] text-gray-500 tabular-nums">
                    {t.time} · {t.shift}
                  </span>
                </div>
              ),
            },
            {
              key: 'branchNozzle',
              header: 'Branch · Nozzle',
              minWidth: 114,
              nowrap: true,
              sortable: true,
              sortValue: (t) => `${t.site}-${t.du}-${t.n}`,
              render: (t) => (
                <div>
                  <div className="font-medium text-gray-900">{t.site}</div>
                  <div className="text-[11px] font-mono text-gray-500">
                    {t.du} · {t.n}
                  </div>
                </div>
              ),
            },
            {
              key: 'product',
              header: 'Product',
              minWidth: 92,
              nowrap: true,
              sortable: true,
              sortValue: (t) => FUELS[t.f].name,
              render: (t) => <FuelDot fuel={t.f} />,
            },
            {
              key: 'qty',
              header: 'Qty (L)',
              numeric: true,
              minWidth: 80,
              sortable: true,
              sortValue: (t) => t.qty,
              cellClassName: 'text-gray-800 font-medium',
              render: (t) => `${t.qty.toFixed(2)} L`,
            },
            {
              key: 'amount',
              header: 'Amount',
              numeric: true,
              minWidth: 98,
              sortable: true,
              sortValue: (t) => t.amt,
              render: (t) => {
                const nonSale = isNonSale(t.pay);
                return (
                  <div>
                    <span
                      data-testid={`txn-amt-${t.id}`}
                      className={
                        nonSale
                          ? 'line-through text-gray-400 font-medium'
                          : 'text-gray-900 font-semibold'
                      }
                    >
                      {formatINR(t.amt, 2)}
                    </span>
                    {nonSale && <div className="text-[10px] font-sans text-amber-700">Non-sale</div>}
                  </div>
                );
              },
            },
            {
              key: 'paymentMode',
              header: 'Payment Mode',
              minWidth: 124,
              nowrap: true,
              sortable: true,
              sortValue: (t) => t.pay,
              stopRowClick: true,
              render: (t) => {
                const nonSale = isNonSale(t.pay);
                return (
                  <select
                    aria-label={`Payment mode for ${t.id}`}
                    data-testid={`txn-pay-${t.id}`}
                    value={t.pay}
                    onChange={(e) => {
                      const nextPay = e.target.value as PaymentMode;
                      updateTxnEdit(t.id, { pay: nextPay });
                      showToast(
                        `${t.id} set to ${nextPay}${isNonSale(nextPay) ? ' (excluded from revenue)' : ''}`
                      );
                    }}
                    className={`h-7 rounded-md border px-2 text-xs font-medium cursor-pointer focus:outline-none focus:border-[#6246EA] ${
                      nonSale
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-gray-200 bg-white text-gray-800'
                    }`}
                  >
                    <optgroup label="Sale">
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Credit Card">Credit Card</option>
                      <option value="Fleet Card">Fleet Card</option>
                    </optgroup>
                    <optgroup label="Non-sale (excl. revenue)">
                      <option value="Self Use">Self Use</option>
                      <option value="Pump Test">Pump Test</option>
                    </optgroup>
                  </select>
                );
              },
            },
            {
              key: 'mobile',
              header: 'Mobile',
              minWidth: 112,
              nowrap: true,
              stopRowClick: true,
              render: (t) => (
                <InlineEditableCell
                  value={t.mob}
                  formatted={formatMobile(t.mob)}
                  placeholder="9820145678"
                  validate={validateMobile}
                  testId={`txn-mob-${t.id}`}
                  onSave={(val) => {
                    updateTxnEdit(t.id, { mob: val });
                    showToast(`${t.id} mobile updated`);
                  }}
                />
              ),
            },
            {
              key: 'vehicle',
              header: 'Vehicle',
              minWidth: 112,
              nowrap: true,
              stopRowClick: true,
              render: (t) => (
                <InlineEditableCell
                  value={t.veh}
                  formatted={formatVehicle(t.veh)}
                  placeholder="MH12AB1234"
                  validate={validateVehicle}
                  testId={`txn-veh-${t.id}`}
                  onSave={(val) => {
                    updateTxnEdit(t.id, { veh: val });
                    showToast(`${t.id} vehicle updated`);
                  }}
                />
              ),
            },
            {
              key: 'receipt',
              header: 'Receipt',
              preset: 'actions',
              align: 'right',
              minWidth: 70,
              render: (t) => (
                <button
                  type="button"
                  onClick={() => setReceiptTxnId(t.id)}
                  data-testid={`txn-receipt-${t.id}`}
                  title="Preview & print thermal receipt"
                  className="h-7 w-7 rounded-md border border-gray-200 inline-flex items-center justify-center text-gray-600 hover:text-[#6246EA] hover:border-[#6246EA]/40 hover:bg-[#F8F7FF] cursor-pointer"
                >
                  <Receipt className="h-3.5 w-3.5" />
                </button>
              ),
            },
          ] as DataTableColumn<TransactionRecord>[]
        }
      />

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setSelectedIds([])}
        actions={[
          {
            label: 'Export CSV',
            icon: <Download className="h-3.5 w-3.5" />,
            onClick: () => {
              exportCsv(allTxns.filter((t) => selectedIds.includes(t.id)));
            },
          },
          {
            label: 'Print Receipts',
            icon: <Printer className="h-3.5 w-3.5" />,
            onClick: () => {
              const chosen = allTxns.filter((t) => selectedIds.includes(t.id));
              if (chosen.length) {
                triggerPrintReceipt(
                  chosen
                    .map((r) => `<div style="page-break-after:always;">${buildThermalReceiptHtml(r)}</div>`)
                    .join('')
                );
              }
            },
          },
        ]}
      />

      {/* Transaction Details & Telemetry Modal */}
      {detailTxn && (() => {
        const tel = getTransactionTelemetry(detailTxn);
        const st = BASE_STATIONS[detailTxn.site];
        const nonSale = isNonSale(detailTxn.pay);
        return (
          <Modal
            open={Boolean(detailTxn)}
            onClose={() => setDetailTxnId(null)}
            subtitle={`${detailTxn.site} · ${st.name}`}
            title={`Transaction ${detailTxn.id}`}
            headerRight={
              <StatusBadge tone={nonSale ? 'warning' : 'success'}>
                {detailTxn.pay}
              </StatusBadge>
            }
            maxWidth="max-w-xl"
            footer={
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    const id = detailTxn.id;
                    setDetailTxnId(null);
                    setReceiptTxnId(id);
                  }}
                >
                  <Receipt className="h-4 w-4" />
                  Thermal Receipt
                </Button>
                <Button variant="primary" onClick={() => setDetailTxnId(null)}>
                  Done
                </Button>
              </>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                  <div className="text-[11px] text-gray-500">Product & Rate</div>
                  <div className="mt-1">
                    <FuelDot fuel={detailTxn.f} suffix={`₹${detailTxn.price.toFixed(2)}/L`} />
                  </div>
                </div>
                <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                  <div className="text-[11px] text-gray-500">Volume Dispensed</div>
                  <div className="text-base font-semibold text-gray-900 tabular-nums mt-0.5">
                    {detailTxn.qty.toFixed(2)} L
                  </div>
                </div>
                <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                  <div className="text-[11px] text-gray-500">Total Amount</div>
                  <div className={`text-base font-semibold tabular-nums mt-0.5 ${nonSale ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                    {formatINR(detailTxn.amt, 2)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                  <div className="text-[11px] text-gray-500">Flow Rate (Avg / Peak)</div>
                  <div className="font-semibold text-gray-900 tabular-nums mt-0.5">
                    {tel.flowRate.toFixed(1)} / {tel.peakFlowRate.toFixed(1)} L/min
                  </div>
                </div>
                <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                  <div className="text-[11px] text-gray-500">Start → End ({tel.durationSec}s)</div>
                  <div className="font-mono font-semibold text-gray-900 mt-0.5">
                    {tel.startTime} → {detailTxn.time}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                  <div className="text-[11px] text-gray-500">Preset & FCC Seq</div>
                  <div className="font-medium text-gray-900 mt-0.5 truncate">{tel.preset}</div>
                  <div className="text-[11px] font-mono text-gray-500">FCC {tel.fccSequence}</div>
                </div>
              </div>

              <DataTable
                embedded
                density="compact"
                tableTestId="txn-totaliser-table"
                title={
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    Nozzle Totaliser Readings ({detailTxn.du} · {detailTxn.n})
                  </span>
                }
                data={[
                  {
                    id: 'volume',
                    meter: 'Volume (L)',
                    opening: formatNum(tel.volOpen, 2),
                    closing: formatNum(tel.volClose, 2),
                    diff: `+${detailTxn.qty.toFixed(2)} L`,
                  },
                  {
                    id: 'amount',
                    meter: 'Amount (₹)',
                    opening: formatINR(tel.amtOpen, 2),
                    closing: formatINR(tel.amtClose, 2),
                    diff: `+${formatINR(detailTxn.amt, 2)}`,
                  },
                ]}
                getRowKey={(r) => r.id}
                columns={[
                  {
                    key: 'meter',
                    header: 'Meter',
                    minWidth: 110,
                    render: (r) => <span className="text-gray-700 font-medium">{r.meter}</span>,
                  },
                  {
                    key: 'opening',
                    header: 'Opening',
                    numeric: true,
                    minWidth: 110,
                    cellClassName: 'text-gray-600',
                    render: (r) => r.opening,
                  },
                  {
                    key: 'closing',
                    header: 'Closing',
                    numeric: true,
                    minWidth: 110,
                    cellClassName: 'text-gray-900',
                    render: (r) => r.closing,
                  },
                  {
                    key: 'diff',
                    header: 'Difference',
                    numeric: true,
                    minWidth: 115,
                    cellClassName: 'text-emerald-700 font-semibold',
                    render: (r) => r.diff,
                  },
                ]}
              />

              <div className="grid grid-cols-2 gap-2.5 text-xs bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                <div>
                  <span className="text-gray-500">Attendant:</span>{' '}
                  <strong className="text-gray-900">{detailTxn.attendant}</strong>
                </div>
                <div>
                  <span className="text-gray-500">Shift:</span>{' '}
                  <strong className="text-gray-900">{detailTxn.shift}</strong>
                </div>
                <div>
                  <span className="text-gray-500">Vehicle:</span>{' '}
                  <strong className="font-mono text-gray-900">
                    {detailTxn.veh ? formatVehicle(detailTxn.veh) : '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-gray-500">Mobile:</span>{' '}
                  <strong className="font-mono text-gray-900">
                    {detailTxn.mob ? formatMobile(detailTxn.mob) : '—'}
                  </strong>
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* Thermal Receipt Preview Modal */}
      {receiptTxn && (
        <Modal
          open={Boolean(receiptTxn)}
          onClose={() => setReceiptTxnId(null)}
          subtitle="80mm Forecourt Thermal Print"
          title={`Receipt · ${receiptTxn.id}`}
          maxWidth="max-w-sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => setReceiptTxnId(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => triggerPrintReceipt(buildThermalReceiptHtml(receiptTxn))}
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </Button>
            </>
          }
        >
          <div className="bg-[#F8F9FA] rounded-xl p-4 border border-dashed border-gray-300 flex justify-center">
            <div
              className="bg-white p-4 rounded shadow-sm border border-gray-200 w-full max-w-[290px]"
              dangerouslySetInnerHTML={{ __html: buildThermalReceiptHtml(receiptTxn) }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
