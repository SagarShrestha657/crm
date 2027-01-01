import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import PersonAddRoundedIcon from '@mui/icons-material/PersonAddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import LockResetRoundedIcon from '@mui/icons-material/LockResetRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import { EmployeeFormDialog } from '../components/admin/EmployeeFormDialog';
import { ResetPasswordDialog } from '../components/admin/ResetPasswordDialog';
import { DataTableCard } from '../components/common/DataTableCard';
import { PageHeader } from '../components/common/PageHeader';
import { roleService } from '../services/role.service';
import { userService } from '../services/user.service';
import { useMetaStore } from '../stores/useMetaStore';
import { useUiStore } from '../stores/useUiStore';
import type { EmployeeRecord, PermissionDefinition, RoleRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime } from '../utils/format';

export function EmployeesPage() {
  const notify = useUiStore((s) => s.notify);
  const invalidateAssignableUsers = useMetaStore((s) => s.invalidateAssignableUsers);

  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [catalog, setCatalog] = useState<PermissionDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeRecord | null>(null);
  const [resetTarget, setResetTarget] = useState<EmployeeRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersRes, rolesRes, permsRes] = await Promise.all([
        userService.listUsers(),
        roleService.listRoles(),
        roleService.listPermissions(),
      ]);
      setEmployees(usersRes.items);
      setRoles(rolesRes.items);
      setCatalog(permsRes.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleActive = async (emp: EmployeeRecord) => {
    try {
      await userService.updateUser(emp.id, { isActive: !emp.isActive });
      invalidateAssignableUsers();
      notify(emp.isActive ? `${emp.displayName} deactivated & signed out.` : `${emp.displayName} reactivated.`, 'info');
      await load();
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleForceLogout = async (emp: EmployeeRecord) => {
    try {
      await userService.revokeSessions(emp.id);
      notify(`All active sessions revoked for ${emp.displayName}.`, 'info');
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  return (
    <Box>
      <PageHeader
        title="Employees & Access"
        subtitle="Create employee accounts with assigned roles, optional permission overrides and login passwords."
        actions={
          <Button
            variant="contained"
            startIcon={<PersonAddRoundedIcon />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Add Employee
          </Button>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <DataTableCard>
        {loading ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Account</TableCell>
                <TableCell>Role</TableCell>
                <TableCell align="right">Effective Perms</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Last Login</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {employees.map((emp) => (
                <TableRow key={emp.id} hover>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Box>
                        <Typography fontWeight={700}>{emp.displayName}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          @{emp.username}
                        </Typography>
                      </Box>
                      {emp.isSystemAdmin && (
                        <Chip size="small" color="warning" label="Admin" sx={{ height: 20, fontSize: '0.68rem' }} />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Typography fontWeight={600} fontSize="0.86rem">
                      {emp.roleName}
                    </Typography>
                    {emp.managerName ? (
                      <Typography variant="caption" color="text.secondary" display="block">
                        Reports to: {emp.managerName}
                      </Typography>
                    ) : (emp.directReportCount ?? 0) > 0 ? (
                      <Typography variant="caption" color="primary.main" display="block">
                        Manages {emp.directReportCount} employee{emp.directReportCount === 1 ? '' : 's'}
                      </Typography>
                    ) : null}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {emp.effectivePermissions.length}
                    {emp.permissionOverrides.length > 0 && (
                      <Typography variant="caption" color="primary.main" display="block">
                        {emp.permissionOverrides.length} override(s)
                      </Typography>
                    )}
                    {!emp.isSystemAdmin && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        Cap: {emp.dailyCapacity}/day
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={emp.isActive ? 'Active' : 'Disabled'}
                      color={emp.isActive ? 'success' : 'default'}
                      sx={{ height: 22 }}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(emp.lastLoginAt)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.8} justifyContent="flex-end">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<EditRoundedIcon fontSize="small" />}
                        onClick={() => {
                          setEditing(emp);
                          setFormOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<LockResetRoundedIcon fontSize="small" />}
                        onClick={() => setResetTarget(emp)}
                      >
                        Reset Pwd
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<LogoutRoundedIcon fontSize="small" />}
                        onClick={() => handleForceLogout(emp)}
                      >
                        Revoke
                      </Button>
                      {!emp.isSystemAdmin && (
                        <Button
                          size="small"
                          color={emp.isActive ? 'error' : 'success'}
                          variant="outlined"
                          onClick={() => handleToggleActive(emp)}
                        >
                          {emp.isActive ? 'Disable' : 'Enable'}
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataTableCard>

      <EmployeeFormDialog
        open={formOpen}
        editing={editing}
        employees={employees}
        roles={roles}
        catalog={catalog}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={async (msg) => {
          setFormOpen(false);
          setEditing(null);
          invalidateAssignableUsers();
          notify(msg, 'success');
          await load();
        }}
      />

      <ResetPasswordDialog
        employee={resetTarget}
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        onReset={(msg) => {
          setResetTarget(null);
          notify(msg, 'success');
        }}
      />
    </Box>
  );
}
