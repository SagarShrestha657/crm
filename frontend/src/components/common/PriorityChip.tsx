import { Chip, alpha } from '@mui/material';
import type { TaskPriority } from '../../config/constants';

const PRIORITY_STYLE: Record<TaskPriority, { color: string; filled?: boolean }> = {
  Urgent: { color: '#DC2626', filled: true },
  High: { color: '#BE123C' },
  Medium: { color: '#B45309' },
  Low: { color: '#0F766E' },
};

export function PriorityChip({ priority }: { priority: TaskPriority }) {
  const style = PRIORITY_STYLE[priority] ?? PRIORITY_STYLE.Medium;
  return (
    <Chip
      size="small"
      variant={style.filled ? 'filled' : 'outlined'}
      label={priority}
      sx={{
        color: style.filled ? '#FFFFFF' : style.color,
        borderColor: alpha(style.color, 0.35),
        bgcolor: style.filled ? style.color : alpha(style.color, 0.06),
        fontSize: '0.7rem',
        fontWeight: 700,
        height: 22,
      }}
    />
  );
}
