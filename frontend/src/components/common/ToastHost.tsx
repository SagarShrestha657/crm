import { Alert, Snackbar } from '@mui/material';
import { useUiStore } from '../../stores/useUiStore';

export function ToastHost() {
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);

  return (
    <Snackbar
      open={Boolean(toast)}
      autoHideDuration={3600}
      onClose={clearToast}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    >
      {toast ? (
        <Alert
          onClose={clearToast}
          severity={toast.severity}
          variant="filled"
          sx={{
            borderRadius: 2.5,
            boxShadow: '0 14px 30px -10px rgba(15, 23, 42, 0.35)',
            fontWeight: 600,
          }}
        >
          {toast.message}
        </Alert>
      ) : undefined}
    </Snackbar>
  );
}
