import { Box, Button, Card, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '60vh', p: 3 }}>
      <Card sx={{ p: 4, maxWidth: 420, textAlign: 'center' }}>
        <Stack spacing={1.8} alignItems="center">
          <Typography variant="h4" color="primary.main">
            404
          </Typography>
          <Typography variant="h6">Page not found</Typography>
          <Typography variant="body2" color="text.secondary">
            The page you requested does not exist or you do not have access to it.
          </Typography>
          <Button variant="contained" onClick={() => navigate('/')}>
            Back to Dashboard
          </Button>
        </Stack>
      </Card>
    </Box>
  );
}
