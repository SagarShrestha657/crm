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
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import { RoleFormDialog } from '../components/admin/RoleFormDialog';
import { DataTableCard } from '../components/common/DataTableCard';
import { PageHeader } from '../components/common/PageHeader';
import { StepUpPasswordDialog } from '../components/common/StepUpPasswordDialog';
import { roleService } from '../services/role.service';
import { useUiStore } from '../stores/useUiStore';
import type { PermissionDefinition, RoleRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';

export function RolesPermissionsPage() {
  const notify = useUiStore((s) => s.notify);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [catalog, setCatalog] = useState<PermissionDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RoleRecord | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<RoleRecord | null>(null);
  const [stepUpBusy, setStepUpBusy] = useState(false);
  const [stepUpError, setStepUpError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rolesRes, permRes] = await Promise.all([
        roleService.listRoles(),
        roleService.listPermissions(),
      ]);
      setRoles(rolesRes.items);
      setCatalog(permRes.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDeactivate = async (password: string) => {
    if (!deactivateTarget) return;
    setStepUpBusy(true);
    setStepUpError(null);
    try {
      await roleService.deactivateRole(deactivateTarget.id, password);
      setDeactivateTarget(null);
      notify('Role deactivated.', 'success');
      await load();
    } catch (err) {
      setStepUpError(getErrorMessage(err));
    } finally {
      setStepUpBusy(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Roles & Permissions"
        subtitle="Create custom operational roles and control module-level access. The singleton Admin role is locked."
        actions={
          <Button
            variant="contained"
            startIcon={<AddRoundedIcon />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            New Role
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
                <TableCell>Role</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Permissions</TableCell>
                <TableCell align="right">Users</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {roles.map((role) => (
                <TableRow key={role.id} hover>
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography fontWeight={700}>{role.name}</Typography>
                      {role.isSystemAdmin && (
                        <Chip size="small" color="warning" label="Singleton" sx={{ height: 20, fontSize: '0.68rem' }} />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'normal', maxWidth: 320 }}>
                    <Typography variant="body2" color="text.secondary">
                      {role.description || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {role.isSystemAdmin ? 'All' : role.permissionKeys.length}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {role.userCount ?? 0}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={role.isActive ? 'Active' : 'Inactive'}
                      color={role.isActive ? 'success' : 'default'}
                      sx={{ height: 22 }}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.8} justifyContent="flex-end">
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<EditRoundedIcon fontSize="small" />}
                        onClick={() => {
                          setEditing(role);
                          setFormOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      {!role.isSystemAdmin && role.isActive && (
                        <Button
                          size="small"
                          color="error"
                          variant="outlined"
                          startIcon={<BlockRoundedIcon fontSize="small" />}
                          onClick={() => {
                            setStepUpError(null);
                            setDeactivateTarget(role);
                          }}
                        >
                          Deactivate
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

      <RoleFormDialog
        open={formOpen}
        editing={editing}
        catalog={catalog}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={async (msg) => {
          setFormOpen(false);
          setEditing(null);
          notify(msg, 'success');
          await load();
        }}
      />

      <StepUpPasswordDialog
        open={Boolean(deactivateTarget)}
        title={`Deactivate "${deactivateTarget?.name}"`}
        description="Confirm your password to deactivate this role."
        confirmLabel="Deactivate"
        confirmColor="error"
        loading={stepUpBusy}
        error={stepUpError}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={handleDeactivate}
      />
    </Box>
  );
}
