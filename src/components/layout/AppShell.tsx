import React, { useMemo, useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Network,
  Sliders,
  Fuel,
  Clock,
  Receipt,
  FileBarChart2,
  Settings,
  Search,
  Bell,
  Star,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronDown,
  LogOut,
  Building2,
  Calendar,
  Menu,
  X,
  Check,
  AlertTriangle,
  ShieldAlert,
  Flame,
  Truck,
  Scale,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  BASE_STATIONS,
  END_DATE,
  PINNED_STATIONS,
  PRESETS,
  RECENT_STATIONS,
  REGIONS,
  REGION_KEYS,
  SHIFTS,
  STATION_CODES,
  addDays,
  formatDayMonth,
  formatRangeText,
  getPeriodDays,
  getPresetLabel,
  getPresetRange,
  getReconciliationRows,
  getStationHealth,
  isSameDay,
} from '../../data/fuelmasterEngine';
import type { PageRoute, PeriodPreset, ShiftName } from '../../types/fuelmaster';
import { Button, StatusBadge, ToastBanner } from '../ui/Primitives';

type NavSectionId = 'overview' | 'operations' | 'forecourt' | 'reporting';

interface NavItem {
  id: PageRoute;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  roles: Array<'Regional Manager' | 'Site In-charge'>;
  section: NavSectionId;
}

const NAV_SECTIONS: Array<{ id: NavSectionId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'operations', label: 'Operations' },
  { id: 'forecourt', label: 'Forecourt' },
  { id: 'reporting', label: 'Reporting' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    role,
    assignedSite,
    logout,
    page,
    setPage,
    opsTab,
    setOpsTab,
    reportsTab,
    setReportsTab,
    settingsTab,
    setSettingsTab,
    globalSearch,
    setGlobalSearch,
    selectedBranches,
    setSelectedBranches,
    openSingleBranch,
    period,
    setPeriod,
    decantations,
    thresholds,
    notifications,
    markAllNotificationsRead,
    favourites,
    toggleFavourite,
    isFavourite,
    toast,
    setDecantationFilter,
    setReconciliationStatusFilter,
    setReconciliationFuelFilter,
    setDeviceStateFilter,
    setDeviceTypeFilter,
  } = useApp();

  const userDisplayName =
    currentUser?.name || (role === 'Regional Manager' ? 'Sunita Deshpande' : 'Mahesh Patil');
  const userDisplayEmail =
    currentUser?.email ||
    (role === 'Regional Manager' ? 'sunita.deshpande@fuelmaster.in' : 'mahesh.patil@fuelmaster.in');
  const userInitials = userDisplayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  const userSubtitle =
    role === 'Regional Manager' ? 'Regional Management' : `Site Operations · ${assignedSite}`;

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [branchPopOpen, setBranchPopOpen] = useState(false);
  const [periodPopOpen, setPeriodPopOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [favOpen, setFavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [branchSearch, setBranchSearch] = useState('');
  const [notifCat, setNotifCat] = useState<string>('All');

  // Period draft state inside popover
  const [draftPreset, setDraftPreset] = useState<PeriodPreset>(period.preset);
  const [draftShift, setDraftShift] = useState<ShiftName>(period.shift);
  const [draftStart, setDraftStart] = useState<Date>(period.start);
  const [draftEnd, setDraftEnd] = useState<Date>(period.end);
  const [calMonth, setCalMonth] = useState<number>(period.end.getMonth());
  const [calFresh, setCalFresh] = useState(true);

  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-pop="branch"]')) setBranchPopOpen(false);
      if (!target.closest('[data-pop="period"]')) setPeriodPopOpen(false);
      if (!target.closest('[data-pop="fav"]')) setFavOpen(false);
      if (!target.closest('[data-pop="profile"]')) setProfileOpen(false);
      if (!target.closest('[data-pop="search"]')) setSearchOpen(false);
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const awaitingOtpCount = useMemo(
    () => decantations.filter((d) => selectedBranches.includes(d.site) && d.st === 'otp').length,
    [decantations, selectedBranches]
  );

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const reconMismatchCount = useMemo(() => {
    const todayLabel = formatDayMonth(period.end);
    return getReconciliationRows(selectedBranches, 'daily', period).filter(
      (r) => !r.isSubtotal && r.bucket === todayLabel && Math.abs(r.variancePct) > thresholds.reconTolerance
    ).length;
  }, [selectedBranches, period, thresholds.reconTolerance]);

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: role === 'Site In-charge' ? 'RO Dashboard' : 'Dashboard',
      icon: <LayoutDashboard className="h-4 w-4" />,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'overview',
    },
    {
      id: 'network',
      label: 'Network Analytics',
      icon: <Network className="h-4 w-4" />,
      roles: ['Regional Manager'],
      section: 'overview',
    },
    {
      id: 'decantation',
      label: 'Decantation',
      icon: <Truck className="h-4 w-4" />,
      badge: awaitingOtpCount > 0 ? awaitingOtpCount : undefined,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'operations',
    },
    {
      id: 'reconciliation',
      label: 'Reconciliation',
      icon: <Scale className="h-4 w-4" />,
      badge: reconMismatchCount > 0 ? reconMismatchCount : undefined,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'operations',
    },
    {
      id: 'operations',
      label: 'Operations',
      icon: <Sliders className="h-4 w-4" />,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'operations',
    },
    {
      id: 'dispensers',
      label: 'Dispensers & Devices',
      icon: <Fuel className="h-4 w-4" />,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'forecourt',
    },
    {
      id: 'shifts',
      label: 'Shift Operations',
      icon: <Clock className="h-4 w-4" />,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'forecourt',
    },
    {
      id: 'transactions',
      label: 'Transactions',
      icon: <Receipt className="h-4 w-4" />,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'forecourt',
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: <FileBarChart2 className="h-4 w-4" />,
      roles: ['Regional Manager', 'Site In-charge'],
      section: 'reporting',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="h-4 w-4" />,
      roles: ['Regional Manager'],
      section: 'reporting',
    },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(role));
  const groupedNav = NAV_SECTIONS.map((sec) => ({
    ...sec,
    items: visibleNav.filter((i) => i.section === sec.id),
  })).filter((g) => g.items.length > 0);

  const curFavKey =
    page === 'operations'
      ? `operations:${opsTab}`
      : page === 'reports'
      ? `reports:${reportsTab}`
      : page === 'settings'
      ? `settings:${settingsTab}`
      : page;

  const curFavLabel = (() => {
    if (page === 'operations') {
      const map = { price: 'Price Push', decantation: 'Decantation', 'shift-assign': 'Shift Assignment', history: 'Operation History' };
      return `Operations · ${map[opsTab]}`;
    }
    if (page === 'reports') {
      const map = { overview: 'Reports Overview', sales: 'Sales Report', reconciliation: 'Reconciliation Report', summary: 'Summary Report' };
      return map[reportsTab];
    }
    if (page === 'settings') {
      const map = { users: 'Users & Roles', notifications: 'Notifications', thresholds: 'Thresholds', depots: 'Depots & Outlets' };
      return `Settings · ${map[settingsTab]}`;
    }
    const found = navItems.find((i) => i.id === page);
    return found?.label ?? 'Dashboard';
  })();

  const pinned = isFavourite(curFavKey);

  // Branch scope label
  const scopeLabel =
    role === 'Site In-charge'
      ? `${assignedSite} · ${BASE_STATIONS[assignedSite].name}`
      : selectedBranches.length === STATION_CODES.length
      ? `All branches (${STATION_CODES.length})`
      : selectedBranches.length === 1
      ? `${selectedBranches[0]} · ${BASE_STATIONS[selectedBranches[0]].name}`
      : `${selectedBranches.length} branches`;

  const scopeHealth = useMemo(() => {
    if (!selectedBranches.length) return 'warn';
    if (selectedBranches.some((c) => getStationHealth(BASE_STATIONS[c], thresholds) === 'bad')) return 'bad';
    if (selectedBranches.some((c) => getStationHealth(BASE_STATIONS[c], thresholds) === 'warn')) return 'warn';
    return 'ok';
  }, [selectedBranches, thresholds]);

  const toggleBranch = (code: string) => {
    setSelectedBranches(
      selectedBranches.includes(code)
        ? selectedBranches.filter((x) => x !== code)
        : [...selectedBranches, code]
    );
  };

  const toggleRegion = (regionKey: string) => {
    const regionCodes = STATION_CODES.filter((c) => BASE_STATIONS[c].region === regionKey);
    const allIn = regionCodes.every((c) => selectedBranches.includes(c));
    setSelectedBranches(
      allIn
        ? selectedBranches.filter((c) => !regionCodes.includes(c))
        : Array.from(new Set([...selectedBranches, ...regionCodes]))
    );
  };

  // Global quick search matches
  const searchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return { stations: [], pages: [] };
    const stations = STATION_CODES.filter(
      (c) =>
        (role === 'Regional Manager' || c === assignedSite) &&
        (c.toLowerCase().includes(q) ||
          BASE_STATIONS[c].name.toLowerCase().includes(q) ||
          BASE_STATIONS[c].city.toLowerCase().includes(q))
    ).slice(0, 5);
    const pages = visibleNav.filter((n) => n.label.toLowerCase().includes(q));
    return { stations, pages };
  }, [globalSearch, role, assignedSite, visibleNav]);

  const openPeriodPopover = () => {
    setDraftPreset(period.preset);
    setDraftShift(period.shift);
    setDraftStart(period.start);
    setDraftEnd(period.end);
    setCalMonth(period.end.getMonth());
    setCalFresh(true);
    setBranchPopOpen(false);
    setPeriodPopOpen((v) => !v);
  };

  const pickDraftPreset = (preset: PeriodPreset) => {
    setDraftPreset(preset);
    if (preset !== 'custom') {
      const [s, e] = getPresetRange(preset);
      setDraftStart(s);
      setDraftEnd(e);
      setCalMonth(e.getMonth());
    } else {
      setCalFresh(true);
    }
  };

  const pickCalendarDay = (m: number, d: number) => {
    const dt = new Date(2026, m, d);
    setDraftPreset('custom');
    if (calFresh || !isSameDay(draftStart, draftEnd)) {
      setDraftStart(dt);
      setDraftEnd(dt);
      setCalFresh(false);
    } else if (dt < draftStart) {
      setDraftStart(dt);
    } else {
      setDraftEnd(dt);
      setCalFresh(true);
    }
  };

  const applyDraftPeriod = () => {
    setPeriod({
      preset: draftPreset,
      shift: draftShift,
      start: draftStart,
      end: draftEnd,
    });
    setPeriodPopOpen(false);
  };

  const renderCalendar = () => {
    const first = new Date(2026, calMonth, 1);
    const offset = (first.getDay() + 6) % 7;
    const totalDays = new Date(2026, calMonth + 1, 0).getDate();
    const cells: React.ReactNode[] = [];
    for (let i = 0; i < offset; i++) cells.push(<span key={`b-${i}`} />);
    for (let d = 1; d <= totalDays; d++) {
      const dt = new Date(2026, calMonth, d);
      const future = dt > END_DATE;
      const inRange = dt >= draftStart && dt <= draftEnd;
      const isEdge = isSameDay(dt, draftStart) || isSameDay(dt, draftEnd);
      cells.push(
        <button
          key={d}
          type="button"
          disabled={future}
          onClick={() => pickCalendarDay(calMonth, d)}
          className={`h-7 w-7 rounded-md text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-30 disabled:pointer-events-none ${
            isEdge
              ? 'bg-[#6246EA] text-white'
              : inRange
              ? 'bg-[#F3F0FF] text-[#5238D4]'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          {d}
        </button>
      );
    }
    return (
      <div>
        <div className="flex items-center justify-between mb-2">
          <button
            type="button"
            disabled={calMonth <= 9}
            onClick={() => setCalMonth((m) => Math.max(9, m - 1))}
            className="h-7 w-7 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-35 cursor-pointer"
          >
            ‹
          </button>
          <span className="text-xs font-semibold text-gray-900">
            {first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </span>
          <button
            type="button"
            disabled={calMonth >= 11}
            onClick={() => setCalMonth((m) => Math.min(11, m + 1))}
            className="h-7 w-7 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-35 cursor-pointer"
          >
            ›
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-gray-400 mb-1">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">{cells}</div>
      </div>
    );
  };

  const healthDotColor = (h: 'bad' | 'warn' | 'ok') =>
    h === 'bad' ? 'bg-red-500' : h === 'warn' ? 'bg-amber-500' : 'bg-emerald-500';

  const notifCategories = useMemo(
    () => ['All', ...Array.from(new Set(notifications.map((n) => n.category)))],
    [notifications]
  );

  const filteredNotifs = useMemo(
    () => notifications.filter((n) => notifCat === 'All' || n.category === notifCat),
    [notifications, notifCat]
  );

  const navigateTo = (target: PageRoute) => {
    if (target === 'decantation') setDecantationFilter('all');
    if (target === 'reconciliation') {
      setReconciliationStatusFilter('all');
      setReconciliationFuelFilter('all');
    }
    if (target === 'dispensers') {
      setDeviceStateFilter('all');
      setDeviceTypeFilter('all');
    }
    setPage(target);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[#F7F7F8] border-r border-gray-200/90 select-none">
      {/* Brand Header */}
      <div className="h-[60px] px-3.5 flex items-center justify-between gap-2 border-b border-gray-200/60">
        {(!collapsed || isMobile) && (
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-2 min-w-0 text-left group cursor-pointer"
          >
            <span className="h-7 w-7 rounded-lg bg-[#6246EA] text-white inline-flex items-center justify-center shrink-0 shadow-xs">
              <Flame className="h-4 w-4" />
            </span>
            <span className="font-semibold text-[14.5px] text-gray-900 tracking-tight truncate">
              FuelMaster
            </span>
          </button>
        )}
        {collapsed && !isMobile && (
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            aria-label="FuelMaster Home"
            className="h-7 w-7 mx-auto rounded-lg bg-[#6246EA] text-white inline-flex items-center justify-center cursor-pointer"
          >
            <Flame className="h-4 w-4" />
          </button>
        )}
        {!isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="h-7 w-7 rounded-md inline-flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-200/60 transition-colors shrink-0 cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="h-8 w-8 rounded-md inline-flex items-center justify-center text-gray-500 hover:bg-gray-200/60 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3.5">
        {groupedNav.map((group, groupIdx) => (
          <div key={group.id} data-testid={`nav-group-${group.id}`} className="space-y-0.5">
            {(!collapsed || isMobile) ? (
              <div className="px-2.5 pb-1 text-[10.5px] font-semibold tracking-wider text-gray-400 uppercase">
                {group.label}
              </div>
            ) : (
              groupIdx > 0 && <div className="my-2 border-t border-gray-200" />
            )}

            {group.items.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  title={collapsed && !isMobile ? item.label : undefined}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-gray-900 font-medium shadow-[0_1px_2px_rgba(16,24,40,0.06)] border border-gray-200/80'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/50 border border-transparent'
                  }`}
                >
                  <span className={active ? 'text-[#6246EA]' : 'text-gray-400'}>{item.icon}</span>
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {item.badge != null && (
                        <span className="h-5 min-w-5 px-1.5 rounded-full bg-[#F04438] text-white text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        ))}

        {(!collapsed || isMobile) && (
          <div className="pt-4">
            <div className="pb-1.5 px-2.5 text-[10.5px] font-semibold tracking-wider text-gray-400 uppercase">
              Authorized Access
            </div>
            <div className="mx-1 rounded-lg border border-gray-200/80 bg-white px-2.5 py-2 text-xs">
              <div className="font-semibold text-gray-900">
                {role === 'Regional Manager' ? 'Regional Management' : 'Site Operations'}
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                {role === 'Regional Manager'
                  ? 'Network dashboard · 25 branches'
                  : `${assignedSite} · ${BASE_STATIONS[assignedSite].name}`}
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-2.5 border-t border-gray-200/70">
        <button
          type="button"
          onClick={() => logout('default')}
          title={collapsed && !isMobile ? 'Sign out' : undefined}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] text-gray-600 hover:text-gray-900 hover:bg-gray-200/50 transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 text-gray-400 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div ref={shellRef} className="min-h-screen flex bg-white text-gray-900">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-150 ${
          collapsed ? 'w-[64px]' : 'w-[236px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-gray-900/40"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-[260px] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-[60px] bg-white border-b border-gray-200/90 px-4 lg:px-7 flex items-center justify-between gap-3">
          {/* Left: Mobile Menu + Search */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden h-9 w-9 rounded-lg border border-gray-200 inline-flex items-center justify-center text-gray-600 hover:bg-gray-50 shrink-0 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="relative hidden sm:block flex-1 min-w-0" data-pop="search">
              <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search branches, transactions, pages..."
                aria-label="Global search"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 bg-[#F9FAFB] focus:bg-white text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#6246EA] focus:ring-2 focus:ring-[#6246EA]/15 transition-all"
              />
              {searchOpen && globalSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-11 bg-white border border-gray-200 rounded-xl shadow-lg p-2 z-50">
                  {searchMatches.stations.length === 0 && searchMatches.pages.length === 0 ? (
                    <div className="px-3 py-4 text-xs text-gray-500 text-center">
                      No matching branches or pages for “{globalSearch}”
                    </div>
                  ) : (
                    <>
                      {searchMatches.stations.length > 0 && (
                        <div className="mb-1">
                          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            Branches
                          </div>
                          {searchMatches.stations.map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() => {
                                openSingleBranch(code);
                                setSearchOpen(false);
                                setGlobalSearch('');
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs hover:bg-gray-50 text-left cursor-pointer"
                            >
                              <span className="font-medium text-gray-900">
                                <span className="font-mono text-gray-500 mr-1.5">{code}</span>
                                {BASE_STATIONS[code].name}
                              </span>
                              <span className="text-gray-400">{BASE_STATIONS[code].city}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchMatches.pages.length > 0 && (
                        <div>
                          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            Pages
                          </div>
                          {searchMatches.pages.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                navigateTo(p.id);
                                setSearchOpen(false);
                                setGlobalSearch('');
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-gray-700 hover:bg-gray-50 text-left cursor-pointer"
                            >
                              {p.icon}
                              <span>{p.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Scope Picker, Period Picker, Favourites, Notifications, Profile */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Branch Scope Picker */}
            <div className="relative" data-pop="branch">
              <button
                type="button"
                onClick={() => {
                  if (role === 'Site In-charge') return;
                  setPeriodPopOpen(false);
                  setBranchPopOpen((o) => !o);
                }}
                aria-expanded={branchPopOpen}
                className={`h-9 px-2.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                  role === 'Regional Manager' ? 'hover:bg-gray-50 cursor-pointer' : 'cursor-default bg-gray-50'
                }`}
              >
                <Building2 className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                <span className={`h-2 w-2 rounded-full shrink-0 ${healthDotColor(scopeHealth)}`} />
                <span className="max-w-[130px] sm:max-w-[170px] truncate">{scopeLabel}</span>
                {role === 'Regional Manager' && <ChevronDown className="h-3.5 w-3.5 text-gray-400 shrink-0" />}
              </button>

              {branchPopOpen && role === 'Regional Manager' && (
                <div className="absolute right-0 top-11 w-[340px] sm:w-[380px] bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="p-3 border-b border-gray-100 space-y-2.5">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={branchSearch}
                        onChange={(e) => setBranchSearch(e.target.value)}
                        placeholder="Search branch name or code..."
                        className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-gray-200 text-xs focus:outline-none focus:border-[#6246EA]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedBranches(STATION_CODES.slice())}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer ${
                          selectedBranches.length === STATION_CODES.length
                            ? 'bg-[#F3F0FF] border-[#6246EA]/30 text-[#5238D4]'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        All branches ({STATION_CODES.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedBranches(
                            STATION_CODES.filter((c) => getStationHealth(BASE_STATIONS[c], thresholds) !== 'ok')
                          )
                        }
                        className="px-2.5 py-1 rounded-md text-xs font-medium border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer"
                      >
                        Needs attention (
                        {STATION_CODES.filter((c) => getStationHealth(BASE_STATIONS[c], thresholds) !== 'ok').length})
                      </button>
                    </div>
                  </div>

                  <div className="max-h-[300px] overflow-y-auto p-2 space-y-2">
                    {branchSearch.trim() ? (
                      STATION_CODES.filter(
                        (c) =>
                          c.toLowerCase().includes(branchSearch.toLowerCase()) ||
                          BASE_STATIONS[c].name.toLowerCase().includes(branchSearch.toLowerCase()) ||
                          BASE_STATIONS[c].city.toLowerCase().includes(branchSearch.toLowerCase())
                      ).map((c) => {
                        const s = BASE_STATIONS[c];
                        const checked = selectedBranches.includes(c);
                        return (
                          <label
                            key={c}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleBranch(c)}
                              className="rounded accent-[#6246EA]"
                            />
                            <span className={`h-2 w-2 rounded-full ${healthDotColor(getStationHealth(s, thresholds))}`} />
                            <span className="font-medium text-gray-900 truncate flex-1">{s.name}</span>
                            <span className="font-mono text-[11px] text-gray-400">{c}</span>
                          </label>
                        );
                      })
                    ) : (
                      <>
                        <div>
                          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            Pinned
                          </div>
                          {PINNED_STATIONS.map((c) => {
                            const s = BASE_STATIONS[c];
                            return (
                              <label
                                key={c}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 text-xs cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedBranches.includes(c)}
                                  onChange={() => toggleBranch(c)}
                                  className="rounded accent-[#6246EA]"
                                />
                                <span
                                  className={`h-2 w-2 rounded-full ${healthDotColor(getStationHealth(s, thresholds))}`}
                                />
                                <span className="font-medium text-gray-900 truncate flex-1">{s.name}</span>
                                <span className="font-mono text-[11px] text-gray-400">{c}</span>
                              </label>
                            );
                          })}
                        </div>
                        <div>
                          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                            Recent
                          </div>
                          {RECENT_STATIONS.map((c) => {
                            const s = BASE_STATIONS[c];
                            return (
                              <label
                                key={c}
                                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 text-xs cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedBranches.includes(c)}
                                  onChange={() => toggleBranch(c)}
                                  className="rounded accent-[#6246EA]"
                                />
                                <span
                                  className={`h-2 w-2 rounded-full ${healthDotColor(getStationHealth(s, thresholds))}`}
                                />
                                <span className="font-medium text-gray-900 truncate flex-1">{s.name}</span>
                                <span className="font-mono text-[11px] text-gray-400">{c}</span>
                              </label>
                            );
                          })}
                        </div>
                        {REGION_KEYS.map((r) => {
                          const rCodes = STATION_CODES.filter((c) => BASE_STATIONS[c].region === r);
                          const countIn = rCodes.filter((c) => selectedBranches.includes(c)).length;
                          return (
                            <div key={r}>
                              <label className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-gray-600 bg-gray-50 rounded-md cursor-pointer">
                                <span className="inline-flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={countIn === rCodes.length}
                                    onChange={() => toggleRegion(r)}
                                    className="rounded accent-[#6246EA]"
                                  />
                                  {REGIONS[r]}
                                </span>
                                <span className="text-[10px] text-gray-400 tabular-nums">
                                  {countIn}/{rCodes.length}
                                </span>
                              </label>
                              <div className="pl-2 mt-0.5 space-y-0.5">
                                {rCodes.map((c) => {
                                  const s = BASE_STATIONS[c];
                                  return (
                                    <label
                                      key={c}
                                      className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-gray-50 text-xs cursor-pointer"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={selectedBranches.includes(c)}
                                        onChange={() => toggleBranch(c)}
                                        className="rounded accent-[#6246EA]"
                                      />
                                      <span
                                        className={`h-2 w-2 rounded-full ${healthDotColor(
                                          getStationHealth(s, thresholds)
                                        )}`}
                                      />
                                      <span className="text-gray-800 truncate flex-1">{s.name}</span>
                                      <span className="font-mono text-[11px] text-gray-400">{c}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                  </div>

                  <div className="px-3 py-2.5 border-t border-gray-100 bg-[#F9FAFB] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px] text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" /> OK
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-amber-500" /> Attention
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-red-500" /> Fault
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => setSelectedBranches([])}>
                        Clear
                      </Button>
                      <Button size="sm" variant="primary" onClick={() => setBranchPopOpen(false)}>
                        Apply ({selectedBranches.length})
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Period & Shift Picker */}
            <div className="relative hidden md:block" data-pop="period">
              <button
                type="button"
                onClick={openPeriodPopover}
                aria-expanded={periodPopOpen}
                className="h-9 px-2.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-medium text-gray-700 inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Calendar className="h-3.5 w-3.5 text-gray-400 shrink-0" />
                <span>
                  {getPresetLabel(period)} · {period.shift}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-gray-400 shrink-0" />
              </button>

              {periodPopOpen && (
                <div className="absolute right-0 top-11 w-[590px] bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="grid grid-cols-[155px_245px_1fr] divide-x divide-gray-100">
                    {/* Presets */}
                    <div className="p-3 space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 px-2 pb-1">
                        Date Range
                      </div>
                      {PRESETS.map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => pickDraftPreset(k)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                            draftPreset === k
                              ? 'bg-[#F3F0FF] text-[#5238D4] font-semibold'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          <div>{label}</div>
                          {k !== 'custom' && (
                            <div className="text-[10px] text-gray-400 font-mono">
                              {formatRangeText(...getPresetRange(k))}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>

                    {/* Calendar */}
                    <div className="p-3">
                      {renderCalendar()}
                      <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500 font-mono">
                        <span>{formatDayMonth(draftStart)}</span>
                        <span>→</span>
                        <span>{formatDayMonth(draftEnd)}</span>
                        <span className="text-gray-400">
                          {getPeriodDays({ preset: draftPreset, shift: draftShift, start: draftStart, end: draftEnd })}d
                        </span>
                      </div>
                    </div>

                    {/* Shift */}
                    <div className="p-3 space-y-1.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 px-1 pb-1">
                        Shift
                      </div>
                      {(Object.keys(SHIFTS) as ShiftName[]).map((sh) => (
                        <label
                          key={sh}
                          className={`flex items-start gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                            draftShift === sh
                              ? 'border-[#6246EA]/40 bg-[#F3F0FF]/70 text-gray-900'
                              : 'border-gray-100 hover:bg-gray-50 text-gray-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name="draft-shift"
                            checked={draftShift === sh}
                            onChange={() => setDraftShift(sh)}
                            className="mt-0.5 accent-[#6246EA]"
                          />
                          <div>
                            <div className="font-medium">{sh}</div>
                            <div className="text-[10.5px] text-gray-400">{SHIFTS[sh].timeRange}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="px-4 py-2.5 bg-[#F9FAFB] border-t border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-xs text-gray-500">
                      Applies to every KPI card, sales trend &amp; report
                    </span>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setPeriodPopOpen(false)}>
                        Cancel
                      </Button>
                      <Button size="sm" variant="primary" onClick={applyDraftPeriod}>
                        Apply
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pin / Favourites */}
            <div className="relative hidden sm:flex items-center" data-pop="fav">
              <button
                type="button"
                onClick={() =>
                  toggleFavourite({
                    key: curFavKey,
                    label: curFavLabel,
                    page,
                    subTab:
                      page === 'operations'
                        ? opsTab
                        : page === 'reports'
                        ? reportsTab
                        : page === 'settings'
                        ? settingsTab
                        : undefined,
                  })
                }
                aria-label={pinned ? 'Unpin page from favourites' : 'Pin page to favourites'}
                title={pinned ? 'Unpin page' : 'Pin to favourites'}
                className={`h-9 w-9 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                  pinned ? 'text-amber-500 bg-amber-50' : 'text-gray-400 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Star className={`h-4 w-4 ${pinned ? 'fill-amber-400' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setFavOpen((v) => !v)}
                aria-label="Open favourites"
                className="h-9 px-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 inline-flex items-center cursor-pointer"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {favOpen && (
                <div className="absolute right-0 top-11 w-64 bg-white border border-gray-200 rounded-xl shadow-xl p-2 z-50">
                  <div className="px-2.5 py-1.5 text-[11px] font-semibold text-gray-500 border-b border-gray-100 mb-1">
                    Pinned Pages
                  </div>
                  {favourites.length === 0 ? (
                    <div className="px-2.5 py-4 text-xs text-gray-400 text-center">No pinned pages yet</div>
                  ) : (
                    favourites.map((f) => (
                      <div
                        key={f.key}
                        className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setPage(f.page);
                            if (f.page === 'operations' && f.subTab) setOpsTab(f.subTab as any);
                            if (f.page === 'reports' && f.subTab) setReportsTab(f.subTab as any);
                            if (f.page === 'settings' && f.subTab) setSettingsTab(f.subTab as any);
                            setFavOpen(false);
                          }}
                          className="text-left text-gray-800 font-medium truncate flex-1 cursor-pointer"
                        >
                          {f.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavourite(f)}
                          aria-label={`Unpin ${f.label}`}
                          className="text-gray-400 hover:text-gray-700 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications"
              className="relative h-9 w-9 rounded-lg inline-flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifs > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#F04438] ring-2 ring-white" />
              )}
            </button>

            {/* User Profile Dropdown */}
            <div className="relative pl-1" data-pop="profile">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <div className="h-8 w-8 rounded-full bg-[#F3F0FF] text-[#6246EA] font-semibold text-xs inline-flex items-center justify-center border border-[#6246EA]/20 shrink-0">
                  {userInitials}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-semibold text-gray-900">
                    {userDisplayName}
                  </div>
                  <div className="text-[11px] text-gray-500">
                    {userSubtitle}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-gray-400 hidden sm:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-12 w-60 bg-white border border-gray-200 rounded-xl shadow-xl p-1.5 z-50 text-xs">
                  <div className="px-2.5 py-2 border-b border-gray-100 mb-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-900 truncate">{userDisplayName}</span>
                      {currentUser?.userId && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#F4F3FF] text-[#5925DC]">
                          {currentUser.userId}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-gray-500 truncate mt-0.5">
                      {userDisplayEmail}
                    </div>
                    <div className="text-[11px] text-gray-400 mt-0.5">{userSubtitle}</div>
                  </div>
                  {role === 'Regional Manager' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPage('settings');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <Settings className="h-3.5 w-3.5 text-gray-400" />
                      <span>Settings</span>
                    </button>
                  )}
                  <div className="my-1 border-t border-gray-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout('expired');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>View Session Expired</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout('default');
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-7 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="px-4 sm:px-6 lg:px-7 py-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
          <span>© 2026 FuelMaster Forecourt Management System</span>
          <span>v2.5.0 · Thu, 11 Dec 2026</span>
        </footer>
      </div>

      {/* Notifications Drawer */}
      {notifOpen && (
        <div
          className="fixed inset-0 z-50 bg-gray-900/35 flex justify-end"
          onClick={() => setNotifOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-gray-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Notifications</h2>
                <p className="text-xs text-gray-500">
                  {notifications.length} alerts across {scopeLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label="Close notifications"
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-1.5 overflow-x-auto">
              {notifCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNotifCat(cat)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                    notifCat === cat
                      ? 'bg-[#F3F0FF] text-[#5238D4]'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
              {filteredNotifs.map((n) => (
                <div
                  key={n.id}
                  className={`px-5 py-3.5 flex items-start gap-3 ${n.unread ? 'bg-[#F8F7FF]/60' : 'bg-white'}`}
                >
                  <div className="mt-0.5 shrink-0">
                    <AlertTriangle
                      className={`h-4 w-4 ${
                        n.severity === 'bad'
                          ? 'text-red-500'
                          : n.severity === 'warn'
                          ? 'text-amber-500'
                          : 'text-[#6246EA]'
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-gray-900">{n.title}</p>
                      <StatusBadge
                        tone={
                          n.severity === 'bad'
                            ? 'danger'
                            : n.severity === 'warn'
                            ? 'warning'
                            : 'purple'
                        }
                      >
                        {n.category}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">{n.detail}</p>
                    <p className="text-[11px] text-gray-400 mt-1">{n.time} · App · SMS · Email</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3 border-t border-gray-100 bg-[#F9FAFB] flex items-center justify-between">
              <Button size="sm" variant="secondary" onClick={markAllNotificationsRead}>
                Mark all read
              </Button>
              {role === 'Regional Manager' && (
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    setSettingsTab('notifications');
                    setPage('settings');
                  }}
                  className="text-xs font-medium text-[#6246EA] hover:text-[#5238D4] cursor-pointer"
                >
                  Notification settings →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <ToastBanner message={toast} />
    </div>
  );
}
