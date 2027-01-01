import { Alert, Box, Drawer } from '@mui/material';
import type { ReactNode } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUiStore } from '../../stores/useUiStore';
import { SIDEBAR_WIDTH, Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export function AppShell({ children }: { children: ReactNode }) {
  const mobileDrawerOpen = useUiStore((s) => s.mobileDrawerOpen);
  const setMobileDrawerOpen = useUiStore((s) => s.setMobileDrawerOpen);
  const user = useAuthStore((s) => s.user);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Desktop Permanent Sidebar */}
      <Box
        component="nav"
        sx={{
          width: { md: SIDEBAR_WIDTH },
          flexShrink: { md: 0 },
          display: { xs: 'none', md: 'block' },
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        <Sidebar />
      </Box>

      {/* Mobile Temporary Drawer */}
      <Drawer
        variant="temporary"
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{
          display: { xs: 'block', md: 'none' },
          '& .MuiDrawer-paper': { width: SIDEBAR_WIDTH, border: 'none' },
        }}
      >
        <Sidebar />
      </Drawer>

      {/* Main Content */}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Topbar />
        <Box
          component="main"
          sx={{
            flex: 1,
            width: '100%',
            maxWidth: 1480,
            mx: 'auto',
            px: { xs: 2, sm: 3.5 },
            py: { xs: 2.5, sm: 3.5 },
          }}
        >
          {user?.mustChangePassword && (
            <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 3 }}>
              Your administrator asked you to rotate your password. Please open your profile menu → <b>Change password</b>.
            </Alert>
          )}
          {children}
        </Box>
      </Box>
    </Box>
  );
}
