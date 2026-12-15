import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Fuel,
  Gauge,
  Lock,
  Play,
  Power,
  Server,
  Square,
  Unlock,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  BASE_STATIONS,
  DEVICE_TYPES,
  FUELS,
  LIVE_SHIFT_INFO,
  buildCsvContent,
  formatHoursAgo,
  formatINR,
  formatNum,
  getDevicesForSite,
  getDispenserGroups,
  getLiveNozzles,
  getLiveSaleReading,
  getNozzleActions,
  getNozzleTotaliser,
  getPumpTestStatus,
  getSideState,
  hashStr,
  type NozzleActionMeta,
} from '../data/fuelmasterEngine';
import type { DeviceRecord, DeviceType, FuelKey, LiveNozzleRow, NozzleStatus } from '../types/fuelmaster';
import {
  BulkActionBar,
  Button,
  FuelDot,
  KpiCard,
  Modal,
  PageHeader,
  SegmentedTabs,
  StatusBadge,
  type BadgeTone,
} from '../components/ui/Primitives';
import { CellText, DataTable } from '../components/ui/DataTable';
import { StockDataPanel } from '../components/charts/TankInventoryCard';

export function nozzleStatusTone(st: NozzleStatus): BadgeTone {
  switch (st) {
    case 'Dispensing':
      return 'success';
    case 'Waiting':
      return 'warning';
    case 'Idle':
      return 'neutral';
    case 'Locked':
      return 'purple';
    case 'Offline':
      return 'danger';
    case 'Unassigned':
      return 'info';
  }
}

export function NozzleControlModal({
  nozzle,
  onClose,
}: {
  nozzle: LiveNozzleRow | null;
  onClose: () => void;
}) {
  const { setNozzleStatus, showToast, thresholds } = useApp();
  const [confirmAction, setConfirmAction] = useState<NozzleActionMeta | null>(null);

  if (!nozzle) return null;

  const actions = getNozzleActions(nozzle);
  const liveSale = getLiveSaleReading(nozzle);
  const totaliser = getNozzleTotaliser(nozzle);
  const ptStatus = getPumpTestStatus(nozzle.pt, thresholds);
  const station = BASE_STATIONS[nozzle.site];
  const price = station.prices[nozzle.f];

  const handleConfirm = () => {
    if (!confirmAction) return;
    setNozzleStatus(nozzle.site, nozzle.du, nozzle.n, confirmAction.nextStatus);
    showToast(`${nozzle.du} · ${nozzle.n} ${confirmAction.doneVerb} (${confirmAction.nextStatus})`);
    setConfirmAction(null);
    onClose();
  };

  return (
    <Modal
      open={Boolean(nozzle)}
      onClose={() => {
        setConfirmAction(null);
        onClose();
      }}
      subtitle={`${nozzle.site} · ${station.name}`}
      title={`${nozzle.du} · Nozzle ${nozzle.n}`}
      headerRight={<StatusBadge tone={nozzleStatusTone(nozzle.st)}>{nozzle.st}</StatusBadge>}
      maxWidth="max-w-lg"
      footer={
        confirmAction ? (
          <>
            <Button variant="secondary" onClick={() => setConfirmAction(null)}>
              Cancel
            </Button>
            <Button
              variant={confirmAction.danger ? 'danger' : 'primary'}
              onClick={handleConfirm}
              data-testid="confirm-nozzle-action"
            >
              Confirm {confirmAction.label}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
            <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">Product</div>
            <div className="mt-1">
              <FuelDot fuel={nozzle.f} suffix={`₹${price.toFixed(2)}/L`} />
            </div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
            <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">Attendant</div>
            <div className="text-sm font-medium text-gray-900 mt-1 truncate">
              {nozzle.who || <span className="text-gray-400">Unassigned</span>}
            </div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
            <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">Totaliser</div>
            <div className="text-sm font-semibold font-mono text-gray-900 mt-1 tabular-nums">
              {formatNum(totaliser)} L
            </div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
            <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">Shift Volume</div>
            <div className="text-sm font-semibold text-gray-900 mt-1 tabular-nums">
              {formatNum(nozzle.vol, 1)} L
            </div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
            <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">Shift Revenue</div>
            <div className="text-sm font-semibold text-gray-900 mt-1 tabular-nums">
              {formatINR(nozzle.rev)}
            </div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
            <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium">Last 5L Pump Test</div>
            <div className="text-xs font-medium mt-1 flex items-center gap-1.5">
              <StatusBadge tone={ptStatus === 'ok' ? 'success' : ptStatus === 'soon' ? 'warning' : 'danger'}>
                {nozzle.pt.toFixed(1)}h ago
              </StatusBadge>
            </div>
            <div className="text-[11px] text-gray-500 mt-0.5">{formatHoursAgo(nozzle.pt)}</div>
          </div>
        </div>

        {liveSale && (
          <div className="rounded-xl bg-[#111827] text-white p-3.5 flex items-center justify-between gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-emerald-400 font-semibold">
                Live Sale in Progress
              </div>
              <div className="text-xs text-gray-400 mt-0.5">
                {nozzle.du} · Nozzle {nozzle.n} · {FUELS[nozzle.f].name}
              </div>
            </div>
            <div className="flex items-center gap-5 font-mono tabular-nums">
              <div className="text-right">
                <div className="text-[10px] text-gray-400 uppercase">Amount</div>
                <div className="text-lg font-semibold text-emerald-400">₹{liveSale.amount.toFixed(2)}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-gray-400 uppercase">Litres</div>
                <div className="text-lg font-semibold text-white">{liveSale.litres.toFixed(2)} L</div>
              </div>
            </div>
          </div>
        )}

        {confirmAction ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-gray-900">Confirm {confirmAction.label}</div>
                <p className="text-xs text-gray-700 mt-1">{confirmAction.confirmText}</p>
              </div>
            </div>
          </div>
        ) : (
          <div>
            <div className="text-xs font-semibold text-gray-700 mb-2">Forecourt Nozzle Controls</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {actions.map((act) => {
                const Icon =
                  act.key === 'auth'
                    ? Play
                    : act.key === 'stop'
                    ? Square
                    : act.key === 'lock'
                    ? Lock
                    : Unlock;
                return (
                  <button
                    key={act.key}
                    type="button"
                    disabled={!act.eligible}
                    title={act.eligible ? act.confirmText : act.reason}
                    onClick={() => setConfirmAction(act)}
                    data-testid={`nozzle-action-${act.key}`}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      act.danger
                        ? 'border-red-200 bg-red-50/60 text-red-700 hover:bg-red-100/70'
                        : 'border-[#6246EA]/30 bg-[#F4F3FF] text-[#5925DC] hover:bg-[#EBE9FE]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {act.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-gray-500 mt-2">
              {nozzle.st === 'Offline'
                ? 'This nozzle is currently offline; remote FCC commands are unavailable.'
                : 'Commands route through FCC-01 and require confirmation before executing on the forecourt.'}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}

const NOZZLE_FUEL_THEME: Record<
  FuelKey,
  {
    color: string;
    dot: string;
    activeBg: string;
    activeBorder: string;
    valueText: string;
  }
> = {
  petrol: {
    color: '#16A34A',
    dot: '#16A34A',
    activeBg: 'bg-[#ECFDF5]',
    activeBorder: 'border-[#A7F3D0]',
    valueText: 'text-[#15803D]',
  },
  diesel: {
    color: '#2563EB',
    dot: '#2563EB',
    activeBg: 'bg-[#EFF6FF]',
    activeBorder: 'border-[#BFDBFE]',
    valueText: 'text-[#1D4ED8]',
  },
  lpg: {
    color: '#D97706',
    dot: '#D97706',
    activeBg: 'bg-[#FFFBEB]',
    activeBorder: 'border-[#FDE68A]',
    valueText: 'text-[#B45309]',
  },
};

function NozzleGunIcon({ color, muted = false }: { color: string; muted?: boolean }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke={muted ? '#9CA3AF' : color}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Sleek fuel dispenser gun */}
      <path d="M14.5 4.5 18 2l1.5 2-3.5 2.5" />
      <path d="M9.5 8.5 14.5 4.5l2 2.5-4.5 3.5" />
      <path d="M9.5 8.5 6.5 11a2 2 0 0 0-.6 2.1l1.2 4.4a1.5 1.5 0 0 0 1.5 1.1h2.2a1.2 1.2 0 0 0 1.1-.8l1.1-3.3" />
      <path d="M10.5 13.5h2.2" />
      <path d="M6.5 18.5c-1.3.4-2.3 1.2-2.5 2.5" />
    </svg>
  );
}

function sideStatusColor(st: NozzleStatus): string {
  switch (st) {
    case 'Dispensing':
      return 'text-[#10B981]';
    case 'Waiting':
      return 'text-[#F59E0B]';
    case 'Offline':
      return 'text-[#F87171]';
    case 'Locked':
      return 'text-[#A78BFA]';
    default:
      return 'text-slate-400';
  }
}

function duDotColor(st: NozzleStatus): string {
  switch (st) {
    case 'Dispensing':
      return 'bg-[#10B981]';
    case 'Waiting':
      return 'bg-[#F59E0B]';
    case 'Offline':
      return 'bg-[#EF4444]';
    case 'Locked':
      return 'bg-[#6246EA]';
    default:
      return 'bg-gray-400';
  }
}

export function DispenserLiveGrid({ siteCode }: { siteCode: string }) {
  const { nozzleOverrides, attendantOverrides, shiftResetSites, thresholds } = useApp();
  const [selectedNozzleKey, setSelectedNozzleKey] = useState<string | null>(null);

  const station = BASE_STATIONS[siteCode];
  const groups = useMemo(
    () => getDispenserGroups(siteCode, nozzleOverrides, attendantOverrides, shiftResetSites[siteCode]),
    [siteCode, nozzleOverrides, attendantOverrides, shiftResetSites]
  );

  const allNozzles = useMemo(() => groups.flatMap((g) => g.rows), [groups]);
  const activeNozzle = useMemo(
    () => (selectedNozzleKey ? allNozzles.find((r) => `${r.du}|${r.n}` === selectedNozzleKey) || null : null),
    [allNozzles, selectedNozzleKey]
  );

  return (
    <>
      <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-start">
        {/* Left Stock Data Panel with Circular Liquid-Wave ATG Tank Gauges */}
        <div className="w-full lg:w-[214px] xl:w-[224px] shrink-0">
          <StockDataPanel station={station} thresholds={thresholds} />
        </div>

        {/* Right Dispenser Cards Grid */}
        <div className="flex-1 min-w-0 grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-4">
          {groups.map((g) => {
            const sideA = g.rows.filter((r) => r.n.endsWith('A') || r.n === '1');
            const sideB = g.rows.filter((r) => r.n.endsWith('B'));
            const sides: Array<{ label: string; rows: LiveNozzleRow[] }> = sideB.length
              ? [
                  { label: 'SIDE A', rows: sideA },
                  { label: 'SIDE B', rows: sideB },
                ]
              : [{ label: 'SIDE A', rows: sideA }];

            const duState = getSideState(g.rows);
            const orderedNozzles = [...sideA, ...sideB];
            const nozzleGridClass =
              orderedNozzles.length >= 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : orderedNozzles.length === 3
                ? 'grid-cols-3'
                : orderedNozzles.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-1';

            return (
              <div
                key={g.du}
                data-testid={`dispenser-card-${g.du}`}
                className="bg-white border border-gray-200/90 rounded-2xl shadow-[0_1px_3px_rgba(16,24,40,0.04)] p-3.5 flex flex-col gap-3"
              >
                {/* Dispenser Header */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${duDotColor(duState)}`} />
                    <span className="text-sm font-bold font-mono text-gray-900 tracking-tight">
                      {g.du}
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-400 tabular-nums">
                    {g.rows.length} nozzle{g.rows.length > 1 ? 's' : ''}
                  </span>
                </div>

                {/* Dark Navy LED Displays (SIDE A | SIDE B) */}
                <div className={`grid gap-2.5 ${sides.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                  {sides.map((side) => {
                    const activeDisp = side.rows.find((r) => r.st === 'Dispensing');
                    const liveSale = activeDisp ? getLiveSaleReading(activeDisp) : null;
                    const sideState = getSideState(side.rows);

                    return (
                      <div
                        key={side.label}
                        className="rounded-xl bg-[#0F172A] px-3 py-2.5 border border-slate-800/90 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                            {side.label}
                          </span>
                          <span
                            className={`text-[10px] font-semibold tracking-wider uppercase ${sideStatusColor(sideState)}`}
                          >
                            {sideState}
                          </span>
                        </div>

                        <div className="space-y-1 font-mono tabular-nums">
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="text-[9.5px] font-sans tracking-wider text-slate-400 uppercase">
                              Sale
                            </span>
                            <span
                              className={`text-sm font-semibold ${
                                liveSale ? 'text-white' : 'text-slate-400'
                              }`}
                            >
                              {liveSale ? `${formatNum(liveSale.amount, 2)} ₹` : '0.00 ₹'}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="text-[9.5px] font-sans tracking-wider text-slate-400 uppercase">
                              Litres
                            </span>
                            <span
                              className={`text-sm font-semibold ${
                                liveSale ? 'text-[#2DD4BF]' : 'text-slate-500'
                              }`}
                            >
                              {liveSale ? `${liveSale.litres.toFixed(2)} L` : '0.00 L'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Compact Vertical Nozzle Tiles */}
                <div className={`grid gap-2 ${nozzleGridClass}`}>
                  {orderedNozzles.map((r) => {
                    const fTheme = NOZZLE_FUEL_THEME[r.f];
                    const liveSale = getLiveSaleReading(r);
                    const isDisp = r.st === 'Dispensing';
                    const isOff = r.st === 'Offline';

                    return (
                      <button
                        key={`${r.du}|${r.n}`}
                        type="button"
                        onClick={() => setSelectedNozzleKey(`${r.du}|${r.n}`)}
                        data-testid={`nozzle-tile-${r.du}-${r.n}`}
                        title={`${r.du} · Nozzle ${r.n} (${FUELS[r.f].name}) · ${r.st}${r.who ? ` · ${r.who}` : ''}`}
                        className={`rounded-xl border px-2.5 py-2.5 flex flex-col items-center justify-between gap-2 text-center transition-all cursor-pointer ${
                          isDisp
                            ? `${fTheme.activeBg} ${fTheme.activeBorder} hover:brightness-[0.98]`
                            : isOff
                            ? 'bg-red-50/50 border-red-200/80 hover:border-red-300'
                            : r.st === 'Waiting'
                            ? 'bg-amber-50/60 border-amber-200/90 hover:border-amber-300'
                            : 'bg-[#F8FAFC] border-gray-200/80 hover:border-[#6246EA]/40 hover:bg-[#F8F7FF]'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between">
                          <span className="text-[11px] font-bold font-mono text-gray-800">
                            {r.n}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: isOff ? '#EF4444' : fTheme.dot }}
                          />
                        </div>

                        <div className="my-0.5">
                          <NozzleGunIcon color={fTheme.color} muted={isOff} />
                        </div>

                        <div className="w-full leading-tight">
                          <div className="text-[11px] font-medium text-gray-700 truncate">
                            {FUELS[r.f].name}
                          </div>
                          {isDisp && liveSale ? (
                            <div className={`text-[11px] font-bold font-mono tabular-nums mt-0.5 ${fTheme.valueText}`}>
                              {liveSale.litres.toFixed(1)} L
                            </div>
                          ) : (
                            <div
                              className={`text-[10px] font-semibold uppercase tracking-wide mt-0.5 ${
                                r.st === 'Waiting'
                                  ? 'text-amber-700'
                                  : r.st === 'Offline'
                                  ? 'text-red-600'
                                  : r.st === 'Locked'
                                  ? 'text-[#6246EA]'
                                  : 'text-gray-400'
                              }`}
                            >
                              {r.st}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <NozzleControlModal nozzle={activeNozzle} onClose={() => setSelectedNozzleKey(null)} />
    </>
  );
}

function DeviceDetailModal({
  device,
  onClose,
}: {
  device: DeviceRecord | null;
  onClose: () => void;
}) {
  const { thresholds } = useApp();
  if (!device) return null;

  const h = hashStr(device.site + device.id);
  const station = BASE_STATIONS[device.site];

  // UPS metrics
  const upsOnBattery = device.note === 'On battery';
  const upsLoad = 42 + (h % 45);
  const upsTemp = 29 + (h % 13);
  const upsBattery = upsOnBattery ? 62 : 98;
  const upsInputV = upsOnBattery ? 0 : 228 + (h % 8);
  const upsOutputV = 230 + (h % 3);
  const upsRuntime = upsOnBattery ? 34 : 95;

  // DG metrics
  const dgRunning = device.note === 'Running';
  const dgFuel = 18 + (h % 70);
  const dgPhases = [
    { label: 'Phase R', v: dgRunning ? 231 : 0, a: dgRunning ? 24.4 : 0 },
    { label: 'Phase Y', v: dgRunning ? 229 : 0, a: dgRunning ? 23.1 : 0 },
    { label: 'Phase B', v: dgRunning ? 232 : 0, a: dgRunning ? 25.0 : 0 },
  ];
  const dgPf = dgRunning ? '0.94' : '—';
  const dgHours = 412 + (h % 350);

  return (
    <Modal
      open={Boolean(device)}
      onClose={onClose}
      subtitle={`${device.site} · ${station.name}`}
      title={`${device.id} · ${DEVICE_TYPES[device.t]}`}
      headerRight={
        <StatusBadge tone={device.on ? 'success' : 'danger'}>
          {device.on ? 'Online' : 'Offline'}
        </StatusBadge>
      }
      maxWidth="max-w-xl"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
            <div className="text-[11px] text-gray-500">IP Address</div>
            <div className="font-mono font-semibold text-gray-900 mt-0.5">{device.ip}</div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
            <div className="text-[11px] text-gray-500">Last Seen</div>
            <div className="font-medium text-gray-900 mt-0.5">{device.last}</div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
            <div className="text-[11px] text-gray-500">30d Uptime</div>
            <div className="font-semibold text-gray-900 mt-0.5 tabular-nums">{device.up}%</div>
          </div>
          <div className="bg-[#F8F9FA] rounded-lg p-2.5 border border-gray-100">
            <div className="text-[11px] text-gray-500">Status Note</div>
            <div className="font-medium text-gray-900 mt-0.5 truncate">{device.note || 'Nominal'}</div>
          </div>
        </div>

        {device.t === 'ups' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#6246EA]" /> UPS Telemetry (6 Gauges)
              </span>
              <StatusBadge tone={upsOnBattery ? 'warning' : 'success'}>
                {upsOnBattery ? 'Running on Battery' : 'Mains Power Normal'}
              </StatusBadge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[
                { label: 'Load', val: `${upsLoad}%`, warn: upsLoad > thresholds.upsLoadAlarm, sub: `Alarm > ${thresholds.upsLoadAlarm}%` },
                { label: 'Battery Charge', val: `${upsBattery}%`, warn: upsBattery < 30, sub: `${upsRuntime} min est.` },
                { label: 'Temperature', val: `${upsTemp} °C`, warn: upsTemp > thresholds.upsTempAlarm, sub: `Alarm > ${thresholds.upsTempAlarm} °C` },
                { label: 'Input Voltage', val: `${upsInputV} V`, warn: upsOnBattery, sub: 'Nominal 230 V' },
                { label: 'Output Voltage', val: `${upsOutputV} V`, warn: false, sub: '50.0 Hz regulated' },
                { label: 'Backup Runtime', val: `${upsRuntime} min`, warn: upsRuntime < 20, sub: 'At current load' },
              ].map((g) => (
                <div
                  key={g.label}
                  className={`rounded-lg p-3 border ${
                    g.warn ? 'bg-red-50/60 border-red-200' : 'bg-[#F8F9FA] border-gray-100'
                  }`}
                >
                  <div className="text-[11px] text-gray-500">{g.label}</div>
                  <div className={`text-lg font-semibold tabular-nums mt-0.5 ${g.warn ? 'text-red-700' : 'text-gray-900'}`}>
                    {g.val}
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">{g.sub}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {device.t === 'dg' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                <Power className="h-3.5 w-3.5 text-[#6246EA]" /> Diesel Generator Telemetry
              </span>
              <StatusBadge tone={dgRunning ? 'success' : 'neutral'}>
                {dgRunning ? 'Running · On Load' : 'Standby / Idle'}
              </StatusBadge>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {dgPhases.map((p) => (
                <div key={p.label} className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                  <div className="text-[11px] text-gray-500">{p.label}</div>
                  <div className="text-base font-semibold text-gray-900 tabular-nums mt-0.5">{p.v} V</div>
                  <div className="text-xs text-gray-500 tabular-nums">{p.a} A</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className={`rounded-lg p-3 border ${dgFuel < thresholds.dgFuelLow ? 'bg-red-50/60 border-red-200' : 'bg-[#F8F9FA] border-gray-100'}`}>
                <div className="text-[11px] text-gray-500">DG Fuel Level</div>
                <div className={`text-lg font-semibold tabular-nums mt-0.5 ${dgFuel < thresholds.dgFuelLow ? 'text-red-700' : 'text-gray-900'}`}>
                  {dgFuel}%
                </div>
                <div className="h-1.5 rounded-full bg-gray-200 mt-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${dgFuel < thresholds.dgFuelLow ? 'bg-red-500' : 'bg-[#0EA5E9]'}`}
                    style={{ width: `${dgFuel}%` }}
                  />
                </div>
                <div className="text-[11px] text-gray-500 mt-1">Alert below {thresholds.dgFuelLow}%</div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                <div className="text-[11px] text-gray-500">Power Factor</div>
                <div className="text-lg font-semibold text-gray-900 tabular-nums mt-0.5">{dgPf}</div>
                <div className="text-[11px] text-gray-500 mt-1">3-phase balanced</div>
              </div>
              <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
                <div className="text-[11px] text-gray-500">Engine Run Hours</div>
                <div className="text-lg font-semibold text-gray-900 tabular-nums mt-0.5">{dgHours} h</div>
                <div className="text-[11px] text-gray-500 mt-1">Service at 500 h</div>
              </div>
            </div>
          </div>
        )}

        {device.t === 'ad' && (
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
              <div className="text-[11px] text-gray-500">Active Playlist</div>
              <div className="text-sm font-semibold text-gray-900 mt-0.5">Q4 Forecourt Promo</div>
            </div>
            <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
              <div className="text-[11px] text-gray-500">Brightness</div>
              <div className="text-sm font-semibold text-gray-900 mt-0.5 tabular-nums">85% (Auto)</div>
            </div>
            <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
              <div className="text-[11px] text-gray-500">Plays Today</div>
              <div className="text-sm font-semibold text-gray-900 mt-0.5 tabular-nums">{210 + (h % 90)}</div>
            </div>
          </div>
        )}

        {device.t === 'pay' && (
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
              <div className="text-[11px] text-gray-500">Terminal Type</div>
              <div className="text-sm font-semibold text-gray-900 mt-0.5">{device.note}</div>
            </div>
            <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
              <div className="text-[11px] text-gray-500">Settlement Batch</div>
              <div className="text-sm font-semibold text-gray-900 mt-0.5 font-mono">B-{420 + (h % 80)}</div>
            </div>
            <div className="bg-[#F8F9FA] rounded-lg p-3 border border-gray-100">
              <div className="text-[11px] text-gray-500">Today Txns</div>
              <div className="text-sm font-semibold text-gray-900 mt-0.5 tabular-nums">{48 + (h % 65)}</div>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-gray-200 p-3 text-xs text-gray-600 flex flex-wrap items-center justify-between gap-2">
          <span>
            Last disconnect: <strong className="text-gray-900">{device.lost}</strong>
          </span>
          <span>
            Last outage duration: <strong className="text-gray-900 font-mono">{device.down}</strong>
          </span>
        </div>
      </div>
    </Modal>
  );
}

export function DispensersDevicesPage() {
  const {
    dispTab,
    setDispTab,
    selectedBranches,
    nozzleOverrides,
    attendantOverrides,
    shiftResetSites,
    thresholds,
    showToast,
    deviceTypeFilter,
    setDeviceTypeFilter,
    deviceStateFilter,
    setDeviceStateFilter,
  } = useApp();

  const [activeSite, setActiveSite] = useState<string>(selectedBranches[0] || 'STN-001');
  const effectiveSite = selectedBranches.includes(activeSite) ? activeSite : selectedBranches[0] || 'STN-001';

  // Details tab state
  const [nozzleQuery, setNozzleQuery] = useState('');
  const [nozzleStatusFilter, setNozzleStatusFilter] = useState<string>('All');
  const [controlNozzleKey, setControlNozzleKey] = useState<string | null>(null);

  // Devices tab state
  const [deviceQuery, setDeviceQuery] = useState('');
  const [devicePage, setDevicePage] = useState(1);
  const [selectedDeviceKeys, setSelectedDeviceKeys] = useState<string[]>([]);
  const [inspectDevice, setInspectDevice] = useState<DeviceRecord | null>(null);

  const siteNozzles = useMemo(
    () => getLiveNozzles(effectiveSite, nozzleOverrides, attendantOverrides, shiftResetSites[effectiveSite]),
    [effectiveSite, nozzleOverrides, attendantOverrides, shiftResetSites]
  );

  const controlNozzle = useMemo(
    () => (controlNozzleKey ? siteNozzles.find((r) => `${r.du}|${r.n}` === controlNozzleKey) || null : null),
    [siteNozzles, controlNozzleKey]
  );

  const filteredNozzles = useMemo(() => {
    const q = nozzleQuery.trim().toLowerCase();
    return siteNozzles.filter((r) => {
      if (nozzleStatusFilter !== 'All' && r.st !== nozzleStatusFilter) return false;
      if (q && !`${r.du} ${r.n} ${FUELS[r.f].name} ${r.who || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [siteNozzles, nozzleQuery, nozzleStatusFilter]);

  const allDevices = useMemo(
    () => selectedBranches.flatMap((c) => getDevicesForSite(c)),
    [selectedBranches]
  );

  const filteredDevices = useMemo(() => {
    const q = deviceQuery.trim().toLowerCase();
    return allDevices.filter((d) => {
      if (deviceTypeFilter !== 'all' && d.t !== deviceTypeFilter) return false;
      if (deviceStateFilter === 'online' && !d.on) return false;
      if (deviceStateFilter === 'offline' && d.on) return false;
      if (q && !`${d.site} ${d.id} ${DEVICE_TYPES[d.t]} ${d.ip} ${d.note}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allDevices, deviceQuery, deviceTypeFilter, deviceStateFilter]);

  const perPage = 12;

  const onlineDevices = allDevices.filter((d) => d.on).length;
  const offlineDevices = allDevices.length - onlineDevices;
  const avgUptime = allDevices.length
    ? (allDevices.reduce((a, d) => a + d.up, 0) / allDevices.length).toFixed(2)
    : '100.00';

  const dispensingCount = siteNozzles.filter((r) => r.st === 'Dispensing').length;
  const waitingCount = siteNozzles.filter((r) => r.st === 'Waiting').length;
  const offlineNozzleCount = siteNozzles.filter((r) => r.st === 'Offline').length;

  const exportDevicesCsv = (rows: DeviceRecord[]) => {
    const csv = buildCsvContent(
      ['Site', 'Device ID', 'Type', 'IP', 'Status', 'Last Seen', 'Uptime %', 'Note'],
      rows.map((d) => [d.site, d.id, DEVICE_TYPES[d.t], d.ip, d.on ? 'Online' : 'Offline', d.last, d.up, d.note])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fuelmaster-devices-${rows.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} devices to CSV`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dispensers & Devices"
        description={`Live forecourt dispensers, nozzle remote controls, and site hardware telemetry · ${LIVE_SHIFT_INFO.shift} shift (${LIVE_SHIFT_INFO.now})`}
        actions={
          <SegmentedTabs
            value={dispTab}
            onChange={(v) => setDispTab(v)}
            options={[
              { value: 'overview', label: 'Dispenser Overview' },
              { value: 'details', label: 'Nozzle Details', count: siteNozzles.length },
              { value: 'devices', label: 'Device Management', count: allDevices.length },
            ]}
          />
        }
      />

      {dispTab !== 'devices' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiCard
              label="Total Nozzles"
              icon={<Fuel className="h-3.5 w-3.5" />}
              value={siteNozzles.length}
              footerLeft={`${BASE_STATIONS[effectiveSite].du[0]} dispensers · ${effectiveSite}`}
              footerRight="Live FCC"
            />
            <KpiCard
              label="Dispensing Now"
              icon={<Play className="h-3.5 w-3.5" />}
              value={dispensingCount}
              footerLeft={<span className="text-emerald-700 font-medium">{waitingCount} waiting approval</span>}
              footerRight="Active"
            />
            <KpiCard
              label="Offline Nozzles"
              icon={<WifiOff className="h-3.5 w-3.5" />}
              value={offlineNozzleCount}
              footerLeft={
                offlineNozzleCount > 0 ? (
                  <span className="text-red-600 font-medium">Needs maintenance</span>
                ) : (
                  <span className="text-emerald-700 font-medium">All online</span>
                )
              }
              footerRight="Health"
            />
            <KpiCard
              label="Shift Dispenser Volume"
              icon={<Gauge className="h-3.5 w-3.5" />}
              value={`${formatNum(siteNozzles.reduce((a, r) => a + r.vol, 0), 1)} L`}
              footerLeft={formatINR(siteNozzles.reduce((a, r) => a + r.rev, 0))}
              footerRight={LIVE_SHIFT_INFO.elapsed}
            />
          </div>

          {dispTab === 'overview' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                <span>
                  Click any nozzle tile to inspect totaliser readings or execute remote FCC controls (Authorise, Stop, Lock, Unlock).
                </span>
                {selectedBranches.length > 1 ? (
                  <select
                    aria-label="Select branch"
                    value={effectiveSite}
                    onChange={(e) => setActiveSite(e.target.value)}
                    className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#6246EA]"
                  >
                    {selectedBranches.map((code) => (
                      <option key={code} value={code}>
                        {code} · {BASE_STATIONS[code].name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-mono text-gray-700">
                    {effectiveSite} · {BASE_STATIONS[effectiveSite].name}
                  </span>
                )}
              </div>
              <DispenserLiveGrid siteCode={effectiveSite} />
            </div>
          ) : (
            <DataTable
              tableTestId="nozzle-details-table"
              data={filteredNozzles}
              getRowKey={(r) => `${r.du}|${r.n}`}
              search={{
                value: nozzleQuery,
                onChange: setNozzleQuery,
                placeholder: 'Search dispenser, nozzle, attendant...',
              }}
              toolbarRight={
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['All', 'Dispensing', 'Waiting', 'Idle', 'Locked', 'Offline', 'Unassigned'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNozzleStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        nozzleStatusFilter === st
                          ? 'bg-[#6246EA] text-white'
                          : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              }
              empty={{
                title: 'No nozzles match your filter',
                description: 'Clear the search or status filter to view all nozzles on this forecourt.',
                action: (
                  <Button
                    size="sm"
                    onClick={() => {
                      setNozzleQuery('');
                      setNozzleStatusFilter('All');
                    }}
                  >
                    Reset filters
                  </Button>
                ),
              }}
              columns={[
                {
                  key: 'dispenserNozzle',
                  header: 'Dispenser · Nozzle',
                  minWidth: 160,
                  nowrap: true,
                  sortable: true,
                  sortValue: (r) => `${r.du}-${r.n}`,
                  render: (r) => (
                    <span className="font-mono font-semibold text-gray-900">
                      {r.du} · {r.n}
                    </span>
                  ),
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
                  key: 'attendant',
                  header: 'Attendant',
                  minWidth: 145,
                  sortable: true,
                  sortValue: (r) => r.who || 'zzz',
                  render: (r) =>
                    r.who ? (
                      <CellText text={r.who} maxWidthClass="max-w-[155px]" className="text-gray-700" />
                    ) : (
                      <span className="text-gray-400">Unassigned</span>
                    ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  preset: 'status',
                  minWidth: 115,
                  sortable: true,
                  sortValue: (r) => r.st,
                  render: (r) => <StatusBadge tone={nozzleStatusTone(r.st)}>{r.st}</StatusBadge>,
                },
                {
                  key: 'pumpTest',
                  header: 'Pump Test',
                  minWidth: 105,
                  nowrap: true,
                  sortable: true,
                  sortValue: (r) => r.pt,
                  render: (r) => {
                    const pt = getPumpTestStatus(r.pt, thresholds);
                    return (
                      <StatusBadge tone={pt === 'ok' ? 'success' : pt === 'soon' ? 'warning' : 'danger'}>
                        {r.pt.toFixed(1)}h
                      </StatusBadge>
                    );
                  },
                },
                {
                  key: 'totaliser',
                  header: 'Totaliser (L)',
                  numeric: true,
                  minWidth: 120,
                  sortable: true,
                  sortValue: (r) => getNozzleTotaliser(r),
                  cellClassName: 'text-gray-700',
                  render: (r) => formatNum(getNozzleTotaliser(r)),
                },
                {
                  key: 'shiftVolume',
                  header: 'Shift Volume',
                  numeric: true,
                  minWidth: 115,
                  sortable: true,
                  sortValue: (r) => r.vol,
                  cellClassName: 'text-gray-800 font-medium',
                  render: (r) => `${formatNum(r.vol, 1)} L`,
                },
                {
                  key: 'shiftRevenue',
                  header: 'Shift Revenue',
                  numeric: true,
                  minWidth: 120,
                  sortable: true,
                  sortValue: (r) => r.rev,
                  cellClassName: 'text-gray-900 font-semibold',
                  render: (r) => formatINR(r.rev),
                },
                {
                  key: 'action',
                  header: 'Action',
                  preset: 'actions',
                  align: 'right',
                  minWidth: 96,
                  render: (r) => (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setControlNozzleKey(`${r.du}|${r.n}`)}
                    >
                      Control
                    </Button>
                  ),
                },
              ]}
            />
          )}

          <NozzleControlModal nozzle={controlNozzle} onClose={() => setControlNozzleKey(null)} />
        </>
      ) : (
        /* Device Management Tab */
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <KpiCard
              label="Total Devices"
              icon={<Server className="h-3.5 w-3.5" />}
              value={formatNum(allDevices.length)}
              footerLeft={`${selectedBranches.length} branch${selectedBranches.length > 1 ? 'es' : ''} monitored`}
              footerRight="9 device classes"
            />
            <KpiCard
              label="Online"
              icon={<Wifi className="h-3.5 w-3.5" />}
              value={formatNum(onlineDevices)}
              footerLeft={<span className="text-emerald-700 font-medium">{((onlineDevices / Math.max(1, allDevices.length)) * 100).toFixed(1)}% reachable</span>}
              footerRight="Live heartbeat"
            />
            <KpiCard
              label="Offline / Fault"
              icon={<WifiOff className="h-3.5 w-3.5" />}
              value={offlineDevices}
              footerLeft={
                offlineDevices > 0 ? (
                  <span className="text-red-600 font-medium">Requires site check</span>
                ) : (
                  <span className="text-emerald-700 font-medium">Zero outages</span>
                )
              }
              footerRight="Alerts active"
            />
            <KpiCard
              label="30-Day Avg Uptime"
              icon={<Cpu className="h-3.5 w-3.5" />}
              value={`${avgUptime}%`}
              footerLeft="FCC, ATG, UPS & DG telemetry"
              footerRight="Rolling 30d"
            />
          </div>

          <DataTable
            tableTestId="devices-table"
            data={filteredDevices}
            getRowKey={(d) => `${d.site}|${d.id}`}
            search={{
              value: deviceQuery,
              onChange: (val) => {
                setDeviceQuery(val);
                setDevicePage(1);
              },
              placeholder: 'Search site, device ID, IP, note...',
            }}
            toolbarRight={
              <>
                <SegmentedTabs
                  size="sm"
                  value={deviceStateFilter}
                  onChange={(v) => {
                    setDeviceStateFilter(v);
                    setDevicePage(1);
                  }}
                  options={[
                    { value: 'all', label: 'All', count: allDevices.length },
                    { value: 'online', label: 'Online', count: onlineDevices },
                    { value: 'offline', label: 'Offline', count: offlineDevices },
                  ]}
                />
                <Button size="sm" variant="secondary" onClick={() => exportDevicesCsv(filteredDevices)}>
                  <Download className="h-3.5 w-3.5" />
                  Export
                </Button>
              </>
            }
            subToolbar={
              <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setDeviceTypeFilter('all');
                    setDevicePage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    deviceTypeFilter === 'all'
                      ? 'bg-[#6246EA] text-white'
                      : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70'
                  }`}
                >
                  All types
                </button>
                {(Object.keys(DEVICE_TYPES) as DeviceType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setDeviceTypeFilter(t);
                      setDevicePage(1);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      deviceTypeFilter === t
                        ? 'bg-[#6246EA] text-white'
                        : 'bg-[#F4F5F7] text-gray-600 hover:bg-gray-200/70'
                    }`}
                  >
                    {DEVICE_TYPES[t]}
                  </button>
                ))}
              </div>
            }
            selection={{
              selectedKeys: selectedDeviceKeys,
              onChange: setSelectedDeviceKeys,
              selectAllAriaLabel: 'Select all devices on page',
              getAriaLabel: (d) => `Select ${d.site} ${d.id}`,
            }}
            pagination={{
              page: devicePage,
              perPage,
              onChange: setDevicePage,
              label: 'devices',
            }}
            onRowClick={(d) => setInspectDevice(d)}
            empty={{
              title: 'No devices found',
              description: 'Try clearing the type filter or search term.',
            }}
            columns={[
              {
                key: 'device',
                header: 'Device',
                preset: 'id',
                minWidth: 115,
                sortable: true,
                sortValue: (d) => d.id,
                render: (d) => <span className="font-mono font-semibold text-gray-900">{d.id}</span>,
              },
              {
                key: 'branch',
                header: 'Branch',
                minWidth: 165,
                sortable: true,
                sortValue: (d) => `${d.site} ${BASE_STATIONS[d.site].name}`,
                render: (d) => (
                  <div>
                    <div className="font-medium text-gray-900">{d.site}</div>
                    <CellText
                      text={BASE_STATIONS[d.site].name}
                      maxWidthClass="max-w-[165px]"
                      className="text-[11px] text-gray-500"
                    />
                  </div>
                ),
              },
              {
                key: 'type',
                header: 'Type',
                minWidth: 130,
                nowrap: true,
                sortable: true,
                sortValue: (d) => DEVICE_TYPES[d.t],
                render: (d) => <span className="text-gray-700">{DEVICE_TYPES[d.t]}</span>,
              },
              {
                key: 'ip',
                header: 'IP Address',
                minWidth: 125,
                nowrap: true,
                sortable: true,
                sortValue: (d) => d.ip,
                render: (d) => <span className="font-mono text-gray-600">{d.ip}</span>,
              },
              {
                key: 'lastSeen',
                header: 'Last Seen',
                minWidth: 110,
                nowrap: true,
                sortable: true,
                sortValue: (d) => d.last,
                render: (d) => <span className="text-gray-600">{d.last}</span>,
              },
              {
                key: 'uptime',
                header: 'Uptime',
                numeric: true,
                minWidth: 95,
                sortable: true,
                sortValue: (d) => d.up,
                cellClassName: 'font-medium text-gray-800',
                render: (d) => `${d.up.toFixed(2)}%`,
              },
              {
                key: 'status',
                header: 'Status',
                preset: 'status',
                minWidth: 105,
                sortable: true,
                sortValue: (d) => (d.on ? 'Online' : 'Offline'),
                render: (d) => (
                  <StatusBadge tone={d.on ? 'success' : 'danger'}>
                    {d.on ? 'Online' : 'Offline'}
                  </StatusBadge>
                ),
              },
              {
                key: 'note',
                header: 'Note',
                minWidth: 150,
                render: (d) => (
                  <CellText text={d.note || '—'} maxWidthClass="max-w-[190px]" className="text-gray-600" />
                ),
              },
            ]}
          />

          <BulkActionBar
            count={selectedDeviceKeys.length}
            onClear={() => setSelectedDeviceKeys([])}
            actions={[
              {
                label: 'Export CSV',
                icon: <Download className="h-3.5 w-3.5" />,
                onClick: () => {
                  const chosen = allDevices.filter((d) => selectedDeviceKeys.includes(`${d.site}|${d.id}`));
                  exportDevicesCsv(chosen);
                },
              },
              {
                label: 'Ping FCC',
                icon: <CheckCircle2 className="h-3.5 w-3.5" />,
                onClick: () => {
                  showToast(`Health check ping sent to ${selectedDeviceKeys.length} selected device(s)`);
                  setSelectedDeviceKeys([]);
                },
              },
            ]}
          />

          <DeviceDetailModal device={inspectDevice} onClose={() => setInspectDevice(null)} />
        </>
      )}
    </div>
  );
}
