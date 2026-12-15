export type FuelKey = 'petrol' | 'diesel' | 'lpg';

export type RegionKey = 'mum' | 'pun' | 'guj' | 'ka' | 'ncr';

export type ShiftName = 'All shifts' | 'Morning' | 'Evening' | 'Night';

export type PeriodPreset = 'today' | 'yday' | '7d' | 'month' | '30d' | 'custom';

export type UserRole = 'Regional Manager' | 'Site In-charge';

export type AuthDepartment = 'Regional Management' | 'Site Operations';

export interface AuthenticatedUser {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  department: AuthDepartment;
  assignedSite?: string;
}

export type AdminRole = 'Super Admin' | 'Regional Manager' | 'Site Admin' | 'Operator';

export type NozzleStatus =
  | 'Dispensing'
  | 'Waiting'
  | 'Idle'
  | 'Locked'
  | 'Offline'
  | 'Unassigned';

export type PaymentMode =
  | 'UPI'
  | 'Cash'
  | 'Credit Card'
  | 'Fleet Card'
  | 'Self Use'
  | 'Pump Test';

export type PriceSyncState = 'ok' | 'retry' | 'fail' | 'sched';

export type DecantationStatus = 'disp' | 'unl' | 'otp' | 'closed' | 'mis';

export type DeviceType =
  | 'fcc'
  | 'router'
  | 'display'
  | 'du'
  | 'atg'
  | 'pay'
  | 'ad'
  | 'ups'
  | 'dg';

export type PageRoute =
  | 'login'
  | 'dashboard'
  | 'network'
  | 'operations'
  | 'decantation'
  | 'reconciliation'
  | 'dispensers'
  | 'shifts'
  | 'transactions'
  | 'reports'
  | 'settings';

export type ReconciliationStatus =
  | 'within_tolerance'
  | 'mismatch'
  | 'pending_reading'
  | 'not_reconciled';

export type OperationsTab = 'price' | 'decantation' | 'shift-assign' | 'history';

export type DispensersTab = 'overview' | 'details' | 'devices';

export type ReportsTab = 'overview' | 'sales' | 'reconciliation' | 'summary';

export type SettingsTab = 'users' | 'notifications' | 'thresholds' | 'depots';

export interface FuelMeta {
  key: FuelKey;
  name: string;
  ab: string;
  color: string;
}

export interface TankRecord {
  id: string;
  f: FuelKey;
  s: number; // current stock L
  c: number; // capacity L
}

export interface StationBase {
  code: string;
  name: string;
  loc: string;
  city: string;
  region: RegionKey;
  sales: number;
  volume: number;
  split: Record<FuelKey, number>;
  prices: Record<FuelKey, number>;
  nozzles: [number, number]; // [total, online]
  du: [number, number];
  atg: [number, number];
  issues: string[];
  tanks: TankRecord[];
  k: number;
}

export interface PeriodState {
  preset: PeriodPreset;
  shift: ShiftName;
  start: Date;
  end: Date;
}

export interface ThresholdSettings {
  reorder: number;
  critical: number;
  reconTolerance: number;
  dgFuelLow: number;
  priceRetryInterval: number;
  priceRetriesBeforeAlert: number;
  upsLoadAlarm: number;
  upsTempAlarm: number;
  pumpTestSoonHours: number;
  pumpTestOverdueHours: number;
  pumpTestVolume: number;
  loginOtpPerDay: number;
}

export interface LiveNozzleRow {
  site: string;
  du: string; // DISP-01
  n: string; // 1A, 2A, 1B, 1
  f: FuelKey;
  who: string | null;
  st: NozzleStatus;
  pt: number; // hours since last 5L pump test
  vol: number;
  rev: number;
}

export interface DispenserGroup {
  site: string;
  du: string;
  rows: LiveNozzleRow[];
}

export interface TransactionRecord {
  site: string;
  id: string;
  dateStr: string;
  time: string;
  du: string;
  n: string;
  f: FuelKey;
  qty: number;
  price: number;
  amt: number;
  pay: PaymentMode;
  mob: string;
  veh: string;
  attendant: string;
  shift: 'Morning' | 'Evening' | 'Night';
}

export interface TransactionEdit {
  pay?: PaymentMode;
  mob?: string;
  veh?: string;
}

export interface PricePushRecord {
  id: string;
  by: string;
  eff: string;
  branches: number;
  ok: number;
  retrying: number;
  failed: number;
  scheduled?: boolean;
}

export interface DecantationChamber {
  f: FuelKey;
  tank: string;
  inv: number;
  recv: number | null;
  dens: number | null;
  temp: number;
}

export interface DecantationRecord {
  id: string;
  site: string;
  depot: string;
  inv: string;
  veh: string;
  tr: string;
  ch: DecantationChamber[];
  st: DecantationStatus;
  created: string;
  arr: string | null;
  start: string | null;
  end: string | null;
  delay: string;
  otp: string;
}

export interface ReconciliationRow {
  site: string;
  bucket: string;
  tankId: string;
  fuel: FuelKey;
  open: number;
  recv: number;
  disp: number;
  ptest: number;
  su: number;
  sales: number;
  book: number;
  atg: number;
  variance: number;
  variancePct: number;
  isSubtotal?: boolean;
}

export interface DeviceRecord {
  site: string;
  t: DeviceType;
  id: string;
  ip: string;
  on: boolean;
  last: string;
  lost: string;
  down: string;
  up: number;
  note: string;
}

export interface UserRecord {
  id: string;
  name: string;
  mob: string;
  email: string;
  gender: 'Male' | 'Female' | 'Other';
  role: AdminRole;
  sites: string;
  active: boolean;
}

export interface ScheduledActivity {
  id: string;
  activity: string;
  appliesTo: string;
  repeats: string;
  remind: string;
  recipients: string;
  nextDue: string;
  channels: string;
}

export interface NotificationItem {
  id: string;
  severity: 'bad' | 'warn' | 'info' | 'purple';
  title: string;
  detail: string;
  time: string;
  category: 'Price' | 'Decantation' | 'Devices' | 'Reconciliation' | 'Stock' | 'Compliance';
  unread: boolean;
}

export interface ShiftAssignmentRow {
  who: string;
  nozzles: string[]; // "DISP-01|1A"
}

export interface ShiftAssignmentState {
  site: string;
  shift: 'Morning' | 'Evening' | 'Night';
  supervisor: string;
  rows: ShiftAssignmentRow[];
}

export interface ShiftHandoverRecord {
  id: string;
  site: string;
  shift: string;
  supervisor: string;
  endedAt: string;
  totalVolume: number;
  totalRevenue: number;
  nozzlesCount: number;
}

export interface FavouriteItem {
  key: string;
  label: string;
  page: PageRoute;
  subTab?: string;
}
