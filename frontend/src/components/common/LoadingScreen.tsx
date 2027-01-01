import { Box, CircularProgress, Stack, Typography } from '@mui/material';

export function LoadingScreen({ label = 'Loading Operations CRM…' }: { label?: string }) {
  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background:
          'radial-gradient(circle at 20% 20%, rgba(37,99,235,0.08), transparent 40%), #F4F6FB',
      }}
    >
      <Stack spacing={2} alignItems="center">
        <CircularProgress size={38} thickness={4} />
        <Typography variant="body2" color="text.secondary" fontWeight={600}>
          {label}
        </Typography>
      </Stack>
    </Box>
  );
}
