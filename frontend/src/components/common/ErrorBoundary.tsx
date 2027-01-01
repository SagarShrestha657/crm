import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Box, Button, Card, Stack, Typography } from '@mui/material';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box
          sx={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            p: 3,
            bgcolor: 'background.default',
          }}
        >
          <Card sx={{ maxWidth: 460, p: 4, textAlign: 'center' }}>
            <Stack spacing={2} alignItems="center">
              <ErrorOutlineRoundedIcon color="error" sx={{ fontSize: 48 }} />
              <Typography variant="h6">Something went wrong</Typography>
              <Typography variant="body2" color="text.secondary">
                {this.state.message || 'An unexpected rendering error occurred.'}
              </Typography>
              <Button variant="contained" onClick={() => window.location.reload()}>
                Reload Application
              </Button>
            </Stack>
          </Card>
        </Box>
      );
    }
    return this.props.children;
  }
}
