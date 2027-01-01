import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import { BucketFormDialog } from '../components/admin/BucketFormDialog';
import { DataTableCard } from '../components/common/DataTableCard';
import { PageHeader } from '../components/common/PageHeader';
import { PERMISSIONS } from '../config/constants';
import { usePermission } from '../hooks/usePermission';
import { bucketService } from '../services/bucket.service';
import { useMetaStore } from '../stores/useMetaStore';
import { useUiStore } from '../stores/useUiStore';
import type { BucketRecord } from '../types/crm.types';
import { getErrorMessage } from '../utils/errors';
import { parseCommaList } from '../utils/format';

export function SettingsBucketsPage() {
  const { can } = usePermission();
  const notify = useUiStore((s) => s.notify);
  const fetchBuckets = useMetaStore((s) => s.fetchBuckets);
  const invalidateBuckets = useMetaStore((s) => s.invalidateBuckets);

  const [buckets, setBuckets] = useState<BucketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bucketDialogOpen, setBucketDialogOpen] = useState(false);
  const [editingBucket, setEditingBucket] = useState<BucketRecord | null>(null);

  const [activityBucket, setActivityBucket] = useState<BucketRecord | null>(null);
  const [activityText, setActivityText] = useState('');
  const [activityError, setActivityError] = useState<string | null>(null);
  const [activitySaving, setActivitySaving] = useState(false);

  const parsedActivities = useMemo(() => parseCommaList(activityText), [activityText]);

  const load = useCallback(
    async (force = false) => {
      setLoading(true);
      setError(null);
      try {
        const items = await fetchBuckets(force);
        setBuckets(items);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [fetchBuckets]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleSaved = async (msg: string) => {
    setBucketDialogOpen(false);
    setEditingBucket(null);
    invalidateBuckets();
    notify(msg, 'success');
    await load(true);
  };

  const handleToggleActive = async (bucket: BucketRecord) => {
    setTogglingId(bucket.id);
    try {
      await bucketService.updateBucket(bucket.id, { isActive: !bucket.isActive });
      invalidateBuckets();
      notify(
        bucket.isActive
          ? `"${bucket.name}" archived (hidden from new tasks).`
          : `"${bucket.name}" reactivated.`,
        'info'
      );
      await load(true);
    } catch (err) {
      notify(getErrorMessage(err), 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleAddActivities = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityBucket) return;
    setActivityError(null);

    if (parsedActivities.length === 0) {
      setActivityError('Enter at least one activity name.');
      return;
    }
    const tooShort = parsedActivities.find((a) => a.length < 2);
    if (tooShort) {
      setActivityError(`Activity "${tooShort}" must be at least 2 characters.`);
      return;
    }
    if (parsedActivities.length > 50) {
      setActivityError('You can add up to 50 activities at a time.');
      return;
    }

    setActivitySaving(true);
    try {
      const res = await bucketService.createActivities(activityBucket.id, {
        names: parsedActivities,
      });
      setActivityBucket(null);
      setActivityText('');
      invalidateBuckets();
      const addedCount = res.items.length;
      const skippedMsg =
        res.skipped.length > 0
          ? ` (skipped ${res.skipped.length} duplicate${res.skipped.length === 1 ? '' : 's'}: ${res.skipped.join(', ')})`
          : '';
      notify(
        `Added ${addedCount} activit${addedCount === 1 ? 'y' : 'ies'}${skippedMsg}.`,
        res.skipped.length > 0 ? 'info' : 'success'
      );
      await load(true);
    } catch (err) {
      setActivityError(getErrorMessage(err));
    } finally {
      setActivitySaving(false);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Settings & Activity Buckets"
        subtitle="SOP rules, standard TAT, pre-submission checklists, and sub-activity presets stored in PostgreSQL."
        actions={
          can(PERMISSIONS.BUCKETS_MANAGE) ? (
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={() => {
                setEditingBucket(null);
                setBucketDialogOpen(true);
              }}
            >
              Add Bucket
            </Button>
          ) : null
        }
      />

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <DataTableCard>
        {loading ? (
          <Box sx={{ p: 3 }}>
            <Skeleton height={44} />
            <Skeleton height={44} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Main CRM Bucket</TableCell>
                <TableCell>Nature</TableCell>
                <TableCell>Frequency</TableCell>
                <TableCell align="right">TAT</TableCell>
                <TableCell align="right">Checklist</TableCell>
                <TableCell>Activities / Sub-Buckets</TableCell>
                <TableCell align="center">Status</TableCell>
                {can(PERMISSIONS.BUCKETS_MANAGE) && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {buckets.map((bucket) => (
                <TableRow
                  key={bucket.id}
                  hover
                  sx={{ opacity: bucket.isActive ? 1 : 0.65 }}
                >
                  <TableCell sx={{ verticalAlign: 'top', minWidth: 200, whiteSpace: 'normal' }}>
                    <Stack direction="row" spacing={0.8} alignItems="center" flexWrap="wrap">
                      <Typography fontWeight={700}>{bucket.name}</Typography>
                      {!bucket.isActive && (
                        <Chip size="small" label="Archived" color="default" sx={{ height: 19, fontSize: '0.67rem' }} />
                      )}
                    </Stack>
                    {bucket.description && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        {bucket.description}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', minWidth: 110 }}>
                    <Typography variant="caption" fontWeight={600}>
                      {bucket.nature}
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ verticalAlign: 'top', minWidth: 100 }}>
                    <Typography variant="caption" color="text.secondary">
                      {bucket.frequency}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" sx={{ verticalAlign: 'top' }}>
                    <Chip
                      size="small"
                      className="tabular-nums"
                      label={`${bucket.tatDays}d`}
                      color="primary"
                      variant="outlined"
                      sx={{ height: 22, fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ verticalAlign: 'top' }}>
                    <Typography className="tabular-nums" fontSize="0.82rem" fontWeight={600}>
                      {bucket.checklist.length} items
                    </Typography>
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'normal', minWidth: 250 }}>
                    <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                      {bucket.activities.map((a) => (
                        <Chip key={a.id} size="small" label={a.name} variant="outlined" />
                      ))}
                    </Stack>
                  </TableCell>
                  <TableCell align="center" sx={{ verticalAlign: 'top' }}>
                    {can(PERMISSIONS.BUCKETS_MANAGE) ? (
                      <Tooltip title={bucket.isActive ? 'Archive bucket (hide from new tasks)' : 'Reactivate bucket'}>
                        <Switch
                          size="small"
                          checked={bucket.isActive}
                          disabled={togglingId === bucket.id}
                          onChange={() => handleToggleActive(bucket)}
                        />
                      </Tooltip>
                    ) : (
                      <Chip
                        size="small"
                        label={bucket.isActive ? 'Active' : 'Archived'}
                        color={bucket.isActive ? 'success' : 'default'}
                        sx={{ height: 22 }}
                      />
                    )}
                  </TableCell>
                  {can(PERMISSIONS.BUCKETS_MANAGE) && (
                    <TableCell align="right" sx={{ verticalAlign: 'top' }}>
                      <Stack direction="row" spacing={0.8} justifyContent="flex-end">
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<AddRoundedIcon fontSize="small" />}
                          onClick={() => {
                            setActivityBucket(bucket);
                            setActivityText('');
                            setActivityError(null);
                          }}
                        >
                          Activity
                        </Button>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<EditRoundedIcon fontSize="small" />}
                          onClick={() => {
                            setEditingBucket(bucket);
                            setBucketDialogOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      </Stack>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataTableCard>

      <BucketFormDialog
        open={bucketDialogOpen}
        editing={editingBucket}
        onClose={() => {
          setBucketDialogOpen(false);
          setEditingBucket(null);
        }}
        onSaved={handleSaved}
      />

      <Dialog
        open={Boolean(activityBucket)}
        onClose={() => {
          setActivityBucket(null);
          setActivityError(null);
        }}
        maxWidth="sm"
        fullWidth
      >
        <form onSubmit={handleAddActivities}>
          <DialogTitle>Add Activities to {activityBucket?.name}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              {activityError && <Alert severity="error">{activityError}</Alert>}
              <TextField
                autoFocus
                label="Activities / Sub-buckets (comma-separated)"
                required
                multiline
                rows={2}
                placeholder="e.g. Policy Issue, Renewal, Premium Follow-up"
                helperText="Add one or multiple activities separated by commas. Existing duplicates are skipped automatically."
                value={activityText}
                onChange={(e) => setActivityText(e.target.value)}
              />
              {parsedActivities.length > 0 && (
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" sx={{ mb: 0.6 }}>
                    Preview ({parsedActivities.length}):
                  </Typography>
                  <Stack direction="row" spacing={0.7} flexWrap="wrap" useFlexGap>
                    {parsedActivities.map((act) => (
                      <Chip
                        key={act.toLowerCase()}
                        size="small"
                        label={act}
                        color={act.length < 2 ? 'error' : 'primary'}
                        variant="outlined"
                      />
                    ))}
                  </Stack>
                </Box>
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <Button
              variant="outlined"
              onClick={() => {
                setActivityBucket(null);
                setActivityError(null);
              }}
              disabled={activitySaving}
            >
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={activitySaving || parsedActivities.length === 0}>
              {activitySaving
                ? 'Adding…'
                : parsedActivities.length > 1
                  ? `Add ${parsedActivities.length} Activities`
                  : 'Add Activity'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
