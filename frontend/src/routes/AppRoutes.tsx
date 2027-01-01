import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { PERMISSIONS } from '../config/constants';
import { AuditLogsPage } from '../pages/AuditLogsPage';
import { ClientsPage } from '../pages/ClientsPage';
import { DashboardPage } from '../pages/DashboardPage';
import { EmployeesPage } from '../pages/EmployeesPage';
import { FollowupsPage } from '../pages/FollowupsPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ReportsPage } from '../pages/ReportsPage';
import { ReviewQueuePage } from '../pages/ReviewQueuePage';
import { RolesPermissionsPage } from '../pages/RolesPermissionsPage';
import { SettingsBucketsPage } from '../pages/SettingsBucketsPage';
import { TasksPage } from '../pages/TasksPage';
import { TeamPerformancePage } from '../pages/TeamPerformancePage';
import { useAuthStore } from '../stores/useAuthStore';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRoutes() {
  const status = useAuthStore((s) => s.status);

  return (
    <Routes>
      <Route
        path="/login"
        element={status === 'authenticated' ? <Navigate to="/" replace /> : <LoginPage />}
      />

      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppShell>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route
                  path="/tasks"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN]}>
                      <TasksPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/review"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.REVIEW_VIEW_QUEUE, PERMISSIONS.REVIEW_VERIFY]}>
                      <ReviewQueuePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/followups"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.TASKS_VIEW_ALL, PERMISSIONS.TASKS_VIEW_OWN]}>
                      <FollowupsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/clients"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.CLIENTS_VIEW]}>
                      <ClientsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/team"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.TEAM_VIEW_PERFORMANCE]}>
                      <TeamPerformancePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.REPORTS_VIEW]}>
                      <ReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings/buckets"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.BUCKETS_VIEW, PERMISSIONS.BUCKETS_MANAGE]}>
                      <SettingsBucketsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/roles"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.ROLES_MANAGE]}>
                      <RolesPermissionsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/employees"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.EMPLOYEES_MANAGE]}>
                      <EmployeesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/audit-logs"
                  element={
                    <ProtectedRoute anyPermission={[PERMISSIONS.AUDIT_VIEW]}>
                      <AuditLogsPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </AppShell>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
