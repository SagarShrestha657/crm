import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  Grid,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import PhoneCallbackRoundedIcon from '@mui/icons-material/PhoneCallbackRounded';
import EventBusyRoundedIcon from '@mui/icons-material/EventBusyRounded';
import EventAvailableRoundedIcon from '@mui/icons-material/EventAvailableRounded';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import ClearAllRoundedIcon from '@mui/icons-material/ClearAllRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { DataTableCard } from '../components/common/DataTableCard';
import { EmptyState } from '../components/common/EmptyState';
import { MetricCard } from '../components/common/MetricCard';
import { PageHeader } from '../components/common/PageHeader';
import { StatusChip } from '../components/common/StatusChip';
import { TaskDetailDialog } from '../components/tasks/TaskDetailDialog';
import { TaskFormDialog } from '../components/tasks/TaskFormDialog';
import { VerifyTaskDialog } from '../components/tasks/VerifyTaskDialog';
import { FOLLOWUP_TYPES, type FollowupType } from '../config/constants';
import { taskService } from '../services/task.service';
import { invalidateAfterTaskMutation } from '../stores/resetAllStores';
import { useClientStore } from '../stores/useClientStore';
import { useMetaStore } from '../stores/useMetaStore';
import { useUiStore } from '../stores/useUiStore';
import type {
  ClientRecord,
  FollowupListResponse,
  TaskDetailRecord,
} from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import {
  formatDate,
  formatDateTime,
  localDayEndToUtcIso,
  localDayStartToUtcIso,
} from '../utils/format';

interface FollowupFilterState {
  search: string;
  type: FollowupType | '';
  startDate: string;
  endDate: string;
  dueOnly: boolean;
}

const EMPTY_FILTERS: FollowupFilterState = {
  search: '',
  type: '',
  startDate: '',
  endDate: '',
  dueOnly: false,
};

function filtersEqual(a: FollowupFilterState, b: FollowupFilterState): boolean {
  return (
    a.search === b.search &&
    a.type === b.type &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate &&
    a.dueOnly === b.dueOnly
  );
}

export function FollowupsPage() {
  const notify = useUiStore((s) => s.notify);
  const fetchBuckets = useMetaStore((s) => s.fetchBuckets);
  const fetchAssignableUsers = useMetaStore((s) => s.fetchAssignableUsers);
  const fetchClients = useClientStore((s) => s.fetchClients);
  const buckets = useMetaStore((s) => s.buckets);
  const assignableUsers = useMetaStore((s) => s.assignableUsers);

  const [draft, setDraft] = useState<FollowupFilterState>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<FollowupFilterState>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const [result, setResult] = useState<FollowupListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<TaskDetailRecord | null>(null);
  const [editingTask, setEditingTask] = useState<TaskDetailRecord | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);

  const hasActiveFilters =
    !filtersEqual(applied, EMPTY_FILTERS) || !filtersEqual(draft, EMPTY_FILTERS);
  const hasPendingChanges = !filtersEqual(draft, applied);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await taskService.listFollowups({
        search: applied.search.trim(),
        type: applied.type,
        startDate: applied.startDate ? localDayStartToUtcIso(applied.startDate) : undefined,
        endDate: applied.endDate ? localDayEndToUtcIso(applied.endDate) : undefined,
        dueOnly: applied.dueOnly,
        page,
        limit: 20,
      });
      setResult(res);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleApply = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      notify('End date cannot be earlier than start date.', 'warning');
      return;
    }
    setPage(1);
    setApplied({ ...draft });
  };

  const clearFilters = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const openTaskEdit = async (t: TaskDetailRecord) => {
    try {
      const [, , clientRes] = await Promise.all([
        fetchBuckets(),
        fetchAssignableUsers(),
        fetchClients({ page: 1, limit: 100 }),
      ]);
      setClients(clientRes.items);
      setSelectedTaskId(null);
      setEditingTask(t);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleMutated = async (msg: string) => {
    setSelectedTaskId(null);
    setVerifyTarget(null);
    setEditingTask(null);
    invalidateAfterTaskMutation();
    notify(msg, 'success');
    await load();
  };

  return (
    <Box>
      <PageHeader
        title="Calling & Follow-ups"
        subtitle="Central log of all client, AMC/RTA, SIP, SWP, and KYC follow-ups across visible tasks."
        actions={
          <Button
            variant="outlined"
            startIcon={<RefreshRoundedIcon />}
            onClick={() => load()}
          >
            Refresh
          </Button>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <MetricCard
            label="TOTAL FOLLOW-UPS"
            value={result?.summary.total ?? 0}
            hint="Logged across visible tasks"
            icon={<PhoneCallbackRoundedIcon />}
            accent="#2563EB"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <MetricCard
            label="DUE TODAY / OVERDUE"
            value={result?.summary.dueTodayOrOverdue ?? 0}
            hint="Next follow-up due on open tasks"
            icon={<EventBusyRoundedIcon />}
            accent="#E11D48"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <MetricCard
            label="UPCOMING SCHEDULED"
            value={result?.summary.upcoming ?? 0}
            hint="Future follow-up reminders"
            icon={<EventAvailableRoundedIcon />}
            accent="#059669"
          />
        </Grid>
      </Grid>

      <DataTableCard
        toolbar={
          <Box component="form" onSubmit={handleApply}>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ flexWrap: { xs: 'wrap', xl: 'nowrap' } }}
              useFlexGap
            >
              <TextField
                placeholder="Search task ID, client, activity…"
                value={draft.search}
                onChange={(e) => setDraft((prev) => ({ ...prev, search: e.target.value }))}
                sx={{ flex: '1.5 1 180px', minWidth: 160 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchRoundedIcon fontSize="small" color="action" />
                    </InputAdornment>
                  ),
                }}
              />
              <TextField
                select
                label="Follow-up Type"
                value={draft.type}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, type: e.target.value as FollowupType | '' }))
                }
                sx={{ flex: '1 1 170px', minWidth: 150 }}
              >
                <MenuItem value="">All Types</MenuItem>
                {FOLLOWUP_TYPES.map((t) => (
                  <MenuItem key={t} value={t}>
                    {t}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                type="date"
                label="Start Date"
                InputLabelProps={{ shrink: true }}
                value={draft.startDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, startDate: e.target.value }))}
                sx={{ flex: '0 0 138px' }}
              />
              <TextField
                type="date"
                label="End Date"
                InputLabelProps={{ shrink: true }}
                value={draft.endDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, endDate: e.target.value }))}
                sx={{ flex: '0 0 138px' }}
              />
              <FormControlLabel
                sx={{ m: 0, flexShrink: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={draft.dueOnly}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dueOnly: e.target.checked }))}
                  />
                }
                label={
                  <Typography variant="caption" noWrap fontWeight={700}>
                    Due Only
                  </Typography>
                }
              />
              <Button
                type="submit"
                size="small"
                variant={hasPendingChanges ? 'contained' : 'outlined'}
                startIcon={<FilterAltRoundedIcon fontSize="small" />}
                sx={{ flexShrink: 0, px: 1.5, height: 38 }}
              >
                Apply
              </Button>
              {hasActiveFilters && (
                <Tooltip title="Clear filters">
                  <IconButton
                    size="small"
                    onClick={clearFilters}
                    sx={{
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 2,
                      flexShrink: 0,
                      height: 38,
                      width: 38,
                    }}
                    aria-label="Clear filters"
                  >
                    <ClearAllRoundedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Stack>
          </Box>
        }
        footer={
          result ? (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems="center"
              spacing={1}
            >
              <Typography variant="caption" color="text.secondary">
                Showing {result.items.length} of {result.pagination.total} follow-up(s)
              </Typography>
              <Pagination
                size="small"
                color="primary"
                count={result.pagination.totalPages}
                page={page}
                onChange={(_e, next) => setPage(next)}
              />
            </Stack>
          ) : null
        }
      >
        {loading && !result ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : !result || result.items.length === 0 ? (
          <EmptyState
            title="No follow-ups logged yet"
            description="Open any task in Task Register to record calling or follow-up entries."
          />
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Task / Status</TableCell>
                <TableCell>Client / Bucket</TableCell>
                <TableCell>Type</TableCell>
                <TableCell sx={{ minWidth: 240 }}>Follow-up Note</TableCell>
                <TableCell>Next Follow-up</TableCell>
                <TableCell>Logged By</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {result.items.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell>
                    <Typography className="tabular-nums" fontWeight={700} color="primary.dark" fontSize="0.83rem">
                      {item.taskCode}
                    </Typography>
                    <Box sx={{ mt: 0.3 }}>
                      <StatusChip status={item.taskStatus} />
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography fontWeight={600} fontSize="0.84rem">
                      {item.clientName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {item.bucketName} · {item.activityLabel}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={item.type}
                      variant="outlined"
                      color="primary"
                      sx={{ height: 22, fontSize: '0.72rem', fontWeight: 600 }}
                    />
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'normal', maxWidth: 340 }}>
                    <Typography fontSize="0.83rem" sx={{ whiteSpace: 'pre-wrap' }}>
                      {item.note}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {item.nextFollowupDate ? (
                      <Chip
                        size="small"
                        className="tabular-nums"
                        label={formatDate(item.nextFollowupDate)}
                        color={item.isNextDue ? 'error' : 'default'}
                        sx={{ height: 22, fontSize: '0.72rem', fontWeight: 700 }}
                      />
                    ) : (
                      <Typography variant="caption" color="text.disabled">
                        —
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography fontSize="0.82rem" fontWeight={600}>
                      {item.createdByName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {formatDateTime(item.createdAt)}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<OpenInNewRoundedIcon fontSize="small" />}
                      onClick={() => setSelectedTaskId(item.taskId)}
                    >
                      Open Task
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataTableCard>

      <TaskDetailDialog
        taskId={selectedTaskId}
        open={Boolean(selectedTaskId)}
        onClose={() => setSelectedTaskId(null)}
        onEdit={openTaskEdit}
        onOpenVerify={(t) => {
          setSelectedTaskId(null);
          setVerifyTarget(t);
        }}
        onMutated={handleMutated}
      />

      <VerifyTaskDialog
        task={verifyTarget}
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        onVerified={() => handleMutated(`Verification saved for ${verifyTarget?.taskCode}.`)}
      />

      <TaskFormDialog
        open={Boolean(editingTask)}
        editing={editingTask}
        clients={clients}
        buckets={buckets}
        assignableUsers={assignableUsers}
        onClose={() => setEditingTask(null)}
        onSaved={() => handleMutated('Task updated.')}
        onClientCreated={(c) => {
          setClients((prev) => [c, ...prev]);
          invalidateAfterTaskMutation();
        }}
      />
    </Box>
  );
}
