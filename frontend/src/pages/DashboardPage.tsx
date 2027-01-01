import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Skeleton,
  Stack,
  Typography,
  alpha,
} from '@mui/material';
import AssignmentRoundedIcon from '@mui/icons-material/AssignmentRounded';
import TimerRoundedIcon from '@mui/icons-material/TimerRounded';
import PendingActionsRoundedIcon from '@mui/icons-material/PendingActionsRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useNavigate } from 'react-router-dom';
import { MetricCard } from '../components/common/MetricCard';
import { PageHeader } from '../components/common/PageHeader';
import { TaskDetailDialog } from '../components/tasks/TaskDetailDialog';
import { TaskFormDialog } from '../components/tasks/TaskFormDialog';
import { TaskTable } from '../components/tasks/TaskTable';
import { VerifyTaskDialog } from '../components/tasks/VerifyTaskDialog';
import { PERMISSIONS } from '../config/constants';
import { usePermission } from '../hooks/usePermission';
import { useAuthStore } from '../stores/useAuthStore';
import { useClientStore } from '../stores/useClientStore';
import { useMetaStore } from '../stores/useMetaStore';
import { useReportStore } from '../stores/useReportStore';
import { invalidateAfterTaskMutation } from '../stores/resetAllStores';
import { useUiStore } from '../stores/useUiStore';
import type { ClientRecord, DashboardSummary, TaskDetailRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import { getGreeting, getInitials } from '../utils/format';

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { can } = usePermission();
  const notify = useUiStore((s) => s.notify);

  const fetchDashboard = useReportStore((s) => s.fetchDashboard);
  const fetchBuckets = useMetaStore((s) => s.fetchBuckets);
  const fetchAssignableUsers = useMetaStore((s) => s.fetchAssignableUsers);
  const fetchClients = useClientStore((s) => s.fetchClients);

  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<TaskDetailRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDetailRecord | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);

  const buckets = useMetaStore((s) => s.buckets);
  const assignableUsers = useMetaStore((s) => s.assignableUsers);

  const load = useCallback(
    async (force = false) => {
      setLoading(true);
      setError(null);
      try {
        const summary = await fetchDashboard(force);
        setData(summary);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [fetchDashboard]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const openTaskForm = async (edit?: TaskDetailRecord | null) => {
    try {
      const [, , clientRes] = await Promise.all([
        fetchBuckets(),
        fetchAssignableUsers(),
        fetchClients({ page: 1, limit: 100 }),
      ]);
      setClients(clientRes.items);
      setEditingTask(edit ?? null);
      setCreateOpen(true);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleMutated = async (message: string) => {
    setSelectedTaskId(null);
    setVerifyTarget(null);
    setCreateOpen(false);
    setEditingTask(null);
    invalidateAfterTaskMutation();
    notify(message, 'success');
    await load(true);
  };

  const accuracy = data?.kpis.accuracyPercent;
  const onTimeTat = data?.kpis.onTimeTatPercent;
  const maxBucketTotal = Math.max(
    1,
    ...(data?.bucketHealth ?? []).map((b) => b.total)
  );
  const totalErrors = (data?.errorBreakdown ?? []).reduce((sum, e) => sum + e.count, 0);

  return (
    <Box>
      <PageHeader
        title={`${getGreeting()}, ${user?.displayName ?? ''}.`}
        subtitle={
          data?.scope === 'all'
            ? 'Live snapshot across your entire operations team.'
            : 'Here is your assigned workload and verification status.'
        }
        actions={
          <>
            {can(PERMISSIONS.TASKS_CREATE) && (
              <Button
                variant="contained"
                startIcon={<AddRoundedIcon />}
                onClick={() => openTaskForm(null)}
              >
                Create Task
              </Button>
            )}
            {can(PERMISSIONS.REPORTS_VIEW) && (
              <Button
                variant="outlined"
                startIcon={<AssessmentRoundedIcon />}
                onClick={() => navigate('/reports')}
              >
                View MIS
              </Button>
            )}
          </>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2.5 }}>
          {error}
        </Alert>
      )}

      {loading && !data ? (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(3, minmax(0, 1fr))',
              lg: 'repeat(5, minmax(0, 1fr))',
            },
            gap: 2,
            mb: 3,
          }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} variant="rounded" height={126} sx={{ borderRadius: 4 }} />
          ))}
        </Box>
      ) : data ? (
        <>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(3, minmax(0, 1fr))',
                lg: 'repeat(5, minmax(0, 1fr))',
              },
              gap: 2,
              mb: 3,
            }}
          >
            <MetricCard
              label="OPEN TASKS"
              value={data.kpis.open}
              hint={`${data.kpis.pending} pending · ${data.kpis.inProgress} active`}
              icon={<AssignmentRoundedIcon />}
              accent="#2563EB"
            />
            <MetricCard
              label="DUE TODAY / OVERDUE"
              value={data.kpis.dueTodayOrOverdue}
              hint={`${data.kpis.overdue} overdue · vs ${data.today}`}
              icon={<ErrorOutlineRoundedIcon />}
              accent="#E11D48"
            />
            <MetricCard
              label="PENDING QC REVIEW"
              value={data.kpis.awaitingReview}
              hint="Awaiting checker sign-off"
              icon={<PendingActionsRoundedIcon />}
              accent="#7C3AED"
            />
            <MetricCard
              label="FTR ACCURACY"
              value={accuracy === null ? '—' : `${accuracy}%`}
              hint={`${data.kpis.errorFreeApproved}/${data.kpis.reviewedTotal} first-time right`}
              icon={<VerifiedRoundedIcon />}
              accent="#059669"
            />
            <MetricCard
              label="ON-TIME TAT"
              value={onTimeTat === null ? '—' : `${onTimeTat}%`}
              hint={`${data.kpis.onTimeClosed} closed within TAT`}
              icon={<TimerRoundedIcon />}
              accent="#0891B2"
            />
          </Box>

          <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
            <Grid size={{ xs: 12, xl: 8 }}>
              <Card sx={{ overflow: 'hidden', height: '100%' }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}
                >
                  <Box>
                    <Typography variant="subtitle1">Recent Task Activity</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Latest 6 visible operational tasks
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" onClick={() => navigate('/tasks')}>
                    All tasks
                  </Button>
                </Stack>
                <Box sx={{ overflowX: 'auto' }}>
                  <TaskTable
                    tasks={data.recentTasks}
                    onView={(id) => setSelectedTaskId(id)}
                    emptyTitle="No tasks yet"
                    emptyDescription="Create your first operational task to populate the workspace."
                  />
                </Box>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, xl: 4 }}>
              <Card sx={{ p: 2.5, height: '100%' }}>
                <Typography variant="subtitle1">Quality Snapshot</Typography>
                <Typography variant="caption" color="text.secondary">
                  Error-free approved ÷ (approved + rejected)
                </Typography>

                <Typography
                  className="tabular-nums"
                  variant="h4"
                  sx={{ mt: 2, mb: 1, color: accuracy === null ? 'text.secondary' : 'primary.dark' }}
                >
                  {accuracy === null ? '—' : `${accuracy}%`}
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={accuracy ?? 0}
                  sx={{ height: 9 }}
                />
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                  {data.kpis.errorFreeApproved} error-free approved out of {data.kpis.reviewedTotal}{' '}
                  reviewed or rejected tasks.
                </Typography>

                <Divider sx={{ my: 2.5 }} />

                <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
                  Workload Breakdown
                </Typography>
                <Stack spacing={1.2}>
                  {data.workload.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No active team members yet.
                    </Typography>
                  ) : (
                    data.workload.map((member) => {
                      const capPct =
                        member.dailyCapacity > 0
                          ? Math.min(100, Math.round((member.open / member.dailyCapacity) * 100))
                          : 0;
                      const overCap = member.dailyCapacity > 0 && member.open > member.dailyCapacity;
                      return (
                        <Box
                          key={member.userId}
                          sx={{
                            p: 1.2,
                            borderRadius: 2.5,
                            border: '1px solid',
                            borderColor: 'divider',
                            transition: 'background-color 150ms ease, border-color 150ms ease',
                            '&:hover': { bgcolor: alpha('#2563EB', 0.03), borderColor: alpha('#2563EB', 0.25) },
                          }}
                        >
                          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.6 }}>
                            <Stack direction="row" spacing={1.2} alignItems="center" sx={{ minWidth: 0 }}>
                              <Avatar
                                sx={{
                                  width: 32,
                                  height: 32,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  bgcolor: alpha('#2563EB', 0.12),
                                  color: 'primary.dark',
                                }}
                              >
                                {getInitials(member.displayName)}
                              </Avatar>
                              <Typography noWrap fontSize="0.86rem" fontWeight={700}>
                                {member.displayName}
                              </Typography>
                            </Stack>
                            <Typography
                              className="tabular-nums"
                              variant="caption"
                              fontWeight={700}
                              color={overCap ? 'error.main' : 'text.primary'}
                            >
                              {member.open}/{member.dailyCapacity} open · {member.total} total
                            </Typography>
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={capPct}
                            color={overCap ? 'error' : 'primary'}
                            sx={{ height: 5, mb: 0.9 }}
                          />
                          <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                            <Chip
                              size="small"
                              label={`Done ${member.completedPercent}%`}
                              sx={{ height: 20, fontSize: '0.67rem', bgcolor: '#D1FAE5', color: '#047857' }}
                            />
                            <Chip
                              size="small"
                              label={`In Prog ${member.inProgressPercent}%`}
                              sx={{ height: 20, fontSize: '0.67rem', bgcolor: '#DBEAFE', color: '#1D4ED8' }}
                            />
                            <Chip
                              size="small"
                              label={`Overdue ${member.overduePercent}%`}
                              sx={{ height: 20, fontSize: '0.67rem', bgcolor: '#FFE4E6', color: '#BE123C' }}
                            />
                            <Chip
                              size="small"
                              label={`Revoked ${member.rejectedPercent}%`}
                              sx={{ height: 20, fontSize: '0.67rem', bgcolor: '#FEF3C7', color: '#B45309' }}
                            />
                          </Stack>
                        </Box>
                      );
                    })
                  )}
                </Stack>
              </Card>
            </Grid>
          </Grid>

          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Card sx={{ p: 2.5, height: '100%' }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  sx={{ mb: 2 }}
                >
                  <Box>
                    <Typography variant="subtitle1">
                      Task Volume & TAT Health by CRM Bucket
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Open workload and SLA breaches compared against standard TAT
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1.2}>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: '#2563EB' }} />
                      <Typography variant="caption" color="text.secondary">Open</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: '#E11D48' }} />
                      <Typography variant="caption" color="text.secondary">Breached</Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} alignItems="center">
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: '#CBD5E1' }} />
                      <Typography variant="caption" color="text.secondary">Closed</Typography>
                    </Stack>
                  </Stack>
                </Stack>

                <Stack spacing={1.4}>
                  {data.bucketHealth.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No bucket metrics available yet.
                    </Typography>
                  ) : (
                    data.bucketHealth.map((b) => {
                      const closed = Math.max(0, b.total - b.open);
                      const openOnTime = Math.max(0, b.open - b.breached);
                      const breachedW = (b.breached / maxBucketTotal) * 100;
                      const openW = (openOnTime / maxBucketTotal) * 100;
                      const closedW = (closed / maxBucketTotal) * 100;

                      return (
                        <Box key={b.bucketId}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            spacing={1}
                            sx={{ mb: 0.45 }}
                          >
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                              <Typography noWrap fontSize="0.83rem" fontWeight={600}>
                                {b.bucketName}
                              </Typography>
                              <Chip
                                size="small"
                                label={`TAT ${b.tatDays}d`}
                                variant="outlined"
                                sx={{ height: 18, fontSize: '0.65rem' }}
                              />
                            </Stack>
                            <Typography
                              className="tabular-nums"
                              variant="caption"
                              color="text.secondary"
                              fontWeight={600}
                              sx={{ flexShrink: 0 }}
                            >
                              {b.open} open
                              {b.breached > 0 ? ` · ${b.breached} breached` : ''} · {b.total} total
                            </Typography>
                          </Stack>
                          <Box
                            sx={{
                              height: 10,
                              borderRadius: 99,
                              bgcolor: alpha('#64748B', 0.1),
                              overflow: 'hidden',
                              display: 'flex',
                            }}
                          >
                            {breachedW > 0 && (
                              <Box sx={{ width: `${breachedW}%`, bgcolor: '#E11D48', transition: 'width 250ms ease' }} />
                            )}
                            {openW > 0 && (
                              <Box sx={{ width: `${openW}%`, bgcolor: '#2563EB', transition: 'width 250ms ease' }} />
                            )}
                            {closedW > 0 && (
                              <Box sx={{ width: `${closedW}%`, bgcolor: '#94A3B8', transition: 'width 250ms ease' }} />
                            )}
                          </Box>
                        </Box>
                      );
                    })
                  )}
                </Stack>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, lg: 5 }}>
              <Card sx={{ p: 2.5, height: '100%' }}>
                <Typography variant="subtitle1">QC Rejection & Error Analysis</Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
                  Root-cause breakdown across checker rejections & error-tagged approvals
                </Typography>

                {totalErrors === 0 ? (
                  <Box
                    sx={{
                      py: 5,
                      px: 2,
                      textAlign: 'center',
                      borderRadius: 3,
                      border: '1px dashed',
                      borderColor: 'divider',
                      bgcolor: alpha('#059669', 0.04),
                    }}
                  >
                    <VerifiedRoundedIcon sx={{ color: 'success.main', fontSize: 32, mb: 0.5 }} />
                    <Typography variant="subtitle2" color="success.dark">
                      Zero QC Errors Logged
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Error categories will chart here when checkers flag rework or defects.
                    </Typography>
                  </Box>
                ) : (
                  <Stack spacing={1.5}>
                    {[...data.errorBreakdown]
                      .sort((a, b) => b.count - a.count)
                      .map((errItem) => {
                        const pct = Math.round((errItem.count / totalErrors) * 100);
                        return (
                          <Box key={errItem.category}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="center"
                              sx={{ mb: 0.45 }}
                            >
                              <Typography fontSize="0.83rem" fontWeight={600}>
                                {errItem.category}
                              </Typography>
                              <Typography className="tabular-nums" variant="caption" fontWeight={700} color="error.main">
                                {errItem.count} ({pct}%)
                              </Typography>
                            </Stack>
                            <LinearProgress
                              variant="determinate"
                              value={pct}
                              color="error"
                              sx={{ height: 8, bgcolor: alpha('#E11D48', 0.12) }}
                            />
                          </Box>
                        );
                      })}
                  </Stack>
                )}
              </Card>
            </Grid>
          </Grid>
        </>
      ) : null}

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
        open={createOpen}
        editing={editingTask}
        clients={clients}
        buckets={buckets}
        assignableUsers={assignableUsers}
        onClose={() => {
          setCreateOpen(false);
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
