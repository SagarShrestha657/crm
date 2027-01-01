import { Box, Card, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface DataTableCardProps {
  title?: string;
  subtitle?: string;
  toolbar?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function DataTableCard({ title, subtitle, toolbar, footer, children }: DataTableCardProps) {
  return (
    <Card sx={{ overflow: 'hidden' }}>
      {(title || toolbar) && (
        <Box sx={{ p: { xs: 2, sm: 2.5 }, borderBottom: '1px solid', borderColor: 'divider' }}>
          {(title || subtitle) && (
            <Stack sx={{ mb: toolbar ? 2 : 0 }}>
              {title && <Typography variant="subtitle1">{title}</Typography>}
              {subtitle && (
                <Typography variant="caption" color="text.secondary">
                  {subtitle}
                </Typography>
              )}
            </Stack>
          )}
          {toolbar}
        </Box>
      )}
      <Box sx={{ overflowX: 'auto' }}>{children}</Box>
      {footer && (
        <Box sx={{ px: 2.5, py: 1.5, borderTop: '1px solid', borderColor: 'divider', bgcolor: '#FAFCFF' }}>
          {footer}
        </Box>
      )}
    </Card>
  );
}
