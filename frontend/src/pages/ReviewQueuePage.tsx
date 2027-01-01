import { useState } from 'react';
import { Alert, Box, Button, Skeleton } from '@mui/material';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { CursorPaginationBar } from '../components/common/CursorPaginationBar';
import { DataTableCard } from '../components/common/DataTableCard';
import { PageHeader } from '../components/common/PageHeader';
import { TaskDetailDialog } from '../components/tasks/TaskDetailDialog';
import { TaskTable } from '../components/tasks/TaskTable';
import { VerifyTaskDialog } from '../components/tasks/VerifyTaskDialog';
import { PERMISSIONS } from '../config/constants';
import { CURSOR_PAGE_SIZE, useCursorPagination } from '../hooks/useCursorPagination';
import { usePermission } from '../hooks/usePermission';
import { taskService } from '../services/task.service';
import { invalidateAfterTaskMutation } from '../stores/resetAllStores';
import { useUiStore } from '../stores/useUiStore';
import type { TaskDetailRecord, TaskRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';

export function ReviewQueuePage() {
  const { can } = usePermission();
  const notify = useUiStore((s) => s.notify);

  const pager = useCursorPagination<TaskRecord>(
    'review-queue',
    ({ cursor, limit }) =>
      taskService.listTasks({
        status: 'Submitted for Review',
        cursor,
        limit,
      }),
    CURSOR_PAGE_SIZE
  );

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<TaskDetailRecord | null>(null);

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
    await pager.refresh();
  };

  return (
    <Box>
      <PageHeader
        title="Checker Verification Queue"
        subtitle="Only authorized checkers can approve or return submitted work. Self-approval is blocked on server and database."
        actions={
          <Button variant="outlined" startIcon={<RefreshRoundedIcon />} onClick={() => pager.refresh()}>
            Refresh Queue
          </Button>
        }
      />

      <Alert severity="info" sx={{ mb: 2.5, borderRadius: 3 }}>
        Every checker decision is saved permanently in <b>task_reviews</b> — preserving full reject → rework → re-submit history and computing team accuracy accurately.
      </Alert>

      {pager.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {pager.error}
        </Alert>
      )}

      <DataTableCard
        title={`Waiting for verification (${pager.total ?? pager.items.length})`}
        subtitle="Click Verify to approve, approve with error, or reject with remarks."
        footer={
          pager.hasLoaded ? (
            <CursorPaginationBar
              currentPage={pager.currentPage}
              loadedPages={pager.loadedPages}
              hasMoreAfterMax={pager.hasMoreAfterMax}
              hasNext={pager.hasNext}
              hasPrev={pager.hasPrev}
              itemCount={pager.items.length}
              pageSize={pager.pageSize}
              total={pager.total}
              loading={pager.loading}
              label="task(s)"
              onPageChange={pager.goToPage}
            />
          ) : null
        }
      >
        {pager.loading && !pager.hasLoaded ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : (
          <TaskTable
            tasks={pager.items}
            showVerifyButton={can(PERMISSIONS.REVIEW_VERIFY)}
            showFollowupsColumn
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
