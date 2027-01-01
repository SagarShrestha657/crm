import { useState } from 'react';
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Toolbar,
  Typography,
  alpha,
} from '@mui/material';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import DevicesRoundedIcon from '@mui/icons-material/DevicesRounded';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import { useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '../../config/navigation';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUiStore } from '../../stores/useUiStore';
import { getErrorMessage } from '../../utils/errors';
import { getInitials } from '../../utils/format';

export function Topbar() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const logoutAll = useAuthStore((s) => s.logoutAll);
  const setSession = useAuthStore((s) => s.setSession);
  const toggleMobileDrawer = useUiStore((s) => s.toggleMobileDrawer);
  const notify = useUiStore((s) => s.notify);

  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  const activeNav = NAV_ITEMS.find((item) =>
    item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
  );

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSaving(true);
    try {
      const res = await authService.changePassword({ currentPassword, newPassword });
      setSession(res.user, res.permissions);
      setPwdOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated and other sessions revoked.', 'success');
    } catch (err) {
      setPwdError(getErrorMessage(err));
    } finally {
      setPwdSaving(false);
    }
  };

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          bgcolor: alpha('#FFFFFF', 0.86),
          backdropFilter: 'blur(12px)',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Toolbar sx={{ height: 68, px: { xs: 2, sm: 3.5 }, justifyContent: 'space-between' }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <IconButton
              edge="start"
              onClick={toggleMobileDrawer}
              sx={{ display: { md: 'none' } }}
              aria-label="Open navigation menu"
            >
              <MenuRoundedIcon />
            </IconButton>
            <Box>
              <Typography variant="subtitle1" sx={{ fontSize: { xs: '0.98rem', sm: '1.08rem' }, fontWeight: 700 }}>
                {activeNav?.label ?? 'Operations CRM'}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
                Internal Operations &amp; Maker–Checker Platform
              </Typography>
            </Box>
          </Stack>

          {user && (
            <Stack direction="row" spacing={1.2} alignItems="center">
              <Box sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' } }}>
                <Typography variant="body2" fontWeight={700} lineHeight={1.2}>
                  {user.displayName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {user.roleName}
                </Typography>
              </Box>
              <IconButton
                onClick={(e) => setMenuAnchor(e.currentTarget)}
                sx={{
                  p: 0.4,
                  border: '2px solid',
                  borderColor: 'divider',
                  transition: 'border-color 160ms ease, transform 160ms ease',
                  '&:hover': { borderColor: 'primary.main', transform: 'scale(1.04)' },
                }}
                aria-label="Account menu"
              >
                <Avatar
                  sx={{
                    width: 34,
                    height: 34,
                    bgcolor: 'primary.main',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  {getInitials(user.displayName)}
                </Avatar>
              </IconButton>
            </Stack>
          )}
        </Toolbar>
      </AppBar>

      <Menu
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        PaperProps={{
          sx: {
            mt: 1,
            minWidth: 215,
            borderRadius: 3,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 14px 36px -12px rgba(15, 23, 42, 0.2)',
          },
        }}
      >
        <MenuItem
          onClick={() => {
            setMenuAnchor(null);
            setPwdOpen(true);
          }}
        >
          <ListItemIcon>
            <KeyRoundedIcon fontSize="small" />
          </ListItemIcon>
          Change password
        </MenuItem>
        <MenuItem
          onClick={async () => {
            setMenuAnchor(null);
            await logoutAll();
            notify('Signed out from all devices.', 'info');
          }}
        >
          <ListItemIcon>
            <DevicesRoundedIcon fontSize="small" />
          </ListItemIcon>
          Sign out all devices
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={async () => {
            setMenuAnchor(null);
            await logout();
            notify('Signed out safely.', 'info');
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon sx={{ color: 'error.main' }}>
            <LogoutRoundedIcon fontSize="small" />
          </ListItemIcon>
          Sign out
        </MenuItem>
      </Menu>

      <Dialog open={pwdOpen} onClose={() => setPwdOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleChangePassword}>
          <DialogTitle>Change your password</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              {pwdError && <Alert severity="error">{pwdError}</Alert>}
              <TextField
                label="Current password"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <TextField
                label="New password"
                type="password"
                required
                helperText="Min 8 chars, include at least one letter and one number."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button variant="outlined" onClick={() => setPwdOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={pwdSaving}>
              {pwdSaving ? 'Updating…' : 'Update password'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
