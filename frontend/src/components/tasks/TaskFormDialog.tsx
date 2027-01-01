import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { PERMISSIONS, TASK_PRIORITIES, type TaskPriority } from '../../config/constants';
import { usePermission } from '../../hooks/usePermission';
import { taskService } from '../../services/task.service';
import type {
  AssignableUser,
  BucketRecord,
  ClientRecord,
  TaskRecord,
} from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';
import { getTodayIso } from '../../utils/format';
import { ClientFormDialog } from '../clients/ClientFormDialog';

function addDaysYmd(baseYmd: string, days: number): string {
  const d = new Date(`${baseYmd}T00:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface TaskFormDialogProps {
  open: boolean;
  editing?: TaskRecord | null;
  preselectedClientId?: string;
  clients: ClientRecord[];
  buckets: BucketRecord[];
  assignableUsers: AssignableUser[];
  onClose: () => void;
  onSaved: () => void;
  onClientCreated: (client: ClientRecord) => void;
}

export function TaskFormDialog({
  open,
  editing,
  preselectedClientId,
  clients,
  buckets,
  assignableUsers,
  onClose,
  onSaved,
  onClientCreated,
}: TaskFormDialogProps) {
  const { can } = usePermission();
  const [clientId, setClientId] = useState('');
  const [refNo, setRefNo] = useState('');
  const [bucketId, setBucketId] = useState('');
  const [activityId, setActivityId] = useState('');
  const [activityLabel, setActivityLabel] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [checkerId, setCheckerId] = useState('');
  const [receivedDate, setReceivedDate] = useState(getTodayIso());
  const [dueDate, setDueDate] = useState(getTodayIso());
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<'Pending' | 'In Progress'>('Pending');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickClientOpen, setQuickClientOpen] = useState(false);

  const activeBuckets = buckets.filter((b) => b.isActive);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setClientId(editing.clientId);
      setRefNo(editing.refNo ?? '');
      setBucketId(editing.bucketId);
      setActivityId(editing.activityId ?? '');
      setActivityLabel(editing.activityLabel);
      setAssigneeId(editing.assigneeId);
      setCheckerId(editing.checkerId ?? '');
      setReceivedDate(editing.receivedDate);
      setDueDate(editing.dueDate);
      setPriority(editing.priority);
      setStatus(editing.status === 'In Progress' ? 'In Progress' : 'Pending');
      setNotes(editing.notes);
    } else {
      const today = getTodayIso();
      const firstBucket = activeBuckets[0];
      const firstAct = firstBucket?.activities.find((a) => a.isActive);
      const tatDays = firstBucket?.tatDays ?? 1;
      setClientId(preselectedClientId || clients[0]?.id || '');
      setRefNo('');
      setBucketId(firstBucket?.id ?? '');
      setActivityId(firstAct?.id ?? '');
      setActivityLabel(firstAct?.name ?? '');
      setAssigneeId(assignableUsers[0]?.id ?? '');
      setCheckerId('');
      setReceivedDate(today);
      setDueDate(addDaysYmd(today, tatDays));
      setPriority('Medium');
      setStatus('Pending');
      setNotes('');
    }
  }, [open, editing, preselectedClientId]);

  const selectedBucket = buckets.find((b) => b.id === bucketId);
  const activities = selectedBucket?.activities.filter((a) => a.isActive) ?? [];

  const handleBucketChange = (nextBucketId: string) => {
    setBucketId(nextBucketId);
    const nextBucket = buckets.find((b) => b.id === nextBucketId);
    const firstAct = nextBucket?.activities.find((a) => a.isActive);
    setActivityId(firstAct?.id ?? '');
    setActivityLabel(firstAct?.name ?? '');
    if (!editing && nextBucket) {
      setDueDate(addDaysYmd(receivedDate, nextBucket.tatDays ?? 1));
    }
  };

  const handleReceivedDateChange = (nextReceived: string) => {
    setReceivedDate(nextReceived);
    if (!editing && selectedBucket && nextReceived) {
      setDueDate(addDaysYmd(nextReceived, selectedBucket.tatDays ?? 1));
    }
  };

  const handleActivitySelect = (nextActId: string) => {
    setActivityId(nextActId);
    const found = activities.find((a) => a.id === nextActId);
    if (found) setActivityLabel(found.name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        clientId,
        refNo: refNo.trim() || null,
        bucketId,
        activityId: activityId || null,
        activityLabel: activityLabel.trim(),
        assigneeId,
        checkerId: checkerId || null,
        receivedDate,
        dueDate,
        priority,
        status,
        notes: notes.trim(),
      };
      if (editing) {
        await taskService.updateTask(editing.id, payload);
      } else {
        await taskService.createTask(payload);
      }
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <form onSubmit={handleSubmit}>
          <DialogTitle>{editing ? `Edit Task ${editing.taskCode}` : 'Create Operational Task'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              {error && <Alert severity="error">{error}</Alert>}
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    label="Client"
                    required
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                  >
                    {clients.map((c) => (
                      <MenuItem key={c.id} value={c.id}>
                        {c.name} ({c.clientCode})
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    label="Folio / Ref No."
                    placeholder="e.g. FOL-884210"
                    value={refNo}
                    onChange={(e) => setRefNo(e.target.value)}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 3 }} sx={{ display: 'flex', alignItems: 'center' }}>
                  {can(PERMISSIONS.CLIENTS_CREATE) && (
                    <Button
                      fullWidth
                      variant="outlined"
                      startIcon={<AddRoundedIcon />}
                      onClick={() => setQuickClientOpen(true)}
                    >
                      Add Client
                    </Button>
                  )}
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    label="Main CRM Bucket"
                    required
                    value={bucketId}
                    onChange={(e) => handleBucketChange(e.target.value)}
                  >
                    {activeBuckets.map((b) => (
                      <MenuItem key={b.id} value={b.id}>
                        {b.name} (TAT: {b.tatDays}d)
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    label="Sub-Activity Preset"
                    value={activityId}
                    onChange={(e) => handleActivitySelect(e.target.value)}
                  >
                    <MenuItem value="">Custom activity label</MenuItem>
                    {activities.map((a) => (
                      <MenuItem key={a.id} value={a.id}>
                        {a.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                {selectedBucket && (
                  <Grid size={{ xs: 12 }}>
                    <Box
                      sx={{
                        px: 1.8,
                        py: 1.1,
                        borderRadius: 2.5,
                        bgcolor: alpha('#2563EB', 0.06),
                        border: `1px solid ${alpha('#2563EB', 0.2)}`,
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 2,
                      }}
                    >
                      <Typography variant="caption">
                        <b>Nature:</b> {selectedBucket.nature}
                      </Typography>
                      <Typography variant="caption">
                        <b>Frequency:</b> {selectedBucket.frequency}
                      </Typography>
                      <Typography variant="caption">
                        <b>Standard TAT:</b> {selectedBucket.tatDays} day{selectedBucket.tatDays > 1 ? 's' : ''}
                      </Typography>
                      <Typography variant="caption">
                        <b>Checklist Items:</b> {selectedBucket.checklist.length}
                      </Typography>
                      <Typography variant="caption" color="primary.dark" fontWeight={700}>
                        Auto Due Date: {dueDate}
                      </Typography>
                    </Box>
                  </Grid>
                )}

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="Activity Label"
                    required
                    value={activityLabel}
                    onChange={(e) => setActivityLabel(e.target.value)}
                    placeholder="e.g. Bank Change"
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    label="Assign Employee (Maker)"
                    required
                    value={assigneeId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAssigneeId(val);
                      if (checkerId === val) setCheckerId('');
                    }}
                  >
                    {assignableUsers.map((u) => (
                      <MenuItem key={u.id} value={u.id}>
                        {u.displayName} ({u.roleName})
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    label="Preferred Checker (QC Reviewer)"
                    value={checkerId}
                    onChange={(e) => setCheckerId(e.target.value)}
                    helperText="Maker–checker rule blocks selecting the same employee."
                  >
                    <MenuItem value="">Any authorized checker</MenuItem>
                    {assignableUsers
                      .filter((u) => u.id !== assigneeId)
                      .map((u) => (
                        <MenuItem key={u.id} value={u.id}>
                          {u.displayName} ({u.roleName})
                        </MenuItem>
                      ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    select
                    label="Priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  >
                    {TASK_PRIORITIES.map((p) => (
                      <MenuItem key={p} value={p}>
                        {p}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 3 }}>
                  <TextField
                    select
                    label="Status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Pending' | 'In Progress')}
                  >
                    <MenuItem value="Pending">Pending</MenuItem>
                    <MenuItem value="In Progress">In Progress</MenuItem>
                  </TextField>
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    type="date"
                    label="Date Received"
                    required
                    InputLabelProps={{ shrink: true }}
                    value={receivedDate}
                    onChange={(e) => handleReceivedDateChange(e.target.value)}
                  />
                </Grid>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    type="date"
                    label="Due Date / TAT Deadline"
                    required
                    InputLabelProps={{ shrink: true }}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <TextField
                    label="Notes / Reference (encrypted at rest — never enter OTPs or passwords)"
                    multiline
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </Grid>
              </Grid>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button variant="outlined" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={saving || !clientId || !bucketId || !assigneeId}>
              {saving ? 'Saving…' : editing ? 'Update Task' : 'Create Task'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <ClientFormDialog
        open={quickClientOpen}
        onClose={() => setQuickClientOpen(false)}
        onSaved={(newClient) => {
          onClientCreated(newClient);
          setClientId(newClient.id);
          setQuickClientOpen(false);
        }}
      />
    </>
  );
}
