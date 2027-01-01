import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PhoneCallbackRoundedIcon from '@mui/icons-material/PhoneCallbackRounded';
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded';
import { FOLLOWUP_TYPES, PERMISSIONS, type FollowupType } from '../../config/constants';
import { usePermission } from '../../hooks/usePermission';
import { taskService } from '../../services/task.service';
import { useAuthStore } from '../../stores/useAuthStore';
import type { TaskDetailRecord } from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';
import { formatDate, formatDateTime } from '../../utils/format';
import { OverdueBadge } from '../common/OverdueBadge';
import { PriorityChip } from '../common/PriorityChip';
import { StatusChip } from '../common/StatusChip';
import { StepUpPasswordDialog } from '../common/StepUpPasswordDialog';

interface TaskDetailDialogProps {
  taskId: string | null;
  open: boolean;
  onClose: () => void;
  onEdit: (task: TaskDetailRecord) => void;
  onOpenVerify: (task: TaskDetailRecord) => void;
  onMutated: (message: string) => void;
}

const REVIEW_BADGE: Record<string, { label: string; color: string }> = {
  approve: { label: 'Approved (First-Time-Right)', color: '#059669' },
  approve_with_error: { label: 'Approved with Error', color: '#D97706' },
  reject: { label: 'Rejected (Rework)', color: '#E11D48' },
};

export function TaskDetailDialog({
  taskId,
  open,
  onClose,
  onEdit,
  onOpenVerify,
  onMutated,
}: TaskDetailDialogProps) {
  const user = useAuthStore((s) => s.user);
  const { can } = usePermission();
  const [task, setTask] = useState<TaskDetailRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Follow-up form state
  const [fuType, setFuType] = useState<FollowupType>('General Client Follow-up');
  const [fuNote, setFuNote] = useState('');
  const [fuNextDate, setFuNextDate] = useState('');
  const [fuSaving, setFuSaving] = useState(false);

  useEffect(() => {
    if (!open || !taskId) return;
    setLoading(true);
    setError(null);
    setFuNote('');
    setFuNextDate('');
    taskService
      .getTaskDetail(taskId)
      .then(setTask)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [open, taskId]);

  const isAssignee = Boolean(task && user && task.assigneeId === user.id);
  const checklistLen = task?.bucketChecklist.length ?? 0;
  const checklistDone = task?.checklistState.filter(Boolean).length ?? 0;
  const allChecked = checklistLen === 0 || (task?.checklistState.every(Boolean) ?? false);

  const canModifyChecklist = Boolean(
    task &&
      task.status !== 'Completed' &&
      (user?.isSystemAdmin || can(PERMISSIONS.TASKS_EDIT) || isAssignee)
  );
  const canStart = Boolean(
    task && isAssignee && (task.status === 'Pending' || task.status === 'Rejected') && can(PERMISSIONS.TASKS_SUBMIT)
  );
  const canSubmit = Boolean(
    task &&
      (isAssignee || user?.isSystemAdmin) &&
      task.status !== 'Completed' &&
      task.status !== 'Submitted for Review' &&
      can(PERMISSIONS.TASKS_SUBMIT)
  );
  const canVerify = Boolean(
    task && task.status === 'Submitted for Review' && can(PERMISSIONS.REVIEW_VERIFY) && !isAssignee
  );

  const handleChecklistToggle = async (idx: number, checked: boolean) => {
    if (!task) return;
    const nextState = [...task.checklistState];
    nextState[idx] = checked;
    setTask({ ...task, checklistState: nextState, checklistDoneCount: nextState.filter(Boolean).length });
    try {
      const updated = await taskService.updateChecklist(task.id, nextState);
      setTask(updated);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleAddFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || fuNote.trim().length < 2) return;
    setFuSaving(true);
    setError(null);
    try {
      const updated = await taskService.addFollowup(task.id, {
        type: fuType,
        note: fuNote.trim(),
        nextFollowupDate: fuNextDate || null,
      });
      setTask(updated);
      setFuNote('');
      setFuNextDate('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setFuSaving(false);
    }
  };

  const handleStartProgress = async () => {
    if (!task) return;
    setBusy(true);
    try {
      await taskService.updateTask(task.id, { status: 'In Progress' });
      onMutated(`Task ${task.taskCode} moved to In Progress.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!task) return;
    setBusy(true);
    try {
      await taskService.submitTask(task.id);
      onMutated(`Task ${task.taskCode} submitted for checker review.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async (password: string) => {
    if (!task) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await taskService.deleteTask(task.id, password);
      setDeleteOpen(false);
      onMutated(`Task ${task.taskCode} deleted.`);
    } catch (err) {
      setDeleteError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle>
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
            <Typography variant="h6" component="span">
              {task ? `Task ${task.taskCode}` : 'Task Details'}
            </Typography>
            {task && (
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <PriorityChip priority={task.priority} />
                <StatusChip status={task.status} />
                {task.isOverdue && <OverdueBadge />}
              </Stack>
            )}
          </Stack>
        </DialogTitle>
        <DialogContent>
          {loading ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <CircularProgress />
            </Box>
          ) : error && !task ? (
            <Alert severity="error">{error}</Alert>
          ) : task ? (
            <Stack spacing={2.2} sx={{ mt: 0.5 }}>
              {error && <Alert severity="error">{error}</Alert>}

              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    CLIENT &amp; REF
                  </Typography>
                  <Typography fontWeight={700}>
                    {task.clientName}{' '}
                    <Typography component="span" variant="caption" color="text.secondary">
                      ({task.clientCode})
                    </Typography>
                  </Typography>
                  {task.refNo && (
                    <Typography variant="caption" color="primary.main" fontWeight={600}>
                      Ref: {task.refNo}
                    </Typography>
                  )}
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    BUCKET / ACTIVITY
                  </Typography>
                  <Typography fontWeight={600}>{task.bucketName}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {task.activityLabel} · {task.bucketNature} · {task.bucketFrequency}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    MAKER
                  </Typography>
                  <Typography fontSize="0.88rem" fontWeight={600}>
                    {task.assigneeName}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    CHECKER
                  </Typography>
                  <Typography fontSize="0.88rem">{task.checkerName ?? '—'}</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    RECEIVED
                  </Typography>
                  <Typography className="tabular-nums" fontSize="0.88rem">
                    {formatDate(task.receivedDate)}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={700}>
                    TAT DUE DATE
                  </Typography>
                  <Typography className="tabular-nums" fontSize="0.88rem" fontWeight={700}>
                    {formatDate(task.dueDate)}
                  </Typography>
                </Grid>
              </Grid>

              <Paper variant="outlined" sx={{ p: 1.8, bgcolor: '#F8FAFC' }}>
                <Typography variant="caption" color="text.secondary" fontWeight={700}>
                  TASK NOTES
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.4, whiteSpace: 'pre-wrap' }}>
                  {task.notes || 'No notes recorded.'}
                </Typography>
              </Paper>

              {/* Pre-Submission Accuracy Checklist */}
              {checklistLen > 0 && (
                <Paper variant="outlined" sx={{ p: 2, bgcolor: allChecked ? alpha('#059669', 0.03) : '#FFFFFF' }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <ChecklistRoundedIcon fontSize="small" color={allChecked ? 'success' : 'primary'} />
                      <Typography variant="subtitle2">
                        Pre-Submission Checklist ({checklistDone}/{checklistLen})
                      </Typography>
                    </Stack>
                    <Chip
                      size="small"
                      label={allChecked ? 'Ready for QC' : 'Complete 100% before submit'}
                      color={allChecked ? 'success' : 'warning'}
                      sx={{ height: 22 }}
                    />
                  </Stack>
                  <Stack>
                    {task.bucketChecklist.map((item, idx) => {
                      const checked = Boolean(task.checklistState[idx]);
                      return (
                        <FormControlLabel
                          key={idx}
                          disabled={!canModifyChecklist}
                          control={
                            <Checkbox
                              size="small"
                              checked={checked}
                              onChange={(_e, val) => handleChecklistToggle(idx, val)}
                            />
                          }
                          label={
                            <Typography
                              variant="body2"
                              sx={{
                                textDecoration: checked ? 'line-through' : 'none',
                                color: checked ? 'text.secondary' : 'text.primary',
                              }}
                            >
                              {item}
                            </Typography>
                          }
                        />
                      );
                    })}
                  </Stack>
                </Paper>
              )}

              <Divider />

              <Grid container spacing={2}>
                {/* Calling & Follow-up Log */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <Stack direction="row" spacing={0.8} alignItems="center" sx={{ mb: 1 }}>
                    <PhoneCallbackRoundedIcon fontSize="small" color="primary" />
                    <Typography variant="subtitle2">
                      Calling &amp; Follow-up Log ({task.followups.length})
                    </Typography>
                  </Stack>
                  <Paper variant="outlined" sx={{ p: 1.5, mb: 1.2, bgcolor: '#F8FAFC' }}>
                    <form onSubmit={handleAddFollowup}>
                      <Stack spacing={1}>
                        <Stack direction="row" spacing={1}>
                          <TextField
                            select
                            label="Type"
                            value={fuType}
                            onChange={(e) => setFuType(e.target.value as FollowupType)}
                            sx={{ flex: 1 }}
                          >
                            {FOLLOWUP_TYPES.map((t) => (
                              <MenuItem key={t} value={t}>
                                {t}
                              </MenuItem>
                            ))}
                          </TextField>
                          <TextField
                            type="date"
                            label="Next Follow-up"
                            InputLabelProps={{ shrink: true }}
                            value={fuNextDate}
                            onChange={(e) => setFuNextDate(e.target.value)}
                            sx={{ width: 145 }}
                          />
                        </Stack>
                        <Stack direction="row" spacing={1}>
                          <TextField
                            placeholder="Log call outcome / AMC follow-up…"
                            value={fuNote}
                            onChange={(e) => setFuNote(e.target.value)}
                            required
                          />
                          <Button
                            type="submit"
                            size="small"
                            variant="contained"
                            disabled={fuSaving || fuNote.trim().length < 2}
                            sx={{ flexShrink: 0 }}
                          >
                            Log
                          </Button>
                        </Stack>
                      </Stack>
                    </form>
                  </Paper>
                  <Stack spacing={1} sx={{ maxHeight: 200, overflowY: 'auto' }}>
                    {task.followups.length === 0 ? (
                      <Typography variant="caption" color="text.secondary">
                        No follow-up calls logged yet.
                      </Typography>
                    ) : (
                      task.followups.map((f) => (
                        <Paper key={f.id} variant="outlined" sx={{ p: 1.2 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={0.5}>
                            <Chip size="small" label={f.type} color="info" variant="outlined" sx={{ height: 20, fontSize: '0.67rem' }} />
                            <Typography variant="caption" color="text.secondary">
                              {formatDateTime(f.createdAt)} · {f.createdByName}
                            </Typography>
                          </Stack>
                          <Typography variant="body2" sx={{ mt: 0.6 }}>
                            {f.note}
                          </Typography>
                          {f.nextFollowupDate && (
                            <Typography variant="caption" color="warning.dark" fontWeight={600}>
                              Next follow-up: {formatDate(f.nextFollowupDate)}
                            </Typography>
                          )}
                        </Paper>
                      ))
                    )}
                  </Stack>
                </Grid>

                {/* Checker Review History */}
                <Grid size={{ xs: 12, md: 6 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1.1 }}>
                    Checker Review History ({task.reviews.length})
                  </Typography>
                  {task.reviews.length === 0 ? (
                    <Typography variant="caption" color="text.secondary">
                      No checker decisions recorded yet.
                    </Typography>
                  ) : (
                    <Stack spacing={1} sx={{ maxHeight: 290, overflowY: 'auto' }}>
                      {task.reviews.map((rev) => {
                        const badge = REVIEW_BADGE[rev.result] ?? { label: rev.result, color: '#64748B' };
                        return (
                          <Paper
                            key={rev.id}
                            variant="outlined"
                            sx={{ p: 1.4, borderLeft: `4px solid ${badge.color}` }}
                          >
                            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={0.6}>
                              <Stack direction="row" spacing={0.8} alignItems="center" flexWrap="wrap">
                                <Chip
                                  size="small"
                                  label={badge.label}
                                  sx={{
                                    bgcolor: alpha(badge.color, 0.12),
                                    color: badge.color,
                                    fontWeight: 700,
                                    height: 20,
                                    fontSize: '0.67rem',
                                  }}
                                />
                                <Typography variant="caption" fontWeight={700}>
                                  {rev.checkerName}
                                </Typography>
                              </Stack>
                              <Typography variant="caption" color="text.secondary">
                                {formatDateTime(rev.reviewedAt)}
                              </Typography>
                            </Stack>
                            {rev.errorCategory && (
                              <Typography variant="caption" color="error.main" fontWeight={700} display="block" sx={{ mt: 0.5 }}>
                                Error Category: {rev.errorCategory}
                              </Typography>
                            )}
                            <Typography
                              variant="body2"
                              color={rev.remarks ? 'text.primary' : 'text.secondary'}
                              sx={{ mt: 0.5, whiteSpace: 'pre-wrap', fontStyle: rev.remarks ? 'normal' : 'italic' }}
                            >
                              {rev.remarks || 'No remarks recorded.'}
                            </Typography>
                          </Paper>
                        );
                      })}
                    </Stack>
                  )}
                </Grid>
              </Grid>
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, flexWrap: 'wrap', gap: 1 }}>
          {task && can(PERMISSIONS.TASKS_DELETE) && (
            <Button
              color="error"
              variant="outlined"
              startIcon={<DeleteOutlineRoundedIcon />}
              onClick={() => setDeleteOpen(true)}
              sx={{ mr: 'auto' }}
            >
              Delete
            </Button>
          )}
          {canStart && (
            <Button
              variant="outlined"
              startIcon={<PlayArrowRoundedIcon />}
              onClick={handleStartProgress}
              disabled={busy}
            >
              Mark In Progress
            </Button>
          )}
          {canSubmit && (
            <Button
              variant="contained"
              startIcon={<SendRoundedIcon />}
              onClick={handleSubmitReview}
              disabled={busy || !allChecked}
              title={!allChecked ? 'Complete all checklist items first' : undefined}
            >
              Submit for Review
            </Button>
          )}
          {task && can(PERMISSIONS.TASKS_EDIT) && (
            <Button
              variant="outlined"
              startIcon={<EditRoundedIcon />}
              onClick={() => onEdit(task)}
            >
              Edit
            </Button>
          )}
          {canVerify && task && (
            <Button
              variant="contained"
              color="secondary"
              startIcon={<VerifiedRoundedIcon />}
              onClick={() => onOpenVerify(task)}
            >
              Verify Task
            </Button>
          )}
          <Button variant="outlined" onClick={onClose}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      <StepUpPasswordDialog
        open={deleteOpen}
        title="Delete Task"
        description={`Deleting ${task?.taskCode ?? 'this task'} removes it from active registers (soft delete, recorded in audit logs).`}
        confirmLabel="Confirm Delete"
        confirmColor="error"
        loading={busy}
        error={deleteError}
        onClose={() => {
          setDeleteOpen(false);
          setDeleteError(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
