import React, { useId, useMemo, useState } from 'react';
import { ArrowUpRight, Clock, Cpu, Droplets, Scale, Thermometer, Truck } from 'lucide-react';
import {
  FUELS,
  formatNum,
  getTankAtgReading,
  getTankPct,
  getTankStatus,
} from '../../data/fuelmasterEngine';
import type {
  DeviceRecord,
  FuelKey,
  StationBase,
  TankRecord,
  ThresholdSettings,
} from '../../types/fuelmaster';
import { Button, Modal, StatusBadge } from '../ui/Primitives';

const TANK_WAVE_THEME: Record<
  FuelKey,
  { ring: string; fill: string; backWave: string; softBg: string; label: string }
> = {
  petrol: {
    ring: '#16A34A',
    fill: '#16A34A',
    backWave: '#4ADE80',
    softBg: '#F0FDF4',
    label: 'PETROL',
  },
  diesel: {
    ring: '#2563EB',
    fill: '#2563EB',
    backWave: '#60A5FA',
    softBg: '#EFF6FF',
    label: 'DIESEL',
  },
  lpg: {
    ring: '#D97706',
    fill: '#D97706',
    backWave: '#FBBF24',
    softBg: '#FFFBEB',
    label: 'ALPG',
  },
};

export function CircularTankGauge({
  tank,
  thresholds,
  size = 136,
  showBadge = true,
}: {
  tank: TankRecord;
  thresholds: ThresholdSettings;
  size?: number;
  showBadge?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const pct = Math.max(0, Math.min(100, getTankPct(tank)));
  const st = getTankStatus(pct, thresholds);
  const theme = TANK_WAVE_THEME[tank.f];

  // SVG coordinate system is 140x140; inner liquid circle radius=60 centered at (70,70) -> y spans 10..130
  const liquidTopY = 130 - (pct / 100) * 120;
  const amp = pct <= 3 || pct >= 98 ? 0 : 4.5;

  const frontWavePath = `M 0 ${liquidTopY} Q 35 ${liquidTopY - amp}, 70 ${liquidTopY} T 140 ${liquidTopY} L 140 140 L 0 140 Z`;
  const backWavePath = `M 0 ${liquidTopY + 1} Q 35 ${liquidTopY + amp + 1}, 70 ${liquidTopY + 1} T 140 ${liquidTopY + 1} L 140 140 L 0 140 Z`;

  const ringColor = st.severity === 'bad' ? '#DC2626' : theme.ring;
  const fillColor = st.severity === 'bad' ? '#DC2626' : theme.fill;
  const backWaveColor = st.severity === 'bad' ? '#F87171' : theme.backWave;

  const circleClipId = `tank-circle-${uid}`;
  const liquidClipId = `tank-liquid-${uid}`;

  const renderLabelGroup = (textColor: string, subColor: string) => (
    <g textAnchor="middle" style={{ pointerEvents: 'none' }}>
      <text
        x="70"
        y="61"
        fill={textColor}
        fontSize="26"
        fontWeight="700"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
      >
        {pct}
        <tspan fontSize="14" fontWeight="600" dx="1">
          %
        </tspan>
      </text>
      <text
        x="70"
        y="80"
        fill={textColor}
        fontSize="10.5"
        fontWeight="700"
        letterSpacing="0.08em"
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
      >
        {theme.label} · {tank.id}
      </text>
      <text
        x="70"
        y="96"
        fill={subColor}
        fontSize="9.5"
        fontWeight="600"
        fontFamily="'JetBrains Mono', monospace"
      >
        {formatNum(tank.s)} / {formatNum(tank.c)}
      </text>
    </g>
  );

  return (
    <div
      className="flex flex-col items-center group"
      title={`${FUELS[tank.f].name} ${tank.id}: ${formatNum(tank.s)} L / ${formatNum(tank.c)} L (${pct}% · ${st.label})`}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          viewBox="0 0 140 140"
          width={size}
          height={size}
          className="overflow-visible select-none"
          role="img"
          aria-label={`${FUELS[tank.f].name} tank ${tank.id} at ${pct}% (${formatNum(tank.s)} of ${formatNum(tank.c)} litres)`}
        >
          <defs>
            <clipPath id={circleClipId}>
              <circle cx="70" cy="70" r="60" />
            </clipPath>
            <clipPath id={liquidClipId}>
              <path d={frontWavePath} />
            </clipPath>
          </defs>

          {/* Outer colored ring */}
          <circle cx="70" cy="70" r="66" fill="#FFFFFF" stroke={ringColor} strokeWidth="3.5" />

          {/* Clipped interior */}
          <g clipPath={`url(#${circleClipId})`}>
            <rect x="0" y="0" width="140" height="140" fill="#FFFFFF" />
            {/* Soft back wave */}
            <path d={backWavePath} fill={backWaveColor} opacity="0.32" />
            {/* Dark text on dry white upper area */}
            {renderLabelGroup('#111827', '#4B5563')}
            {/* Solid liquid front wave */}
            <path d={frontWavePath} fill={fillColor} />
            {/* Crisp white text clipped inside liquid area for high contrast across the waterline */}
            <g clipPath={`url(#${liquidClipId})`}>
              {renderLabelGroup('#FFFFFF', 'rgba(255,255,255,0.92)')}
            </g>
          </g>
        </svg>
      </div>

      {showBadge && st.severity !== 'ok' && (
        <span
          className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            st.severity === 'bad'
              ? 'bg-red-50 text-red-700 border border-red-200'
              : 'bg-amber-50 text-amber-700 border border-amber-200'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              st.severity === 'bad' ? 'bg-red-500' : 'bg-amber-500'
            }`}
          />
          {st.label}
        </span>
      )}
    </div>
  );
}

export function StockDataPanel({
  station,
  thresholds,
}: {
  station: StationBase;
  thresholds: ThresholdSettings;
}) {
  return (
    <div
      data-testid="stock-data-panel"
      className="bg-white border border-gray-200/90 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900 tracking-tight">Stock Data</h3>
        <span className="text-[11px] font-mono text-gray-400">ATG Live</span>
      </div>
      <div className="p-4 flex flex-row lg:flex-col items-center justify-around lg:justify-start gap-5 overflow-x-auto">
        {station.tanks.map((t) => (
          <CircularTankGauge key={t.id} tank={t} thresholds={thresholds} size={132} />
        ))}
      </div>
    </div>
  );
}

interface TankInventoryCardProps {
  station: StationBase;
  thresholds: ThresholdSettings;
  siteDevices?: DeviceRecord[];
  compact?: boolean;
  onOpenDecantation?: () => void;
  onOpenReconciliation?: (fuel: FuelKey) => void;
  onOpenAtgDevices?: () => void;
}

export function TankInventoryCard({
  station,
  thresholds,
  siteDevices,
  compact = false,
  onOpenDecantation,
  onOpenReconciliation,
  onOpenAtgDevices,
}: TankInventoryCardProps) {
  const [selectedTankId, setSelectedTankId] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...station.tanks].sort((a, b) => getTankPct(a) - getTankPct(b)),
    [station.tanks]
  );

  const atgMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof getTankAtgReading>> = {};
    station.tanks.forEach((t) => {
      map[t.id] = getTankAtgReading(station.code, t.id, siteDevices);
    });
    return map;
  }, [station.code, station.tanks, siteDevices]);

  const selectedTank = useMemo(
    () => (selectedTankId ? station.tanks.find((t) => t.id === selectedTankId) ?? null : null),
    [selectedTankId, station.tanks]
  );

  const criticalCount = sorted.filter((t) => getTankPct(t) < thresholds.critical).length;
  const reorderCount = sorted.filter((t) => {
    const p = getTankPct(t);
    return p >= thresholds.critical && p < thresholds.reorder;
  }).length;
  const healthyCount = sorted.length - criticalCount - reorderCount;

  if (compact) {
    return (
      <div>
        <div className="flex items-center justify-between mb-3 text-xs">
          <span className="font-semibold text-gray-500 uppercase tracking-wider text-[11px]">
            Tank Inventory · Live ATG
          </span>
          {(criticalCount > 0 || reorderCount > 0) && (
            <span className={criticalCount > 0 ? 'text-red-600 font-medium' : 'text-amber-700 font-medium'}>
              {criticalCount + reorderCount} low stock
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-around gap-3">
          {sorted.map((t) => (
            <CircularTankGauge key={t.id} tank={t} thresholds={thresholds} size={104} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="tank-inventory-card"
      className="bg-white border border-gray-200/90 rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] flex flex-col justify-between h-full"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2 mb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Tank Inventory
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF3] text-[#027A48] px-2 py-0.5 text-[11px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-[#12B76A]" />
                Live ATG
              </span>
            </div>
            <h2 className="text-base font-semibold text-gray-900 mt-1 flex flex-wrap items-center gap-1.5">
              <span>{station.tanks.length} Underground Tanks</span>
              <span className="text-xs font-normal text-gray-300">·</span>
              <span className="text-xs font-medium text-emerald-700">{healthyCount} Healthy</span>
              {reorderCount > 0 && (
                <>
                  <span className="text-xs text-gray-300">·</span>
                  <span className="text-xs font-semibold text-amber-700">{reorderCount} Reorder</span>
                </>
              )}
              {criticalCount > 0 && (
                <>
                  <span className="text-xs text-gray-300">·</span>
                  <span className="text-xs font-semibold text-red-600">{criticalCount} Critical</span>
                </>
              )}
            </h2>
          </div>
          <span className="text-[11px] text-gray-400 whitespace-nowrap">Independent of date filter</span>
        </div>

        {/* Low-stock tanks sorted first — clickable to open Tank Detail Modal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
          {sorted.map((t) => {
            const pct = getTankPct(t);
            const st = getTankStatus(pct, thresholds);
            const atg = atgMap[t.id];
            const isCrit = st.severity === 'bad';
            const isReorder = st.severity === 'warn';
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`tank-card-${t.id}`}
                onClick={() => setSelectedTankId(t.id)}
                className={`group rounded-xl border px-3 py-3 flex flex-col items-center text-center gap-2 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6246EA] ${
                  isCrit
                    ? 'bg-red-50/45 border-red-200/90 hover:border-red-300 hover:shadow-xs'
                    : isReorder
                    ? 'bg-amber-50/45 border-amber-200/90 hover:border-amber-300 hover:shadow-xs'
                    : 'bg-[#F9FAFB]/70 border-gray-200/80 hover:border-gray-300 hover:bg-white hover:shadow-xs'
                }`}
              >
                <CircularTankGauge tank={t} thresholds={thresholds} size={92} showBadge={false} />
                <div className="w-full space-y-0.5">
                  <div className="text-xs font-semibold text-gray-900 flex items-center justify-center gap-1 whitespace-nowrap">
                    <span>
                      Tank {t.id} · {FUELS[t.f].name}
                    </span>
                    <ArrowUpRight className="h-3 w-3 text-gray-400 group-hover:text-[#6246EA] transition-colors shrink-0" />
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-gray-600 whitespace-nowrap">
                    <strong className="text-gray-900">{formatNum(t.s)}</strong> / {formatNum(t.c)} L
                  </div>
                  <div
                    className={`text-[11px] font-semibold ${
                      isCrit ? 'text-red-700' : isReorder ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {isCrit ? `Critical (${pct}%)` : isReorder ? `Reorder Soon (${pct}%)` : `Healthy (${pct}%)`}
                  </div>
                  <div className="pt-1 mt-1 border-t border-gray-200/60 flex items-center justify-center gap-1 text-[10.5px] text-gray-500">
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        atg.online ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                    />
                    <span className="truncate">ATG: {atg.lastReading}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" /> ≥{thresholds.reorder}%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> &lt;{thresholds.reorder}%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500" /> &lt;{thresholds.critical}%
          </span>
        </div>
        <span className="text-gray-400">Click any tank for details</span>
      </div>

      {/* Tank Detail Modal */}
      {selectedTank && (() => {
        const pct = getTankPct(selectedTank);
        const st = getTankStatus(pct, thresholds);
        const atg = atgMap[selectedTank.id];
        const ullage = Math.max(0, selectedTank.c - selectedTank.s);
        const reorderLitres = Math.round((thresholds.reorder / 100) * selectedTank.c);
        const criticalLitres = Math.round((thresholds.critical / 100) * selectedTank.c);
        return (
          <Modal
            open={Boolean(selectedTank)}
            onClose={() => setSelectedTankId(null)}
            subtitle={`${station.code} · ${station.name} · Live ATG Telemetry`}
            title={`Tank ${selectedTank.id} · ${FUELS[selectedTank.f].name}`}
            headerRight={
              <StatusBadge
                tone={st.severity === 'bad' ? 'danger' : st.severity === 'warn' ? 'warning' : 'success'}
              >
                {st.label} ({pct}%)
              </StatusBadge>
            }
            maxWidth="max-w-lg"
            footer={
              <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                <div className="flex items-center gap-2 flex-wrap">
                  {onOpenDecantation && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setSelectedTankId(null);
                        onOpenDecantation();
                      }}
                    >
                      <Truck className="h-3.5 w-3.5" />
                      Decantation
                    </Button>
                  )}
                  {onOpenReconciliation && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const fuel = selectedTank.f;
                        setSelectedTankId(null);
                        onOpenReconciliation(fuel);
                      }}
                    >
                      <Scale className="h-3.5 w-3.5" />
                      Reconciliation
                    </Button>
                  )}
                  {onOpenAtgDevices && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSelectedTankId(null);
                        onOpenAtgDevices();
                      }}
                    >
                      <Cpu className="h-3.5 w-3.5" />
                      ATG Probe
                    </Button>
                  )}
                </div>
                <Button size="sm" variant="secondary" onClick={() => setSelectedTankId(null)}>
                  Close
                </Button>
              </div>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-[#F9FAFB] border border-gray-200/80">
                <CircularTankGauge tank={selectedTank} thresholds={thresholds} size={126} showBadge={false} />
                <div className="flex-1 w-full grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-[11px] text-gray-500">Current Stock</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-gray-900 mt-0.5">
                      {formatNum(selectedTank.s)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-gray-500">Tank Capacity</div>
                    <div className="text-base font-semibold font-mono tabular-nums text-gray-900 mt-0.5">
                      {formatNum(selectedTank.c)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-gray-500">Available Ullage</div>
                    <div className="text-sm font-semibold font-mono tabular-nums text-gray-800 mt-0.5">
                      {formatNum(ullage)} L
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-gray-500">Last ATG Reading</div>
                    <div className="text-sm font-medium text-gray-900 mt-0.5 inline-flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full ${atg.online ? 'bg-emerald-500' : 'bg-red-500'}`}
                      />
                      {atg.lastReading}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg border border-gray-200/80 px-3 py-2.5">
                  <div className="text-[11px] text-gray-500 inline-flex items-center gap-1">
                    <Cpu className="h-3 w-3 text-gray-400" /> ATG Probe
                  </div>
                  <div className="font-mono font-semibold text-gray-900 mt-1">{atg.deviceId}</div>
                  <div className={`text-[11px] mt-0.5 ${atg.online ? 'text-emerald-700' : 'text-red-600'}`}>
                    {atg.online ? `Online · ${atg.uptimePct}%` : 'Offline'}
                  </div>
                </div>
                <div className="rounded-lg border border-gray-200/80 px-3 py-2.5">
                  <div className="text-[11px] text-gray-500 inline-flex items-center gap-1">
                    <Thermometer className="h-3 w-3 text-gray-400" /> Product Temp
                  </div>
                  <div className="font-mono font-semibold text-gray-900 mt-1 tabular-nums">
                    {atg.probeTempC.toFixed(1)} °C
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">Water: {atg.waterMm.toFixed(1)} mm</div>
                </div>
                <div className="rounded-lg border border-gray-200/80 px-3 py-2.5 col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-gray-500 inline-flex items-center gap-1">
                    <Droplets className="h-3 w-3 text-gray-400" /> Thresholds
                  </div>
                  <div className="font-mono text-gray-800 mt-1 tabular-nums">
                    Reorder: {formatNum(reorderLitres)} L
                  </div>
                  <div className="font-mono text-red-700 text-[11px] mt-0.5 tabular-nums">
                    Critical: {formatNum(criticalLitres)} L
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-[#F9FAFB] border border-gray-200/70 px-3 py-2 text-[11px] text-gray-500 flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                <span>
                  Live ATG stock levels are polled continuously from forecourt probes and remain independent of sales date filters.
                </span>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
