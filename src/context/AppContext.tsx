import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import type {
  AuthenticatedUser,
  DecantationRecord,
  DeviceType,
  DispensersTab,
  FavouriteItem,
  FuelKey,
  NozzleStatus,
  OperationsTab,
  PageRoute,
  PeriodState,
  PricePushRecord,
  ReconciliationStatus,
  ReportsTab,
  ScheduledActivity,
  SettingsTab,
  ShiftAssignmentState,
  ShiftHandoverRecord,
  ThresholdSettings,
  TransactionEdit,
  UserRecord,
  UserRole,
} from '../types/fuelmaster';
import {
  BASE_STATIONS,
  DEFAULT_THRESHOLDS,
  INITIAL_TXN_EDITS,
  STATION_CODES,
  SUPERVISORS,
  authenticateFuelMasterAccount,
  buildNotifications,
  getInitialDecantations,
  getInitialScheduledActivities,
  getInitialUsers,
  getLiveNozzles,
  getPresetRange,
  isDecantationMismatch,
  nozzleOverrideKey,
  type AuthResult,
  type DecantationFilterGroup,
  type DeviceStateFilter,
} from '../data/fuelmasterEngine';

export type AuthScreenMode = 'default' | 'loading' | 'invalid' | 'expired';

interface AppContextValue {
  // Navigation & Auth
  authenticated: boolean;
  currentUser: AuthenticatedUser | null;
  authMode: AuthScreenMode;
  setAuthMode: (m: AuthScreenMode) => void;
  authenticateAndLogin: (userId: string, password: string) => Promise<AuthResult>;
  loginAs: (role: UserRole, assignedSite?: string) => void;
  logout: (reason?: AuthScreenMode) => void;
  role: UserRole;
  assignedSite: string;
  switchRole: (role: UserRole) => void;
  page: PageRoute;
  setPage: (p: PageRoute) => void;
  opsTab: OperationsTab;
  setOpsTab: (t: OperationsTab) => void;
  dispTab: DispensersTab;
  setDispTab: (t: DispensersTab) => void;
  reportsTab: ReportsTab;
  setReportsTab: (t: ReportsTab) => void;
  settingsTab: SettingsTab;
  setSettingsTab: (t: SettingsTab) => void;
  roSubView: 'summary' | 'dispensers';
  setRoSubView: (v: 'summary' | 'dispensers') => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;

  // Cross-page deep-link filters (used by Operational Attention & Tank Detail)
  decantationFilter: DecantationFilterGroup;
  setDecantationFilter: (f: DecantationFilterGroup) => void;
  reconciliationStatusFilter: 'all' | ReconciliationStatus;
  setReconciliationStatusFilter: (f: 'all' | ReconciliationStatus) => void;
  reconciliationFuelFilter: 'all' | FuelKey;
  setReconciliationFuelFilter: (f: 'all' | FuelKey) => void;
  deviceStateFilter: DeviceStateFilter;
  setDeviceStateFilter: (f: DeviceStateFilter) => void;
  deviceTypeFilter: DeviceType | 'all';
  setDeviceTypeFilter: (f: DeviceType | 'all') => void;

  // Scope & Period
  selectedBranches: string[];
  setSelectedBranches: (codes: string[]) => void;
  openSingleBranch: (code: string) => void;
  period: PeriodState;
  setPeriod: (p: PeriodState) => void;

  // Live Operational State
  nozzleOverrides: Record<string, NozzleStatus>;
  setNozzleStatus: (site: string, du: string, n: string, status: NozzleStatus) => void;
  attendantOverrides: Record<string, string | null>;
  saveShiftAssignment: (assignment: ShiftAssignmentState) => void;
  shiftAssignments: Record<string, ShiftAssignmentState>;
  shiftResetSites: Record<string, boolean>;
  endCurrentShift: (site: string) => void;
  shiftHandovers: ShiftHandoverRecord[];

  // Transactions
  txnEdits: Record<string, TransactionEdit>;
  updateTxnEdit: (id: string, patch: Partial<TransactionEdit>) => void;

  // Operations: Price Push & Decantation
  pricePushes: PricePushRecord[];
  schedulePricePush: (effective: string, branchCount: number, updatedPrices?: Record<string, Record<string, number>>) => void;
  decantations: DecantationRecord[];
  createDecantation: (dec: Omit<DecantationRecord, 'id' | 'otp' | 'st'>) => DecantationRecord;
  updateDecantation: (id: string, patch: Partial<Omit<DecantationRecord, 'id' | 'otp'>>) => void;
  closeDecantationWithOtp: (id: string, delayReason: string) => void;

  // Settings
  thresholds: ThresholdSettings;
  setThresholds: (t: ThresholdSettings) => void;
  users: UserRecord[];
  addUser: (u: UserRecord) => void;
  updateUser: (u: UserRecord) => void;
  toggleUserActive: (id: string) => void;
  activities: ScheduledActivity[];
  addActivity: (a: ScheduledActivity) => void;

  // Notifications & Favourites & Toast
  notifications: ReturnType<typeof buildNotifications>;
  markAllNotificationsRead: () => void;
  favourites: FavouriteItem[];
  toggleFavourite: (item: FavouriteItem) => void;
  isFavourite: (key: string) => boolean;
  toast: string | null;
  showToast: (msg: string) => void;

  // Receipt printing
  printReceiptHtml: string | null;
  triggerPrintReceipt: (html: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_FAVS: FavouriteItem[] = [
  { key: 'reports:reconciliation', label: 'Reconciliation Report', page: 'reports', subTab: 'reconciliation' },
  { key: 'reports:sales', label: 'Sales Report', page: 'reports', subTab: 'sales' },
];

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [authMode, setAuthMode] = useState<AuthScreenMode>('default');
  const [role, setRole] = useState<UserRole>('Regional Manager');
  const [assignedSite, setAssignedSite] = useState<string>('STN-001');
  const [page, setPage] = useState<PageRoute>('login');
  const [opsTab, setOpsTab] = useState<OperationsTab>('price');
  const [dispTab, setDispTab] = useState<DispensersTab>('overview');
  const [reportsTab, setReportsTab] = useState<ReportsTab>('overview');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('users');
  const [roSubView, setRoSubView] = useState<'summary' | 'dispensers'>('summary');
  const [globalSearch, setGlobalSearch] = useState('');
  const [decantationFilter, setDecantationFilter] = useState<DecantationFilterGroup>('all');
  const [reconciliationStatusFilter, setReconciliationStatusFilter] = useState<'all' | ReconciliationStatus>('all');
  const [reconciliationFuelFilter, setReconciliationFuelFilter] = useState<'all' | FuelKey>('all');
  const [deviceStateFilter, setDeviceStateFilter] = useState<DeviceStateFilter>('all');
  const [deviceTypeFilter, setDeviceTypeFilter] = useState<DeviceType | 'all'>('all');

  const [selectedBranches, setSelectedBranchesState] = useState<string[]>(STATION_CODES.slice());
  const [period, setPeriod] = useState<PeriodState>(() => {
    const [start, end] = getPresetRange('7d');
    return { preset: '7d', shift: 'All shifts', start, end };
  });

  const [nozzleOverrides, setNozzleOverrides] = useState<Record<string, NozzleStatus>>({});
  const [attendantOverrides, setAttendantOverrides] = useState<Record<string, string | null>>({});
  const [shiftAssignments, setShiftAssignments] = useState<Record<string, ShiftAssignmentState>>({});
  const [shiftResetSites, setShiftResetSites] = useState<Record<string, boolean>>({});
  const [shiftHandovers, setShiftHandovers] = useState<ShiftHandoverRecord[]>([
    {
      id: 'SH-1042',
      site: 'STN-001',
      shift: 'Night (22:00 – 06:00)',
      supervisor: 'Farhan Shaikh',
      endedAt: '13 Dec 2026, 06:00',
      totalVolume: 2184.5,
      totalRevenue: 214920,
      nozzlesCount: 10,
    },
    {
      id: 'SH-1041',
      site: 'STN-001',
      shift: 'Evening (14:00 – 22:00)',
      supervisor: 'Lata Pawar',
      endedAt: '12 Dec 2026, 22:00',
      totalVolume: 4812.0,
      totalRevenue: 472310,
      nozzlesCount: 10,
    },
  ]);

  const [txnEdits, setTxnEdits] = useState<Record<string, TransactionEdit>>(INITIAL_TXN_EDITS);

  const [pricePushes, setPricePushes] = useState<PricePushRecord[]>([
    {
      id: 'PP-0192',
      by: 'Sunita Deshpande',
      eff: '13 Dec 2026, 06:00',
      branches: 25,
      ok: 23,
      retrying: 1,
      failed: 1,
    },
    {
      id: 'PP-0191',
      by: 'Sunita Deshpande',
      eff: '12 Dec 2026, 06:00',
      branches: 25,
      ok: 25,
      retrying: 0,
      failed: 0,
    },
  ]);

  const [decantations, setDecantations] = useState<DecantationRecord[]>(() => getInitialDecantations());
  const [thresholds, setThresholds] = useState<ThresholdSettings>(DEFAULT_THRESHOLDS);
  const [users, setUsers] = useState<UserRecord[]>(() => getInitialUsers());
  const [activities, setActivities] = useState<ScheduledActivity[]>(() => getInitialScheduledActivities());
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [printReceiptHtml, setPrintReceiptHtml] = useState<string | null>(null);

  const [favourites, setFavourites] = useState<FavouriteItem[]>(() => {
    try {
      const raw = localStorage.getItem('fm.favs.v1');
      return raw ? JSON.parse(raw) : DEFAULT_FAVS;
    } catch {
      return DEFAULT_FAVS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('fm.favs.v1', JSON.stringify(favourites));
    } catch {
      // ignore storage quota
    }
  }, [favourites]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const setSelectedBranches = useCallback(
    (codes: string[]) => {
      if (role === 'Site In-charge') {
        setSelectedBranchesState([assignedSite]);
        return;
      }
      setSelectedBranchesState(codes);
    },
    [role, assignedSite]
  );

  const openSingleBranch = useCallback((code: string) => {
    setSelectedBranchesState([code]);
    setPage('dashboard');
  }, []);

  const switchRole = useCallback(
    (nextRole: UserRole) => {
      setRole(nextRole);
      if (nextRole === 'Site In-charge') {
        const target = selectedBranches.length === 1 ? selectedBranches[0] : assignedSite;
        setAssignedSite(target);
        setSelectedBranchesState([target]);
        if (page === 'network' || page === 'settings') {
          setPage('dashboard');
        }
        showToast(`Switched to Site In-charge (${target} · ${BASE_STATIONS[target].name})`);
      } else {
        setSelectedBranchesState(STATION_CODES.slice());
        showToast('Switched to Regional Manager (25 branches)');
      }
    },
    [assignedSite, page, selectedBranches, showToast]
  );

  const authenticateAndLogin = useCallback(
    async (userId: string, password: string): Promise<AuthResult> => {
      setAuthMode('loading');
      await new Promise((resolve) => setTimeout(resolve, 420));
      const result = authenticateFuelMasterAccount(userId, password, users);
      if (!result.ok) {
        setAuthMode('invalid');
        return result;
      }

      const authUser = result.user;
      setCurrentUser(authUser);
      setRole(authUser.role);
      setAuthenticated(true);
      setAuthMode('default');

      if (authUser.role === 'Site In-charge') {
        const site = authUser.assignedSite || 'STN-001';
        setAssignedSite(site);
        setSelectedBranchesState([site]);
        setRoSubView('summary');
        setPage('dashboard');
        showToast(
          `Signed in as ${authUser.name} (${authUser.department} · ${site})`
        );
      } else {
        setSelectedBranchesState(STATION_CODES.slice());
        setPage('dashboard');
        showToast(
          `Signed in as ${authUser.name} (${authUser.department} · 25 branches)`
        );
      }
      return result;
    },
    [showToast, users]
  );

  const loginAs = useCallback(
    (targetRole: UserRole, site = 'STN-001') => {
      const fallbackUser: AuthenticatedUser =
        targetRole === 'Regional Manager'
          ? {
              id: 'E002',
              userId: 'RM-001',
              name: 'Sunita Deshpande',
              email: 'sunita.deshpande@fuelmaster.in',
              role: 'Regional Manager',
              department: 'Regional Management',
            }
          : {
              id: 'E010',
              userId: 'RO-001',
              name: 'Mahesh Patil',
              email: 'mahesh.patil@fuelmaster.in',
              role: 'Site In-charge',
              department: 'Site Operations',
              assignedSite: site,
            };
      setCurrentUser(fallbackUser);
      setRole(targetRole);
      setAuthenticated(true);
      setAuthMode('default');
      if (targetRole === 'Site In-charge') {
        setAssignedSite(site);
        setSelectedBranchesState([site]);
      } else {
        setSelectedBranchesState(STATION_CODES.slice());
      }
      setPage('dashboard');
      showToast(
        targetRole === 'Regional Manager'
          ? `Signed in as ${fallbackUser.name} (Regional Management)`
          : `Signed in as ${fallbackUser.name} (Site Operations · ${site})`
      );
    },
    [showToast]
  );

  const logout = useCallback((reason: AuthScreenMode = 'default') => {
    setAuthenticated(false);
    setCurrentUser(null);
    setAuthMode(reason);
    setPage('login');
  }, []);

  const setNozzleStatus = useCallback(
    (site: string, du: string, n: string, status: NozzleStatus) => {
      setNozzleOverrides((prev) => ({
        ...prev,
        [nozzleOverrideKey(site, du, n)]: status,
      }));
    },
    []
  );

  const saveShiftAssignment = useCallback(
    (assignment: ShiftAssignmentState) => {
      setShiftAssignments((prev) => ({ ...prev, [assignment.site]: assignment }));
      const live = getLiveNozzles(assignment.site);
      const nextAtt: Record<string, string | null> = {};
      const nextSt: Record<string, NozzleStatus> = {};
      live.forEach((r) => {
        const key = `${r.du}|${r.n}`;
        const owner = assignment.rows.find((row) => row.nozzles.includes(key));
        const oKey = nozzleOverrideKey(assignment.site, r.du, r.n);
        nextAtt[oKey] = owner ? owner.who : null;
        if (!owner && r.st !== 'Offline' && r.st !== 'Locked') {
          nextSt[oKey] = 'Unassigned';
        } else if (owner && r.st === 'Unassigned') {
          nextSt[oKey] = 'Idle';
        }
      });
      setAttendantOverrides((prev) => ({ ...prev, ...nextAtt }));
      setNozzleOverrides((prev) => ({ ...prev, ...nextSt }));
      showToast(`Shift assignment saved for ${assignment.site} (${assignment.shift} shift)`);
    },
    [showToast]
  );

  const endCurrentShift = useCallback(
    (site: string) => {
      const rows = getLiveNozzles(site, nozzleOverrides, attendantOverrides, shiftResetSites[site]);
      const totalVolume = +rows.reduce((a, r) => a + r.vol, 0).toFixed(1);
      const totalRevenue = rows.reduce((a, r) => a + r.rev, 0);
      setShiftResetSites((prev) => ({ ...prev, [site]: true }));
      setShiftHandovers((prev) => [
        {
          id: `SH-${1043 + prev.length}`,
          site,
          shift: 'Morning (06:00 – 14:00)',
          supervisor: shiftAssignments[site]?.supervisor || SUPERVISORS[0],
          endedAt: '13 Dec 2026, 11:12',
          totalVolume,
          totalRevenue,
          nozzlesCount: rows.length,
        },
        ...prev,
      ]);
      showToast(`Morning shift ended for ${site} · totals saved and reset to 0`);
    },
    [attendantOverrides, nozzleOverrides, shiftAssignments, shiftResetSites, showToast]
  );

  const updateTxnEdit = useCallback((id: string, patch: Partial<TransactionEdit>) => {
    setTxnEdits((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), ...patch },
    }));
  }, []);

  const schedulePricePush = useCallback(
    (effective: string, branchCount: number) => {
      const nextId = `PP-0${193 + pricePushes.length}`;
      setPricePushes((prev) => [
        {
          id: nextId,
          by: currentUser?.name || (role === 'Regional Manager' ? 'Sunita Deshpande' : 'Site Admin'),
          eff: effective,
          branches: branchCount,
          ok: 0,
          retrying: 0,
          failed: 0,
          scheduled: true,
        },
        ...prev,
      ]);
      showToast(`Price push ${nextId} scheduled for ${branchCount} branch${branchCount > 1 ? 'es' : ''}`);
    },
    [currentUser?.name, pricePushes.length, role, showToast]
  );

  const createDecantation = useCallback(
    (dec: Omit<DecantationRecord, 'id' | 'otp' | 'st'>): DecantationRecord => {
      const otp = String(100000 + Math.floor(Math.random() * 899999));
      const next: DecantationRecord = {
        ...dec,
        id: `DEC-${2460 + decantations.length}`,
        st: 'disp',
        otp,
      };
      setDecantations((prev) => [next, ...prev]);
      showToast(`Decantation ${next.id} created · OTP sent to ${next.site}`);
      return next;
    },
    [decantations.length, showToast]
  );

  const updateDecantation = useCallback(
    (id: string, patch: Partial<Omit<DecantationRecord, 'id' | 'otp'>>) => {
      setDecantations((prev) =>
        prev.map((d) => (d.id === id ? { ...d, ...patch } : d))
      );
    },
    []
  );

  const closeDecantationWithOtp = useCallback(
    (id: string, delayReason: string) => {
      setDecantations((prev) =>
        prev.map((d) => {
          if (d.id !== id) return d;
          const mis = isDecantationMismatch(d.ch, thresholds.reconTolerance);
          return {
            ...d,
            st: mis ? 'mis' : 'closed',
            delay: delayReason || d.delay,
          };
        })
      );
      showToast(`${id} closed · invoice verified against ATG`);
    },
    [showToast, thresholds.reconTolerance]
  );

  const addUser = useCallback(
    (u: UserRecord) => {
      setUsers((prev) => [u, ...prev]);
      showToast(`User ${u.name} (${u.id}) added`);
    },
    [showToast]
  );

  const updateUser = useCallback(
    (u: UserRecord) => {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? u : x)));
      showToast(`Updated ${u.name} (${u.id})`);
    },
    [showToast]
  );

  const toggleUserActive = useCallback(
    (id: string) => {
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== id) return u;
          const next = !u.active;
          showToast(`${u.name} ${next ? 'activated' : 'deactivated'}`);
          return { ...u, active: next };
        })
      );
    },
    [showToast]
  );

  const addActivity = useCallback(
    (a: ScheduledActivity) => {
      setActivities((prev) => [a, ...prev]);
      showToast(`Scheduled activity "${a.activity}" added`);
    },
    [showToast]
  );

  const activeScope = useMemo(
    () => (role === 'Site In-charge' ? [assignedSite] : selectedBranches),
    [role, assignedSite, selectedBranches]
  );

  const notifications = useMemo(
    () => buildNotifications(activeScope, decantations, period, thresholds, readNotifIds),
    [activeScope, decantations, period, thresholds, readNotifIds]
  );

  const markAllNotificationsRead = useCallback(() => {
    const next: Record<string, boolean> = {};
    notifications.forEach((n) => {
      next[n.id] = true;
    });
    setReadNotifIds(next);
    showToast('All notifications marked as read');
  }, [notifications, showToast]);

  const toggleFavourite = useCallback((item: FavouriteItem) => {
    setFavourites((prev) =>
      prev.some((f) => f.key === item.key) ? prev.filter((f) => f.key !== item.key) : [...prev, item]
    );
  }, []);

  const isFavourite = useCallback(
    (key: string) => favourites.some((f) => f.key === key),
    [favourites]
  );

  const triggerPrintReceipt = useCallback((html: string) => {
    setPrintReceiptHtml(html);
    setTimeout(() => {
      window.print();
    }, 80);
  }, []);

  const value: AppContextValue = {
    authenticated,
    currentUser,
    authMode,
    setAuthMode,
    authenticateAndLogin,
    loginAs,
    logout,
    role,
    assignedSite,
    switchRole,
    page,
    setPage,
    opsTab,
    setOpsTab,
    dispTab,
    setDispTab,
    reportsTab,
    setReportsTab,
    settingsTab,
    setSettingsTab,
    roSubView,
    setRoSubView,
    globalSearch,
    setGlobalSearch,
    decantationFilter,
    setDecantationFilter,
    reconciliationStatusFilter,
    setReconciliationStatusFilter,
    reconciliationFuelFilter,
    setReconciliationFuelFilter,
    deviceStateFilter,
    setDeviceStateFilter,
    deviceTypeFilter,
    setDeviceTypeFilter,
    selectedBranches: activeScope,
    setSelectedBranches,
    openSingleBranch,
    period,
    setPeriod,
    nozzleOverrides,
    setNozzleStatus,
    attendantOverrides,
    saveShiftAssignment,
    shiftAssignments,
    shiftResetSites,
    endCurrentShift,
    shiftHandovers,
    txnEdits,
    updateTxnEdit,
    pricePushes,
    schedulePricePush,
    decantations,
    createDecantation,
    updateDecantation,
    closeDecantationWithOtp,
    thresholds,
    setThresholds,
    users,
    addUser,
    updateUser,
    toggleUserActive,
    activities,
    addActivity,
    notifications,
    markAllNotificationsRead,
    favourites,
    toggleFavourite,
    isFavourite,
    toast,
    showToast,
    printReceiptHtml,
    triggerPrintReceipt,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      {printReceiptHtml && (
        <div
          id="fm-print-receipt"
          className="hidden print:block font-mono text-xs"
          dangerouslySetInnerHTML={{ __html: printReceiptHtml }}
        />
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
