import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { ERROR_CATEGORIES, type ErrorCategory, type ReviewResult } from '../../config/constants';
import { taskService } from '../../services/task.service';
import type { TaskDetailRecord } from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';

interface VerifyTaskDialogProps {
  task: TaskDetailRecord | null;
  open: boolean;
  onClose: () => void;
  onVerified: () => void;
}

export function VerifyTaskDialog({ task, open, onClose, onVerified }: VerifyTaskDialogProps) {
  const [result, setResult] = useState<ReviewResult>('approve');
  const [errorCategory, setErrorCategory] = useState<ErrorCategory | ''>('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsCategory = result === 'reject';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    if (needsCategory && !errorCategory) {
      setError('Please select an Error Category before rejecting.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await taskService.verifyTask(task.id, {
        result,
        errorCategory: result === 'approve' ? null : (errorCategory || null),
        remarks: remarks.trim(),
      });
      setRemarks('');
      setErrorCategory('');
      setResult('approve');
      onVerified();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>Checker Verification · {task?.taskCode}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            {task && (
              <Typography variant="body2" color="text.secondary">
                <b>{task.clientName}</b> · {task.bucketName} / {task.activityLabel} (Maker:{' '}
                <b>{task.assigneeName}</b>)
              </Typography>
            )}
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              select
              label="Verification Decision"
              value={result}
              onChange={(e) => {
                const next = e.target.value as ReviewResult;
                setResult(next);
                if (next === 'approve') setErrorCategory('');
                setError(null);
              }}
            >
              <MenuItem value="approve">Approve — First-Time-Right (error-free)</MenuItem>
              <MenuItem value="approve_with_error">Approve — error identified / corrected</MenuItem>
              <MenuItem value="reject">Reject — return for rework</MenuItem>
            </TextField>

            {result !== 'approve' && (
              <TextField
                select
                label={needsCategory ? 'Error Category *' : 'Error Category (optional)'}
                required={needsCategory}
                value={errorCategory}
                onChange={(e) => setErrorCategory(e.target.value as ErrorCategory)}
              >
                <MenuItem value="">-- Select Error Category --</MenuItem>
                {ERROR_CATEGORIES.map((cat) => (
                  <MenuItem key={cat} value={cat}>
                    {cat}
                  </MenuItem>
                ))}
              </TextField>
            )}

            <TextField
              label="Checker Remarks (optional)"
              multiline
              rows={3}
              placeholder="Optional — record what was checked and any error / correction."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            color={result === 'reject' ? 'error' : 'primary'}
            disabled={saving || (needsCategory && !errorCategory)}
          >
            {saving ? 'Saving…' : 'Save Decision'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
