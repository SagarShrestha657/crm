import type { ReactNode } from 'react';
import { Alert, Box, Card } from '@mui/material';
import { Navigate } from 'react-router-dom';
import type { PermissionKey } from '../config/constants';
import { useAuthStore } from '../stores/useAuthStore';

interface ProtectedRouteProps {
  anyPermission?: PermissionKey[];
  children: ReactNode;
}

export function ProtectedRoute({ anyPermission, children }: ProtectedRouteProps) {
  const status = useAuthStore((s) => s.status);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace />;
  }

  if (anyPermission && !hasAnyPermission(anyPermission)) {
    return (
      <Box sx={{ py: 6 }}>
        <Card sx={{ p: 3, maxWidth: 520, mx: 'auto' }}>
          <Alert severity="warning">
            You do not have permission to view this page. Contact your Administrator if you need access.
          </Alert>
        </Card>
      </Box>
    );
  }

  return <>{children}</>;
}
