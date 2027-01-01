import { useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  LinearProgress,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material';
import { DataTableCard } from '../components/common/DataTableCard';
import { EmptyState } from '../components/common/EmptyState';
import { PageHeader } from '../components/common/PageHeader';
import { useReportStore } from '../stores/useReportStore';
import type { TeamPerformanceRow } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import { getInitials } from '../utils/format';

function PercentBarCell({
  percent,
  count,
  color,
}: {
  percent: number;
  count: number;
  color: 'success' | 'primary' | 'error' | 'warning';
}) {
  return (
    <Box sx={{ minWidth: 112 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.4 }}>
        <Typography className="tabular-nums" fontSize="0.82rem" fontWeight={700}>
          {percent}%
        </Typography>
        <Typography className="tabular-nums" variant="caption" color="text.secondary">
          ({count})
        </Typography>
      </Stack>
      <LinearProgress variant="determinate" value={percent} color={color} sx={{ height: 6 }} />
    </Box>
  );
}

export function TeamPerformancePage() {
  const fetchTeam = useReportStore((s) => s.fetchTeam);
  const [rows, setRows] = useState<TeamPerformanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchTeam(false)
      .then(setRows)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [fetchTeam]);

  return (
    <Box>
      <PageHeader
        title="Team Performance"
        subtitle="Total assigned tasks with completion, in-progress, overdue, rejected (revoked), and accuracy percentages per employee."
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <DataTableCard
        title="Employee Scorecard"
        subtitle="Status percentages are calculated out of each employee's total assigned tasks. Accuracy = error-free approved ÷ (approved + rejected). On-Time TAT = closed on or before due date."
      >
        {loading ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : rows.length === 0 ? (
          <EmptyState title="No active employees yet" />
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Employee / Role</TableCell>
                <TableCell align="right">Open / Cap</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell>Completed %</TableCell>
                <TableCell>In Progress %</TableCell>
                <TableCell>Overdue %</TableCell>
                <TableCell>
                  <Tooltip title="Checker-rejected / revoked tasks returned for correction">
                    <span>Revoked %</span>
                  </Tooltip>
                </TableCell>
                <TableCell align="right">In Review</TableCell>
                <TableCell align="right">On-Time TAT</TableCell>
                <TableCell align="right">QC Reviewed</TableCell>
                <TableCell sx={{ minWidth: 140 }}>FTR Accuracy</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => {
                const overCap = row.dailyCapacity > 0 && row.open > row.dailyCapacity;
                return (
                  <TableRow key={row.userId} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.2} alignItems="center">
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
                          {getInitials(row.displayName)}
                        </Avatar>
                        <Box>
                          <Typography fontWeight={600}>{row.displayName}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            @{row.username} · {row.roleName}
                          </Typography>
                        </Box>
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      <Typography
                        className="tabular-nums"
                        fontWeight={700}
                        fontSize="0.84rem"
                        color={overCap ? 'error.main' : 'text.primary'}
                      >
                        {row.open} / {row.dailyCapacity}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Typography className="tabular-nums" fontWeight={800} fontSize="0.92rem">
                        {row.assigned}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <PercentBarCell
                        percent={row.completedPercent}
                        count={row.completed}
                        color="success"
                      />
                    </TableCell>
                    <TableCell>
                      <PercentBarCell
                        percent={row.inProgressPercent}
                        count={row.inProgress}
                        color="primary"
                      />
                    </TableCell>
                    <TableCell>
                      <PercentBarCell
                        percent={row.overduePercent}
                        count={row.overdue}
                        color="error"
                      />
                    </TableCell>
                    <TableCell>
                      <PercentBarCell
                        percent={row.rejectedPercent}
                        count={row.rejected}
                        color="warning"
                      />
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">
                      {row.awaitingReview}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">
                      {row.onTimeTatPercent === null ? (
                        <Typography variant="caption" color="text.secondary">
                          —
                        </Typography>
                      ) : (
                        <Typography
                          fontSize="0.83rem"
                          fontWeight={700}
                          color={
                            row.onTimeTatPercent >= 85
                              ? 'success.main'
                              : row.onTimeTatPercent >= 65
                                ? 'warning.main'
                                : 'error.main'
                          }
                        >
                          {row.onTimeTatPercent}%
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right" className="tabular-nums">
                      {row.qcReviewedCount}
                    </TableCell>
                    <TableCell>
                      {row.accuracyPercent === null ? (
                        <Typography variant="caption" color="text.secondary">
                          Not yet reviewed
                        </Typography>
                      ) : (
                        <Stack direction="row" spacing={1} alignItems="center">
                          <LinearProgress
                            variant="determinate"
                            value={row.accuracyPercent}
                            color={row.accuracyPercent >= 90 ? 'success' : row.accuracyPercent >= 70 ? 'primary' : 'error'}
                            sx={{ flex: 1, height: 7 }}
                          />
                          <Typography className="tabular-nums" variant="caption" fontWeight={700} sx={{ width: 34 }}>
                            {row.accuracyPercent}%
                          </Typography>
                        </Stack>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </DataTableCard>
    </Box>
  );
}
