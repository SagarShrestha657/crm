import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { bucketService } from '../../services/bucket.service';
import type { BucketRecord } from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';
import { parseCommaList } from '../../utils/format';

interface BucketFormDialogProps {
  open: boolean;
  editing?: BucketRecord | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function BucketFormDialog({ open, editing, onClose, onSaved }: BucketFormDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nature, setNature] = useState('Service');
  const [frequency, setFrequency] = useState('Daily');
  const [tatDays, setTatDays] = useState(1);
  const [sortOrder, setSortOrder] = useState(11);
  const [checklistText, setChecklistText] = useState('');
  const [activitiesText, setActivitiesText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(editing?.name ?? '');
    setDescription(editing?.description ?? '');
    setNature(editing?.nature ?? 'Service');
    setFrequency(editing?.frequency ?? 'Daily');
    setTatDays(editing?.tatDays ?? 1);
    setSortOrder(editing?.sortOrder ?? 11);
    setChecklistText((editing?.checklist ?? []).join('\n'));
    setActivitiesText('');
  }, [open, editing]);

  const parsedActivities = useMemo(() => parseCommaList(activitiesText), [activitiesText]);
  const parsedChecklist = useMemo(
    () =>
      checklistText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length >= 2),
    [checklistText]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!editing) {
      const tooShort = parsedActivities.find((a) => a.length < 2);
      if (tooShort) {
        setError(`Activity "${tooShort}" must be at least 2 characters.`);
        return;
      }
      if (parsedActivities.length > 50) {
        setError('You can add up to 50 activities at a time.');
        return;
      }
    }

    setSaving(true);
    try {
      if (editing) {
        await bucketService.updateBucket(editing.id, {
          name: name.trim(),
          description: description.trim(),
          nature: nature.trim(),
          frequency: frequency.trim(),
          tatDays,
          checklist: parsedChecklist,
          sortOrder,
        });
        onSaved(`Bucket "${name.trim()}" updated.`);
      } else {
        await bucketService.createBucket({
          name: name.trim(),
          description: description.trim(),
          nature: nature.trim(),
          frequency: frequency.trim(),
          tatDays,
          checklist: parsedChecklist,
          sortOrder,
          activities: parsedActivities,
        });
        const suffix =
          parsedActivities.length > 0
            ? ` with ${parsedActivities.length} activit${parsedActivities.length === 1 ? 'y' : 'ies'}`
            : '';
        onSaved(`Bucket "${name.trim()}" created${suffix}.`);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{editing ? 'Edit CRM Bucket & SOP Rules' : 'Add CRM Bucket'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Bucket Name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextField
              label="Description"
              multiline
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="Nature"
                  required
                  value={nature}
                  onChange={(e) => setNature(e.target.value)}
                  placeholder="Service / Compliance"
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 4 }}>
                <TextField
                  label="Frequency"
                  required
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  placeholder="Daily / Occasionally"
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="TAT Days"
                  type="number"
                  inputProps={{ min: 1, max: 90 }}
                  value={tatDays}
                  onChange={(e) => setTatDays(Math.max(1, Number(e.target.value)))}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 2 }}>
                <TextField
                  label="Order"
                  type="number"
                  inputProps={{ min: 0, max: 999 }}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                />
              </Grid>
            </Grid>
            <TextField
              label="Pre-Submission Accuracy Checklist (one item per line)"
              multiline
              rows={3}
              placeholder={'PAN & KYC verified\nBank proof matched'}
              helperText={`${parsedChecklist.length} checklist item(s) — required before employees submit for QC.`}
              value={checklistText}
              onChange={(e) => setChecklistText(e.target.value)}
            />
            {!editing && (
              <Box>
                <TextField
                  label="Activities / Sub-buckets (optional, comma-separated)"
                  multiline
                  rows={2}
                  placeholder="e.g. Policy Issue, Renewal, Premium Follow-up"
                  helperText="Separate multiple activities with commas. Duplicates are removed automatically."
                  value={activitiesText}
                  onChange={(e) => setActivitiesText(e.target.value)}
                />
                {parsedActivities.length > 0 && (
                  <Box sx={{ mt: 1.2 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" sx={{ mb: 0.6 }}>
                      Will add {parsedActivities.length} activit{parsedActivities.length === 1 ? 'y' : 'ies'}:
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
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Bucket' : 'Create Bucket'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
