import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import TimelineRoundedIcon from '@mui/icons-material/TimelineRounded';
import SecurityRoundedIcon from '@mui/icons-material/SecurityRounded';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../stores/useAuthStore';
import { useUiStore } from '../stores/useUiStore';
import type { LoginOptionsResponse } from '../types/auth.types';
import { getErrorMessage } from '../utils/errors';

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const notify = useUiStore((s) => s.notify);

  const [options, setOptions] = useState<LoginOptionsResponse>({ roles: [], users: [] });
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [roleId, setRoleId] = useState('');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingOptions(true);
    authService
      .getLoginOptions()
      .then((data) => {
        setOptions(data);
        if (data.roles.length > 0) {
          const initialRole = data.roles[0].id;
          setRoleId(initialRole);
          const firstUser = data.users.find((u) => u.roleId === initialRole);
          setUserId(firstUser?.id ?? '');
        }
      })
      .catch((err) => setOptionsError(getErrorMessage(err, 'Unable to reach authentication server.')))
      .finally(() => setLoadingOptions(false));
  }, []);

  const filteredUsers = useMemo(
    () => options.users.filter((u) => u.roleId === roleId),
    [options.users, roleId]
  );

  const handleRoleChange = (nextRoleId: string) => {
    setRoleId(nextRoleId);
    const firstMatch = options.users.find((u) => u.roleId === nextRoleId);
    setUserId(firstMatch?.id ?? '');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleId || !userId || !password) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await authService.login({ roleId, userId, password });
      setSession(res.user, res.permissions);
      notify(`Welcome back, ${res.user.displayName}.`, 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1.1fr 0.9fr' },
        bgcolor: '#F4F6FB',
      }}
    >
      {/* Left Brand Panel */}
      <Box
        sx={{
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          justifyContent: 'space-between',
          p: 6,
          color: '#E2E8F0',
          position: 'relative',
          overflow: 'hidden',
          background:
            'radial-gradient(circle at 18% 22%, rgba(59,130,246,0.34), transparent 44%), radial-gradient(circle at 82% 84%, rgba(99,102,241,0.28), transparent 40%), #0A1222',
        }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 3,
              display: 'grid',
              placeItems: 'center',
              background: 'linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)',
              boxShadow: '0 10px 24px -6px rgba(59,130,246,0.7)',
            }}
          >
            <ShieldRoundedIcon sx={{ color: '#fff', fontSize: 25 }} />
          </Box>
          <Typography
            sx={{
              fontFamily: `'Plus Jakarta Sans', sans-serif`,
              fontWeight: 800,
              fontSize: '1.35rem',
              color: '#fff',
              letterSpacing: '-0.03em',
            }}
          >
            Operations{' '}
            <Box component="span" sx={{ color: '#60A5FA' }}>
              CRM
            </Box>
          </Typography>
        </Stack>

        <Box sx={{ maxWidth: 460 }}>
          <Typography
            variant="h4"
            sx={{ color: '#FFFFFF', fontSize: '2.35rem', lineHeight: 1.16, mb: 2 }}
          >
            Precision workflows with built-in maker–checker control.
          </Typography>
          <Typography variant="body1" sx={{ color: '#A5B4CF', mb: 4 }}>
            Track all ten operational buckets, TAT deadlines, checker verifications, team accuracy,
            and immutable audit trails from one secure workspace.
          </Typography>
          <Stack spacing={2}>
            {[
              {
                icon: <VerifiedUserRoundedIcon fontSize="small" />,
                title: 'Dual-Layer RBAC & Maker–Checker',
                desc: 'Dynamic roles, per-employee overrides, and zero self-approval.',
              },
              {
                icon: <SecurityRoundedIcon fontSize="small" />,
                title: 'Hardened Cookie Sessions',
                desc: '15-min HttpOnly access token, 7-day rotating DB-hashed refresh sessions & anomaly cutoff.',
              },
              {
                icon: <TimelineRoundedIcon fontSize="small" />,
                title: 'Real-Time TAT & MIS Analytics',
                desc: 'UTC timestamps converted cleanly to each user\'s local browser timezone.',
              },
            ].map((item) => (
              <Stack key={item.title} direction="row" spacing={1.6} alignItems="flex-start">
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 2,
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: alpha('#60A5FA', 0.16),
                    color: '#93C5FD',
                    border: `1px solid ${alpha('#60A5FA', 0.28)}`,
                    flexShrink: 0,
                  }}
                >
                  {item.icon}
                </Box>
                <Box>
                  <Typography fontWeight={700} fontSize="0.9rem" color="#F8FAFC">
                    {item.title}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#94A3B8' }}>
                    {item.desc}
                  </Typography>
                </Box>
              </Stack>
            ))}
          </Stack>
        </Box>

        <Typography variant="caption" sx={{ color: '#64748B' }}>
          Authorized internal personnel only • No public self-registration
        </Typography>
      </Box>

      {/* Right Sign-In Form */}
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          p: { xs: 2.5, sm: 5 },
          background:
            'radial-gradient(circle at 80% 10%, rgba(37,99,235,0.08), transparent 42%), #F4F6FB',
        }}
      >
        <Card sx={{ width: '100%', maxWidth: 440, p: { xs: 3, sm: 4.5 }, borderRadius: 4 }}>
          <Stack spacing={2.5}>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5, display: { md: 'none' } }}>
                <ShieldRoundedIcon color="primary" />
                <Typography fontWeight={800} fontFamily={`'Plus Jakarta Sans', sans-serif`}>
                  Operations CRM
                </Typography>
              </Stack>
              <Typography variant="h5">Sign in to Workspace</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Select your role and account, then enter your password to continue.
              </Typography>
            </Box>

            {optionsError && <Alert severity="error">{optionsError}</Alert>}
            {error && <Alert severity="error">{error}</Alert>}

            {loadingOptions ? (
              <Box sx={{ py: 5, textAlign: 'center' }}>
                <CircularProgress size={30} />
                <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 1 }}>
                  Loading accounts…
                </Typography>
              </Box>
            ) : (
              <form onSubmit={handleSubmit}>
                <Stack spacing={2.1}>
                  <TextField
                    select
                    label="Role"
                    required
                    value={roleId}
                    onChange={(e) => handleRoleChange(e.target.value)}
                    disabled={options.roles.length === 0}
                  >
                    {options.roles.map((r) => (
                      <MenuItem key={r.id} value={r.id}>
                        {r.name}
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    select
                    label="Account / Employee"
                    required
                    value={userId}
                    onChange={(e) => {
                      setUserId(e.target.value);
                      setError(null);
                    }}
                    disabled={filteredUsers.length === 0}
                    helperText={
                      filteredUsers.length === 0
                        ? 'No active accounts assigned to this role.'
                        : undefined
                    }
                  >
                    {filteredUsers.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        {u.displayName}
                      </MenuItem>
                    ))}
                  </TextField>

                  <TextField
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockRoundedIcon fontSize="small" color="action" />
                        </InputAdornment>
                      ),
                      endAdornment: (
                        <InputAdornment position="end">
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

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={submitting || !roleId || !userId || !password}
                    sx={{ py: 1.25, mt: 0.5, fontSize: '0.94rem' }}
                  >
                    {submitting ? 'Signing in…' : 'Sign in securely'}
                  </Button>
                </Stack>
              </form>
            )}

            <Typography variant="caption" color="text.secondary" textAlign="center">
              Protected by HttpOnly cookie sessions, account lockout &amp; audit logging.
            </Typography>
          </Stack>
        </Card>
      </Box>
    </Box>
  );
}
