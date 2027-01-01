import { Chip, alpha } from '@mui/material';
import type { TaskStatus } from '../../config/constants';

const STATUS_STYLE: Record<TaskStatus, { color: string; bg: string }> = {
  Pending: { color: '#B45309', bg: '#FEF3C7' },
  'In Progress': { color: '#1D4ED8', bg: '#DBEAFE' },
  'Submitted for Review': { color: '#6D28D9', bg: '#EDE9FE' },
  Completed: { color: '#047857', bg: '#D1FAE5' },
  Rejected: { color: '#BE123C', bg: '#FFE4E6' },
};

export function StatusChip({ status }: { status: TaskStatus }) {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.Pending;
  return (
    <Chip
      size="small"
      label={status}
      sx={{
        color: style.color,
        bgcolor: style.bg,
        border: `1px solid ${alpha(style.color, 0.2)}`,
        fontSize: '0.71rem',
        height: 24,
      }}
    />
  );
}
