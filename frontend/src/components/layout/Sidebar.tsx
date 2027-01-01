import {
  Avatar,
  Box,
  Chip,
  Divider,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Typography,
  alpha,
} from '@mui/material';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import AssignmentRoundedIcon from '@mui/icons-material/AssignmentRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import PhoneCallbackRoundedIcon from '@mui/icons-material/PhoneCallbackRounded';
import PeopleAltRoundedIcon from '@mui/icons-material/PeopleAltRounded';
import LeaderboardRoundedIcon from '@mui/icons-material/LeaderboardRounded';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import CategoryRoundedIcon from '@mui/icons-material/CategoryRounded';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import HistoryEduRoundedIcon from '@mui/icons-material/HistoryEduRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import { useLocation, useNavigate } from 'react-router-dom';
import { NAV_ITEMS, type NavItem } from '../../config/navigation';
import { useAuthStore } from '../../stores/useAuthStore';
import { useReportStore } from '../../stores/useReportStore';
import { useUiStore } from '../../stores/useUiStore';
import { getInitials } from '../../utils/format';

function renderNavIcon(icon: NavItem['icon']) {
  switch (icon) {
    case 'dashboard':
      return <DashboardRoundedIcon fontSize="small" />;
    case 'tasks':
      return <AssignmentRoundedIcon fontSize="small" />;
    case 'review':
      return <VerifiedUserRoundedIcon fontSize="small" />;
    case 'followups':
      return <PhoneCallbackRoundedIcon fontSize="small" />;
    case 'clients':
      return <PeopleAltRoundedIcon fontSize="small" />;
    case 'team':
      return <LeaderboardRoundedIcon fontSize="small" />;
    case 'reports':
      return <AssessmentRoundedIcon fontSize="small" />;
    case 'buckets':
      return <CategoryRoundedIcon fontSize="small" />;
    case 'roles':
      return <AdminPanelSettingsRoundedIcon fontSize="small" />;
    case 'employees':
      return <ManageAccountsRoundedIcon fontSize="small" />;
    case 'audit':
      return <HistoryEduRoundedIcon fontSize="small" />;
  }
}

export const SIDEBAR_WIDTH = 264;

export function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const hasAnyPermission = useAuthStore((s) => s.hasAnyPermission);
  const dashboard = useReportStore((s) => s.dashboard);
  const setMobileDrawerOpen = useUiStore((s) => s.setMobileDrawerOpen);
  const notify = useUiStore((s) => s.notify);

  const badgeForPath = (path: string): { count: number; alert?: boolean } | null => {
    if (!dashboard) return null;
    if (path === '/tasks') return { count: dashboard.kpis.open };
    if (path === '/review') return { count: dashboard.kpis.awaitingReview, alert: dashboard.kpis.awaitingReview > 0 };
    if (path === '/clients') return { count: dashboard.kpis.clientCount };
    return null;
  };

  const handleLogout = async () => {
    setMobileDrawerOpen(false);
    await logout();
    notify('Signed out safely.', 'info');
  };

  const workspaceItems = NAV_ITEMS.filter(
    (item) => item.section === 'workspace' && hasAnyPermission(item.anyPermission)
  );
  const adminItems = NAV_ITEMS.filter(
    (item) => item.section === 'administration' && hasAnyPermission(item.anyPermission)
  );

  const handleGo = (path: string) => {
    navigate(path);
    setMobileDrawerOpen(false);
  };

  const renderSection = (label: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <Box sx={{ mb: 2 }}>
        <Typography
          variant="caption"
          sx={{
            px: 2,
            mb: 0.7,
            display: 'block',
            fontSize: '0.67rem',
            fontWeight: 700,
            letterSpacing: '0.11em',
            textTransform: 'uppercase',
            color: '#6E82A6',
          }}
        >
          {label}
        </Typography>
        <List disablePadding sx={{ display: 'flex', flexDirection: 'column', gap: 0.4 }}>
          {items.map((item) => {
            const active =
              item.path === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(item.path);
            return (
              <ListItemButton
                key={item.path}
                onClick={() => handleGo(item.path)}
                sx={{
                  mx: 1,
                  borderRadius: 2.5,
                  px: 1.5,
                  py: 1.05,
                  color: active ? '#FFFFFF' : '#B6C5DE',
                  bgcolor: active ? alpha('#2563EB', 0.24) : 'transparent',
                  position: 'relative',
                  border: active
                    ? `1px solid ${alpha('#60A5FA', 0.35)}`
                    : '1px solid transparent',
                  transition: 'all 170ms cubic-bezier(0.22, 1, 0.36, 1)',
                  '&::before': active
                    ? {
                        content: '""',
                        position: 'absolute',
                        left: -8,
                        top: 8,
                        bottom: 8,
                        width: 3.5,
                        borderRadius: 4,
                        bgcolor: '#60A5FA',
                        boxShadow: '0 0 12px rgba(96,165,250,0.8)',
                      }
                    : {},
                  '&:hover': {
                    bgcolor: active ? alpha('#2563EB', 0.3) : 'rgba(255,255,255,0.06)',
                    color: '#FFFFFF',
                    transform: 'translateX(3px)',
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    minWidth: 34,
                    color: active ? '#93C5FD' : '#7E93B8',
                    transition: 'color 160ms ease',
                  }}
                >
                  {renderNavIcon(item.icon)}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontSize: '0.86rem',
                    fontWeight: active ? 700 : 500,
                    letterSpacing: '-0.01em',
                  }}
                />
                {(() => {
                  const badge = badgeForPath(item.path);
                  if (!badge) return null;
                  return (
                    <Chip
                      size="small"
                      label={badge.count}
                      sx={{
                        height: 20,
                        minWidth: 24,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        bgcolor: badge.alert ? '#E11D48' : 'rgba(255,255,255,0.14)',
                        color: '#FFFFFF',
                        '& .MuiChip-label': { px: 0.8 },
                      }}
                    />
                  );
                })()}
              </ListItemButton>
            );
          })}
        </List>
      </Box>
    );
  };

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background:
          'radial-gradient(circle at 0% 0%, rgba(37, 99, 235, 0.24), transparent 38%), #0B1324',
        color: '#E2E8F0',
        borderRight: '1px solid rgba(148, 163, 184, 0.14)',
      }}
    >
      <Stack direction="row" spacing={1.4} alignItems="center" sx={{ px: 2.4, py: 2.6 }}>
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: 2.5,
            display: 'grid',
            placeItems: 'center',
            background: 'linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)',
            boxShadow: '0 8px 20px -6px rgba(59,130,246,0.65)',
          }}
        >
          <ShieldRoundedIcon sx={{ color: '#fff', fontSize: 21 }} />
        </Box>
        <Box>
          <Typography
            sx={{
              fontFamily: `'Plus Jakarta Sans', sans-serif`,
              fontWeight: 800,
              fontSize: '1.08rem',
              letterSpacing: '-0.03em',
              color: '#FFFFFF',
              lineHeight: 1.15,
            }}
          >
            Operations{' '}
            <Box component="span" sx={{ color: '#60A5FA' }}>
              CRM
            </Box>
          </Typography>
          <Typography variant="caption" sx={{ color: '#7E93B8', fontSize: '0.69rem' }}>
            Maker–Checker Suite
          </Typography>
        </Box>
      </Stack>

      <Box sx={{ flex: 1, overflowY: 'auto', pt: 0.5, pb: 2 }}>
        {renderSection('Workspace', workspaceItems)}
        {renderSection('Administration', adminItems)}
      </Box>

      <Divider sx={{ borderColor: 'rgba(148,163,184,0.12)' }} />
      {user && (
        <Box sx={{ p: 2 }}>
          <Stack
            direction="row"
            spacing={1.3}
            alignItems="center"
            sx={{
              p: 1.2,
              borderRadius: 2.5,
              bgcolor: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(148,163,184,0.12)',
            }}
          >
            <Avatar
              sx={{
                width: 36,
                height: 36,
                fontSize: '0.8rem',
                fontWeight: 700,
                bgcolor: alpha('#3B82F6', 0.28),
                color: '#BFDBFE',
              }}
            >
              {getInitials(user.displayName)}
            </Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography noWrap fontSize="0.83rem" fontWeight={700} color="#F8FAFC">
                {user.displayName}
              </Typography>
              <Chip
                size="small"
                label={user.roleName}
                sx={{
                  mt: 0.3,
                  height: 18,
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  bgcolor: user.isSystemAdmin ? alpha('#F59E0B', 0.2) : alpha('#60A5FA', 0.18),
                  color: user.isSystemAdmin ? '#FDE68A' : '#BFDBFE',
                }}
              />
            </Box>
          </Stack>

          <ListItemButton
            onClick={handleLogout}
            sx={{
              mt: 1.2,
              borderRadius: 2.5,
              px: 1.5,
              py: 0.95,
              color: '#FDA4AF',
              border: `1px solid ${alpha('#FB7185', 0.22)}`,
              bgcolor: alpha('#E11D48', 0.08),
              transition: 'all 170ms cubic-bezier(0.22, 1, 0.36, 1)',
              '&:hover': {
                bgcolor: alpha('#E11D48', 0.22),
                borderColor: alpha('#FB7185', 0.5),
                color: '#FFFFFF',
                transform: 'translateX(3px)',
              },
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: 'inherit' }}>
              <LogoutRoundedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary="Sign out"
              primaryTypographyProps={{ fontSize: '0.85rem', fontWeight: 600 }}
            />
          </ListItemButton>
        </Box>
      )}
    </Box>
  );
}
