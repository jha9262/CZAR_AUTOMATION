import type {
  DecantationChamber,
  DecantationRecord,
  DecantationStatus,
  DeviceRecord,
  DeviceType,
  DispenserGroup,
  FuelKey,
  FuelMeta,
  LiveNozzleRow,
  NotificationItem,
  NozzleStatus,
  PaymentMode,
  PeriodPreset,
  PeriodState,
  PriceSyncState,
  ReconciliationRow,
  ReconciliationStatus,
  RegionKey,
  ScheduledActivity,
  ShiftName,
  StationBase,
  TankRecord,
  ThresholdSettings,
  TransactionEdit,
  TransactionRecord,
  UserRecord,
} from '../types/fuelmaster';

export const END_DATE = new Date(2026, 11, 11); // 11 Dec 2026
export const EPOCH_DATE = new Date(2026, 10, 12);
export const DAY_MS = 86_400_000;
export const NOW_HOUR = 11;

export const LIVE_SHIFT_INFO = {
  now: '11:12',
  start: '06:00',
  end: '14:00',
  shift: 'Morning' as const,
  elapsed: '5 h 12 m',
};

export const FUELS: Record<FuelKey, FuelMeta> = {
  petrol: { key: 'petrol', name: 'Petrol', ab: 'MS', color: '#12A150' },
  diesel: { key: 'diesel', name: 'Diesel', ab: 'HSD', color: '#0EA5E9' },
  lpg: { key: 'lpg', name: 'ALPG', ab: 'ALPG', color: '#C2187A' },
};

export const FUEL_KEYS: FuelKey[] = ['petrol', 'diesel', 'lpg'];

export const STD_PRICES: Record<FuelKey, number> = {
  petrol: 104.72,
  diesel: 92.18,
  lpg: 68.45,
};

export const DEFAULT_THRESHOLDS: ThresholdSettings = {
  reorder: 40,
  critical: 20,
  reconTolerance: 1,
  dgFuelLow: 25,
  priceRetryInterval: 5,
  priceRetriesBeforeAlert: 3,
  upsLoadAlarm: 90,
  upsTempAlarm: 40,
  pumpTestSoonHours: 22,
  pumpTestOverdueHours: 24,
  pumpTestVolume: 5,
  loginOtpPerDay: 1,
};

export const REGIONS: Record<RegionKey, string> = {
  mum: 'Mumbai Metro',
  pun: 'Pune',
  guj: 'Gujarat',
  ka: 'Karnataka',
  ncr: 'Delhi NCR',
};

export const REGION_KEYS: RegionKey[] = ['mum', 'pun', 'guj', 'ka', 'ncr'];

export const DEPOTS: Record<RegionKey, string[]> = {
  mum: ['Sewree Depot', 'Vashi Depot'],
  pun: ['Loni Depot', 'Chakan Depot'],
  guj: ['Kandla Depot', 'Sabarmati Depot'],
  ka: ['Devangonthi Depot'],
  ncr: ['Bijwasan Depot', 'Panipat Depot'],
};

export const SHIFTS: Record<ShiftName, { share: number; hours: [number, number] | null; timeRange: string }> = {
  'All shifts': { share: 1, hours: null, timeRange: 'Full day' },
  Morning: { share: 0.42, hours: [6, 14], timeRange: '06:00 – 14:00' },
  Evening: { share: 0.38, hours: [14, 22], timeRange: '14:00 – 22:00' },
  Night: { share: 0.2, hours: [22, 6], timeRange: '22:00 – 06:00' },
};

export const PRESETS: Array<[PeriodPreset, string]> = [
  ['today', 'Today'],
  ['yday', 'Yesterday'],
  ['7d', 'Last 7 days'],
  ['month', 'This month'],
  ['30d', 'Last 30 days'],
  ['custom', 'Custom range'],
];

export const ATTENDANT_POOL = [
  'Aarav Sharma',
  'Priya Nair',
  'Rohan Verma',
  'Sneha Patel',
  'Vikram Joshi',
  'Ananya Rao',
  'Karan Mehta',
  'Meera Iyer',
  'Arjun Reddy',
  'Divya Menon',
  'Ishaan Kapoor',
  'Kavya Pillai',
  'Rahul Desai',
  'Neha Kulkarni',
  'Siddharth Rao',
  'Pooja Shetty',
  'Aditya Singh',
  'Riya Bhatt',
  'Manish Gupta',
  'Tanvi Joshi',
];

export const SUPERVISORS = ['Mahesh Kulkarni', 'Farhan Shaikh', 'Lata Pawar'];

export const TRANSPORTERS = [
  'Shree Ganesh Roadways',
  'Patel Tankers',
  'VRL Logistics',
  'Om Sai Carriers',
  'Sahyadri Transport',
];

export const PAYMENT_MODES: PaymentMode[] = [
  'UPI',
  'Cash',
  'Credit Card',
  'Fleet Card',
  'Self Use',
  'Pump Test',
];

export const NON_SALE_MODES: PaymentMode[] = ['Self Use', 'Pump Test'];

export const NOZZLE_STATUS_ORDER: NozzleStatus[] = [
  'Dispensing',
  'Waiting',
  'Idle',
  'Locked',
  'Offline',
  'Unassigned',
];

export const DEVICE_TYPES: Record<DeviceType, string> = {
  fcc: 'FCC',
  router: 'Router',
  display: 'Price display',
  du: 'Dispenser',
  atg: 'ATG probe',
  pay: 'Payment terminal',
  ad: 'Ad panel',
  ups: 'UPS',
  dg: 'DG',
};

export const PINNED_STATIONS = ['STN-001', 'STN-002'];
export const RECENT_STATIONS = ['STN-014', 'STN-003', 'STN-021'];

export const ADMIN_ROLE_INFO: Record<string, { color: string; desc: string }> = {
  'Super Admin': { color: '#C2187A', desc: 'Everything, incl. users and settings' },
  'Regional Manager': { color: '#6246EA', desc: 'Branches in their region · push price · create decantation' },
  'Site Admin': { color: '#D97706', desc: 'Own site · assign shifts · close decantation · manage operators' },
  Operator: { color: '#6B7280', desc: 'No login · appears in shift assignment · can move between sites' },
};

export const SYSTEM_ALERT_RULES: Array<[string, string]> = [
  ['Price update failed', 'After 3 retries (5 min apart)'],
  ['Decantation awaiting OTP', 'When the ATG finishes unloading'],
  ['Reconciliation mismatch', 'Variance beyond ±1% of sales'],
  ['Device offline', 'Any device in Device status'],
  ['Pump test overdue', 'More than 24 h since the last 5 L test'],
  ['Tank low', 'Below 20%'],
  ['DG fuel low', 'Below 25%'],
  ['UPS alarm', 'Mains failure, low battery, load > 90%, temperature > 40 °C'],
];

// ---- Pure Hash & Formatting Helpers ----

export function hashStr(s: string): number {
  let acc = 7;
  for (let i = 0; i < s.length; i++) {
    acc = (acc * 31 + s.charCodeAt(i)) % 100003;
  }
  return acc;
}

export function formatNum(n: number, decimals = 0): string {
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatINR(n: number, decimals = 0): string {
  return '₹' + formatNum(n, decimals);
}

export function toLakhParts(n: number): [string, string] {
  if (n >= 1e7) return [(n / 1e7).toFixed(2), 'Cr'];
  if (n >= 1e5) return [(n / 1e5).toFixed(2), 'lakh'];
  return [formatNum(n), ''];
}

export function formatINRCompact(n: number): string {
  const [a, b] = toLakhParts(n);
  return '₹' + a + (b ? ' ' + b : '');
}

export function formatKL(n: number): string {
  if (n >= 1e5) return (n / 1e5).toFixed(2) + ' lakh L';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K L';
  return formatNum(n) + ' L';
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatDayMonth(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function getPresetRange(preset: PeriodPreset): [Date, Date] {
  switch (preset) {
    case 'today':
      return [new Date(END_DATE), new Date(END_DATE)];
    case 'yday':
      return [addDays(END_DATE, -1), addDays(END_DATE, -1)];
    case '7d':
      return [addDays(END_DATE, -6), new Date(END_DATE)];
    case 'month':
      return [new Date(2026, 11, 1), new Date(END_DATE)];
    case '30d':
      return [addDays(END_DATE, -29), new Date(END_DATE)];
    default:
      return [new Date(2026, 11, 1), new Date(2026, 11, 8)];
  }
}

export function getPeriodDays(p: PeriodState): number {
  return Math.max(1, Math.round((p.end.getTime() - p.start.getTime()) / DAY_MS) + 1);
}

export function formatRangeText(start: Date, end: Date): string {
  return isSameDay(start, end)
    ? `${formatDayMonth(start)} 2026`
    : `${formatDayMonth(start)} – ${formatDayMonth(end)} 2026`;
}

export function getPresetLabel(p: PeriodState): string {
  if (p.preset === 'custom') return formatRangeText(p.start, p.end);
  return PRESETS.find(([k]) => k === p.preset)?.[1] ?? 'Last 7 days';
}

export function isHourlyPeriod(p: PeriodState): boolean {
  return getPeriodDays(p) <= 2;
}

export function isNonSale(pay: PaymentMode): boolean {
  return NON_SALE_MODES.includes(pay);
}

export function formatMobile(m: string): string {
  if (!m) return '';
  const d = m.replace(/\s+/g, '');
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : m;
}

export function formatVehicle(v: string): string {
  if (!v) return '';
  const m = v.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{4})$/);
  if (m) return [m[1], m[2], m[3], m[4]].filter(Boolean).join(' ');
  return v.replace(/^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/, '$1 $2 $3 $4');
}

export function validateMobile(input: string): { value: string | null; error: string | null } {
  const trimmed = input.trim();
  if (!trimmed) return { value: '', error: null };
  const d = trimmed.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
  if (/^[6-9]\d{9}$/.test(d)) return { value: d, error: null };
  return { value: null, error: 'Enter a 10-digit mobile starting 6–9' };
}

export function validateVehicle(input: string): { value: string | null; error: string | null } {
  const trimmed = input.trim();
  if (!trimmed) return { value: '', error: null };
  const d = trimmed.toUpperCase().replace(/[\s-]/g, '');
  if (/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(d) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(d)) {
    return { value: d, error: null };
  }
  return { value: null, error: 'Format like MH12AB1234 or 22BH1234AA' };
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export function getTankPct(t: TankRecord): number {
  return Math.round((t.s / t.c) * 100);
}

export function getTankStatus(
  pct: number,
  thresholds: ThresholdSettings = DEFAULT_THRESHOLDS
): { severity: 'bad' | 'warn' | 'ok'; label: string } {
  if (pct < thresholds.critical) return { severity: 'bad', label: 'Critical' };
  if (pct < thresholds.reorder) return { severity: 'warn', label: 'Reorder soon' };
  return { severity: 'ok', label: 'Healthy' };
}

// ---- Deterministic 25-Station Generator (Matches HTML Reference) ----

function buildBaseStations(): Record<string, StationBase> {
  const st: Record<string, StationBase> = {
    'STN-001': {
      code: 'STN-001',
      name: 'Bandra West Highway',
      loc: 'Bandra West, Mumbai',
      city: 'Mumbai',
      region: 'mum',
      volume: 54520,
      split: { petrol: 22400, diesel: 28600, lpg: 3520 },
      prices: { petrol: 104.72, diesel: 92.18, lpg: 68.45 },
      sales: Math.round(22400 * 104.72 + 28600 * 92.18 + 3520 * 68.45),
      nozzles: [10, 9],
      du: [6, 6],
      atg: [4, 4],
      issues: ['DISP-04 · 1A nozzle offline'],
      tanks: [
        { id: 'T1', f: 'petrol', s: 21860, c: 32000 },
        { id: 'T2', f: 'petrol', s: 9400, c: 20000 },
        { id: 'T3', f: 'diesel', s: 27060, c: 40000 },
        { id: 'T4', f: 'lpg', s: 5400, c: 15000 },
      ],
      k: 1,
    },
    'STN-002': {
      code: 'STN-002',
      name: 'Wakad Expressway',
      loc: 'Wakad, Pune',
      city: 'Pune',
      region: 'pun',
      volume: 68400,
      split: { petrol: 27800, diesel: 37200, lpg: 3400 },
      prices: { petrol: 105.12, diesel: 92.54, lpg: 68.45 },
      sales: Math.round(27800 * 105.12 + 37200 * 92.54 + 3400 * 68.45),
      nozzles: [24, 22],
      du: [12, 11],
      atg: [4, 3],
      issues: ['DISP-12 dispenser offline', 'ATG-3 (Diesel T2) not reporting'],
      tanks: [
        { id: 'T1', f: 'petrol', s: 19800, c: 30000 },
        { id: 'T2', f: 'diesel', s: 14200, c: 40000 },
        { id: 'T3', f: 'diesel', s: 28500, c: 40000 },
        { id: 'T4', f: 'lpg', s: 10800, c: 15000 },
      ],
      k: 68400 / 54520,
    },
    'STN-003': {
      code: 'STN-003',
      name: 'Lower Parel Central',
      loc: 'Lower Parel, Mumbai',
      city: 'Mumbai',
      region: 'mum',
      volume: 41250,
      split: { petrol: 19450, diesel: 21800, lpg: 0 },
      prices: { petrol: 104.72, diesel: 92.18, lpg: 68.45 },
      sales: Math.round(19450 * 104.72 + 21800 * 92.18),
      nozzles: [10, 10],
      du: [5, 5],
      atg: [3, 3],
      issues: [],
      tanks: [
        { id: 'T1', f: 'petrol', s: 24100, c: 30000 },
        { id: 'T2', f: 'diesel', s: 6800, c: 40000 },
      ],
      k: 41250 / 54520,
    },
  };

  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const names: Array<[string, RegionKey, string]> = [
    ['Andheri Link Road', 'mum', 'Andheri'],
    ['Powai Lakeside', 'mum', 'Powai'],
    ['Thane Ghodbunder', 'mum', 'Thane'],
    ['Vashi Palm Beach', 'mum', 'Navi Mumbai'],
    ['Hinjewadi Phase 2', 'pun', 'Hinjewadi'],
    ['Kharadi Bypass', 'pun', 'Kharadi'],
    ['Baner Highstreet', 'pun', 'Baner'],
    ['Chakan MIDC', 'pun', 'Chakan'],
    ['SG Highway', 'guj', 'Ahmedabad'],
    ['Vadodara Ring Road', 'guj', 'Vadodara'],
    ['Surat Diamond Park', 'guj', 'Surat'],
    ['Gandhinagar GIFT', 'guj', 'Gandhinagar'],
    ['Whitefield Main', 'ka', 'Bengaluru'],
    ['Electronic City', 'ka', 'Bengaluru'],
    ['Hebbal Flyover', 'ka', 'Bengaluru'],
    ['Mysuru Expressway', 'ka', 'Mysuru'],
    ['Gurugram Golf Course Rd', 'ncr', 'Gurugram'],
    ['Noida Sector 62', 'ncr', 'Noida'],
    ['Dwarka Expressway', 'ncr', 'Delhi'],
    ['Faridabad NH-19', 'ncr', 'Faridabad'],
    ['Ghaziabad Raj Nagar', 'ncr', 'Ghaziabad'],
    ['Nashik Highway', 'pun', 'Nashik'],
  ];

  names.forEach(([name, region, city], i) => {
    const code = 'STN-' + String(i + 4).padStart(3, '0');
    const vol = Math.round(22000 + rnd() * 36000);
    const hasLpg = rnd() > 0.3;
    const petrol = Math.round(vol * (0.38 + rnd() * 0.12));
    const lpg = hasLpg ? Math.round(vol * (0.03 + rnd() * 0.04)) : 0;
    const diesel = vol - petrol - lpg;
    const prices: Record<FuelKey, number> = { ...STD_PRICES };
    if (i % 5 === 2) prices.petrol = +(STD_PRICES.petrol + (rnd() - 0.4) * 1.2).toFixed(2);
    if (i % 7 === 3) prices.diesel = +(STD_PRICES.diesel + (rnd() - 0.3) * 0.9).toFixed(2);
    if (i % 9 === 5 && hasLpg) prices.lpg = +(STD_PRICES.lpg + 0.55).toFixed(2);
    const sales = Math.round(petrol * prices.petrol + diesel * prices.diesel + lpg * prices.lpg);
    const nz = 8 + Math.floor(rnd() * 5);
    const du = Math.ceil(nz / 2);
    const atg = hasLpg ? 4 : 3;
    const issues: string[] = [];
    let nzOn = nz;
    let duOn = du;
    let atgOn = atg;
    if (i % 6 === 1) {
      nzOn--;
      issues.push(`DISP-0${1 + Math.floor(rnd() * du)} · 1A nozzle offline`);
    }
    if (i % 8 === 4) {
      duOn--;
      nzOn -= 2;
      issues.push(`DISP-0${du} dispenser offline`);
    }
    if (i % 11 === 7) {
      atgOn--;
      issues.push('ATG-2 not reporting');
    }
    const baseTanks: Array<{ f: FuelKey; c: number }> = [
      { f: 'petrol', c: 30000 },
      { f: 'diesel', c: 40000 },
      ...(hasLpg ? [{ f: 'lpg' as FuelKey, c: 15000 }] : []),
    ];
    const tanks: TankRecord[] = baseTanks.map((t, idx) => ({
      id: `T${idx + 1}`,
      f: t.f,
      c: t.c,
      s: Math.round(t.c * (0.3 + rnd() * 0.6)),
    }));
    st[code] = {
      code,
      name,
      loc: city,
      city,
      region,
      sales,
      volume: vol,
      split: { petrol, diesel, lpg },
      prices,
      nozzles: [nz, nzOn],
      du: [du, duOn],
      atg: [atg, atgOn],
      issues,
      tanks,
      k: vol / 54520,
    };
  });

  return st;
}

export const BASE_STATIONS = buildBaseStations();
export const STATION_CODES = Object.keys(BASE_STATIONS);

export function getDepotForStation(code: string): string {
  const s = BASE_STATIONS[code];
  const list = DEPOTS[s.region];
  return list[hashStr(code) % list.length];
}

export function getStationHealth(
  s: StationBase,
  thresholds: ThresholdSettings = DEFAULT_THRESHOLDS
): 'bad' | 'warn' | 'ok' {
  const lowCrit = s.tanks.some((t) => (t.s / t.c) * 100 < thresholds.critical);
  if (s.du[1] < s.du[0] || s.atg[1] < s.atg[0] || lowCrit) return 'bad';
  const lowRe = s.tanks.some((t) => (t.s / t.c) * 100 < thresholds.reorder);
  if (s.issues.length > 0 || lowRe) return 'warn';
  return 'ok';
}

export function getStationIssueCount(
  s: StationBase,
  thresholds: ThresholdSettings = DEFAULT_THRESHOLDS
): number {
  return s.issues.length + s.tanks.filter((t) => (t.s / t.c) * 100 < thresholds.reorder).length;
}

export function makePlate(code: string, h: number): string {
  const pre: Record<RegionKey, string> = {
    mum: 'MH04',
    pun: 'MH12',
    guj: 'GJ01',
    ka: 'KA01',
    ncr: 'HR55',
  };
  const prefix = pre[BASE_STATIONS[code].region] || 'MH01';
  const a = String.fromCharCode(65 + (h % 26));
  const b = String.fromCharCode(65 + ((h >> 3) % 26));
  return `${prefix} ${a}${b} ${1000 + (h % 9000)}`;
}

// ---- Period Scaling ----

function jitter(code: string, k: number): number {
  return 1 + 0.07 * Math.sin(k * 1.37 + code.charCodeAt(6) * 0.9 + code.charCodeAt(5));
}

export function getPeriodFactor(code: string, p: PeriodState): number {
  const d = getPeriodDays(p);
  let f = (d / 7) * SHIFTS[p.shift].share;
  if (isSameDay(p.end, END_DATE) && d <= 2) {
    f *=
      d === 1
        ? p.shift === 'Evening'
          ? 0
          : p.shift === 'Night'
          ? 0.75
          : p.shift === 'Morning'
          ? 0.69
          : 0.45
        : 0.75;
  }
  if (d === 7 && isSameDay(p.end, END_DATE)) return f;
  const startOffset = (p.start.getTime() - EPOCH_DATE.getTime()) / DAY_MS;
  return f * jitter(code, startOffset + d * 3);
}

export function getScaledStation(code: string, p: PeriodState): StationBase {
  const base = BASE_STATIONS[code];
  const f = getPeriodFactor(code, p);
  return {
    ...base,
    sales: Math.round(base.sales * f),
    volume: Math.round(base.volume * f),
    split: {
      petrol: Math.round(base.split.petrol * f),
      diesel: Math.round(base.split.diesel * f),
      lpg: Math.round(base.split.lpg * f),
    },
  };
}

export interface AggregatedSales {
  sales: number;
  volume: number;
  litres: Record<FuelKey, number>;
  revenue: Record<FuelKey, number>;
}

export function aggregateStations(codes: string[], p: PeriodState): AggregatedSales {
  const out: AggregatedSales = {
    sales: 0,
    volume: 0,
    litres: { petrol: 0, diesel: 0, lpg: 0 },
    revenue: { petrol: 0, diesel: 0, lpg: 0 },
  };
  codes.forEach((c) => {
    const s = getScaledStation(c, p);
    out.sales += s.sales;
    out.volume += s.volume;
    const weights = FUEL_KEYS.map((f) => s.split[f] * s.prices[f]);
    const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
    FUEL_KEYS.forEach((f, i) => {
      out.litres[f] += s.split[f];
      out.revenue[f] += (s.sales * weights[i]) / totalWeight;
    });
  });
  return out;
}

// ---- Sales Trend Time Series ----

const HOURLY_PROFILE = [
  0.2, 0.15, 0.1, 0.1, 0.2, 0.5, 1, 1.4, 1.6, 1.5, 1.3, 1.2, 1.2, 1.1, 1.2, 1.4, 1.6, 1.7, 1.6,
  1.3, 1, 0.8, 0.5, 0.3,
];
const HOURLY_PROFILE_SUM = HOURLY_PROFILE.reduce((a, b) => a + b, 0);

function isHourInShift(h: number, shift: ShiftName): boolean {
  const w = SHIFTS[shift].hours;
  if (!w) return true;
  return w[0] < w[1] ? h >= w[0] && h < w[1] : h >= w[0] || h < w[1];
}

export interface TrendPoint {
  date: Date;
  values: Record<FuelKey, number>;
}

export function getStationTrend(code: string, p: PeriodState): TrendPoint[] {
  const s = BASE_STATIONS[code];
  const out: TrendPoint[] = [];
  const hourly = isHourlyPeriod(p);

  const dayVal = (d: Date) => {
    const idx = Math.round((d.getTime() - EPOCH_DATE.getTime()) / DAY_MS);
    const t = (idx / 30) * 2 * Math.PI * 3;
    return {
      petrol: (3100 + 450 * Math.sin(t + Math.PI) + 60 * Math.sin(idx * 1.7)) * s.k,
      diesel: (3700 + 400 * Math.sin(t) + 70 * Math.cos(idx * 1.3)) * s.k,
      lpg: s.split.lpg > 0 ? (1000 + 80 * Math.sin(t * 2) + 30 * Math.sin(idx)) * s.k : 0,
    };
  };

  for (let d = new Date(p.start); d <= p.end; d = addDays(d, 1)) {
    const v = dayVal(d);
    if (hourly) {
      const slots: Array<[Date, number]> =
        p.shift === 'Night'
          ? isSameDay(d, END_DATE)
            ? [0, 1, 2, 3, 4, 5].map((h) => [d, h])
            : [
                [d, 22],
                [d, 23],
                ...[0, 1, 2, 3, 4, 5].map((h): [Date, number] => [addDays(d, 1), h]),
              ]
          : Array.from({ length: 24 }, (_, h): [Date, number] => [d, h]).filter(([, h]) =>
              isHourInShift(h, p.shift)
            );

      slots.forEach(([dd, h]) => {
        if (dd > END_DATE || (isSameDay(dd, END_DATE) && h > NOW_HOUR)) return;
        const dt = new Date(dd);
        dt.setHours(h, 0, 0, 0);
        const m = HOURLY_PROFILE[h] / HOURLY_PROFILE_SUM;
        out.push({
          date: dt,
          values: {
            petrol: v.petrol * m,
            diesel: v.diesel * m,
            lpg: v.lpg * m,
          },
        });
      });
    } else {
      const m = SHIFTS[p.shift].share;
      out.push({
        date: new Date(d),
        values: {
          petrol: v.petrol * m,
          diesel: v.diesel * m,
          lpg: v.lpg * m,
        },
      });
    }
  }
  return out;
}

export interface FuelSeries {
  key: FuelKey;
  name: string;
  color: string;
  dates: Date[];
  vals: number[];
}

export function getAggregatedSeries(
  codes: string[],
  p: PeriodState,
  metric: 'volume' | 'sales'
): FuelSeries[] {
  if (!codes.length) return [];
  const trends = codes.map((c) => ({ code: c, points: getStationTrend(c, p) }));
  const firstPoints = trends[0].points;
  return FUEL_KEYS.filter((f) => codes.some((c) => BASE_STATIONS[c].split[f] > 0)).map((f) => ({
    key: f,
    name: FUELS[f].name,
    color: FUELS[f].color,
    dates: firstPoints.map((pt) => pt.date),
    vals: firstPoints.map((_, idx) =>
      trends.reduce((sum, item) => {
        const val = item.points[idx]?.values[f] ?? 0;
        return sum + (metric === 'volume' ? val : val * BASE_STATIONS[item.code].prices[f]);
      }, 0)
    ),
  }));
}

// ---- Live Shift & Nozzle Data (DISP-xx and 1A/2A/1B/2B) ----

function mapRawNozzleIds(rawList: Array<{ du: string; n: string }>, du: string, n: string): [string, string] {
  const mappedDu = du.replace('DU-', 'DISP-');
  const duNozzles = rawList.filter((r) => r.du === du).map((r) => r.n);
  const idx = duNozzles.indexOf(n);
  let mappedN: string;
  if (idx < 0) {
    mappedN = n.replace(/^N/, '') + 'A';
  } else if (duNozzles.length === 1) {
    mappedN = '1';
  } else {
    const half = Math.ceil(duNozzles.length / 2);
    mappedN = idx < half ? `${idx + 1}A` : `${idx - half + 1}B`;
  }
  return [mappedDu, mappedN];
}

export function nozzleOverrideKey(site: string, du: string, n: string): string {
  return `${site}|${du}|${n}`;
}

export function getLiveNozzles(
  code: string,
  statusOverrides: Record<string, NozzleStatus> = {},
  attendantOverrides: Record<string, string | null> = {},
  resetZero = false
): LiveNozzleRow[] {
  const s = BASE_STATIONS[code];
  let raw: Array<{
    du: string;
    n: string;
    f: FuelKey;
    who: string | null;
    st: NozzleStatus;
    pt: number;
    vol: number;
  }> = [];

  if (code === 'STN-001') {
    raw = [
      { du: 'DU-01', n: 'N1', f: 'petrol', who: 'Aarav Sharma', st: 'Dispensing', pt: 6.2, vol: 612.4 },
      { du: 'DU-01', n: 'N2', f: 'petrol', who: 'Karan Mehta', st: 'Idle', pt: 8.0, vol: 288.6 },
      { du: 'DU-02', n: 'N1', f: 'diesel', who: 'Meera Iyer', st: 'Dispensing', pt: 5.1, vol: 734.0 },
      { du: 'DU-02', n: 'N2', f: 'diesel', who: 'Priya Nair', st: 'Waiting', pt: 22.6, vol: 541.2 },
      { du: 'DU-03', n: 'N1', f: 'lpg', who: 'Rohan Verma', st: 'Idle', pt: 4.4, vol: 196.3 },
      { du: 'DU-03', n: 'N2', f: 'lpg', who: 'Rohan Verma', st: 'Dispensing', pt: 4.6, vol: 352.8 },
      { du: 'DU-04', n: 'N1', f: 'diesel', who: 'Sneha Patel', st: 'Offline', pt: 26.5, vol: 84.0 },
      { du: 'DU-04', n: 'N3', f: 'petrol', who: 'Sneha Patel', st: 'Dispensing', pt: 7.3, vol: 566.9 },
      { du: 'DU-05', n: 'N2', f: 'diesel', who: null, st: 'Unassigned', pt: 23.4, vol: 0 },
      { du: 'DU-06', n: 'N2', f: 'petrol', who: 'Ananya Rao', st: 'Locked', pt: 9.8, vol: 402.5 },
    ];
  } else {
    const si = STATION_CODES.indexOf(code);
    const tot = s.nozzles[0];
    const off = s.nozzles[0] - s.nozzles[1];
    const duCount = s.du[0];
    const fuels: FuelKey[] = ['petrol', 'diesel'];
    const pat: NozzleStatus[] = [
      'Dispensing',
      'Idle',
      'Dispensing',
      'Waiting',
      'Dispensing',
      'Idle',
      'Locked',
      'Dispensing',
      'Idle',
      'Unassigned',
      'Dispensing',
    ];
    let k = 0;
    for (let d = 0; d < duCount && k < tot; d++) {
      const per = Math.max(1, Math.round((tot - k) / (duCount - d)));
      for (let j = 0; j < per && k < tot; j++, k++) {
        const isLpg = s.split.lpg > 0 && d === duCount - 1;
        raw.push({
          du: 'DU-' + String(d + 1).padStart(2, '0'),
          n: 'N' + (j + 1),
          f: isLpg ? 'lpg' : fuels[(d + j) % 2],
          who: null,
          st: 'Idle',
          pt: 5,
          vol: 0,
        });
      }
    }
    raw.forEach((r, i) => {
      const h = (si * 7 + i * 5) % 11;
      r.st = i >= raw.length - off ? 'Offline' : pat[(i + si) % pat.length];
      r.who =
        r.st === 'Unassigned'
          ? null
          : ATTENDANT_POOL[(si * 3 + Math.floor(i * 0.75)) % ATTENDANT_POOL.length];
      r.pt =
        h === 3 && i % 2
          ? 22 + ((si + i) % 2) * 0.9
          : h === 7
          ? 24.5 + (i % 3)
          : 3 + ((si * 5 + i * 3) % 17) + ((i * 7) % 10) / 10;
      r.vol =
        r.st === 'Unassigned'
          ? 0
          : +((180 + ((si * 31 + i * 57) % 480)) * Math.min(1.4, Math.max(0.5, s.k))).toFixed(1);
    });
  }

  return raw.map((r) => {
    const [mappedDu, mappedN] = mapRawNozzleIds(raw, r.du, r.n);
    const key = nozzleOverrideKey(code, mappedDu, mappedN);
    const st = statusOverrides[key] ?? r.st;
    const who = key in attendantOverrides ? attendantOverrides[key] : r.who;
    const vol = resetZero ? 0 : r.vol;
    return {
      site: code,
      du: mappedDu,
      n: mappedN,
      f: r.f,
      who,
      st,
      pt: r.pt,
      vol,
      rev: Math.round(vol * s.prices[r.f]),
    };
  });
}

export function getDispenserGroups(
  code: string,
  statusOverrides: Record<string, NozzleStatus> = {},
  attendantOverrides: Record<string, string | null> = {},
  resetZero = false
): DispenserGroup[] {
  const groups: DispenserGroup[] = [];
  getLiveNozzles(code, statusOverrides, attendantOverrides, resetZero).forEach((r) => {
    let g = groups.find((x) => x.du === r.du);
    if (!g) {
      g = { site: code, du: r.du, rows: [] };
      groups.push(g);
    }
    g.rows.push(r);
  });
  return groups;
}

export function getLiveSaleReading(r: LiveNozzleRow): { litres: number; amount: number } | null {
  if (r.st !== 'Dispensing') return null;
  const h = hashStr(r.site + r.du + r.n);
  const litres = +(0.4 + (h % 2900) / 100).toFixed(2);
  return {
    litres,
    amount: +(litres * BASE_STATIONS[r.site].prices[r.f]).toFixed(2),
  };
}

export function getNozzleTotaliser(r: LiveNozzleRow): number {
  return Math.round(110000 + (hashStr(r.site + r.du + r.n) % 95000));
}

export function getSideState(rows: LiveNozzleRow[]): NozzleStatus {
  if (!rows.length) return 'Idle';
  if (rows.every((r) => r.st === 'Offline')) return 'Offline';
  const priority: NozzleStatus[] = ['Dispensing', 'Waiting', 'Locked', 'Idle', 'Unassigned', 'Offline'];
  for (const p of priority) {
    if (rows.some((r) => r.st === p)) return p;
  }
  return 'Idle';
}

export function getPumpTestStatus(
  hours: number,
  thresholds: ThresholdSettings = DEFAULT_THRESHOLDS
): 'ok' | 'soon' | 'over' {
  if (hours < thresholds.pumpTestSoonHours) return 'ok';
  if (hours <= thresholds.pumpTestOverdueHours) return 'soon';
  return 'over';
}

export function formatHoursAgo(hours: number): string {
  let m = 11 * 60 + 12 - Math.round(hours * 60);
  let day = 'today';
  while (m < 0) {
    m += 1440;
    day = day === 'today' ? 'yesterday' : '2 days ago';
  }
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} ${day}`;
}

// ---- Nozzle Control State Machine ----

export type NozzleActionKey = 'auth' | 'stop' | 'lock' | 'unlock';

export interface NozzleActionMeta {
  key: NozzleActionKey;
  label: string;
  danger: boolean;
  eligible: boolean;
  reason: string;
  confirmText: string;
  nextStatus: NozzleStatus;
  doneVerb: string;
}

export function getNozzleActions(r: LiveNozzleRow): NozzleActionMeta[] {
  const nm = `${r.du} · ${r.n}`;
  const offline = r.st === 'Offline';

  const actions: NozzleActionMeta[] = [
    {
      key: 'auth',
      label: 'Authorise',
      danger: false,
      eligible: !offline && r.st === 'Waiting',
      reason: offline
        ? 'Nozzle is offline'
        : 'Only a nozzle in Waiting (lifted, awaiting approval) can be authorised.',
      confirmText: `Authorise ${nm}? The nozzle will start dispensing for the waiting customer.`,
      nextStatus: 'Dispensing',
      doneVerb: 'authorised',
    },
    {
      key: 'stop',
      label: 'Stop',
      danger: true,
      eligible: !offline && (r.st === 'Dispensing' || r.st === 'Waiting'),
      reason: offline
        ? 'Nozzle is offline'
        : 'Only a nozzle that is Dispensing or Waiting can be stopped.',
      confirmText: `Stop ${nm}? The sale in progress ends at the litres already dispensed.`,
      nextStatus: 'Idle',
      doneVerb: 'stopped',
    },
    r.st === 'Locked'
      ? {
          key: 'unlock',
          label: 'Unlock',
          danger: false,
          eligible: !offline,
          reason: offline ? 'Nozzle is offline' : '',
          confirmText: `Unlock ${nm}? It returns to ${r.who ? 'Idle' : 'Unassigned'} and can dispense again.`,
          nextStatus: r.who ? 'Idle' : 'Unassigned',
          doneVerb: 'unlocked',
        }
      : {
          key: 'lock',
          label: 'Lock',
          danger: true,
          eligible: !offline && r.st !== 'Dispensing',
          reason: offline
            ? 'Nozzle is offline'
            : 'Stop the sale first. A dispensing or offline nozzle cannot be locked.',
          confirmText: `Lock ${nm}? No one can dispense from it until it is unlocked.`,
          nextStatus: 'Locked',
          doneVerb: 'locked',
        },
  ];
  return actions;
}

// ---- Transactions & Telemetry ----

const BASE_TXNS: Array<[string, string, string, string, FuelKey, number, number, PaymentMode]> = [
  ['TXN-94821', '10:42:18', 'DU-01', 'N1', 'petrol', 34.5, 3612.84, 'UPI'],
  ['TXN-94820', '10:38:04', 'DU-02', 'N2', 'diesel', 120.0, 11061.6, 'Fleet Card'],
  ['TXN-94819', '10:31:52', 'DU-03', 'N1', 'lpg', 24.8, 1697.56, 'Cash'],
  ['TXN-94818', '10:24:09', 'DU-04', 'N3', 'petrol', 18.2, 1905.9, 'UPI'],
  ['TXN-94817', '10:15:41', 'DU-05', 'N2', 'diesel', 65.0, 5991.7, 'Credit Card'],
  ['TXN-94816', '10:09:33', 'DU-06', 'N2', 'petrol', 5.0, 523.6, 'Pump Test'],
  ['TXN-94815', '10:02:11', 'DU-02', 'N1', 'diesel', 210.0, 19357.8, 'Fleet Card'],
  ['TXN-94814', '09:57:20', 'DU-01', 'N2', 'petrol', 28.4, 2974.05, 'Self Use'],
];

export const INITIAL_TXN_EDITS: Record<string, TransactionEdit> = {
  'TXN-94821': { mob: '9820145678' },
  'TXN-94820': { veh: 'MH04KX7781' },
  'TXN-94817': { mob: '9167034521', veh: 'MH12AB1234' },
  'TXN-94816': { pay: 'Pump Test' },
  'TXN-94814': { pay: 'Self Use', veh: 'MH01DE4410' },
};

const STN001_RAW_MAP: Record<string, [string, string]> = {
  'DU-01|N1': ['DISP-01', '1A'],
  'DU-01|N2': ['DISP-01', '1B'],
  'DU-02|N1': ['DISP-02', '1A'],
  'DU-02|N2': ['DISP-02', '1B'],
  'DU-03|N1': ['DISP-03', '1A'],
  'DU-03|N2': ['DISP-03', '1B'],
  'DU-04|N1': ['DISP-04', '1A'],
  'DU-04|N3': ['DISP-04', '1B'],
  'DU-05|N2': ['DISP-05', '1'],
  'DU-06|N2': ['DISP-06', '1'],
};

export function getTransactions(
  codes: string[],
  p: PeriodState,
  edits: Record<string, TransactionEdit>
): TransactionRecord[] {
  const multi = codes.length > 1;
  const f0 = getPeriodFactor('STN-001', p);
  if (f0 <= 0) return [];
  const off =
    p.shift === 'Evening' ? 7 : p.shift === 'Night' ? 14 : 0;
  const dateStr = `${formatDayMonth(p.end)} 2026`;

  const rows = codes.flatMap((c, si) => {
    const s = BASE_STATIONS[c];
    const live = getLiveNozzles(c);
    return BASE_TXNS.map((t, i) => {
      let id = t[0];
      let time = t[1];
      let qty = t[5];
      if (off) {
        const [h, m, sec] = time.split(':').map(Number);
        time = `${String((h + off) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
        id = 'TXN-' + (95300 + off * 40 - i);
        qty = +(qty * (0.7 + ((i * 37) % 9) / 10)).toFixed(2);
      }
      if (multi) {
        id = 'TXN-' + (+id.slice(4) - si * 137);
        qty = +(qty * (1 + (((si * 7 + i) % 5) - 2) * 0.08)).toFixed(2);
        if (si > 0) {
          const [h, m, sec] = time.split(':').map(Number);
          const tot = Math.max(0, h * 3600 + m * 60 + sec - si * (173 + i * 29));
          time = [Math.floor(tot / 3600) % 24, Math.floor((tot % 3600) / 60), tot % 60]
            .map((v) => String(v).padStart(2, '0'))
            .join(':');
        }
      }
      const fuel: FuelKey = s.split[t[4]] > 0 ? t[4] : 'diesel';
      const price = s.prices[fuel];
      const [du, n] = STN001_RAW_MAP[`${t[2]}|${t[3]}`] ?? [t[2].replace('DU-', 'DISP-'), '1A'];
      const edit = edits[id] || {};
      const pay = edit.pay ?? t[7];
      const amt = +(qty * price).toFixed(2);
      const hr = parseInt(time.slice(0, 2), 10);
      const shift: 'Morning' | 'Evening' | 'Night' =
        hr >= 6 && hr < 14 ? 'Morning' : hr >= 14 && hr < 22 ? 'Evening' : 'Night';
      const attendant =
        live.find((x) => x.du === du && x.n === n)?.who ??
        ATTENDANT_POOL[(si * 3 + i) % ATTENDANT_POOL.length];

      return {
        site: c,
        id,
        dateStr,
        time,
        du,
        n,
        f: fuel,
        qty,
        price,
        amt,
        pay,
        mob: edit.mob ?? '',
        veh: edit.veh ?? '',
        attendant,
        shift,
      };
    });
  });

  return rows.sort((a, b) => (a.time < b.time ? 1 : -1));
}

export interface TransactionTelemetry {
  flowRate: number;
  peakFlowRate: number;
  durationSec: number;
  startTime: string;
  preset: string;
  volOpen: number;
  volClose: number;
  amtOpen: number;
  amtClose: number;
  fccSequence: string;
}

export function getTransactionTelemetry(r: TransactionRecord): TransactionTelemetry {
  const h = hashStr(r.id);
  const flowRate =
    r.f === 'lpg'
      ? 18 + (h % 60) / 10
      : r.f === 'diesel'
      ? 34 + (h % 110) / 10
      : 30 + (h % 80) / 10;
  const peakFlowRate = flowRate * 1.12 + (h % 7) / 10;
  const durationSec = Math.round((r.qty / flowRate) * 60 + 5 + (h % 6));
  const [H, M, S] = r.time.split(':').map(Number);
  const startSec = Math.max(0, H * 3600 + M * 60 + S - durationSec);
  const startTime = [Math.floor(startSec / 3600), Math.floor((startSec % 3600) / 60), startSec % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
  const nzIdx = hashStr(r.du + r.n);
  const volOpen = 1180000 + nzIdx * 13.37 + (h % 9000) / 7;
  const amtOpen = volOpen * r.price * 0.97;
  const preset =
    r.pay === 'Pump Test'
      ? 'Volume · 5.00 L'
      : [
          'Amount · ' + formatINR(Math.ceil(r.amt / 100) * 100),
          'Volume · ' + formatNum(Math.ceil(r.qty), 2) + ' L',
          'Fill-up · no preset',
        ][h % 3];

  return {
    flowRate,
    peakFlowRate,
    durationSec,
    startTime,
    preset,
    volOpen,
    volClose: volOpen + r.qty,
    amtOpen,
    amtClose: amtOpen + r.amt,
    fccSequence: '#' + (400000 + h),
  };
}

// ---- Price Sync Status ----

export interface NozzlePriceSync extends LiveNozzleRow {
  ps: PriceSyncState;
  tries: number;
}

export interface SitePriceSync {
  site: string;
  displayState: PriceSyncState;
  nozzles: NozzlePriceSync[];
  effectiveAt: string;
  nextScheduled: string | null;
  worstState: PriceSyncState;
}

export function getPriceSyncStatus(code: string): SitePriceSync {
  const h = hashStr(code + 'ps');
  const rows = getLiveNozzles(code);
  const failSite = h % 6 === 2;
  const retrySite = h % 4 === 1;
  const nozzles: NozzlePriceSync[] = rows.map((r, i) => {
    let ps: PriceSyncState = 'ok';
    if (r.st === 'Offline') ps = failSite ? 'fail' : 'retry';
    else if (failSite && i % 4 === 1) ps = 'fail';
    else if (retrySite && i === 2) ps = 'retry';
    return {
      ...r,
      ps,
      tries: ps === 'fail' ? 3 : ps === 'retry' ? 1 + (i % 2) : 0,
    };
  });
  const displayState: PriceSyncState = failSite && h % 2 === 1 ? 'fail' : 'ok';
  const worstState: PriceSyncState =
    displayState === 'fail' || nozzles.some((n) => n.ps === 'fail')
      ? 'fail'
      : nozzles.some((n) => n.ps === 'retry')
      ? 'retry'
      : 'ok';

  return {
    site: code,
    displayState,
    nozzles,
    effectiveAt: '13 Dec 2026, 06:00',
    nextScheduled: h % 3 === 0 ? '14 Dec 2026, 06:00' : null,
    worstState,
  };
}

// ---- Decantations ----

export function getInitialDecantations(): DecantationRecord[] {
  const out: DecantationRecord[] = [];
  let id = 2401;
  const statusCycle: DecantationStatus[] = ['otp', 'unl', 'disp', 'otp', 'closed', 'mis', 'closed'];
  const pastCycle: DecantationStatus[] = ['closed', 'closed', 'mis', 'closed'];

  STATION_CODES.forEach((c) => {
    const h = hashStr(c + 'dc');
    const n = 1 + (h % 3);
    const ts = BASE_STATIONS[c].tanks;
    for (let k = 0; k < n; k++) {
      const hh = hashStr(c + 'dc' + k);
      const stt: DecantationStatus = k === 0 ? statusCycle[h % 7] : pastCycle[hh % 4];
      const lpg = ts.filter((t) => t.f === 'lpg');
      const liq = ts.filter((t) => t.f !== 'lpg');
      const chambers: DecantationChamber[] =
        hh % 5 === 0 && lpg.length
          ? [{ f: 'lpg', tank: lpg[0].id, inv: 9000, recv: null, dens: null, temp: 28.4 }]
          : [
              {
                f: 'petrol',
                tank: (liq.find((t) => t.f === 'petrol') || liq[0]).id,
                inv: [4000, 8000, 12000][hh % 3],
                recv: null,
                dens: null,
                temp: 28,
              },
              {
                f: 'diesel',
                tank: (liq.find((t) => t.f === 'diesel') || liq[0]).id,
                inv: [8000, 12000, 4000][hh % 3],
                recv: null,
                dens: null,
                temp: 28,
              },
            ];
      const done = ['otp', 'closed', 'mis'].includes(stt);
      chambers.forEach((x, idx) => {
        const dv =
          stt === 'mis' && idx === 0
            ? -(0.012 + (hh % 5) / 1000)
            : (((hh + idx) % 7) - 3) / 1000;
        x.recv = done || stt === 'unl' ? Math.round(x.inv * (1 + dv)) : null;
        x.dens =
          x.f === 'lpg'
            ? null
            : +(x.f === 'petrol' ? 742.6 + (hh % 30) / 10 : 832.4 + (hh % 40) / 10).toFixed(1);
        x.temp = +(27 + (hh % 60) / 10).toFixed(1);
      });
      const day = k === 0 ? '13 Dec' : ['12 Dec', '11 Dec', '10 Dec'][(k - 1) % 3];
      out.push({
        id: 'DEC-' + id++,
        site: c,
        depot: getDepotForStation(c),
        inv: 'INV-' + (400000 + (hh % 99999)),
        veh: makePlate(c, hh),
        tr: TRANSPORTERS[hh % TRANSPORTERS.length],
        ch: chambers,
        st: stt,
        created: `${day}, 0${5 + (hh % 4)}:${String(10 + (hh % 49))}`,
        arr: stt === 'disp' ? null : `${day}, ${10 + (hh % 3)}:${String(10 + (hh % 45))}`,
        start: done || stt === 'unl' ? `${10 + (hh % 3)}:${String(25 + (hh % 30))}` : null,
        end: done ? `${11 + (hh % 3)}:${String(5 + (hh % 50)).padStart(2, '0')}` : null,
        delay: stt === 'mis' ? 'Heavy traffic on NH-48; tanker reached late' : '',
        otp: String(100000 + ((hh * 7) % 899999)),
      });
    }
  });
  return out;
}

export function isDecantationMismatch(chambers: DecantationChamber[], tolerancePct = 1): boolean {
  return chambers.some((x) => {
    if (x.recv == null || x.inv <= 0) return false;
    return Math.abs((x.recv - x.inv) / x.inv) * 100 > tolerancePct;
  });
}

// ---- Reconciliation Report ----

export function getReconciliationRows(
  codes: string[],
  mode: 'daily' | 'monthly' | 'custom',
  p: PeriodState
): ReconciliationRow[] {
  const raw: ReconciliationRow[] = [];
  const dCount = getPeriodDays(p);
  const buckets: Array<[string, number]> =
    mode === 'monthly'
      ? [
          ['Oct 2026', 31],
          ['Nov 2026', 30],
          ['Dec 2026 (MTD)', 13],
        ]
      : mode === 'custom'
      ? [[formatRangeText(p.start, p.end), dCount]]
      : Array.from({ length: Math.min(dCount, 31) }, (_, i) => [
          formatDayMonth(addDays(p.end, -i)),
          1,
        ]);

  codes.forEach((c) => {
    const s = BASE_STATIONS[c];
    const ts = s.tanks;
    const perFuelCount: Record<FuelKey, number> = {
      petrol: ts.filter((t) => t.f === 'petrol').length || 1,
      diesel: ts.filter((t) => t.f === 'diesel').length || 1,
      lpg: ts.filter((t) => t.f === 'lpg').length || 1,
    };
    buckets.forEach(([bucket, nd]) => {
      ts.forEach((t) => {
        const h = hashStr(c + bucket + t.id);
        const share = 1 / perFuelCount[t.f];
        const baseDaily = t.f === 'lpg' ? 900 : t.f === 'petrol' ? 3000 : 3600;
        const disp = Math.round(baseDaily * s.k * share * nd * (0.85 + (h % 30) / 100));
        const ptest = Math.round(5 * Math.max(1, Math.round(4 * share)) * nd);
        const su = t.f === 'diesel' ? Math.round((h % 3 === 0 ? 40 : 0) * nd * share) : 0;
        const recv =
          nd > 1
            ? Math.round((disp * 0.98) / 4000) * 4000
            : h % 4 === 0
            ? [8000, 12000][h % 2]
            : 0;
        const open = Math.round(t.c * (0.35 + (h % 40) / 100));
        const sales = Math.max(1, disp - ptest - su);
        const book = open + recv - disp + ptest;
        const bad = h % 23 === 5;
        const vp = bad ? -(1.15 + (h % 9) / 10) : ((h % 13) - 6) / 12;
        const atg = Math.round(book + (sales * vp) / 100);
        const variance = atg - book;
        raw.push({
          site: c,
          bucket,
          tankId: t.id,
          fuel: t.f,
          open,
          recv,
          disp,
          ptest,
          su,
          sales,
          book,
          atg,
          variance,
          variancePct: (variance / sales) * 100,
        });
      });
    });
  });

  // Insert product subtotals when a site+bucket has 2+ tanks of the same product
  const withSubtotals: ReconciliationRow[] = [];
  let i = 0;
  while (i < raw.length) {
    const first = raw[i];
    const group = [first];
    let j = i + 1;
    while (
      j < raw.length &&
      raw[j].site === first.site &&
      raw[j].bucket === first.bucket &&
      raw[j].fuel === first.fuel
    ) {
      group.push(raw[j]);
      j++;
    }
    group.forEach((r) => withSubtotals.push(r));
    if (group.length > 1) {
      const sum = (k: 'open' | 'recv' | 'disp' | 'ptest' | 'su' | 'sales' | 'book' | 'atg' | 'variance') =>
        group.reduce((a, x) => a + x[k], 0);
      const sales = sum('sales');
      const variance = sum('variance');
      withSubtotals.push({
        site: first.site,
        bucket: first.bucket,
        tankId: 'All tanks',
        fuel: first.fuel,
        open: sum('open'),
        recv: sum('recv'),
        disp: sum('disp'),
        ptest: sum('ptest'),
        su: sum('su'),
        sales,
        book: sum('book'),
        atg: sum('atg'),
        variance,
        variancePct: sales ? (variance / sales) * 100 : 0,
        isSubtotal: true,
      });
    }
    i = j;
  }

  return withSubtotals;
}

export function getReconciliationStatus(
  row: ReconciliationRow,
  tolerancePct: number,
  options?: { shift?: ShiftName; atgOffline?: boolean }
): 'within_tolerance' | 'mismatch' | 'pending_reading' | 'not_reconciled' {
  if (options?.atgOffline) {
    return 'pending_reading';
  }
  if (options?.shift === 'Evening' && row.bucket === formatDayMonth(END_DATE)) {
    return 'not_reconciled';
  }
  if (Math.abs(row.variancePct) > tolerancePct) {
    return 'mismatch';
  }
  return 'within_tolerance';
}

// ---- Sales Report Rows (Full Ledger) ----

const REPORT_PAY_POOL: PaymentMode[] = [
  'UPI',
  'UPI',
  'Cash',
  'Credit Card',
  'Fleet Card',
  'UPI',
  'Cash',
  'Credit Card',
];

export function getSalesReportRows(codes: string[], p: PeriodState): TransactionRecord[] {
  const nd = Math.max(1, Math.min(getPeriodDays(p), 31));
  const per = codes.length > 5 ? 14 : 40;
  const key = codes.join(',') + p.preset + p.shift + p.start.getTime();
  const rows: TransactionRecord[] = [];

  codes.forEach((c) => {
    const nz = getLiveNozzles(c);
    const s = BASE_STATIONS[c];
    for (let i = 0; i < per; i++) {
      const h = hashStr(c + 's' + i + key);
      const z = nz[h % nz.length];
      const d = addDays(p.end, -Math.floor((i * nd) / per));
      let hr = h % 24;
      if (p.shift !== 'All shifts') {
        const w = SHIFTS[p.shift].hours!;
        hr = w[0] < w[1] ? w[0] + (h % (w[1] - w[0])) : (w[0] + (h % 8)) % 24;
      }
      const shift: 'Morning' | 'Evening' | 'Night' =
        hr >= 6 && hr < 14 ? 'Morning' : hr >= 14 && hr < 22 ? 'Evening' : 'Night';
      const pr = h % 37;
      const pay: PaymentMode =
        pr === 0
          ? 'Pump Test'
          : pr === 1 && z.f === 'diesel'
          ? 'Self Use'
          : REPORT_PAY_POOL[(h >> 2) % REPORT_PAY_POOL.length];
      const qty =
        pay === 'Pump Test'
          ? 5
          : +(
              (z.f === 'lpg' ? 8 : z.f === 'diesel' ? 12 : 4) +
              ((h % 5000) / 100) * (z.f === 'diesel' ? 2.4 : 1)
            ).toFixed(2);
      const price = s.prices[z.f];
      rows.push({
        site: c,
        dateStr: formatDayMonth(d),
        time: `${String(hr).padStart(2, '0')}:${String(h % 60).padStart(2, '0')}:${String((h >> 4) % 60).padStart(2, '0')}`,
        id: `TXN-${c.slice(4)}${String(1000 + ((h + i * 37) % 8999))}`,
        shift,
        du: z.du,
        n: z.n,
        attendant: z.who || ATTENDANT_POOL[h % ATTENDANT_POOL.length],
        f: z.f,
        qty,
        price,
        amt: +(qty * price).toFixed(2),
        pay,
        veh: h % 3 ? makePlate(c, h) : '',
        mob: h % 4 === 1 ? `9${h % 9}•••••${String(h % 1000).padStart(3, '0')}` : '',
      });
    }
  });

  return rows.sort((a, b) => (a.dateStr === b.dateStr ? (a.time < b.time ? 1 : -1) : a.dateStr < b.dateStr ? 1 : -1));
}

// ---- Devices ----

export function getDevicesForSite(code: string): DeviceRecord[] {
  const s = BASE_STATIONS[code];
  const h = hashStr(code + 'dv');
  const siteIndex = STATION_CODES.indexOf(code);
  const ip = (n: number) => `192.168.${10 + (siteIndex % 40)}.${n}`;
  const list: DeviceRecord[] = [];

  const add = (t: DeviceType, id: string, on: boolean, note = '', hasIp = true) => {
    const hh = hashStr(code + id);
    list.push({
      site: code,
      t,
      id,
      ip: hasIp ? ip(10 + list.length) : '—',
      on,
      last: on ? 'Now' : `${12 + (hh % 50)} min ago`,
      lost: on
        ? hh % 3
          ? `${String(1 + (hh % 12)).padStart(2, '0')} Dec 2026, ${String(hh % 24).padStart(2, '0')}:${String(hh % 60).padStart(2, '0')}`
          : '—'
        : `13 Dec 2026, 10:${String(10 + (hh % 40))}`,
      down: on
        ? hh % 3
          ? `00:${String(hh % 40).padStart(2, '0')}:${String(hh % 60).padStart(2, '0')}`
          : '—'
        : 'Running',
      up: on ? +(99.2 + (hh % 80) / 100).toFixed(2) : +(96 + (hh % 30) / 10).toFixed(2),
      note,
    });
  };

  add('fcc', 'FCC-01', true, 'Forecourt controller');
  add('router', 'ROUTER-01', true, '4G + fiber uplink');
  add('display', 'PRICE-DISPLAY', getPriceSyncStatus(code).displayState !== 'fail', 'LED price totem');

  const offDu = s.issues
    .filter((x) => /dispenser offline/i.test(x))
    .map((x) => x.match(/DISP-\d+/)?.[0])
    .filter(Boolean);

  getDispenserGroups(code).forEach((g) => {
    const offN = g.rows.filter((r) => r.st === 'Offline').length;
    add(
      'du',
      g.du,
      !offDu.includes(g.du),
      offN ? `${offN} nozzle offline` : `${g.rows.length} nozzles`
    );
  });

  s.tanks.forEach((t, idx) => {
    const offlineAtg = s.atg[1] < s.atg[0] && idx === s.atg[0] - 1;
    add('atg', `ATG-${t.id}`, !offlineAtg, FUELS[t.f].name, false);
  });

  ['EDC card', 'UPI soundbox', 'EDC card'].forEach((label, i) =>
    add('pay', `PAY-0${i + 1}`, !(h % 5 === i), label)
  );
  ['Forecourt canopy', 'Sales room'].forEach((label, i) =>
    add('ad', `AD-0${i + 1}`, !(h % 7 === i + 1), label)
  );
  add('ups', 'UPS-01', true, h % 9 === 2 ? 'On battery' : 'Mains');
  add('dg', 'DG-01', true, h % 4 === 0 ? 'Running' : 'Idle');

  return list;
}

// ---- Users & Compliance Activities ----

export function getInitialUsers(): UserRecord[] {
  const list: UserRecord[] = [
    {
      id: 'E001',
      name: 'Rajesh Menon',
      mob: '98200 11223',
      email: 'rajesh.menon@fuelmaster.in',
      gender: 'Male',
      role: 'Super Admin',
      sites: 'All',
      active: true,
    },
  ];
  const rmNames = ['Sunita Deshpande', 'Amit Trivedi', 'Kiran Hegde'];
  REGION_KEYS.slice(0, 3).forEach((r, i) => {
    list.push({
      id: 'E00' + (2 + i),
      name: rmNames[i],
      mob: `9${8 + (i % 2)}3${10 + i}0 4455${i}`,
      email: rmNames[i].toLowerCase().replace(/\s+/g, '.') + '@fuelmaster.in',
      gender: i === 0 ? 'Female' : 'Male',
      role: 'Regional Manager',
      sites: REGIONS[r],
      active: true,
    });
  });

  const lastNames = ['Patil', 'Shah', 'Nair', 'Gupta', 'Rao', 'Joshi', 'Iyer', 'Khan'];
  STATION_CODES.slice(0, 8).forEach((c, i) => {
    const name = `${SUPERVISORS[i % 3].split(' ')[0]} ${lastNames[i]}`;
    list.push({
      id: 'E0' + (10 + i),
      name,
      mob: `9${7 + (i % 3)}1${20 + i} 6677${i}`,
      email: name.toLowerCase().replace(/\s+/g, '.') + '@fuelmaster.in',
      gender: i % 3 ? 'Male' : 'Female',
      role: 'Site Admin',
      sites: c,
      active: true,
    });
  });

  ATTENDANT_POOL.slice(0, 14).forEach((p, i) => {
    list.push({
      id: 'E' + (100 + i),
      name: p,
      mob: `9${6 + (i % 4)}2${30 + i} 88${10 + i}`,
      email: '—',
      gender: /a$|i$/.test(p.split(' ')[0]) ? 'Female' : 'Male',
      role: 'Operator',
      sites: STATION_CODES[i % 4],
      active: i !== 11,
    });
  });
  return list;
}

export function getInitialScheduledActivities(): ScheduledActivity[] {
  return [
    {
      id: 'ACT-1',
      activity: 'W&M calibration',
      appliesTo: 'Each nozzle',
      repeats: 'Every 2 years',
      remind: '30 days before',
      recipients: 'Manager + site in-charge',
      nextDue: '25 Dec 2026 · DISP-03 · 1B',
      channels: 'App · SMS · Email',
    },
    {
      id: 'ACT-2',
      activity: 'Fire extinguisher renewal',
      appliesTo: 'Each extinguisher',
      repeats: 'Every year',
      remind: '15 days before',
      recipients: 'Site in-charge',
      nextDue: '18 Dec 2026 · 6 units',
      channels: 'App · SMS · Email',
    },
    {
      id: 'ACT-3',
      activity: 'Fire safety equipment inspection',
      appliesTo: 'Site',
      repeats: 'Every month',
      remind: '3 days before',
      recipients: 'Site in-charge',
      nextDue: '01 Jan 2027',
      channels: 'App · SMS · Email',
    },
    {
      id: 'ACT-4',
      activity: 'Explosive (PESO) licence renewal',
      appliesTo: 'Site',
      repeats: 'Every year',
      remind: '60 days before',
      recipients: 'Manager + site in-charge',
      nextDue: '14 Mar 2027',
      channels: 'App · SMS · Email',
    },
    {
      id: 'ACT-5',
      activity: 'Tank water-dip check',
      appliesTo: 'Each tank',
      repeats: 'Every day',
      remind: 'At 07:00',
      recipients: 'Site in-charge',
      nextDue: 'Tomorrow 07:00',
      channels: 'App · SMS · Email',
    },
    {
      id: 'ACT-6',
      activity: 'Air & water facility check',
      appliesTo: 'Site',
      repeats: 'Every day',
      remind: 'At 08:00',
      recipients: 'Site in-charge',
      nextDue: 'Tomorrow 08:00',
      channels: 'App · SMS · Email',
    },
    {
      id: 'ACT-7',
      activity: 'Density register',
      appliesTo: 'Each product',
      repeats: 'Every day',
      remind: 'At 08:00',
      recipients: 'Site in-charge',
      nextDue: 'Tomorrow 08:00',
      channels: 'App · SMS · Email',
    },
  ];
}

// ---- Notifications Generator ----

export function buildNotifications(
  codes: string[],
  decs: DecantationRecord[],
  p: PeriodState,
  thresholds: ThresholdSettings,
  readIds: Record<string, boolean>
): NotificationItem[] {
  const out: NotificationItem[] = [];
  let seq = 1;
  const push = (
    severity: NotificationItem['severity'],
    title: string,
    detail: string,
    time: string,
    category: NotificationItem['category']
  ) => {
    const id = `NTF-${seq++}`;
    out.push({ id, severity, title, detail, time, category, unread: !readIds[id] && seq <= 6 });
  };

  codes.forEach((c) => {
    const ps = getPriceSyncStatus(c);
    const failed = ps.nozzles.filter((n) => n.ps === 'fail');
    if (failed.length || ps.displayState === 'fail') {
      push(
        'bad',
        'Price update failed after 3 retries',
        `${c} · ${BASE_STATIONS[c].name} · ${ps.displayState === 'fail' ? 'price display + ' : ''}${failed.length} nozzle(s)`,
        '6 min ago',
        'Price'
      );
    }
  });

  decs
    .filter((d) => codes.includes(d.site) && d.st === 'otp')
    .forEach((d) =>
      push('purple', 'Decantation awaiting OTP', `${d.site} · ${d.id} · ${d.veh}`, '25 min ago', 'Decantation')
    );

  codes.forEach((c) => {
    BASE_STATIONS[c].issues.forEach((x) =>
      push('bad', 'Device offline', `${c} · ${x}`, '18 min ago', 'Devices')
    );
  });

  getReconciliationRows(codes.slice(0, 25), 'daily', p)
    .filter((r) => !r.isSubtotal && r.bucket === formatDayMonth(p.end) && Math.abs(r.variancePct) > thresholds.reconTolerance)
    .forEach((r) =>
      push(
        'bad',
        `Reconciliation mismatch ${r.variancePct.toFixed(2)}%`,
        `${r.site} · ${FUELS[r.fuel].name} ${r.tankId} · ${r.bucket}`,
        'Today 06:05',
        'Reconciliation'
      )
    );

  codes.forEach((c) => {
    BASE_STATIONS[c].tanks.forEach((t) => {
      const pct = getTankPct(t);
      if (pct < thresholds.critical) {
        push(
          'warn',
          `Tank below ${thresholds.critical}%`,
          `${c} · ${FUELS[t.f].name} ${t.id} · ${pct}%`,
          '1 h ago',
          'Stock'
        );
      }
    });
  });

  if (codes[0]) {
    push('info', 'W&M calibration due in 12 days', `${codes[0]} · DISP-03 · 1B (2-year cycle)`, 'Today 08:00', 'Compliance');
    push('warn', 'Fire extinguisher renewal due in 5 days', `${codes[0]} · 6 units`, 'Today 08:00', 'Compliance');
    push('warn', `DG fuel level low · 18%`, `${codes[Math.min(2, codes.length - 1)]} · threshold ${thresholds.dgFuelLow}%`, '42 min ago', 'Devices');
    push('bad', 'UPS running on battery', `${codes[codes.length - 1]} · mains failure 09:52`, 'Yesterday', 'Devices');
  }

  return out;
}

// ---- CSV Export Helper ----

export function buildCsvContent(headers: string[], rows: Array<Array<string | number>>): string {
  const esc = (v: string | number) => {
    const str = String(v);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}

// ---- Account-Based Authentication & Automatic Role Resolver ----

export const DEMO_AUTH_PASSWORD = 'fuelmaster2026';

export interface AuthSampleAccount {
  userId: string;
  label: string;
  department: 'Regional Management' | 'Site Operations';
  scope: string;
}

export const AUTH_SAMPLE_ACCOUNTS: AuthSampleAccount[] = [
  {
    userId: 'RM-001',
    label: 'Sunita Deshpande',
    department: 'Regional Management',
    scope: 'All 25 branches',
  },
  {
    userId: 'RO-001',
    label: 'Mahesh Patil',
    department: 'Site Operations',
    scope: 'STN-001 · Bandra West',
  },
  {
    userId: 'RO-002',
    label: 'Farhan Shah',
    department: 'Site Operations',
    scope: 'STN-002 · Wakad Exp.',
  },
];

const USER_ID_ALIASES: Record<string, string> = {
  'RM-001': 'E002',
  'RM-002': 'E003',
  'RM-003': 'E004',
  'ADMIN-001': 'E001',
  'RO-001': 'E010',
  'RO-002': 'E011',
  'RO-003': 'E012',
  'RO-004': 'E013',
  'STN-001': 'E010',
  'STN-002': 'E011',
  'STN-003': 'E012',
};

export type AuthResult =
  | {
      ok: true;
      user: {
        id: string;
        userId: string;
        name: string;
        email: string;
        role: 'Regional Manager' | 'Site In-charge';
        department: 'Regional Management' | 'Site Operations';
        assignedSite?: string;
      };
    }
  | {
      ok: false;
      error: string;
    };

export function authenticateFuelMasterAccount(
  rawUserId: string,
  rawPassword: string,
  directory: UserRecord[] = getInitialUsers()
): AuthResult {
  const trimmedId = rawUserId.trim();
  const trimmedPw = rawPassword.trim();

  if (!trimmedId || !trimmedPw) {
    return { ok: false, error: 'Please enter both your User ID and password.' };
  }

  const normalizedUpper = trimmedId.toUpperCase();
  const normalizedLower = trimmedId.toLowerCase();
  const digitsOnly = trimmedId.replace(/[\s-]/g, '');
  const mappedEmpId = USER_ID_ALIASES[normalizedUpper];

  const account = directory.find((u) => {
    if (mappedEmpId && u.id.toUpperCase() === mappedEmpId) return true;
    if (u.id.toUpperCase() === normalizedUpper) return true;
    if (u.email !== '—' && u.email.toLowerCase() === normalizedLower) return true;
    if (u.mob.replace(/\s+/g, '') === digitsOnly) return true;
    return false;
  });

  if (!account || trimmedPw !== DEMO_AUTH_PASSWORD) {
    return {
      ok: false,
      error: 'Invalid User ID or password. Please verify your credentials and try again.',
    };
  }

  if (!account.active) {
    return {
      ok: false,
      error: 'This account has been deactivated. Contact your Regional Manager or Super Admin.',
    };
  }

  if (account.role === 'Operator') {
    return {
      ok: false,
      error: 'Forecourt operator accounts do not have portal login access.',
    };
  }

  const isRegional = account.role === 'Super Admin' || account.role === 'Regional Manager';
  const assignedSite = !isRegional
    ? BASE_STATIONS[account.sites]
      ? account.sites
      : 'STN-001'
    : undefined;

  return {
    ok: true,
    user: {
      id: account.id,
      userId: mappedEmpId ? normalizedUpper : account.id,
      name: account.name,
      email: account.email,
      role: isRegional ? 'Regional Manager' : 'Site In-charge',
      department: isRegional ? 'Regional Management' : 'Site Operations',
      assignedSite,
    },
  };
}

// ---- Live Tank ATG Reading & Operational Attention Summary ----

export interface TankAtgReading {
  deviceId: string;
  online: boolean;
  lastReading: string;
  probeTempC: number;
  waterMm: number;
  uptimePct: number;
}

export function getTankAtgReading(
  siteCode: string,
  tankId: string,
  siteDevices?: DeviceRecord[]
): TankAtgReading {
  const devices = siteDevices ?? getDevicesForSite(siteCode);
  const dev = devices.find((d) => d.t === 'atg' && d.id === `ATG-${tankId}`);
  const h = hashStr(`${siteCode}|${tankId}|atg`);
  const online = dev ? dev.on : true;
  return {
    deviceId: dev?.id ?? `ATG-${tankId}`,
    online,
    lastReading: dev ? (dev.on ? 'Just now (11:12)' : dev.last) : 'Just now (11:12)',
    probeTempC: +(26.4 + (h % 38) / 10).toFixed(1),
    waterMm: online ? +(h % 6 === 0 ? 1.2 : 0.0).toFixed(1) : 0,
    uptimePct: dev?.up ?? 99.6,
  };
}

export type DecantationFilterGroup = 'all' | 'open' | 'in_progress' | 'otp' | 'closed' | 'mis';
export type DeviceStateFilter = 'all' | 'online' | 'offline';

export interface OperationalAttentionItem {
  id: 'price-sync' | 'decantation' | 'reconciliation' | 'equipment';
  category: 'Price Sync' | 'Decantation' | 'Reconciliation' | 'Equipment';
  severity: 'danger' | 'warning' | 'purple';
  title: string;
  detail: string;
  count: number;
  actionLabel: string;
  targetPage: 'operations' | 'decantation' | 'reconciliation' | 'dispensers';
  opsTab?: 'price';
  dispTab?: 'details' | 'devices';
  decantationFilter?: DecantationFilterGroup;
  reconciliationStatusFilter?: ReconciliationStatus;
  deviceStateFilter?: DeviceStateFilter;
}

export function buildOperationalAttentionItems(
  codes: string[],
  period: PeriodState,
  decantations: DecantationRecord[],
  thresholds: ThresholdSettings,
  precomputed?: {
    priceSyncList?: SitePriceSync[];
    devicesList?: DeviceRecord[];
    reconTodayRows?: ReconciliationRow[];
  }
): OperationalAttentionItem[] {
  const items: OperationalAttentionItem[] = [];
  if (!codes.length) return items;

  // 1. Price synchronization failures / retries
  const priceSyncList = precomputed?.priceSyncList ?? codes.map((c) => getPriceSyncStatus(c));
  const failedSync = priceSyncList.filter((p) => p.worstState === 'fail');
  const retrySync = priceSyncList.filter((p) => p.worstState === 'retry');
  if (failedSync.length > 0 || retrySync.length > 0) {
    const failedNozzles = failedSync.reduce(
      (sum, p) => sum + p.nozzles.filter((n) => n.ps === 'fail').length + (p.displayState === 'fail' ? 1 : 0),
      0
    );
    const retryNozzles = retrySync.reduce(
      (sum, p) => sum + p.nozzles.filter((n) => n.ps === 'retry').length,
      0
    );
    const isFail = failedSync.length > 0;
    items.push({
      id: 'price-sync',
      category: 'Price Sync',
      severity: isFail ? 'danger' : 'warning',
      title: isFail
        ? codes.length === 1
          ? `${failedNozzles} price sync failure${failedNozzles > 1 ? 's' : ''}`
          : `${failedSync.length} branch${failedSync.length > 1 ? 'es' : ''} failed price sync`
        : codes.length === 1
        ? `${retryNozzles} nozzle${retryNozzles > 1 ? 's' : ''} retrying price sync`
        : `${retrySync.length} branch${retrySync.length > 1 ? 'es' : ''} retrying price sync`,
      detail: isFail
        ? codes.length === 1
          ? failedSync[0].nozzles
              .filter((n) => n.ps === 'fail')
              .slice(0, 2)
              .map((n) => `${n.du} · ${n.n}`)
              .join(', ') || 'LED Price Totem'
          : failedSync.slice(0, 2).map((p) => p.site).join(', ')
        : codes.length === 1
        ? retrySync[0].nozzles
            .filter((n) => n.ps === 'retry')
            .slice(0, 2)
            .map((n) => `${n.du} · ${n.n}`)
            .join(', ')
        : retrySync.slice(0, 2).map((p) => p.site).join(', '),
      count: isFail ? (codes.length === 1 ? failedNozzles : failedSync.length) : codes.length === 1 ? retryNozzles : retrySync.length,
      actionLabel: 'Inspect sync',
      targetPage: 'operations',
      opsTab: 'price',
    });
  }

  // 2. Pending decantations (awaiting OTP, open unloading/dispatched, or mismatch)
  const scopedDec = decantations.filter((d) => codes.includes(d.site));
  const otpDec = scopedDec.filter((d) => d.st === 'otp');
  const openDec = scopedDec.filter((d) => d.st === 'disp' || d.st === 'unl' || d.st === 'otp');
  const misDec = scopedDec.filter((d) => d.st === 'mis');

  if (otpDec.length > 0) {
    items.push({
      id: 'decantation',
      category: 'Decantation',
      severity: 'purple',
      title: `${otpDec.length} decantation${otpDec.length > 1 ? 's' : ''} awaiting OTP`,
      detail: otpDec
        .slice(0, 2)
        .map((d) => `${d.id}${codes.length > 1 ? ` (${d.site})` : ''}`)
        .join(', '),
      count: otpDec.length,
      actionLabel: 'Authorize OTP',
      targetPage: 'decantation',
      decantationFilter: 'otp',
    });
  } else if (misDec.length > 0) {
    items.push({
      id: 'decantation',
      category: 'Decantation',
      severity: 'danger',
      title: `${misDec.length} decantation variance mismatch${misDec.length > 1 ? 'es' : ''}`,
      detail: misDec
        .slice(0, 2)
        .map((d) => `${d.id}${codes.length > 1 ? ` (${d.site})` : ''}`)
        .join(', '),
      count: misDec.length,
      actionLabel: 'Review mismatch',
      targetPage: 'decantation',
      decantationFilter: 'mis',
    });
  } else if (openDec.length > 0) {
    items.push({
      id: 'decantation',
      category: 'Decantation',
      severity: 'warning',
      title: `${openDec.length} open tanker deliver${openDec.length > 1 ? 'ies' : 'y'}`,
      detail: openDec
        .slice(0, 2)
        .map((d) => `${d.id}${codes.length > 1 ? ` (${d.site})` : ''}`)
        .join(', '),
      count: openDec.length,
      actionLabel: 'Track delivery',
      targetPage: 'decantation',
      decantationFilter: 'open',
    });
  }

  // 3. Reconciliation mismatches
  const todayLabel = formatDayMonth(period.end);
  const reconTodayRows =
    precomputed?.reconTodayRows ??
    getReconciliationRows(codes, 'daily', period).filter((r) => !r.isSubtotal && r.bucket === todayLabel);
  const reconMismatches = reconTodayRows.filter((r) => {
    const station = BASE_STATIONS[r.site];
    const atgOffline = Boolean(station && station.atg[1] < station.atg[0] && r.tankId === 'T2');
    return getReconciliationStatus(r, thresholds.reconTolerance, { shift: period.shift, atgOffline }) === 'mismatch';
  });
  const reconPending = reconTodayRows.filter((r) => {
    const station = BASE_STATIONS[r.site];
    const atgOffline = Boolean(station && station.atg[1] < station.atg[0] && r.tankId === 'T2');
    return getReconciliationStatus(r, thresholds.reconTolerance, { shift: period.shift, atgOffline }) === 'pending_reading';
  });

  if (reconMismatches.length > 0) {
    items.push({
      id: 'reconciliation',
      category: 'Reconciliation',
      severity: 'danger',
      title: `${reconMismatches.length} tank reconciliation mismatch${reconMismatches.length > 1 ? 'es' : ''}`,
      detail: reconMismatches
        .slice(0, 2)
        .map((r) => `${codes.length > 1 ? `${r.site} ` : ''}${r.tankId} (${r.variancePct > 0 ? '+' : ''}${r.variancePct.toFixed(2)}%)`)
        .join(', '),
      count: reconMismatches.length,
      actionLabel: 'Investigate',
      targetPage: 'reconciliation',
      reconciliationStatusFilter: 'mismatch',
    });
  } else if (reconPending.length > 0) {
    items.push({
      id: 'reconciliation',
      category: 'Reconciliation',
      severity: 'warning',
      title: `${reconPending.length} tank reading${reconPending.length > 1 ? 's' : ''} pending ATG`,
      detail: reconPending
        .slice(0, 2)
        .map((r) => `${codes.length > 1 ? `${r.site} ` : ''}${r.tankId}`)
        .join(', '),
      count: reconPending.length,
      actionLabel: 'Check readings',
      targetPage: 'reconciliation',
      reconciliationStatusFilter: 'pending_reading',
    });
  }

  // 4. Equipment faults (offline devices or active nozzle/dispenser faults)
  const devicesList = precomputed?.devicesList ?? codes.flatMap((c) => getDevicesForSite(c));
  const offlineDevices = devicesList.filter((d) => !d.on);
  const stationIssues = codes.flatMap((c) =>
    BASE_STATIONS[c].issues.map((iss) => (codes.length > 1 ? `${c} · ${iss}` : iss))
  );
  if (offlineDevices.length > 0) {
    items.push({
      id: 'equipment',
      category: 'Equipment',
      severity: 'danger',
      title: `${offlineDevices.length} offline forecourt device${offlineDevices.length > 1 ? 's' : ''}`,
      detail: offlineDevices
        .slice(0, 2)
        .map((d) => `${codes.length > 1 ? `${d.site} · ` : ''}${d.id} (${DEVICE_TYPES[d.t]})`)
        .join(', '),
      count: offlineDevices.length,
      actionLabel: 'View faults',
      targetPage: 'dispensers',
      dispTab: 'devices',
      deviceStateFilter: 'offline',
    });
  } else if (stationIssues.length > 0) {
    items.push({
      id: 'equipment',
      category: 'Equipment',
      severity: 'danger',
      title: `${stationIssues.length} active equipment fault${stationIssues.length > 1 ? 's' : ''}`,
      detail: stationIssues.slice(0, 2).join(', '),
      count: stationIssues.length,
      actionLabel: 'Inspect nozzles',
      targetPage: 'dispensers',
      dispTab: 'details',
      deviceStateFilter: 'all',
    });
  }

  return items;
}


