import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Grid,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import AssignmentRoundedIcon from '@mui/icons-material/AssignmentRounded';
import TaskAltRoundedIcon from '@mui/icons-material/TaskAltRounded';
import PendingActionsRoundedIcon from '@mui/icons-material/PendingActionsRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import { DataTableCard } from '../components/common/DataTableCard';
import { MetricCard } from '../components/common/MetricCard';
import { PageHeader } from '../components/common/PageHeader';
import { StepUpPasswordDialog } from '../components/common/StepUpPasswordDialog';
import { PERMISSIONS } from '../config/constants';
import { usePermission } from '../hooks/usePermission';
import { reportService } from '../services/report.service';
import { useReportStore } from '../stores/useReportStore';
import { useUiStore } from '../stores/useUiStore';
import type { BucketSummaryRow } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import { getTodayIso } from '../utils/format';

export function ReportsPage() {
  const { can } = usePermission();
  const notify = useUiStore((s) => s.notify);
  const fetchBucketSummary = useReportStore((s) => s.fetchBucketSummary);

  const [rows, setRows] = useState<BucketSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchBucketSummary(false)
      .then(setRows)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchBucketSummary]);

  const totals = rows.reduce(
    (acc, r) => ({
      total: acc.total + r.total,
      completed: acc.completed + r.completed,
      inReview: acc.inReview + r.awaitingReview,
      overdue: acc.overdue + r.overdue,
    }),
    { total: 0, completed: 0, inReview: 0, overdue: 0 }
  );

  const handleExportConfirm = async (confirmPassword: string) => {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await reportService.exportTasksCsv({ confirmPassword });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `operations-crm-tasks-${getTodayIso()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setExportOpen(false);
      notify('CSV exported securely and logged in audit trail.', 'success');
    } catch (err) {
      setExportError(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="MIS & Reports"
        subtitle="Bucket-wise workload breakdown and formula-injection-protected CSV exports."
        actions={
          can(PERMISSIONS.REPORTS_EXPORT_CSV) ? (
            <Button
              variant="contained"
              startIcon={<DownloadRoundedIcon />}
              onClick={() => {
                setExportError(null);
                setExportOpen(true);
              }}
            >
              Export CSV
            </Button>
          ) : null
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, lg: 3 }}>
          <MetricCard
            label="TOTAL TASKS"
            value={totals.total}
            hint="Visible scope"
            icon={<AssignmentRoundedIcon />}
            accent="#2563EB"
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <MetricCard
            label="APPROVED"
            value={totals.completed}
            hint="Checker approved"
            icon={<TaskAltRoundedIcon />}
            accent="#059669"
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <MetricCard
            label="IN REVIEW"
            value={totals.inReview}
            hint="Awaiting checker"
            icon={<PendingActionsRoundedIcon />}
            accent="#7C3AED"
          />
        </Grid>
        <Grid size={{ xs: 6, lg: 3 }}>
          <MetricCard
            label="TAT BREACHED"
            value={totals.overdue}
            hint="Overdue open tasks"
            icon={<ErrorOutlineRoundedIcon />}
            accent="#E11D48"
          />
        </Grid>
      </Grid>

      <DataTableCard title="Bucket-wise Workload" subtitle="Aggregated across all active operational buckets.">
        {loading ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>CRM Bucket</TableCell>
                <TableCell>Nature</TableCell>
                <TableCell>Frequency</TableCell>
                <TableCell align="right">TAT (Days)</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell align="right">Completed</TableCell>
                <TableCell align="right">Open</TableCell>
                <TableCell align="right">In Review</TableCell>
                <TableCell align="right">Overdue</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.bucketId} hover>
                  <TableCell>
                    <Typography fontWeight={600}>{r.bucketName}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {r.nature}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {r.frequency}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {r.tatDays}d
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {r.total}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {r.completed}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {r.open}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {r.awaitingReview}
                  </TableCell>
                  <TableCell align="right" className="tabular-nums" sx={{ color: r.overdue > 0 ? 'error.main' : 'inherit', fontWeight: r.overdue > 0 ? 700 : 400 }}>
                    {r.overdue}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataTableCard>

      <StepUpPasswordDialog
        open={exportOpen}
        title="Confirm CSV Export"
        description="Bulk exports contain operational client records and are recorded in the audit log. Confirm your password to download."
        confirmLabel="Download CSV"
        loading={exporting}
        error={exportError}
        onClose={() => setExportOpen(false)}
        onConfirm={handleExportConfirm}
      />
    </Box>
  );
}
