import { createHashRouter, type RouteObject } from 'react-router-dom';
import { AppShell } from '@/layout/AppShell';
import ExecutiveOverview from '@/pages/ExecutiveOverview';
import SupplierIntelligence from '@/pages/SupplierIntelligence';
import SupplierDetail from '@/pages/SupplierDetail';
import RiskCommandCenter from '@/pages/RiskCommandCenter';
import RiskCaseDetail from '@/pages/RiskCaseDetail';
import AiRecommendations from '@/pages/AiRecommendations';
import ApprovalCenter from '@/pages/ApprovalCenter';
import WhatIfSimulator from '@/pages/WhatIfSimulator';
import IntegrationCenter from '@/pages/IntegrationCenter';
import AuditCenter from '@/pages/AuditCenter';
import TenantSettings from '@/pages/TenantSettings';
import { LifecyclePage } from '@/features/lifecycle/LifecyclePage';
import { ReconciliationPage } from '@/features/reconciliation/ReconciliationPage';
import { AiUsagePage } from '@/features/admin/ai-usage/AiUsagePage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { LegacyAgentRedirect } from '@/routes/legacyRedirects';
import { MyWorkPage } from '@/features/mywork/MyWorkPage';
import NotFound from '@/pages/NotFound';
import RouteError from '@/pages/RouteError';
import Login from '@/pages/Login';
import { ProtectedRoute } from '@/auth/ProtectedRoute';
import { ROUTE_ROLES } from '@/auth/routeRoles';

export const routes: RouteObject[] = [
  { path: '/login', element: <Login />, errorElement: <RouteError fullPage /> },
  {
    path: '/',
    errorElement: <RouteError fullPage />,
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    children: [
      {
        // Pathless: a page that throws is replaced inside the shell, so navigation keeps working.
        errorElement: <RouteError />,
        children: [
          { index: true, element: <ExecutiveOverview /> },
          { path: 'my-work', element: <MyWorkPage /> },
          { path: 'agents', element: <LegacyAgentRedirect /> },
          { path: 'agents/*', element: <LegacyAgentRedirect /> },
          { path: 'suppliers', element: <SupplierIntelligence /> },
          { path: 'suppliers/:id', element: <SupplierDetail /> },
          { path: 'risk', element: <RiskCommandCenter /> },
          { path: 'risk/:id', element: <RiskCaseDetail /> },
          { path: 'recommendations', element: <AiRecommendations /> },
          { path: 'approvals', element: <ApprovalCenter /> },
          { path: 'what-if', element: <WhatIfSimulator /> },
          { path: 'lifecycle', element: <LifecyclePage /> },
          {
            path: 'integrations',
            element: (
              <ProtectedRoute roles={[...ROUTE_ROLES.integrations]}>
                <IntegrationCenter />
              </ProtectedRoute>
            ),
          },
          {
            path: 'audit',
            element: (
              <ProtectedRoute roles={[...ROUTE_ROLES.audit]}>
                <AuditCenter />
              </ProtectedRoute>
            ),
          },
          {
            path: 'reconciliation',
            element: (
              <ProtectedRoute roles={[...ROUTE_ROLES.reconciliation]}>
                <ReconciliationPage />
              </ProtectedRoute>
            ),
          },
          {
            path: 'admin/ai-usage',
            element: (
              <ProtectedRoute roles={['ADMIN']}>
                <AiUsagePage />
              </ProtectedRoute>
            ),
          },
          { path: 'profile', element: <ProfilePage /> },
          {
            path: 'settings',
            element: (
              <ProtectedRoute roles={['ADMIN']}>
                <TenantSettings />
              </ProtectedRoute>
            ),
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
];

export const createAppRouter = () => createHashRouter(routes);
