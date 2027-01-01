import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Pagination,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ClearAllRoundedIcon from '@mui/icons-material/ClearAllRounded';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import { DataTableCard } from '../components/common/DataTableCard';
import { EmptyState } from '../components/common/EmptyState';
import { PageHeader } from '../components/common/PageHeader';
import { auditService } from '../services/audit.service';
import { useUiStore } from '../stores/useUiStore';
import type { PaginatedResponse } from '../types/api.types';
import type { AuditLogRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import { formatDateTime, localDayEndToUtcIso, localDayStartToUtcIso } from '../utils/format';

interface AuditFilterState {
  action: string;
  actorUsername: string;
  startDate: string;
  endDate: string;
}

const EMPTY_FILTERS: AuditFilterState = {
  action: '',
  actorUsername: '',
  startDate: '',
  endDate: '',
};

function filtersEqual(a: AuditFilterState, b: AuditFilterState): boolean {
  return (
    a.action === b.action &&
    a.actorUsername === b.actorUsername &&
    a.startDate === b.startDate &&
    a.endDate === b.endDate
  );
}

export function AuditLogsPage() {
  const notify = useUiStore((s) => s.notify);
  const [draft, setDraft] = useState<AuditFilterState>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<AuditFilterState>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedResponse<AuditLogRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasFilters = !filtersEqual(applied, EMPTY_FILTERS) || !filtersEqual(draft, EMPTY_FILTERS);
  const hasPendingChanges = !filtersEqual(draft, applied);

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

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await auditService.listAuditLogs({
        action: applied.action.trim(),
        actorUsername: applied.actorUsername.trim(),
        startDate: applied.startDate ? localDayStartToUtcIso(applied.startDate) : undefined,
        endDate: applied.endDate ? localDayEndToUtcIso(applied.endDate) : undefined,
        page,
        limit: 25,
      });
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Box>
      <PageHeader
        title="Immutable Audit Logs"
        subtitle="Append-only record of logins, token anomalies, role edits, CSV exports and maker–checker decisions."
        actions={
          <Button variant="outlined" startIcon={<RefreshRoundedIcon />} onClick={load}>
            Refresh
          </Button>
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <DataTableCard
        toolbar={
          <Box component="form" onSubmit={handleApply}>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ flexWrap: { xs: 'wrap', md: 'nowrap' } }}
              useFlexGap
            >
              <TextField
                placeholder="Action (e.g. security., auth., task.)"
                value={draft.action}
                onChange={(e) => setDraft((prev) => ({ ...prev, action: e.target.value }))}
                sx={{ flex: '1.3 1 190px', minWidth: 155 }}
              />
              <TextField
                placeholder="Actor username"
                value={draft.actorUsername}
                onChange={(e) => setDraft((prev) => ({ ...prev, actorUsername: e.target.value }))}
                sx={{ flex: '1 1 150px', minWidth: 135 }}
              />
              <TextField
                type="date"
                label="Start Date"
                InputLabelProps={{ shrink: true }}
                value={draft.startDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, startDate: e.target.value }))}
                sx={{ flex: '0 0 150px' }}
              />
              <TextField
                type="date"
                label="End Date"
                InputLabelProps={{ shrink: true }}
                value={draft.endDate}
                onChange={(e) => setDraft((prev) => ({ ...prev, endDate: e.target.value }))}
                sx={{ flex: '0 0 150px' }}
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
              {hasFilters && (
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
          data ? (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems="center"
              spacing={1}
            >
              <Typography variant="caption" color="text.secondary">
                {data.pagination.total} event(s)
              </Typography>
              <Pagination
                size="small"
                color="primary"
                count={data.pagination.totalPages}
                page={page}
                onChange={(_e, next) => setPage(next)}
              />
            </Stack>
          ) : null
        }
      >
        {loading && !data ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={42} />
            <Skeleton height={42} />
          </Box>
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="No audit events match your filters" />
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Timestamp</TableCell>
                <TableCell>Actor</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Entity</TableCell>
                <TableCell>IP Address</TableCell>
                <TableCell>Details</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((log) => {
                const isSecurity =
                  log.action.startsWith('security.') ||
                  log.action.includes('locked') ||
                  log.action.includes('failed');
                return (
                  <TableRow key={log.id} hover>
                    <TableCell className="tabular-nums">{formatDateTime(log.createdAt)}</TableCell>
                    <TableCell>
                      <Typography fontWeight={600} fontSize="0.83rem">
                        {log.actorUsername}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={log.action}
                        color={isSecurity ? 'error' : 'primary'}
                        variant={isSecurity ? 'filled' : 'outlined'}
                        sx={{ height: 22, fontSize: '0.7rem' }}
                      />
                    </TableCell>
                    <TableCell>{log.entityType}</TableCell>
                    <TableCell className="tabular-nums">{log.ipAddress}</TableCell>
                    <TableCell sx={{ maxWidth: 280, whiteSpace: 'normal' }}>
                      <Typography variant="caption" color="text.secondary">
                        {JSON.stringify(log.metadata)}
                      </Typography>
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
