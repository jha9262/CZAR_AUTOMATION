import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { NetworkAnalyticsPage } from './pages/NetworkAnalyticsPage';
import { OperationsPage } from './pages/OperationsPage';
import { DecantationPage } from './pages/DecantationPage';
import { ReconciliationPage } from './pages/ReconciliationPage';
import { DispensersDevicesPage } from './pages/DispensersDevicesPage';
import { ShiftOperationsPage } from './pages/ShiftOperationsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function FuelMasterRouter() {
  const { authenticated, page } = useApp();

  if (!authenticated || page === 'login') {
    return <LoginPage />;
  }

  return (
    <AppShell>
      {page === 'dashboard' && <DashboardPage />}
      {page === 'network' && <NetworkAnalyticsPage />}
      {page === 'operations' && <OperationsPage />}
      {page === 'decantation' && <DecantationPage />}
      {page === 'reconciliation' && <ReconciliationPage />}
      {page === 'dispensers' && <DispensersDevicesPage />}
      {page === 'shifts' && <ShiftOperationsPage />}
      {page === 'transactions' && <TransactionsPage />}
      {page === 'reports' && <ReportsPage />}
      {page === 'settings' && <SettingsPage />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <FuelMasterRouter />
    </AppProvider>
  );
}
