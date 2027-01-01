import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Skeleton } from '@mui/material';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { DataTableCard } from '../components/common/DataTableCard';
import { PageHeader } from '../components/common/PageHeader';
import { TaskDetailDialog } from '../components/tasks/TaskDetailDialog';
import { TaskTable } from '../components/tasks/TaskTable';
import { VerifyTaskDialog } from '../components/tasks/VerifyTaskDialog';
import { PERMISSIONS } from '../config/constants';
import { usePermission } from '../hooks/usePermission';
import { taskService } from '../services/task.service';
import { invalidateAfterTaskMutation } from '../stores/resetAllStores';
import { useTaskStore } from '../stores/useTaskStore';
import { useUiStore } from '../stores/useUiStore';
import type { TaskDetailRecord, TaskRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';

export function ReviewQueuePage() {
  const { can } = usePermission();
  const notify = useUiStore((s) => s.notify);
  const fetchTasks = useTaskStore((s) => s.fetchTasks);

  const [queue, setQueue] = useState<TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<TaskDetailRecord | null>(null);

  const loadQueue = useCallback(
    async (force = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchTasks({ status: 'Submitted for Review', page: 1, limit: 50 }, force);
        setQueue(res.items);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [fetchTasks]
  );

  useEffect(() => {
    loadQueue(true);
  }, [loadQueue]);

  const handleOpenVerify = async (taskId: string) => {
    try {
      const detail = await taskService.getTaskDetail(taskId);
      setVerifyTarget(detail);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleDone = async (message: string) => {
    setSelectedTaskId(null);
    setVerifyTarget(null);
    invalidateAfterTaskMutation();
    notify(message, 'success');
    await loadQueue(true);
  };

  return (
    <Box>
      <PageHeader
        title="Checker Verification Queue"
        subtitle="Only authorized checkers can approve or return submitted work. Self-approval is blocked on server and database."
        actions={
          <Button variant="outlined" startIcon={<RefreshRoundedIcon />} onClick={() => loadQueue(true)}>
            Refresh Queue
          </Button>
        }
      />

      <Alert severity="info" sx={{ mb: 2.5, borderRadius: 3 }}>
        Every checker decision is saved permanently in <b>task_reviews</b> — preserving full reject → rework → re-submit history and computing team accuracy accurately.
      </Alert>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <DataTableCard
        title={`Waiting for verification (${queue.length})`}
        subtitle="Click Verify to approve, approve with error, or reject with remarks."
      >
        {loading ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : (
          <TaskTable
            tasks={queue}
            showVerifyButton={can(PERMISSIONS.REVIEW_VERIFY)}
            onView={(id) => setSelectedTaskId(id)}
            onVerify={handleOpenVerify}
            emptyTitle="Verification queue is clear"
            emptyDescription="No employee tasks are currently awaiting checker review."
          />
        )}
      </DataTableCard>

      <TaskDetailDialog
        taskId={selectedTaskId}
        open={Boolean(selectedTaskId)}
        onClose={() => setSelectedTaskId(null)}
        onEdit={() => {}}
        onOpenVerify={(t) => {
          setSelectedTaskId(null);
          setVerifyTarget(t);
        }}
        onMutated={handleDone}
      />

      <VerifyTaskDialog
        task={verifyTarget}
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        onVerified={() => handleDone(`Verification saved for ${verifyTarget?.taskCode}.`)}
      />
    </Box>
  );
}
