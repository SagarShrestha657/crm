import {
  Box,
  Button,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded';
import PhoneCallbackRoundedIcon from '@mui/icons-material/PhoneCallbackRounded';
import type { TaskRecord } from '../../types/crm.types';
import { formatDate } from '../../utils/format';
import { EmptyState } from '../common/EmptyState';
import { OverdueBadge } from '../common/OverdueBadge';
import { PriorityChip } from '../common/PriorityChip';
import { StatusChip } from '../common/StatusChip';

interface TaskTableProps {
  tasks: Array<
    Pick<
      TaskRecord,
      | 'id'
      | 'taskCode'
      | 'clientName'
      | 'clientCode'
      | 'bucketName'
      | 'activityLabel'
      | 'assigneeName'
      | 'dueDate'
      | 'priority'
      | 'status'
      | 'isOverdue'
    > &
      Partial<
        Pick<
          TaskRecord,
          | 'refNo'
          | 'checklistDoneCount'
          | 'checklistTotalCount'
          | 'errorCount'
          | 'followupCount'
          | 'checkerName'
        >
      >
  >;
  showVerifyButton?: boolean;
  showFollowupsColumn?: boolean;
  onView: (taskId: string) => void;
  onVerify?: (taskId: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function TaskTable({
  tasks,
  showVerifyButton = false,
  showFollowupsColumn = false,
  onView,
  onVerify,
  emptyTitle = 'No tasks found',
  emptyDescription = 'Try clearing filters or create a new operational task.',
}: TaskTableProps) {
  if (tasks.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Task ID</TableCell>
          <TableCell>Client</TableCell>
          <TableCell>Bucket / Activity</TableCell>
          <TableCell>Assigned To</TableCell>
          <TableCell>Due Date</TableCell>
          <TableCell>Priority</TableCell>
          {showFollowupsColumn && <TableCell align="center">Follow-ups</TableCell>}
          <TableCell>Status / QC</TableCell>
          <TableCell align="right">Actions</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {tasks.map((task) => {
          const hasChecklist = (task.checklistTotalCount ?? 0) > 0;
          const allChecked =
            hasChecklist && task.checklistDoneCount === task.checklistTotalCount;
          const errors = task.errorCount ?? 0;
          const followups = task.followupCount ?? 0;

          return (
            <TableRow key={task.id} hover>
              <TableCell>
                <Typography className="tabular-nums" fontWeight={700} fontSize="0.83rem" color="primary.dark">
                  {task.taskCode}
                </Typography>
                {task.refNo && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                    className="tabular-nums"
                  >
                    {task.refNo}
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                <Typography fontWeight={600} fontSize="0.84rem">
                  {task.clientName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {task.clientCode}
                </Typography>
              </TableCell>
              <TableCell>
                <Typography fontSize="0.83rem" fontWeight={500}>
                  {task.bucketName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {task.activityLabel}
                </Typography>
                {hasChecklist && (
                  <Stack direction="row" spacing={0.4} alignItems="center" sx={{ mt: 0.2 }}>
                    <ChecklistRoundedIcon
                      sx={{
                        fontSize: 13,
                        color: allChecked ? 'success.main' : 'text.secondary',
                      }}
                    />
                    <Typography
                      variant="caption"
                      className="tabular-nums"
                      color={allChecked ? 'success.main' : 'text.secondary'}
                      fontWeight={allChecked ? 700 : 500}
                    >
                      {task.checklistDoneCount}/{task.checklistTotalCount}
                    </Typography>
                  </Stack>
                )}
              </TableCell>
              <TableCell>
                <Typography fontSize="0.83rem">{task.assigneeName}</Typography>
                {task.checkerName && (
                  <Typography variant="caption" color="text.secondary" display="block">
                    QC: {task.checkerName}
                  </Typography>
                )}
              </TableCell>
              <TableCell>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Typography className="tabular-nums" fontSize="0.82rem">
                    {formatDate(task.dueDate)}
                  </Typography>
                  {task.isOverdue && <OverdueBadge />}
                </Box>
              </TableCell>
              <TableCell>
                <PriorityChip priority={task.priority} />
              </TableCell>
              {showFollowupsColumn && (
                <TableCell align="center">
                  {followups > 0 ? (
                    <Chip
                      size="small"
                      clickable
                      onClick={() => onView(task.id)}
                      icon={<PhoneCallbackRoundedIcon sx={{ fontSize: '13px !important' }} />}
                      label={followups}
                      sx={{
                        height: 22,
                        fontWeight: 700,
                        fontSize: '0.73rem',
                        bgcolor: 'rgba(37, 99, 235, 0.1)',
                        color: 'primary.dark',
                      }}
                      className="tabular-nums"
                    />
                  ) : (
                    <Typography variant="caption" color="text.disabled">
                      —
                    </Typography>
                  )}
                </TableCell>
              )}
              <TableCell>
                <Stack spacing={0.4} alignItems="flex-start">
                  <StatusChip status={task.status} />
                  {errors > 0 ? (
                    <Chip
                      size="small"
                      label={`Rework ×${errors}`}
                      sx={{
                        height: 18,
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        bgcolor: '#FFE4E6',
                        color: '#BE123C',
                      }}
                    />
                  ) : task.status === 'Completed' ? (
                    <Chip
                      size="small"
                      label="FTR ✓"
                      sx={{
                        height: 18,
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        bgcolor: '#D1FAE5',
                        color: '#047857',
                      }}
                    />
                  ) : null}
                </Stack>
              </TableCell>
              <TableCell align="right">
                <Stack direction="row" spacing={0.8} justifyContent="flex-end">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<VisibilityOutlinedIcon fontSize="small" />}
                    onClick={() => onView(task.id)}
                  >
                    View
                  </Button>
                  {showVerifyButton && onVerify && (
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<VerifiedRoundedIcon fontSize="small" />}
                      onClick={() => onVerify(task.id)}
                    >
                      Verify
                    </Button>
                  )}
                </Stack>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
