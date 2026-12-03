'use client';

import { useState, useCallback, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import AdminSidebar from './AdminSidebar';
import AdminTopbar from './AdminTopbar';
import OverviewTab from './tabs/OverviewTab';
import JobsTab from './tabs/JobsTab';
import SharedTripsTab from './tabs/SharedTripsTab';
import UsersTab from './tabs/UsersTab';
import IncompleteTab from './tabs/IncompleteTab';
import CouriersTab from './tabs/CouriersTab';
import VerificationsTab from './tabs/VerificationsTab';
import VehiclesTab from './tabs/VehiclesTab';
import TransactionsTab from './tabs/TransactionsTab';
import ApiKeysTab from './tabs/ApiKeysTab';
import VerificationDrawer, { type VerificationDecision } from './VerificationDrawer';
import JobDrawer from './JobDrawer';
import VehicleModal from './VehicleModal';

interface AdminData {
  role: string;
  name: string;
  is_active: boolean;
}

interface AdminAppProps {
  session: Session;
  adminData: AdminData;
  onLogout: () => void;
}

const TAB_TITLES: Record<string, string> = {
  overview:    'Dashboard',
  jobs:        'Jobs',
  'shared-trips': 'Shared Trips',
  users:       'Users',
  incomplete:  'Incomplete Signups',
  couriers:    'Couriers',
  verifications: 'Identity Verifications',
  vehicles:    'Registered Vehicles',
  transactions: 'Transactions',
  'api-keys':  'API Keys',
};

type TabKey = 'overview' | 'jobs' | 'shared-trips' | 'users' | 'incomplete' | 'couriers' | 'verifications' | 'vehicles' | 'transactions' | 'api-keys';

export default function AdminApp({ session, adminData, onLogout }: AdminAppProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [initialisedTabs, setInitialisedTabs] = useState<Set<TabKey>>(new Set<TabKey>(['overview']));
  const [lastUpdated, setLastUpdated] = useState(`Updated ${new Date().toLocaleTimeString()}`);
  const [pendingBadge, setPendingBadge] = useState(0);
  const [verifyBadge, setVerifyBadge] = useState(0);
  const [incompleteBadge, setIncompleteBadge] = useState(0);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null);
  const [drawerUserName, setDrawerUserName] = useState('');
  // A person can have several Didit attempts; the Verifications tab opens one
  // specific session, the Couriers tab opens the courier's latest.
  const [drawerSessionId, setDrawerSessionId] = useState<string | null>(null);

  // Job details drawer
  const [jobDrawerOpen, setJobDrawerOpen] = useState(false);
  const [jobDrawerId, setJobDrawerId] = useState<number | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalVehicleId, setModalVehicleId] = useState<string | null>(null);
  const [modalTitle, setModalTitle] = useState('');

  const [refreshKey, setRefreshKey] = useState(0);

  // The latest approve/decline. The Verifications tab updates that row in place:
  // remounting it would lose the admin's scroll position, search and filter.
  const [lastDecision, setLastDecision] = useState<VerificationDecision | null>(null);
  const handleDecided = useCallback((decision: VerificationDecision) => {
    setLastDecision(decision);
    setVerifyBadge(n => Math.max(0, n - 1)); // only In Review sessions can be decided
  }, []);

  const adminName = adminData?.name || session.user?.email?.split('@')[0] || 'Admin';
  const adminRole = adminData?.role || 'staff';
  const currentToken = session.access_token;

  // Set only by the API Keys tab while it is mounted: it asks before a one-time key that is
  // being created, or not copied yet, is lost by unmounting the tab.
  const apiKeysLeaveGuardRef = useRef<(() => boolean) | null>(null);
  const registerApiKeysLeaveGuard = useCallback((guard: () => boolean) => {
    apiKeysLeaveGuardRef.current = guard;
    return () => {
      if (apiKeysLeaveGuardRef.current === guard) apiKeysLeaveGuardRef.current = null;
    };
  }, []);
  const canLeaveTab = () => !apiKeysLeaveGuardRef.current || apiKeysLeaveGuardRef.current();

  const handleTabChange = (tab: string) => {
    const t = tab as TabKey;
    if (t !== activeTab && !canLeaveTab()) return;
    setActiveTab(t);
    setInitialisedTabs(prev => new Set<TabKey>([...Array.from(prev), t]));
  };

  const handleRefresh = () => {
    if (!canLeaveTab()) return;
    setRefreshKey(k => k + 1);
    setInitialisedTabs(new Set<TabKey>([activeTab]));
    setLastUpdated(`Updated ${new Date().toLocaleTimeString()}`);
  };

  const openVerifyDrawer = useCallback((userId: string, name: string, sessionId?: string) => {
    setDrawerUserId(userId);
    setDrawerUserName(name);
    setDrawerSessionId(sessionId ?? null);
    setDrawerOpen(true);
  }, []);

  const openJob = useCallback((jobId: number) => {
    setJobDrawerId(jobId);
    setJobDrawerOpen(true);
  }, []);

  const closeJob = useCallback(() => setJobDrawerOpen(false), []);
  const closeVerifyDrawer = useCallback(() => setDrawerOpen(false), []);

  const openVehicleImages = useCallback((vehicleId: string, title: string) => {
    setModalVehicleId(vehicleId);
    setModalTitle(title);
    setModalOpen(true);
  }, []);

  return (
    <div id="dashboard-page">
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onLogout={() => { if (canLeaveTab()) onLogout(); }}
        adminName={adminName}
        adminRole={adminRole}
        pendingBadge={pendingBadge}
        verifyBadge={verifyBadge}
        incompleteBadge={incompleteBadge}
      />

      <div className="main">
        <AdminTopbar
          title={TAB_TITLES[activeTab] || activeTab}
          lastUpdated={lastUpdated}
          onRefresh={handleRefresh}
        />
        <div className="content">
          {activeTab === 'overview' && (
            <OverviewTab
              key={`overview-${refreshKey}`}
              onViewAllJobs={() => handleTabChange('jobs')}
              onOpenJob={openJob}
              onPendingBadge={setPendingBadge}
              token={currentToken}
            />
          )}
          {activeTab === 'jobs' && initialisedTabs.has('jobs') && (
            <JobsTab key={`jobs-${refreshKey}`} token={currentToken} onOpenJob={openJob} />
          )}
          {activeTab === 'shared-trips' && initialisedTabs.has('shared-trips') && (
            <SharedTripsTab key={`shared-trips-${refreshKey}`} token={currentToken} onOpenJob={openJob} />
          )}
          {activeTab === 'users' && initialisedTabs.has('users') && (
            <UsersTab key={`users-${refreshKey}`} token={currentToken} />
          )}
          {activeTab === 'incomplete' && initialisedTabs.has('incomplete') && (
            <IncompleteTab
              key={`incomplete-${refreshKey}`}
              token={currentToken}
              onBadge={setIncompleteBadge}
            />
          )}
          {activeTab === 'couriers' && initialisedTabs.has('couriers') && (
            <CouriersTab
              key={`couriers-${refreshKey}`}
              onOpenVerifyDrawer={openVerifyDrawer}
              token={currentToken}
            />
          )}
          {activeTab === 'verifications' && initialisedTabs.has('verifications') && (
            <VerificationsTab
              key={`verifications-${refreshKey}`}
              onOpenVerifyDrawer={openVerifyDrawer}
              onVerifyBadge={setVerifyBadge}
              lastDecision={lastDecision}
              token={currentToken}
            />
          )}
          {activeTab === 'vehicles' && initialisedTabs.has('vehicles') && (
            <VehiclesTab
              key={`vehicles-${refreshKey}`}
              onOpenVehicleImages={openVehicleImages}
              token={currentToken}
            />
          )}
          {activeTab === 'transactions' && initialisedTabs.has('transactions') && (
            <TransactionsTab key={`transactions-${refreshKey}`} token={currentToken} />
          )}
          {activeTab === 'api-keys' && initialisedTabs.has('api-keys') && adminRole === 'super_admin' && (
            <ApiKeysTab key={`api-keys-${refreshKey}`} token={currentToken} registerLeaveGuard={registerApiKeysLeaveGuard} />
          )}
        </div>
      </div>

      {/* Rendered before the verification drawer so a courier's verification,
          opened from a job, stacks on top of the job. */}
      <JobDrawer
        open={jobDrawerOpen}
        jobId={jobDrawerId}
        token={currentToken}
        onClose={closeJob}
        onOpenVerification={openVerifyDrawer}
        suspended={drawerOpen}
      />

      <VerificationDrawer
        open={drawerOpen}
        userId={drawerUserId}
        userName={drawerUserName}
        sessionId={drawerSessionId}
        onClose={closeVerifyDrawer}
        currentToken={currentToken}
        onDecided={handleDecided}
      />

      <VehicleModal
        open={modalOpen}
        vehicleId={modalVehicleId}
        title={modalTitle}
        onClose={() => setModalOpen(false)}
        currentToken={currentToken}
      />
    </div>
  );
}
