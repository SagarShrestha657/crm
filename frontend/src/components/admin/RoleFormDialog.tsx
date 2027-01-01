import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import type { PermissionKey } from '../../config/constants';
import { roleService } from '../../services/role.service';
import type { PermissionDefinition, RoleRecord } from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';
import { StepUpPasswordDialog } from '../common/StepUpPasswordDialog';
import { PermissionMatrixEditor } from './PermissionMatrixEditor';

interface RoleFormDialogProps {
  open: boolean;
  editing?: RoleRecord | null;
  catalog: PermissionDefinition[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function RoleFormDialog({ open, editing, catalog, onClose, onSaved }: RoleFormDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [stepUpError, setStepUpError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(editing?.name ?? '');
    setDescription(editing?.description ?? '');
    setSelected(new Set(editing?.permissionKeys ?? []));
  }, [open, editing]);

  const handleToggle = (key: PermissionKey) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      setStepUpError(null);
      setStepUpOpen(true);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await roleService.createRole({
        name: name.trim(),
        description: description.trim(),
        permissionKeys: Array.from(selected),
      });
      onSaved(`Role "${name.trim()}" created.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmUpdate = async (password: string) => {
    if (!editing) return;
    setSaving(true);
    setStepUpError(null);
    try {
      await roleService.updateRole(editing.id, {
        name: name.trim(),
        description: description.trim(),
        ...(editing.isSystemAdmin ? {} : { permissionKeys: Array.from(selected) }),
        confirmPassword: password,
      });
      setStepUpOpen(false);
      onSaved(`Role "${name.trim()}" updated.`);
    } catch (err) {
      setStepUpError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <form onSubmit={handleSubmit}>
          <DialogTitle>{editing ? `Edit Role · ${editing.name}` : 'Create Custom Role'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              {error && <Alert severity="error">{error}</Alert>}
              {editing?.isSystemAdmin && (
                <Alert severity="info">
                  The singleton Admin role always retains full permissions and cannot be deactivated.
                </Alert>
              )}
              <TextField
                label="Role Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <TextField
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <PermissionMatrixEditor
                catalog={catalog}
                selectedKeys={selected}
                disabled={Boolean(editing?.isSystemAdmin)}
                onToggle={handleToggle}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button variant="outlined" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save Role' : 'Create Role'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <StepUpPasswordDialog
        open={stepUpOpen}
        title="Confirm Role Update"
        description="Updating role permissions immediately revokes active sessions for employees assigned to this role."
        confirmLabel="Save Role Changes"
        loading={saving}
        error={stepUpError}
        onClose={() => setStepUpOpen(false)}
        onConfirm={handleConfirmUpdate}
      />
    </>
  );
}
