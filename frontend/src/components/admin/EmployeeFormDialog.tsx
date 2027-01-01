import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import type { PermissionKey } from '../../config/constants';
import { userService } from '../../services/user.service';
import type {
  EmployeeRecord,
  PermissionDefinition,
  RoleRecord,
  UserPermissionOverride,
} from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';

interface EmployeeFormDialogProps {
  open: boolean;
  editing?: EmployeeRecord | null;
  employees?: EmployeeRecord[];
  roles: RoleRecord[];
  catalog: PermissionDefinition[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let pwd = 'A';
  for (let i = 0; i < bytes.length; i++) {
    pwd += chars[bytes[i] % chars.length];
  }
  return `${pwd}7`;
}

export function EmployeeFormDialog({
  open,
  editing,
  employees = [],
  roles,
  catalog,
  onClose,
  onSaved,
}: EmployeeFormDialogProps) {
  const assignableRoles = roles.filter((r) => r.isActive && !r.isSystemAdmin);
  const teamLeaders = employees.filter(
    (e) =>
      e.isActive &&
      !e.isSystemAdmin &&
      e.id !== editing?.id &&
      e.roleName === 'Team Leader'
  );

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [roleId, setRoleId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [dailyCapacity, setDailyCapacity] = useState(12);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [overrides, setOverrides] = useState<Map<PermissionKey, 'allow' | 'deny'>>(new Map());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setUsername(editing?.username ?? '');
    setDisplayName(editing?.displayName ?? '');
    setRoleId(editing?.roleId ?? assignableRoles[0]?.id ?? '');
    setManagerId(editing?.managerId ?? '');
    setPassword('');
    setShowPassword(false);
    setDailyCapacity(editing?.dailyCapacity ?? 12);
    setMustChangePassword(false);
    const map = new Map<PermissionKey, 'allow' | 'deny'>();
    for (const ov of editing?.permissionOverrides ?? []) {
      map.set(ov.permissionKey, ov.effect);
    }
    setOverrides(map);
  }, [open, editing]);

  const selectedRole = roles.find((r) => r.id === roleId);
  const rolePermSet = new Set<string>(selectedRole?.permissionKeys ?? []);

  const handleOverride = (key: PermissionKey, value: 'inherit' | 'allow' | 'deny' | null) => {
    if (!value) return;
    setOverrides((prev) => {
      const next = new Map(prev);
      if (value === 'inherit') next.delete(key);
      else next.set(key, value);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const permissionOverrides: UserPermissionOverride[] = Array.from(overrides.entries()).map(
      ([permissionKey, effect]) => ({ permissionKey, effect })
    );

    try {
      if (editing) {
        await userService.updateUser(editing.id, {
          displayName: displayName.trim(),
          dailyCapacity,
          ...(editing.isSystemAdmin
            ? {}
            : {
                roleId,
                managerId: selectedRole?.name === 'Team Leader' ? null : managerId || null,
                permissionOverrides,
              }),
        });
        onSaved(`Employee "${displayName.trim()}" updated.`);
      } else {
        await userService.createUser({
          username: username.trim().toLowerCase(),
          displayName: displayName.trim(),
          roleId,
          managerId: selectedRole?.name === 'Team Leader' ? null : managerId || null,
          password,
          mustChangePassword,
          dailyCapacity,
          permissionOverrides,
        });
        onSaved(`Employee "${displayName.trim()}" created.`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{editing ? `Edit Account · ${editing.displayName}` : 'Add Employee'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Grid container spacing={2}>
              {!editing && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Login Username"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    helperText="Lowercase letters, numbers, dot, underscore, hyphen."
                  />
                </Grid>
              )}
              <Grid size={{ xs: 12, sm: editing ? 6 : 6 }}>
                <TextField
                  label="Display Name (shown on login dropdown)"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Grid>
              {!editing?.isSystemAdmin && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    label="Role"
                    required
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                  >
                    {assignableRoles.map((r) => (
                      <MenuItem key={r.id} value={r.id}>
                        {r.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              )}
              {!editing?.isSystemAdmin && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Daily Task Capacity"
                    type="number"
                    inputProps={{ min: 1, max: 100 }}
                    value={dailyCapacity}
                    onChange={(e) => setDailyCapacity(Math.max(1, Number(e.target.value) || 1))}
                    helperText="Shown on Dashboard & Team Performance."
                  />
                </Grid>
              )}
              {!editing?.isSystemAdmin && selectedRole?.name !== 'Team Leader' && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    label="Reports To (Team Leader)"
                    value={managerId}
                    onChange={(e) => setManagerId(e.target.value)}
                    helperText="Only this Team Leader (and Admin) can assign tasks to this employee."
                  >
                    <MenuItem value="">None (Reports to Admin)</MenuItem>
                    {teamLeaders.map((tl) => (
                      <MenuItem key={tl.id} value={tl.id}>
                        {tl.displayName}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              )}
              {!editing && (
                <>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Initial Password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      helperText="Min 8 chars (letters & numbers). Stored scrypt-hashed in PostgreSQL."
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <Tooltip title="Generate strong password">
                              <IconButton
                                size="small"
                                onClick={() => {
                                  setPassword(generateStrongPassword());
                                  setShowPassword(true);
                                }}
                                aria-label="Generate password"
                              >
                                <AutoFixHighRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            {password && (
                              <Tooltip title="Copy password">
                                <IconButton
                                  size="small"
                                  onClick={() => navigator.clipboard?.writeText(password)}
                                  aria-label="Copy password"
                                >
                                  <ContentCopyRoundedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            )}
                            <IconButton
                              size="small"
                              onClick={() => setShowPassword((v) => !v)}
                              edge="end"
                              aria-label="Toggle password visibility"
                            >
                              {showPassword ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={mustChangePassword}
                          onChange={(e) => setMustChangePassword(e.target.checked)}
                        />
                      }
                      label="Ask employee to change password after first login"
                    />
                  </Grid>
                </>
              )}
            </Grid>

            {!editing?.isSystemAdmin && (
              <>
                <Divider />
                <Box>
                  <Typography variant="subtitle2">Per-Employee Permission Overrides (optional)</Typography>
                  <Typography variant="caption" color="text.secondary">
                    Default inherits from the selected role. Use Allow/Deny to grant or revoke specific permissions for this employee.
                  </Typography>
                  <Stack spacing={1} sx={{ mt: 1.5, maxHeight: 280, overflowY: 'auto', pr: 1 }}>
                    {catalog.map((perm) => {
                      const mode = overrides.get(perm.key) ?? 'inherit';
                      const fromRole = rolePermSet.has(perm.key);
                      return (
                        <Stack
                          key={perm.key}
                          direction={{ xs: 'column', sm: 'row' }}
                          justifyContent="space-between"
                          alignItems={{ xs: 'flex-start', sm: 'center' }}
                          spacing={1}
                          sx={{
                            p: 1.2,
                            borderRadius: 2,
                            border: '1px solid',
                            borderColor: 'divider',
                            bgcolor: mode === 'inherit' ? '#fff' : mode === 'allow' ? 'rgba(5,150,105,0.05)' : 'rgba(225,29,72,0.05)',
                          }}
                        >
                          <Box>
                            <Typography variant="body2" fontWeight={600}>
                              {perm.key}{' '}
                              <Typography component="span" variant="caption" color={fromRole ? 'success.main' : 'text.secondary'}>
                                ({fromRole ? 'role: on' : 'role: off'})
                              </Typography>
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {perm.description}
                            </Typography>
                          </Box>
                          <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={mode}
                            onChange={(_e, val) => handleOverride(perm.key, val)}
                          >
                            <ToggleButton value="inherit">Role</ToggleButton>
                            <ToggleButton value="allow" color="success">
                              Allow
                            </ToggleButton>
                            <ToggleButton value="deny" color="error">
                              Deny
                            </ToggleButton>
                          </ToggleButtonGroup>
                        </Stack>
                      );
                    })}
                  </Stack>
                </Box>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saving || (!editing?.isSystemAdmin && !roleId)}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Employee'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
