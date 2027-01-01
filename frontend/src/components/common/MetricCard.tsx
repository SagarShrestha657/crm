import { Box, Card, Stack, Typography, alpha } from '@mui/material';
import type { ReactNode } from 'react';

interface MetricCardProps {
  label: string;
  value: string | number;
  hint: string;
  icon: ReactNode;
  accent?: string;
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
  accent = '#2563EB',
}: MetricCardProps) {
  return (
    <Card
      sx={{
        p: { xs: 2, sm: 2.5 },
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: '0 0 auto 0',
          height: 3,
          background: `linear-gradient(90deg, ${accent}, ${alpha(accent, 0.25)})`,
          opacity: 0.85,
        },
        '&:hover': {
          transform: 'translateY(-3px)',
          borderColor: alpha(accent, 0.35),
          boxShadow: `0 16px 32px -14px ${alpha(accent, 0.28)}`,
        },
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1.5}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ letterSpacing: '0.03em' }}>
            {label}
          </Typography>
          <Typography
            className="tabular-nums"
            variant="h4"
            sx={{ mt: 0.9, mb: 0.4, fontSize: { xs: '1.6rem', sm: '1.9rem' } }}
          >
            {value}
          </Typography>
          <Typography variant="caption" color="text.secondary" display="block">
            {hint}
          </Typography>
        </Box>
        <Box
          sx={{
            width: 42,
            height: 42,
            borderRadius: 2.5,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            color: accent,
            bgcolor: alpha(accent, 0.1),
            border: `1px solid ${alpha(accent, 0.18)}`,
          }}
        >
          {icon}
        </Box>
      </Stack>
    </Card>
  );
}
