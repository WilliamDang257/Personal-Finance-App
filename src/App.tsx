import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { auth } from './services/firebase/firebaseConfig';

import { Layout } from './components/layout/Layout';
import { GuideTour } from './components/guide/GuideTour';
import { GUIDE_STEPS } from './components/guide/tourSteps';

const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage').then(module => ({ default: module.DashboardPage })));
const TransactionsPage = lazy(() => import('./features/transactions/TransactionsPage').then(module => ({ default: module.TransactionsPage })));
const AssetsPage = lazy(() => import('./features/assets/AssetsPage').then(module => ({ default: module.AssetsPage })));
const BudgetsPage = lazy(() => import('./features/budgets/BudgetsPage').then(module => ({ default: module.BudgetsPage })));
const UserGuidePage = lazy(() => import('./features/help/UserGuidePage').then(module => ({ default: module.UserGuidePage })));
const RemindersPage = lazy(() => import('./features/reminders/RemindersPage'));
const SimulatorPage = lazy(() => import('./features/simulator/SimulatorPage').then(module => ({ default: module.SimulatorPage })));
const InvestmentsPage = lazy(() => import('./features/investments/InvestmentsPage').then(module => ({ default: module.InvestmentsPage })));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then(module => ({ default: module.SettingsPage })));
const SpaceSettingsPage = lazy(() => import('./features/settings/SpaceSettingsPage').then(module => ({ default: module.SpaceSettingsPage })));
const ActivityLogPage = lazy(() => import('./features/activity/ActivityLogPage'));
const InvitePage = lazy(() => import('./features/auth/InvitePage').then(module => ({ default: module.InvitePage })));
const LoginPage = lazy(() => import('./features/auth/LoginPage').then(module => ({ default: module.LoginPage })));
const GatheringsPage = lazy(() => import('./pages/gatherings/GatheringsPage').then(module => ({ default: module.GatheringsPage })));
const GatheringDetailPage = lazy(() => import('./pages/gatherings/GatheringDetailPage').then(module => ({ default: module.GatheringDetailPage })));

import { DashboardSkeleton } from './features/dashboard/DashboardSkeleton';
import { useStore } from './hooks/useStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PINSetupDialog } from './components/auth/PINSetupDialog';
import { EncryptionService } from './services/security/EncryptionService';
import { ToastContainer } from './components/ui/ToastContainer';

function App() {
  const { initializeSync, refreshSpaces } = useStore();
  const [showPINSetup, setShowPINSetup] = useState(false);

  useEffect(() => {
    // Listen for auth changes to refresh spaces
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        const state = useStore.getState();
        const encryption = EncryptionService.getInstance();
        
        // Skip re-initialization if we're already unlocked and have keys in memory.
        // This prevents the "every 1-2 minutes" re-locking issue caused by background auth updates.
        if (!state.isLocked && encryption.hasPINKeys()) {
          console.log("[App] Auth state updated but session is already active and unlocked. Skipping re-init.");
          return;
        }

        // Execute initialization sequence
        const init = async () => {
          // 1. Fetch latest space configuration
          await refreshSpaces();

          // 2. Try to restore encryption session (keys)
          const restored = await useStore.getState().restoreEncryptionSession();
          console.log("[App] Encryption restoration result:", restored);

          if (!restored) {
            console.warn("[App] Encryption restoration failed. Forcing lock for security.");
            useStore.getState().lock();
          } else {
            console.log("[App] Encryption session restored successfully.");
            // Check if user needs to set up a PIN (first time after login)
            const settings = useStore.getState().settings;
            const activeSpace = useStore.getState().activeSpace();
            const isCloudSpace = activeSpace?.storageMode === 'cloud';
            if ((settings.security?.enabled || isCloudSpace) && !settings.security?.pin) {
              // User has encryption but no PIN — prompt to set up
              setShowPINSetup(true);
            }
          }

          // 3. Initialize cloud sync listeners only AFTER keys and spaces are ready
          initializeSync();
        };

        init().catch(console.error);
      }
    });

    return () => unsubscribe();
  }, [refreshSpaces, initializeSync]);

  const handlePINSetup = async (pin: string) => {
    const encryption = EncryptionService.getInstance();
    const pinData = await encryption.saveKeysWithPIN(pin);
    useStore.getState().updateSettings({
      security: {
        ...useStore.getState().settings.security,
        pin: pinData
      }
    });
    setShowPINSetup(false);
  };

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <PINSetupDialog
          isOpen={showPINSetup}
          onComplete={handlePINSetup}
          onCancel={() => setShowPINSetup(false)}
        />
        <GuideTour steps={GUIDE_STEPS} />
        <div>
          <Routes>
            {/* Public route - no layout */}
            <Route path="/invite" element={
              <Suspense fallback={<div className="h-screen flex items-center justify-center">Loading...</div>}>
                <InvitePage />
              </Suspense>
            } />
            <Route path="/login" element={
              <Suspense fallback={<div className="h-screen flex items-center justify-center">Loading...</div>}>
                <LoginPage />
              </Suspense>
            } />

            {/* Protected routes - with layout */}
            <Route path="/" element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <DashboardPage />
                </Suspense>
              } />
              <Route path="transactions" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <TransactionsPage />
                </Suspense>
              } />
              <Route path="assets/cash" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <AssetsPage mode={`cash` as any} />
                </Suspense>
              } />
              <Route path="assets/receivable" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <AssetsPage mode={`receivable` as any} />
                </Suspense>
              } />
              <Route path="assets/debt" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <AssetsPage mode={`debt` as any} />
                </Suspense>
              } />
              <Route path="investments" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <InvestmentsPage />
                </Suspense>
              } />
              <Route path="assets/other" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <AssetsPage mode={`other` as any} />
                </Suspense>
              } />
              {/* Backward compatibility redirects */}
              <Route path="assets/equity" element={<Navigate to="/assets/cash" replace />} />
              <Route path="assets/liability" element={<Navigate to="/assets/debt" replace />} />
              <Route path="assets" element={<Navigate to="assets/cash" replace />} />
              <Route path="budgets" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <BudgetsPage />
                </Suspense>
              } />
              <Route path="simulator" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <SimulatorPage />
                </Suspense>
              } />
              <Route path="reminders" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <RemindersPage />
                </Suspense>
              } />
              <Route path="gatherings" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <GatheringsPage />
                </Suspense>
              } />
              <Route path="gatherings/:id" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <GatheringDetailPage />
                </Suspense>
              } />
              <Route path="settings" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <SettingsPage />
                </Suspense>
              } />
              <Route path="settings/space" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <SpaceSettingsPage />
                </Suspense>
              } />
              <Route path="activity" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <ActivityLogPage />
                </Suspense>
              } />
              <Route path="user-guide" element={
                <Suspense fallback={<DashboardSkeleton />}>
                  <UserGuidePage />
                </Suspense>
              } />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Routes>
        </div>
      </ErrorBoundary>
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
