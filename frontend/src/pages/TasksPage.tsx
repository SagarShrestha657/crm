import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Skeleton,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ClearAllRoundedIcon from '@mui/icons-material/ClearAllRounded';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import TableRowsRoundedIcon from '@mui/icons-material/TableRowsRounded';
import ViewKanbanRoundedIcon from '@mui/icons-material/ViewKanbanRounded';
import ChecklistRoundedIcon from '@mui/icons-material/ChecklistRounded';
import PhoneCallbackRoundedIcon from '@mui/icons-material/PhoneCallbackRounded';
import { CursorPaginationBar } from '../components/common/CursorPaginationBar';
import { DataTableCard } from '../components/common/DataTableCard';
import { OverdueBadge } from '../components/common/OverdueBadge';
import { PageHeader } from '../components/common/PageHeader';
import { PriorityChip } from '../components/common/PriorityChip';
import { TaskDetailDialog } from '../components/tasks/TaskDetailDialog';
import { TaskFormDialog } from '../components/tasks/TaskFormDialog';
import { TaskTable } from '../components/tasks/TaskTable';
import { VerifyTaskDialog } from '../components/tasks/VerifyTaskDialog';
import { PERMISSIONS, TASK_STATUSES, type TaskStatus } from '../config/constants';
import { CURSOR_PAGE_SIZE, useCursorPagination } from '../hooks/useCursorPagination';
import { usePermission } from '../hooks/usePermission';
import { taskService } from '../services/task.service';
import { invalidateAfterTaskMutation } from '../stores/resetAllStores';
import { useClientStore } from '../stores/useClientStore';
import { useMetaStore } from '../stores/useMetaStore';
import { useUiStore } from '../stores/useUiStore';
import type { PaginatedResponse } from '../types/api.types';
import type { ClientRecord, TaskDetailRecord, TaskRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import { formatDate, localDayEndToUtcIso, localDayStartToUtcIso } from '../utils/format';

const KANBAN_COLUMNS: Array<{ status: TaskStatus; accent: string; bg: string }> = [
  { status: 'Pending', accent: '#64748B', bg: '#F8FAFC' },
  { status: 'In Progress', accent: '#2563EB', bg: '#EFF6FF' },
  { status: 'Submitted for Review', accent: '#7C3AED', bg: '#F5F3FF' },
  { status: 'Rejected', accent: '#E11D48', bg: '#FFF1F2' },
  { status: 'Completed', accent: '#059669', bg: '#ECFDF5' },
];

function firstName(full: string | null | undefined): string {
  if (!full) return '—';
  return full.trim().split(/\s+/)[0] || full;
}

interface TaskFilterState {
  search: string;
  status: TaskStatus | '';
  bucketId: string;
  assigneeId: string;
  startDate: string;
  endDate: string;
  overdueOnly: boolean;
}

const EMPTY_FILTERS: TaskFilterState = {
  search: '',
  status: '',
  bucketId: '',
  assigneeId: '',
  startDate: '',
  endDate: '',
  overdueOnly: false,
};

function filtersEqual(a: TaskFilterState, b: TaskFilterState): boolean {
  return (
    a.search === b.search &&
    a.status === b.status &&
    a.bucketId === b.bucketId &&
    a.assigneeId === b.assigneeId &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate &&
    a.overdueOnly === b.overdueOnly
  );
}

export function TasksPage() {
  const { can } = usePermission();
  const notify = useUiStore((s) => s.notify);
  const fetchBuckets = useMetaStore((s) => s.fetchBuckets);
  const fetchAssignableUsers = useMetaStore((s) => s.fetchAssignableUsers);
  const fetchClients = useClientStore((s) => s.fetchClients);
  const buckets = useMetaStore((s) => s.buckets);
  const assignableUsers = useMetaStore((s) => s.assignableUsers);

  const [draft, setDraft] = useState<TaskFilterState>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<TaskFilterState>(EMPTY_FILTERS);
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');

  const hasActiveFilters = !filtersEqual(applied, EMPTY_FILTERS) || !filtersEqual(draft, EMPTY_FILTERS);
  const hasPendingChanges = !filtersEqual(draft, applied);

  const filterKey = JSON.stringify(applied);
  const tablePager = useCursorPagination<TaskRecord>(
    filterKey,
    ({ cursor, limit }) =>
      taskService.listTasks({
        search: applied.search.trim(),
        status: applied.status,
        bucketId: applied.bucketId,
        assigneeId: applied.assigneeId,
        startDate: applied.startDate ? localDayStartToUtcIso(applied.startDate) : undefined,
        endDate: applied.endDate ? localDayEndToUtcIso(applied.endDate) : undefined,
        overdueOnly: applied.overdueOnly,
        cursor,
        limit,
      }),
    CURSOR_PAGE_SIZE,
    viewMode === 'table'
  );

  const handleApply = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      notify('End date cannot be earlier than start date.', 'warning');
      return;
    }
    setApplied({ ...draft });
  };

  const clearFilters = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  };

  const [boardResult, setBoardResult] = useState<PaginatedResponse<TaskRecord> | null>(null);
  const [boardLoading, setBoardLoading] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<TaskDetailRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDetailRecord | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);

  const loadBoard = useCallback(async () => {
    if (viewMode !== 'board') return;
    setBoardLoading(true);
    setBoardError(null);
    try {
      const data = await taskService.listTasks({
        search: applied.search.trim(),
        status: applied.status,
        bucketId: applied.bucketId,
        assigneeId: applied.assigneeId,
        startDate: applied.startDate ? localDayStartToUtcIso(applied.startDate) : undefined,
        endDate: applied.endDate ? localDayEndToUtcIso(applied.endDate) : undefined,
        overdueOnly: applied.overdueOnly,
        limit: 100,
      });
      setBoardResult(data);
    } catch (err) {
      setBoardError(getErrorMessage(err));
    } finally {
      setBoardLoading(false);
    }
  }, [applied, viewMode]);

  useEffect(() => {
    fetchBuckets().catch(() => {});
    if (can(PERMISSIONS.TASKS_VIEW_ALL)) {
      fetchAssignableUsers().catch(() => {});
    }
  }, [fetchBuckets, fetchAssignableUsers, can]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const refreshActiveView = async () => {
    if (viewMode === 'board') await loadBoard();
    else await tablePager.refresh();
  };

  const openTaskForm = async (edit?: TaskDetailRecord | null) => {
    try {
      const [, , clientRes] = await Promise.all([
        fetchBuckets(),
        fetchAssignableUsers(),
        fetchClients({ page: 1, limit: 100 }),
      ]);
      setClients(clientRes.items);
      setEditingTask(edit ?? null);
      setFormOpen(true);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleMutated = async (message: string) => {
    setSelectedTaskId(null);
    setVerifyTarget(null);
    setFormOpen(false);
    setEditingTask(null);
    invalidateAfterTaskMutation();
    notify(message, 'success');
    await refreshActiveView();
  };

  const activeError = viewMode === 'board' ? boardError : tablePager.error;

  return (
    <Box>
      <PageHeader
        title="Task Register"
        subtitle="Allocate, track, filter and update operational tasks across all 10 CRM buckets."
        actions={
          <>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={viewMode}
              onChange={(_e, next) => {
                if (next) setViewMode(next);
              }}
              aria-label="Task view mode"
            >
              <ToggleButton value="table" sx={{ px: 1.4, textTransform: 'none', fontWeight: 600 }}>
                <TableRowsRoundedIcon fontSize="small" sx={{ mr: 0.6 }} />
                Table
              </ToggleButton>
              <ToggleButton value="board" sx={{ px: 1.4, textTransform: 'none', fontWeight: 600 }}>
                <ViewKanbanRoundedIcon fontSize="small" sx={{ mr: 0.6 }} />
                Board
              </ToggleButton>
            </ToggleButtonGroup>
            <Button
              variant="outlined"
              startIcon={<RefreshRoundedIcon />}
              onClick={refreshActiveView}
            >
              Refresh
            </Button>
            {can(PERMISSIONS.TASKS_CREATE) && (
              <Button
                variant="contained"
                startIcon={<AddRoundedIcon />}
                onClick={() => openTaskForm(null)}
              >
                New Task
              </Button>
            )}
          </>
        }
      />

      {activeError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {activeError}
        </Alert>
      )}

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
                placeholder="Search task, client, activity…"
                value={draft.search}
                onChange={(e) => setDraft((prev) => ({ ...prev, search: e.target.value }))}
                sx={{ flex: '1.5 1 160px', minWidth: 145 }}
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
                label="Status"
                value={draft.status}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, status: e.target.value as TaskStatus | '' }))
                }
                sx={{ flex: '0.85 1 115px', minWidth: 108 }}
              >
                <MenuItem value="">All</MenuItem>
                {TASK_STATUSES.map((s) => (
                  <MenuItem key={s} value={s}>
                    {s}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                label="Bucket"
                value={draft.bucketId}
                onChange={(e) => setDraft((prev) => ({ ...prev, bucketId: e.target.value }))}
                sx={{ flex: '0.95 1 128px', minWidth: 118 }}
              >
                <MenuItem value="">All</MenuItem>
                {buckets.map((b) => (
                  <MenuItem key={b.id} value={b.id}>
                    {b.name}
                  </MenuItem>
                ))}
              </TextField>
              {can(PERMISSIONS.TASKS_VIEW_ALL) && (
                <TextField
                  select
                  label="Assignee"
                  value={draft.assigneeId}
                  onChange={(e) => setDraft((prev) => ({ ...prev, assigneeId: e.target.value }))}
                  sx={{ flex: '0.9 1 120px', minWidth: 112 }}
                >
                  <MenuItem value="">All</MenuItem>
                  {assignableUsers.map((u) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.displayName}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <TextField
                type="date"
                label="Start Date"
                InputLabelProps={{ shrink: true }}
                value={draft.startDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, startDate: e.target.value }))}
                sx={{ flex: '0 0 132px' }}
              />
              <TextField
                type="date"
                label="End Date"
                InputLabelProps={{ shrink: true }}
                value={draft.endDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, endDate: e.target.value }))}
                sx={{ flex: '0 0 132px' }}
              />
              <FormControlLabel
                sx={{ m: 0, flexShrink: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={draft.overdueOnly}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, overdueOnly: e.target.checked }))
                    }
                  />
                }
                label={
                  <Typography variant="caption" noWrap fontWeight={700}>
                    Overdue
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
          viewMode === 'board' ? (
            boardResult ? (
              <Typography variant="caption" color="text.secondary">
                {`Showing ${boardResult.items.length} of ${boardResult.pagination.total} task(s) across Kanban stages${boardResult.pagination.total > 100 ? ' (first 100)' : ''}`}
              </Typography>
            ) : null
          ) : tablePager.hasLoaded ? (
            <CursorPaginationBar
              currentPage={tablePager.currentPage}
              loadedPages={tablePager.loadedPages}
              hasMoreAfterMax={tablePager.hasMoreAfterMax}
              hasNext={tablePager.hasNext}
              hasPrev={tablePager.hasPrev}
              itemCount={tablePager.items.length}
              pageSize={tablePager.pageSize}
              total={tablePager.total}
              loading={tablePager.loading}
              label="task(s)"
              onPageChange={tablePager.goToPage}
            />
          ) : null
        }
      >
        {(viewMode === 'board' ? boardLoading && !boardResult : tablePager.loading && !tablePager.hasLoaded) ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : viewMode === 'board' ? (
          <Box
            sx={{
              p: 2,
              overflowX: 'auto',
              display: 'grid',
              gridAutoFlow: 'column',
              gridAutoColumns: 'minmax(256px, 1fr)',
              gap: 1.5,
              minHeight: 380,
              bgcolor: alpha('#F1F5F9', 0.65),
            }}
          >
            {KANBAN_COLUMNS.map((col) => {
              const colTasks = (boardResult?.items ?? []).filter((t) => t.status === col.status);
              return (
                <Box
                  key={col.status}
                  sx={{
                    borderRadius: 3,
                    border: '1px solid',
                    borderColor: alpha(col.accent, 0.22),
                    bgcolor: col.bg,
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: 320,
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{
                      px: 1.5,
                      py: 1.1,
                      borderBottom: '1px solid',
                      borderColor: alpha(col.accent, 0.16),
                    }}
                  >
                    <Typography fontSize="0.8rem" fontWeight={700} sx={{ color: col.accent }}>
                      {col.status}
                    </Typography>
                    <Chip
                      size="small"
                      label={colTasks.length}
                      sx={{
                        height: 20,
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        bgcolor: alpha(col.accent, 0.12),
                        color: col.accent,
                      }}
                    />
                  </Stack>
                  <Stack spacing={1} sx={{ p: 1.2, flex: 1 }}>
                    {colTasks.length === 0 ? (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ textAlign: 'center', py: 3 }}
                      >
                        No tasks
                      </Typography>
                    ) : (
                      colTasks.map((t) => {
                        const hasChecklist = t.checklistTotalCount > 0;
                        const allChecked =
                          hasChecklist && t.checklistDoneCount === t.checklistTotalCount;
                        return (
                          <Card
                            key={t.id}
                            variant="outlined"
                            onClick={() => setSelectedTaskId(t.id)}
                            sx={{
                              p: 1.3,
                              borderRadius: 2.5,
                              cursor: 'pointer',
                              bgcolor: '#fff',
                              transition: 'transform 140ms ease, box-shadow 140ms ease, border-color 140ms ease',
                              '&:hover': {
                                transform: 'translateY(-1px)',
                                borderColor: col.accent,
                                boxShadow: `0 6px 18px ${alpha(col.accent, 0.14)}`,
                              },
                            }}
                          >
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              spacing={0.6}
                              sx={{ mb: 0.6 }}
                            >
                              <Stack direction="row" spacing={0.5} alignItems="center">
                                <Typography
                                  className="tabular-nums"
                                  fontSize="0.74rem"
                                  fontWeight={700}
                                  color="primary.dark"
                                >
                                  {t.taskCode}
                                </Typography>
                                {t.isOverdue && <OverdueBadge />}
                              </Stack>
                              <PriorityChip priority={t.priority} />
                            </Stack>

                            <Typography fontSize="0.83rem" fontWeight={700} sx={{ lineHeight: 1.25 }}>
                              {t.activityLabel}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" display="block" noWrap>
                              {t.clientName} · {t.bucketName}
                            </Typography>

                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              sx={{ mt: 1, pt: 0.8, borderTop: '1px solid', borderColor: 'divider' }}
                            >
                              <Typography variant="caption" color="text.secondary" fontSize="0.71rem">
                                M: {firstName(t.assigneeName)} · C: {firstName(t.checkerName)}
                              </Typography>
                              <Typography className="tabular-nums" variant="caption" fontSize="0.71rem" fontWeight={600}>
                                {formatDate(t.dueDate)}
                              </Typography>
                            </Stack>

                            {(hasChecklist || t.errorCount > 0 || (t.followupCount ?? 0) > 0) && (
                              <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.7 }}>
                                {hasChecklist && (
                                  <Chip
                                    size="small"
                                    icon={<ChecklistRoundedIcon sx={{ fontSize: '13px !important' }} />}
                                    label={`${t.checklistDoneCount}/${t.checklistTotalCount}`}
                                    sx={{
                                      height: 19,
                                      fontSize: '0.67rem',
                                      bgcolor: allChecked ? '#D1FAE5' : alpha('#64748B', 0.1),
                                      color: allChecked ? '#047857' : 'text.secondary',
                                    }}
                                  />
                                )}
                                {(t.followupCount ?? 0) > 0 && (
                                  <Chip
                                    size="small"
                                    icon={<PhoneCallbackRoundedIcon sx={{ fontSize: '12px !important' }} />}
                                    label={t.followupCount}
                                    sx={{
                                      height: 19,
                                      fontSize: '0.67rem',
                                      fontWeight: 700,
                                      bgcolor: alpha('#2563EB', 0.1),
                                      color: 'primary.dark',
                                    }}
                                  />
                                )}
                                {t.errorCount > 0 && (
                                  <Chip
                                    size="small"
                                    label={`RW×${t.errorCount}`}
                                    sx={{
                                      height: 19,
                                      fontSize: '0.67rem',
                                      fontWeight: 700,
                                      bgcolor: '#FFE4E6',
                                      color: '#BE123C',
                                    }}
                                  />
                                )}
                              </Stack>
                            )}
                          </Card>
                        );
                      })
                    )}
                  </Stack>
                </Box>
              );
            })}
          </Box>
        ) : (
          <TaskTable
            tasks={tablePager.items}
            showFollowupsColumn
            onView={(id) => setSelectedTaskId(id)}
          />
        )}
      </DataTableCard>

      <TaskDetailDialog
        taskId={selectedTaskId}
        open={Boolean(selectedTaskId)}
        onClose={() => setSelectedTaskId(null)}
        onEdit={(t) => {
          setSelectedTaskId(null);
          openTaskForm(t);
        }}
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
        open={formOpen}
        editing={editingTask}
        clients={clients}
        buckets={buckets}
        assignableUsers={assignableUsers}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSaved={() => handleMutated(editingTask ? 'Task updated.' : 'Task created.')}
        onClientCreated={(newClient) => {
          setClients((prev) => [newClient, ...prev]);
          invalidateAfterTaskMutation();
        }}
      />
    </Box>
  );
}
