import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { PERMISSIONS } from '../../config/constants';
import { usePermission } from '../../hooks/usePermission';
import { taskService } from '../../services/task.service';
import type { ClientRecord, TaskRecord } from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';
import { formatDate } from '../../utils/format';
import { EmptyState } from '../common/EmptyState';
import { StatusChip } from '../common/StatusChip';

interface ClientProfileDialogProps {
  client: ClientRecord | null;
  open: boolean;
  onClose: () => void;
  onCreateTask: (client: ClientRecord) => void;
  onOpenTask: (taskId: string) => void;
}

export function ClientProfileDialog({
  client,
  open,
  onClose,
  onCreateTask,
  onOpenTask,
}: ClientProfileDialogProps) {
  const { can } = usePermission();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !client) return;
    setLoading(true);
    setError(null);
    taskService
      .listTasks({ clientId: client.id, page: 1, limit: 50 })
      .then((res) => setTasks(res.items))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [open, client]);

  const kycColor =
    client?.kycStatus === 'Verified'
      ? 'success'
      : client?.kycStatus === 'Re-KYC Due'
        ? 'warning'
        : 'error';

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
          <Box>
            <Typography variant="h6">{client?.name}</Typography>
            <Typography variant="caption" color="text.secondary">
              Code/PAN: {client?.clientCode} · {client?.segment} ·{' '}
              {client?.phone || client?.contactRef || 'No phone'}
              {client?.email ? ` · ${client.email}` : ''}
            </Typography>
          </Box>
          {client && (
            <Chip size="small" label={client.kycStatus} color={kycColor} />
          )}
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="subtitle2">Linked Operations Tasks ({tasks.length})</Typography>
            {client && can(PERMISSIONS.TASKS_CREATE) && (
              <Button
                size="small"
                variant="contained"
                startIcon={<AddRoundedIcon />}
                onClick={() => onCreateTask(client)}
              >
                Create Task for Client
              </Button>
            )}
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
          {loading ? (
            <Box sx={{ py: 5, textAlign: 'center' }}>
              <CircularProgress size={28} />
            </Box>
          ) : tasks.length === 0 ? (
            <EmptyState title="No tasks logged for this client yet" />
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Task ID</TableCell>
                    <TableCell>Bucket / Activity</TableCell>
                    <TableCell>Maker / Checker</TableCell>
                    <TableCell>Due Date</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tasks.map((t) => (
                    <TableRow key={t.id} hover>
                      <TableCell className="tabular-nums">
                        <Typography fontWeight={700} color="primary.dark" fontSize="0.82rem">
                          {t.taskCode}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography fontSize="0.82rem" fontWeight={600}>{t.bucketName}</Typography>
                        <Typography variant="caption" color="text.secondary">{t.activityLabel}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption">
                          {t.assigneeName} / {t.checkerName ?? '—'}
                        </Typography>
                      </TableCell>
                      <TableCell className="tabular-nums">{formatDate(t.dueDate)}</TableCell>
                      <TableCell><StatusChip status={t.status} /></TableCell>
                      <TableCell align="right">
                        <Button size="small" variant="outlined" onClick={() => onOpenTask(t.id)}>
                          Open
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
