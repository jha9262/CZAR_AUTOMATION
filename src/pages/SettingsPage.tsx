import React, { useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  Edit3,
  Plus,
  Save,
  Shield,
  Sliders,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ADMIN_ROLE_INFO,
  BASE_STATIONS,
  DEPOTS,
  REGIONS,
  REGION_KEYS,
  STATION_CODES,
  SYSTEM_ALERT_RULES,
  getDepotForStation,
} from '../data/fuelmasterEngine';
import type { AdminRole, ThresholdSettings, UserRecord } from '../types/fuelmaster';
import {
  Button,
  KpiCard,
  Modal,
  PageHeader,
  SegmentedTabs,
  StatusBadge,
  type BadgeTone,
} from '../components/ui/Primitives';
import { CellText, DataTable } from '../components/ui/DataTable';

const ROLE_TONE: Record<AdminRole, BadgeTone> = {
  'Super Admin': 'danger',
  'Regional Manager': 'purple',
  'Site Admin': 'warning',
  Operator: 'neutral',
};

// ---------------- USERS & ROLES TAB ----------------
function UsersRolesTab() {
  const { users, addUser, updateUser, toggleUserActive } = useApp();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | AdminRole>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [mob, setMob] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [role, setRole] = useState<AdminRole>('Site Admin');
  const [sites, setSites] = useState('STN-001');
  const [formErr, setFormErr] = useState<string | null>(null);

  const openAdd = () => {
    setEditingUser(null);
    setName('');
    setMob('');
    setEmail('');
    setGender('Male');
    setRole('Site Admin');
    setSites('STN-001');
    setFormErr(null);
    setModalOpen(true);
  };

  const openEdit = (u: UserRecord) => {
    setEditingUser(u);
    setName(u.name);
    setMob(u.mob);
    setEmail(u.email === '—' ? '' : u.email);
    setGender(u.gender);
    setRole(u.role);
    setSites(u.sites);
    setFormErr(null);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormErr('Full name is required.');
      return;
    }
    const cleanMob = mob.replace(/\s+/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanMob)) {
      setFormErr('Enter a valid 10-digit Indian mobile number starting 6–9.');
      return;
    }
    const formattedMob = `${cleanMob.slice(0, 5)} ${cleanMob.slice(5)}`;
    if (editingUser) {
      updateUser({
        ...editingUser,
        name: name.trim(),
        mob: formattedMob,
        email: role === 'Operator' ? '—' : email.trim() || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@fuelmaster.in`,
        gender,
        role,
        sites: sites.trim() || 'STN-001',
      });
    } else {
      const nextId = `E${200 + users.length}`;
      addUser({
        id: nextId,
        name: name.trim(),
        mob: formattedMob,
        email: role === 'Operator' ? '—' : email.trim() || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@fuelmaster.in`,
        gender,
        role,
        sites: sites.trim() || 'STN-001',
        active: true,
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (q && !`${u.id} ${u.name} ${u.mob} ${u.sites} ${u.role}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, query, roleFilter]);

  const roleList: AdminRole[] = ['Super Admin', 'Regional Manager', 'Site Admin', 'Operator'];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {roleList.map((r) => {
          const count = users.filter((u) => u.role === r && u.active).length;
          return (
            <KpiCard
              key={r}
              label={r}
              icon={<Shield className="h-3.5 w-3.5" />}
              value={count}
              footerLeft={<span className="text-[11px]">{ADMIN_ROLE_INFO[r].desc}</span>}
            />
          );
        })}
      </div>

      <DataTable
        tableTestId="settings-users-table"
        density="compact"
        data={filtered}
        getRowKey={(u) => u.id}
        search={{
          value: query,
          onChange: setQuery,
          placeholder: 'Search ID, name, mobile, site...',
        }}
        filters={
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | AdminRole)}
            className="h-8 rounded-lg border border-gray-200 bg-white px-2.5 text-xs text-gray-700"
          >
            <option value="all">All roles</option>
            {roleList.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        }
        toolbarRight={
          <Button size="sm" variant="primary" onClick={openAdd} data-testid="add-user-btn">
            <UserPlus className="h-3.5 w-3.5" />
            Add User
          </Button>
        }
        pageSize={12}
        paginationLabel="users"
        empty={{
          title: 'No users found',
          description: 'Try another role or search filter.',
        }}
        columns={[
          {
            key: 'id',
            header: 'Emp ID',
            minWidth: 74,
            nowrap: true,
            sortable: true,
            sortValue: (u) => u.id,
            render: (u) => <span className="font-mono font-semibold text-gray-900">{u.id}</span>,
          },
          {
            key: 'name',
            header: 'Name',
            minWidth: 165,
            sortable: true,
            sortValue: (u) => u.name,
            render: (u) => (
              <div>
                <CellText text={u.name} maxWidthClass="max-w-[165px]" className="font-medium text-gray-900" />
                {u.email !== '—' && (
                  <CellText text={u.email} maxWidthClass="max-w-[165px]" className="text-[11px] text-gray-500" />
                )}
              </div>
            ),
          },
          {
            key: 'mobile',
            header: 'Mobile',
            minWidth: 112,
            nowrap: true,
            render: (u) => <span className="font-mono text-gray-700">{u.mob}</span>,
          },
          {
            key: 'gender',
            header: 'Gender',
            minWidth: 68,
            nowrap: true,
            sortable: true,
            sortValue: (u) => u.gender,
            render: (u) => <span className="text-gray-600">{u.gender}</span>,
          },
          {
            key: 'role',
            header: 'Role',
            preset: 'status',
            minWidth: 124,
            sortable: true,
            sortValue: (u) => u.role,
            render: (u) => <StatusBadge tone={ROLE_TONE[u.role]}>{u.role}</StatusBadge>,
          },
          {
            key: 'sites',
            header: 'Site / Scope',
            minWidth: 108,
            sortable: true,
            sortValue: (u) => u.sites,
            render: (u) => (
              <CellText text={u.sites} maxWidthClass="max-w-[118px]" className="font-medium text-gray-800" />
            ),
          },
          {
            key: 'login',
            header: 'Login',
            minWidth: 128,
            nowrap: true,
            render: (u) => (
              <span className="text-gray-600">
                {u.role === 'Operator' ? 'No login' : 'Password + daily OTP'}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            preset: 'status',
            minWidth: 82,
            sortable: true,
            sortValue: (u) => (u.active ? 'Active' : 'Inactive'),
            render: (u) => (
              <StatusBadge tone={u.active ? 'success' : 'neutral'}>
                {u.active ? 'Active' : 'Inactive'}
              </StatusBadge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            preset: 'actions',
            align: 'right',
            minWidth: 158,
            render: (u) => (
              <div className="inline-flex items-center gap-1">
                <Button size="sm" variant="secondary" onClick={() => openEdit(u)}>
                  <Edit3 className="h-3 w-3" />
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => toggleUserActive(u.id)}>
                  {u.active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Edit ${editingUser.name}` : 'Add FuelMaster User'}
        subtitle="Role-Based Access Control"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="user-form" data-testid="save-user-btn">
              {editingUser ? 'Save Changes' : 'Create User'}
            </Button>
          </>
        }
      >
        <form id="user-form" onSubmit={handleSave} className="space-y-3 text-xs">
          {formErr && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-700">{formErr}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-600 font-medium mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Suresh Kulkarni"
                className="w-full h-9 rounded-lg border border-gray-200 px-3"
              />
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Mobile Number</label>
              <input
                required
                value={mob}
                onChange={(e) => setMob(e.target.value)}
                placeholder="9820112233"
                className="w-full h-9 rounded-lg border border-gray-200 px-3 font-mono"
              />
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
                className="w-full h-9 rounded-lg border border-gray-200 px-2.5 bg-white"
              >
                {roleList.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other')}
                className="w-full h-9 rounded-lg border border-gray-200 px-2.5 bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Site / Region Scope</label>
              <input
                value={sites}
                onChange={(e) => setSites(e.target.value)}
                placeholder="STN-001 or Mumbai Metro"
                className="w-full h-9 rounded-lg border border-gray-200 px-3"
              />
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Email (non-operators)</label>
              <input
                type="email"
                disabled={role === 'Operator'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@fuelmaster.in"
                className="w-full h-9 rounded-lg border border-gray-200 px-3 disabled:bg-gray-50"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ---------------- NOTIFICATIONS TAB ----------------
function NotificationsTab() {
  const { activities, addActivity } = useApp();
  const [channels, setChannels] = useState({ inApp: true, sms: true, email: true });
  const [showAdd, setShowAdd] = useState(false);
  const [actName, setActName] = useState('');
  const [appliesTo, setAppliesTo] = useState('Site');
  const [repeats, setRepeats] = useState('Every month');
  const [remind, setRemind] = useState('7 days before');
  const [recipients, setRecipients] = useState('Site in-charge');

  const handleAddActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actName.trim()) return;
    addActivity({
      id: `ACT-${activities.length + 1}`,
      activity: actName.trim(),
      appliesTo,
      repeats,
      remind,
      recipients,
      nextDue: '01 Jan 2027',
      channels: [channels.inApp && 'App', channels.sms && 'SMS', channels.email && 'Email']
        .filter(Boolean)
        .join(' · '),
    });
    setActName('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-5">
      {/* Channels */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h2 className="text-sm font-semibold text-gray-900">Delivery Channels</h2>
        <p className="text-xs text-gray-500 mt-0.5">Active channels for operational alerts and compliance reminders</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
          {[
            { key: 'inApp' as const, label: 'In-app Alerts', desc: 'Bell drawer & badge count' },
            { key: 'sms' as const, label: 'SMS', desc: 'OTP & critical site faults' },
            { key: 'email' as const, label: 'Email', desc: 'Daily compliance & summaries' },
          ].map((c) => (
            <label
              key={c.key}
              className="flex items-start justify-between gap-2 rounded-lg border border-gray-200 bg-[#F8F9FA] p-3 cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-gray-900">{c.label}</div>
                <div className="text-[11px] text-gray-500">{c.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={channels[c.key]}
                onChange={(e) => setChannels((prev) => ({ ...prev, [c.key]: e.target.checked }))}
                className="h-4 w-4 accent-[#6246EA] mt-0.5"
              />
            </label>
          ))}
          <div className="flex items-start justify-between gap-2 rounded-lg border border-dashed border-gray-200 bg-gray-50/70 p-3 opacity-70">
            <div>
              <div className="text-xs font-semibold text-gray-700">WhatsApp</div>
              <div className="text-[11px] text-gray-500">Coming later</div>
            </div>
            <StatusBadge tone="neutral">Planned</StatusBadge>
          </div>
        </div>
      </div>

      {/* Scheduled Compliance Activities */}
      <DataTable
        tableTestId="settings-activities-table"
        data={activities}
        getRowKey={(a) => a.id}
        title="Scheduled Compliance Activities"
        subtitle="Statutory inspections, calibrations, and daily forecourt registers"
        headerRight={
          <Button size="sm" variant="primary" onClick={() => setShowAdd(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Activity
          </Button>
        }
        empty={{
          title: 'No scheduled activities',
          description: 'Add a statutory inspection or daily register reminder.',
        }}
        columns={[
          {
            key: 'activity',
            header: 'Activity',
            minWidth: 210,
            sortable: true,
            sortValue: (a) => a.activity,
            render: (a) => (
              <CellText text={a.activity} maxWidthClass="max-w-[260px]" className="font-medium text-gray-900" />
            ),
          },
          {
            key: 'appliesTo',
            header: 'Applies To',
            minWidth: 115,
            nowrap: true,
            sortable: true,
            sortValue: (a) => a.appliesTo,
            render: (a) => <span className="text-gray-600">{a.appliesTo}</span>,
          },
          {
            key: 'repeats',
            header: 'Repeats',
            minWidth: 120,
            nowrap: true,
            sortable: true,
            sortValue: (a) => a.repeats,
            render: (a) => <span className="text-gray-700">{a.repeats}</span>,
          },
          {
            key: 'remind',
            header: 'Remind',
            minWidth: 115,
            nowrap: true,
            render: (a) => <span className="text-gray-600">{a.remind}</span>,
          },
          {
            key: 'recipients',
            header: 'Recipients',
            minWidth: 150,
            render: (a) => (
              <CellText text={a.recipients} maxWidthClass="max-w-[180px]" className="text-gray-700" />
            ),
          },
          {
            key: 'nextDue',
            header: 'Next Due',
            preset: 'date',
            minWidth: 120,
            nowrap: true,
            sortable: true,
            sortValue: (a) => a.nextDue,
            render: (a) => <span className="font-medium text-gray-900 tabular-nums">{a.nextDue}</span>,
          },
          {
            key: 'channels',
            header: 'Channels',
            minWidth: 135,
            nowrap: true,
            render: (a) => <span className="text-gray-600">{a.channels}</span>,
          },
        ]}
      />

      {/* System Alert Rules */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="px-4 py-3 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">System Alert Rules</h2>
          <p className="text-xs text-gray-500">Automated triggers governed by live Thresholds settings</p>
        </div>
        <div className="divide-y divide-gray-100 text-xs">
          {SYSTEM_ALERT_RULES.map(([rule, trigger]) => (
            <div key={rule} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-gray-900">{rule}</span>
              <span className="text-gray-600">{trigger}</span>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add Compliance Activity"
        subtitle="Scheduled Reminder"
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowAdd(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="add-act-form">
              Add Activity
            </Button>
          </>
        }
      >
        <form id="add-act-form" onSubmit={handleAddActivity} className="space-y-3 text-xs">
          <div>
            <label className="block text-gray-600 font-medium mb-1">Activity Name</label>
            <input
              required
              value={actName}
              onChange={(e) => setActName(e.target.value)}
              placeholder="e.g., Earthing pit resistance test"
              className="w-full h-9 rounded-lg border border-gray-200 px-3"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-gray-600 font-medium mb-1">Applies To</label>
              <input
                value={appliesTo}
                onChange={(e) => setAppliesTo(e.target.value)}
                className="w-full h-9 rounded-lg border border-gray-200 px-3"
              />
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Repeats</label>
              <input
                value={repeats}
                onChange={(e) => setRepeats(e.target.value)}
                className="w-full h-9 rounded-lg border border-gray-200 px-3"
              />
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Remind</label>
              <input
                value={remind}
                onChange={(e) => setRemind(e.target.value)}
                className="w-full h-9 rounded-lg border border-gray-200 px-3"
              />
            </div>
            <div>
              <label className="block text-gray-600 font-medium mb-1">Recipients</label>
              <input
                value={recipients}
                onChange={(e) => setRecipients(e.target.value)}
                className="w-full h-9 rounded-lg border border-gray-200 px-3"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ---------------- THRESHOLDS TAB ----------------
function ThresholdsTab() {
  const { thresholds, setThresholds, showToast } = useApp();
  const [draft, setDraft] = useState<ThresholdSettings>(thresholds);

  const fields: Array<{ key: keyof ThresholdSettings; label: string; unit: string; step?: string; help: string }> = [
    { key: 'reorder', label: 'Tank Reorder Threshold', unit: '%', help: 'Amber reorder marker on ATG inventory bars' },
    { key: 'critical', label: 'Tank Critical Low Threshold', unit: '%', help: 'Red alert trigger when stock falls below this level' },
    { key: 'reconTolerance', label: 'Reconciliation & Decantation Tolerance', unit: '±%', step: '0.1', help: 'Variance % above this value flags a mismatch' },
    { key: 'dgFuelLow', label: 'DG Fuel Low Alert', unit: '%', help: 'Alerts site when generator tank drops below level' },
    { key: 'priceRetryInterval', label: 'Price Push Retry Interval', unit: 'min', help: 'Minutes between automatic FCC price sync retries' },
    { key: 'priceRetriesBeforeAlert', label: 'Price Retries Before Alert', unit: 'tries', help: 'Failed attempts before raising a high-severity alert' },
    { key: 'upsLoadAlarm', label: 'UPS Load Alarm', unit: '%', help: 'Triggers UPS overload warning in Device Management' },
    { key: 'upsTempAlarm', label: 'UPS Temperature Alarm', unit: '°C', help: 'Triggers UPS thermal warning' },
    { key: 'pumpTestSoonHours', label: 'Pump Test Due Soon', unit: 'hours', help: 'Amber clock indicator in live shift table' },
    { key: 'pumpTestOverdueHours', label: 'Pump Test Overdue', unit: 'hours', help: 'Red triangle indicator in live shift table' },
    { key: 'pumpTestVolume', label: 'Standard Pump Test Volume', unit: 'L', help: 'Standard 5L test returned to tank in book closing' },
    { key: 'loginOtpPerDay', label: 'Daily Login OTP Frequency', unit: '/ day', help: 'Daily OTP verification requirement for portal logins' },
  ];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setThresholds(draft);
    showToast('Thresholds saved · tank alerts, reconciliation & device limits updated');
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
    >
      <div className="px-4 py-3.5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">Operational Thresholds (12 Rules)</h2>
          <p className="text-xs text-gray-500">
            Changes apply immediately across tank inventory bars, reconciliation flags, pump tests, and device alarms.
          </p>
        </div>
        <Button type="submit" size="sm" variant="primary" data-testid="save-thresholds-btn">
          <Save className="h-3.5 w-3.5" />
          Save Thresholds
        </Button>
      </div>

      <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {fields.map((f) => (
          <div key={f.key} className="rounded-lg border border-gray-200 bg-[#F8F9FA] p-3">
            <label className="block text-xs font-semibold text-gray-900">{f.label}</label>
            <p className="text-[11px] text-gray-500 mt-0.5 mb-2">{f.help}</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step={f.step || '1'}
                value={draft[f.key]}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))
                }
                className="w-24 h-8 px-2.5 rounded-md border border-gray-200 bg-white font-mono text-xs font-semibold text-gray-900 focus:outline-none focus:border-[#6246EA]"
              />
              <span className="text-xs font-medium text-gray-500">{f.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}

// ---------------- DEPOTS & OUTLETS TAB ----------------
function DepotsOutletsTab() {
  const { openSingleBranch } = useApp();

  const depotRows = useMemo(() => {
    const out: Array<{ depot: string; region: string; outlets: string[] }> = [];
    REGION_KEYS.forEach((rk) => {
      DEPOTS[rk].forEach((depot) => {
        const linked = STATION_CODES.filter((c) => getDepotForStation(c) === depot);
        out.push({ depot, region: REGIONS[rk], outlets: linked });
      });
    });
    return out;
  }, []);

  return (
    <DataTable
      tableTestId="settings-depots-table"
      data={depotRows}
      getRowKey={(d) => d.depot}
      title="Depots & Linked Outlets (9 Depots · 25 Outlets)"
      subtitle="Regional fuel supply terminals mapped to FuelMaster retail outlets"
      columns={[
        {
          key: 'depot',
          header: 'Depot',
          minWidth: 200,
          sortable: true,
          sortValue: (d) => d.depot,
          render: (d) => (
            <CellText text={d.depot} maxWidthClass="max-w-[240px]" className="font-semibold text-gray-900" />
          ),
        },
        {
          key: 'region',
          header: 'Region',
          minWidth: 140,
          nowrap: true,
          sortable: true,
          sortValue: (d) => d.region,
          render: (d) => <span className="text-gray-700">{d.region}</span>,
        },
        {
          key: 'linkedCount',
          header: 'Linked Outlets',
          numeric: true,
          minWidth: 125,
          sortable: true,
          sortValue: (d) => d.outlets.length,
          cellClassName: 'font-semibold text-gray-900',
          render: (d) => d.outlets.length,
        },
        {
          key: 'outletCodes',
          header: 'Outlet Codes',
          minWidth: 280,
          render: (d) => (
            <div className="flex flex-wrap gap-1.5">
              {d.outlets.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => openSingleBranch(code)}
                  title={BASE_STATIONS[code].name}
                  className="px-2 py-0.5 rounded-md bg-[#F4F3FF] text-[#5925DC] hover:bg-[#EBE9FE] font-mono text-[11px] font-medium cursor-pointer"
                >
                  {code}
                </button>
              ))}
            </div>
          ),
        },
      ]}
    />
  );
}

// ---------------- MAIN SETTINGS PAGE ----------------
export function SettingsPage() {
  const { settingsTab, setSettingsTab } = useApp();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Manage FuelMaster users & roles, notification schedules, operational thresholds, and depot mappings"
        actions={
          <SegmentedTabs
            value={settingsTab}
            onChange={setSettingsTab}
            options={[
              { value: 'users', label: 'Users & Roles' },
              { value: 'notifications', label: 'Notifications' },
              { value: 'thresholds', label: 'Thresholds' },
              { value: 'depots', label: 'Depots & Outlets' },
            ]}
          />
        }
      />

      {settingsTab === 'users' && <UsersRolesTab />}
      {settingsTab === 'notifications' && <NotificationsTab />}
      {settingsTab === 'thresholds' && <ThresholdsTab />}
      {settingsTab === 'depots' && <DepotsOutletsTab />}
    </div>
  );
}
