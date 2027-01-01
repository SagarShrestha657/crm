import { Chip } from '@mui/material';

export function OverdueBadge() {
  return (
    <Chip
      size="small"
      label="Overdue"
      sx={{
        ml: 0.8,
        height: 20,
        fontSize: '0.66rem',
        fontWeight: 700,
        bgcolor: '#FFE4E6',
        color: '#BE123C',
        border: '1px solid rgba(190,18,60,0.25)',
      }}
    />
  );
}
