import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  MenuItem,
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
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import ClearAllRoundedIcon from '@mui/icons-material/ClearAllRounded';
import { ClientFormDialog } from '../components/clients/ClientFormDialog';
import { ClientProfileDialog } from '../components/clients/ClientProfileDialog';
import { DataTableCard } from '../components/common/DataTableCard';
import { EmptyState } from '../components/common/EmptyState';
import { PageHeader } from '../components/common/PageHeader';
import { TaskDetailDialog } from '../components/tasks/TaskDetailDialog';
import { TaskFormDialog } from '../components/tasks/TaskFormDialog';
import { VerifyTaskDialog } from '../components/tasks/VerifyTaskDialog';
import { KYC_STATUSES, PERMISSIONS, type KycStatus } from '../config/constants';
import { useDebounce } from '../hooks/useDebounce';
import { usePermission } from '../hooks/usePermission';
import { invalidateAfterTaskMutation } from '../stores/resetAllStores';
import { useClientStore } from '../stores/useClientStore';
import { useMetaStore } from '../stores/useMetaStore';
import { useUiStore } from '../stores/useUiStore';
import type { PaginatedResponse } from '../types/api.types';
import type { ClientRecord, TaskDetailRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';

export function ClientsPage() {
  const { can } = usePermission();
  const notify = useUiStore((s) => s.notify);
  const fetchClients = useClientStore((s) => s.fetchClients);
  const invalidateAll = useClientStore((s) => s.invalidateAll);
  const fetchBuckets = useMetaStore((s) => s.fetchBuckets);
  const fetchAssignableUsers = useMetaStore((s) => s.fetchAssignableUsers);
  const buckets = useMetaStore((s) => s.buckets);
  const assignableUsers = useMetaStore((s) => s.assignableUsers);

  const [search, setSearch] = useState('');
  const [kycStatus, setKycStatus] = useState<KycStatus | ''>('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedResponse<ClientRecord> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ClientRecord | null>(null);

  const [profileClient, setProfileClient] = useState<ClientRecord | null>(null);
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  const [preselectedClientId, setPreselectedClientId] = useState<string | undefined>(undefined);
  const [allClientsForTask, setAllClientsForTask] = useState<ClientRecord[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskDetailRecord | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<TaskDetailRecord | null>(null);

  const load = useCallback(
    async (force = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchClients(
          { search: debouncedSearch, kycStatus: kycStatus || undefined, page, limit: 20 },
          force
        );
        setData(res);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [fetchClients, debouncedSearch, kycStatus, page]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const handleSaved = async () => {
    setDialogOpen(false);
    setEditing(null);
    invalidateAll();
    notify(editing ? 'Client updated.' : 'Client added.', 'success');
    await load(true);
  };

  const openTaskForClient = async (client?: ClientRecord | null, editTask?: TaskDetailRecord | null) => {
    try {
      const [, , clientRes] = await Promise.all([
        fetchBuckets(),
        fetchAssignableUsers(),
        fetchClients({ page: 1, limit: 100 }),
      ]);
      setAllClientsForTask(clientRes.items);
      setProfileClient(null);
      setEditingTask(editTask ?? null);
      setPreselectedClientId(editTask ? undefined : client?.id);
      setTaskFormOpen(true);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    }
  };

  const handleTaskMutated = async (msg: string) => {
    setTaskFormOpen(false);
    setEditingTask(null);
    setSelectedTaskId(null);
    setVerifyTarget(null);
    invalidateAfterTaskMutation();
    notify(msg, 'success');
    await load(true);
  };

  const hasFilters = Boolean(search.trim() || kycStatus);

  return (
    <Box>
      <PageHeader
        title="Client CRM"
        subtitle="Enriched client directory with KYC status, segment tags, task history and quick task creation."
        actions={
          can(PERMISSIONS.CLIENTS_CREATE) ? (
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              Add Client
            </Button>
          ) : null
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <DataTableCard
        toolbar={
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ flexWrap: { xs: 'wrap', sm: 'nowrap' } }}
            useFlexGap
          >
            <TextField
              placeholder="Search client code/PAN, name, or contact reference…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              sx={{ flex: '1 1 280px', maxWidth: 460 }}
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
              label="KYC Status"
              value={kycStatus}
              onChange={(e) => {
                setKycStatus(e.target.value as KycStatus | '');
                setPage(1);
              }}
              sx={{ flex: '0 0 160px' }}
            >
              <MenuItem value="">All KYC</MenuItem>
              {KYC_STATUSES.map((s) => (
                <MenuItem key={s} value={s}>
                  {s}
                </MenuItem>
              ))}
            </TextField>
            {hasFilters && (
              <Tooltip title="Clear filters">
                <IconButton
                  size="small"
                  onClick={() => {
                    setSearch('');
                    setKycStatus('');
                    setPage(1);
                  }}
                  sx={{
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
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
                {data.pagination.total} client(s)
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
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="No client records found"
            description="Try clearing filters or add a client to start linking operations tasks cleanly."
          />
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Client Name</TableCell>
                <TableCell>PAN / Code</TableCell>
                <TableCell>Contact</TableCell>
                <TableCell>Segment</TableCell>
                <TableCell>KYC Status</TableCell>
                <TableCell align="right">Tasks</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((client) => {
                const kycColor =
                  client.kycStatus === 'Verified'
                    ? 'success'
                    : client.kycStatus === 'Re-KYC Due'
                      ? 'warning'
                      : 'error';
                const contactLine = client.phone || client.contactRef || '—';

                return (
                  <TableRow key={client.id} hover>
                    <TableCell>
                      <Typography fontWeight={600}>{client.name}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography className="tabular-nums" fontWeight={700} color="primary.dark">
                        {client.clientCode}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography fontSize="0.82rem">{contactLine}</Typography>
                      {client.email && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {client.email}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={client.segment}
                        variant="outlined"
                        sx={{ height: 22, fontSize: '0.72rem' }}
                      />
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={client.kycStatus}
                        color={kycColor}
                        sx={{ height: 22, fontSize: '0.72rem' }}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Typography className="tabular-nums" fontSize="0.82rem" fontWeight={700}>
                        {client.openTaskCount} open
                      </Typography>
                      <Typography className="tabular-nums" variant="caption" color="text.secondary" display="block">
                        {client.taskCount} total
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.7} justifyContent="flex-end">
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<HistoryRoundedIcon fontSize="small" />}
                          onClick={() => setProfileClient(client)}
                        >
                          History
                        </Button>
                        {can(PERMISSIONS.TASKS_CREATE) && (
                          <Button
                            size="small"
                            variant="contained"
                            startIcon={<AddRoundedIcon fontSize="small" />}
                            onClick={() => openTaskForClient(client, null)}
                          >
                            Task
                          </Button>
                        )}
                        {can(PERMISSIONS.CLIENTS_EDIT) && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<EditRoundedIcon fontSize="small" />}
                            onClick={() => {
                              setEditing(client);
                              setDialogOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </DataTableCard>

      <ClientFormDialog
        open={dialogOpen}
        editing={editing}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ClientProfileDialog
        client={profileClient}
        open={Boolean(profileClient)}
        onClose={() => setProfileClient(null)}
        onCreateTask={(client) => openTaskForClient(client, null)}
        onOpenTask={(taskId) => {
          setProfileClient(null);
          setSelectedTaskId(taskId);
        }}
      />

      <TaskFormDialog
        open={taskFormOpen}
        editing={editingTask}
        preselectedClientId={preselectedClientId}
        clients={allClientsForTask}
        buckets={buckets}
        assignableUsers={assignableUsers}
        onClose={() => {
          setTaskFormOpen(false);
          setEditingTask(null);
          setPreselectedClientId(undefined);
        }}
        onSaved={() => handleTaskMutated(editingTask ? 'Task updated.' : 'Task created for client.')}
        onClientCreated={(newClient) => {
          setAllClientsForTask((prev) => [newClient, ...prev]);
          invalidateAll();
        }}
      />

      <TaskDetailDialog
        taskId={selectedTaskId}
        open={Boolean(selectedTaskId)}
        onClose={() => setSelectedTaskId(null)}
        onEdit={(t) => {
          setSelectedTaskId(null);
          openTaskForClient(null, t);
        }}
        onOpenVerify={(t) => {
          setSelectedTaskId(null);
          setVerifyTarget(t);
        }}
        onMutated={handleTaskMutated}
      />

      <VerifyTaskDialog
        task={verifyTarget}
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        onVerified={() => handleTaskMutated(`Verification saved for ${verifyTarget?.taskCode}.`)}
      />
    </Box>
  );
}
