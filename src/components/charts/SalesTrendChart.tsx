import React, { useMemo, useState } from 'react';
import {
  formatDayMonth,
  formatINR,
  formatINRCompact,
  formatKL,
  formatNum,
  formatRangeText,
  getAggregatedSeries,
  getPeriodDays,
  getPresetLabel,
  isHourlyPeriod,
} from '../../data/fuelmasterEngine';
import type { FuelKey, PeriodState } from '../../types/fuelmaster';
import { SegmentedTabs } from '../ui/Primitives';

interface SalesTrendChartProps {
  codes: string[];
  period: PeriodState;
  height?: number;
  compact?: boolean;
  chartType?: 'lines' | 'stacked';
  metric?: 'volume' | 'sales';
  onChartTypeChange?: (t: 'lines' | 'stacked') => void;
  onMetricChange?: (m: 'volume' | 'sales') => void;
}

export function SalesTrendChart({
  codes,
  period,
  height = 280,
  compact = false,
  chartType: controlledType,
  metric: controlledMetric,
  onChartTypeChange,
  onMetricChange,
}: SalesTrendChartProps) {
  const [localType, setLocalType] = useState<'lines' | 'stacked'>('lines');
  const [localMetric, setLocalMetric] = useState<'volume' | 'sales'>('volume');
  const [hiddenFuels, setHiddenFuels] = useState<Record<string, boolean>>({});
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chartType = controlledType ?? localType;
  const metric = controlledMetric ?? localMetric;
  const setChartType = onChartTypeChange ?? setLocalType;
  const setMetric = onMetricChange ?? setLocalMetric;

  const allSeries = useMemo(
    () => getAggregatedSeries(codes, period, metric),
    [codes, period, metric]
  );

  const visibleSeries = useMemo(
    () => allSeries.filter((s) => !hiddenFuels[s.key]),
    [allSeries, hiddenFuels]
  );

  const hourly = isHourlyPeriod(period);
  const days = getPeriodDays(period);
  const fmtTotal = (v: number) => (metric === 'volume' ? formatKL(v) : formatINRCompact(v));
  const fmtTip = (v: number) =>
    metric === 'volume' ? `${formatNum(Math.round(v))} L` : formatINR(Math.round(v));

  const formatXLabel = (d: Date) =>
    hourly
      ? `${days > 1 || period.shift === 'Night' ? formatDayMonth(d) + ' ' : ''}${String(
          d.getHours()
        ).padStart(2, '0')}:00`
      : formatDayMonth(d);

  const formatTipDate = (d: Date) =>
    hourly
      ? `${d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}, ${String(
          d.getHours()
        ).padStart(2, '0')}:00`
      : d.toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short' });

  const W = 720;
  const H = height;
  const L = 64;
  const R = 16;
  const T = 20;
  const B = 32;

  const n = visibleSeries[0]?.vals.length ?? 0;

  const { cum, top, stepUnit } = useMemo(() => {
    if (!visibleSeries.length || n < 2) {
      return { cum: [] as Array<{ lo: number[]; hi: number[] }>, top: 100, stepUnit: 25 };
    }
    const stacked = chartType === 'stacked';
    let base = Array<number>(n).fill(0);
    const out = visibleSeries.map((s) => {
      const lo = stacked ? base.slice() : Array<number>(n).fill(0);
      const hi = s.vals.map((v, i) => lo[i] + v);
      if (stacked) base = hi;
      return { lo, hi };
    });
    const mx = Math.max(1, ...out.flatMap((c) => c.hi));
    const step = Math.pow(10, Math.floor(Math.log10(mx / 4 || 1)));
    const u = [1, 1.5, 2, 2.5, 3, 4, 5, 10].map((m) => m * step).find((v) => v * 4 >= mx) ?? step * 10;
    return { cum: out, top: u * 4, stepUnit: u };
  }, [visibleSeries, chartType, n]);

  const X = (i: number) => L + ((W - L - R) * i) / Math.max(1, n - 1);
  const Y = (v: number) => T + (H - T - B) * (1 - v / top);

  const smoothPath = (arr: number[]) =>
    arr
      .map((val, i) => {
        if (i === 0) return `M${X(0)},${Y(val)}`;
        const cx = (X(i - 1) + X(i)) / 2;
        return `C${cx},${Y(arr[i - 1])} ${cx},${Y(val)} ${X(i)},${Y(val)}`;
      })
      .join('');

  const yLabel = (v: number) =>
    metric === 'volume'
      ? v >= 1000
        ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}K L`
        : `${v} L`
      : v >= 1e5
      ? `₹${(v / 1e5).toFixed(1)}L`
      : `₹${(v / 1000).toFixed(0)}K`;

  const xEvery = n > 14 ? Math.ceil(n / 7) : n > 7 ? 2 : 1;

  const toggleFuel = (k: FuelKey) => {
    setHiddenFuels((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const chartBody =
    !visibleSeries.length || n < 2 ? (
      <div
        className="flex items-center justify-center text-xs text-gray-500 bg-[#F9FAFB] rounded-lg border border-dashed border-gray-200"
        style={{ height }}
      >
        No dispensing recorded for {period.shift} in {getPresetLabel(period).toLowerCase()} yet.
      </div>
    ) : (
      <div className="relative select-none">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            {visibleSeries.map((s) => (
              <linearGradient key={s.key} id={`grad-${s.key}-${compact ? 'c' : 'f'}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity="0.16" />
                <stop offset="100%" stopColor={s.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          <text
            x={L}
            y={11}
            textAnchor="start"
            className="fill-gray-400 text-[10px] font-medium uppercase tracking-wider"
          >
            {metric === 'volume' ? 'Volume (Litres)' : 'Revenue (INR)'}
          </text>

          {[0, 1, 2, 3, 4].map((k) => {
            const val = stepUnit * k;
            const y = Y(val);
            return (
              <g key={k}>
                <line
                  x1={L}
                  x2={W - R}
                  y1={y}
                  y2={y}
                  stroke={k === 0 ? '#D1D5DB' : '#E5E7EB'}
                  strokeDasharray={k === 0 ? undefined : '2 4'}
                />
                <text x={L - 10} y={y + 3.5} textAnchor="end" className="fill-gray-600 text-[10.5px] font-mono">
                  {yLabel(val)}
                </text>
              </g>
            );
          })}

          {visibleSeries[0].dates.map((d, i) =>
            (n - 1 - i) % xEvery === 0 ? (
              <text
                key={i}
                x={X(i)}
                y={H - 8}
                textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
                className="fill-gray-600 text-[10.5px] font-mono"
              >
                {formatXLabel(d)}
              </text>
            ) : null
          )}

          {visibleSeries.map((s, j) => {
            const c = cum[j];
            if (!c) return null;
            if (chartType === 'stacked') {
              const rev = c.lo
                .slice()
                .reverse()
                .map((v, idx) => `L${X(n - 1 - idx)},${Y(v)}`)
                .join('');
              return (
                <g key={s.key}>
                  <path d={`${smoothPath(c.hi)}L${X(n - 1)},${Y(c.lo[n - 1])}${rev}Z`} fill={s.color} opacity="0.82" />
                  <path d={smoothPath(c.hi)} fill="none" stroke="#ffffff" strokeWidth="1.5" />
                </g>
              );
            }
            return (
              <g key={s.key}>
                <path
                  d={`${smoothPath(c.hi)}L${X(n - 1)},${Y(0)}L${X(0)},${Y(0)}Z`}
                  fill={`url(#grad-${s.key}-${compact ? 'c' : 'f'})`}
                />
                <path d={smoothPath(c.hi)} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinecap="round" />
                <circle
                  cx={X(n - 1)}
                  cy={Y(c.hi[n - 1])}
                  r="3.5"
                  fill={s.color}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              </g>
            );
          })}

          {hoverIdx !== null && (
            <g>
              <line
                x1={X(hoverIdx)}
                x2={X(hoverIdx)}
                y1={T}
                y2={H - B}
                stroke="#64748B"
                strokeDasharray="3 3"
                strokeWidth="1.2"
              />
              {visibleSeries.map((s, j) => {
                const c = cum[j];
                if (!c) return null;
                return (
                  <circle
                    key={`h-${s.key}`}
                    cx={X(hoverIdx)}
                    cy={Y(c.hi[hoverIdx])}
                    r="4"
                    fill={s.color}
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                );
              })}
            </g>
          )}

          <rect
            x={L}
            y={T}
            width={W - L - R}
            height={H - T - B}
            fill="transparent"
            className="cursor-crosshair"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              const idx = Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
              setHoverIdx(idx);
            }}
          />
        </svg>

        {hoverIdx !== null && visibleSeries[0] && (
          <div
            className="pointer-events-none absolute top-2 z-20 bg-[#1B1C20] text-white rounded-lg px-3 py-2 text-xs shadow-lg min-w-[180px]"
            style={{
              left: hoverIdx > n * 0.65 ? 'auto' : '64px',
              right: hoverIdx > n * 0.65 ? '16px' : 'auto',
            }}
          >
            <div className="font-medium text-gray-300 mb-1.5 text-[11px]">
              {formatTipDate(visibleSeries[0].dates[hoverIdx])}
            </div>
            {visibleSeries.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-4 py-0.5">
                <span className="inline-flex items-center gap-1.5 text-gray-200">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                  {s.name}
                </span>
                <span className="font-mono tabular-nums font-medium">{fmtTip(s.vals[hoverIdx])}</span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 pt-1.5 mt-1 border-t border-white/15 font-semibold">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                {fmtTip(visibleSeries.reduce((a, s) => a + s.vals[hoverIdx], 0))}
              </span>
            </div>
          </div>
        )}
      </div>
    );

  if (compact) {
    return (
      <div>
        <div className="flex flex-wrap items-center gap-3 mb-2 text-xs">
          {allSeries.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-gray-600">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}{' '}
              <strong className="text-gray-900 tabular-nums">
                {fmtTotal(s.vals.reduce((a, b) => a + b, 0))}
              </strong>
            </span>
          ))}
        </div>
        {chartBody}
      </div>
    );
  }

  return (
    <div
      data-testid="sales-performance-card"
      className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Sales Performance
              </span>
              <span className="inline-flex items-center rounded-md bg-[#F4F5F7] px-2 py-0.5 text-[11px] font-medium text-gray-600 tabular-nums">
                {getPresetLabel(period)} · {period.shift} · {formatRangeText(period.start, period.end)}
              </span>
            </div>
            <h2 className="text-base font-semibold text-gray-900 mt-1">
              {hourly ? 'Hourly' : 'Daily'} {metric === 'sales' ? 'Revenue' : 'Volume'} by Fuel
              {chartType === 'stacked' ? ' (Stacked)' : ''}
            </h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SegmentedTabs
              size="sm"
              value={metric}
              onChange={setMetric}
              options={[
                { value: 'sales', label: '₹ Sales' },
                { value: 'volume', label: 'L Volume' },
              ]}
            />
            <SegmentedTabs
              size="sm"
              value={chartType}
              onChange={setChartType}
              options={[
                { value: 'lines', label: 'Lines' },
                { value: 'stacked', label: 'Stacked' },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-3 mb-3 border-b border-gray-100">
          {(() => {
            const grandTotal = allSeries.reduce(
              (acc, s) => acc + s.vals.reduce((a, b) => a + b, 0),
              0
            );
            return allSeries.map((s) => {
              const off = !!hiddenFuels[s.key];
              const sum = s.vals.reduce((a, b) => a + b, 0);
              const share = grandTotal > 0 ? Math.round((sum / grandTotal) * 100) : 0;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleFuel(s.key)}
                  aria-pressed={!off}
                  title={off ? `Show ${s.name}` : `Hide ${s.name}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-all cursor-pointer ${
                    off
                      ? 'border-gray-200 bg-gray-50 text-gray-400 line-through opacity-60'
                      : 'border-gray-200 bg-[#F9FAFB] text-gray-700 hover:bg-white hover:border-gray-300'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                  <span className="font-medium">{s.name}</span>
                  <strong className="font-mono tabular-nums text-gray-900">{fmtTotal(sum)}</strong>
                  <span className="text-[11px] font-mono tabular-nums text-gray-400">{share}%</span>
                </button>
              );
            });
          })()}
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center min-h-[240px]">{chartBody}</div>

      <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400">
        <span>Filtered by top-bar date range &amp; shift</span>
        <span>Click any fuel in legend to toggle series</span>
      </div>
    </div>
  );
}
