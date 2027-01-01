import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import {
  CLIENT_SEGMENTS,
  KYC_STATUSES,
  type ClientSegment,
  type KycStatus,
} from '../../config/constants';
import { clientService } from '../../services/client.service';
import type { ClientRecord } from '../../types/crm.types';
import { getErrorMessage } from '../../utils/errors';

interface ClientFormDialogProps {
  open: boolean;
  editing?: ClientRecord | null;
  onClose: () => void;
  onSaved: (client: ClientRecord) => void;
}

export function ClientFormDialog({ open, editing, onClose, onSaved }: ClientFormDialogProps) {
  const [clientCode, setClientCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [segment, setSegment] = useState<ClientSegment>('Retail');
  const [kycStatus, setKycStatus] = useState<KycStatus>('Verified');
  const [contactRef, setContactRef] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setClientCode(editing?.clientCode ?? '');
      setName(editing?.name ?? '');
      setPhone(editing?.phone ?? '');
      setEmail(editing?.email ?? '');
      setSegment(editing?.segment ?? 'Retail');
      setKycStatus(editing?.kycStatus ?? 'Verified');
      setContactRef(editing?.contactRef ?? '');
      setNotes(editing?.notes ?? '');
      setError(null);
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = editing
        ? await clientService.updateClient(editing.id, {
            name: name.trim(),
            phone: phone.trim() || null,
            email: email.trim() || '',
            segment,
            kycStatus,
            contactRef: contactRef.trim() || null,
            notes: notes.trim() || null,
          })
        : await clientService.createClient({
            clientCode: clientCode.trim() || undefined,
            name: name.trim(),
            phone: phone.trim() || null,
            email: email.trim() || '',
            segment,
            kycStatus,
            contactRef: contactRef.trim() || null,
            notes: notes.trim() || null,
          });
      onSaved(saved);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{editing ? 'Edit Client' : 'Add Client'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Client Full Name / Entity"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Grid>
              {!editing && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    label="PAN / Client Code (optional)"
                    placeholder="Auto-generated e.g. CL-1001"
                    value={clientCode}
                    onChange={(e) => setClientCode(e.target.value)}
                  />
                </Grid>
              )}
              <Grid size={{ xs: 12, sm: editing ? 6 : 6 }}>
                <TextField
                  label="Mobile Number (encrypted)"
                  placeholder="+91 98200 00000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  type="email"
                  label="Email Address (encrypted)"
                  placeholder="client@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField
                  select
                  label="Segment"
                  value={segment}
                  onChange={(e) => setSegment(e.target.value as ClientSegment)}
                >
                  {CLIENT_SEGMENTS.map((seg) => (
                    <MenuItem key={seg} value={seg}>
                      {seg}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, sm: 3 }}>
                <TextField
                  select
                  label="KYC Status"
                  value={kycStatus}
                  onChange={(e) => setKycStatus(e.target.value as KycStatus)}
                >
                  {KYC_STATUSES.map((ks) => (
                    <MenuItem key={ks} value={ks}>
                      {ks}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Additional Contact / RM Reference (encrypted)"
                  value={contactRef}
                  onChange={(e) => setContactRef(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  label="Notes (encrypted at rest — never store OTPs or passwords)"
                  multiline
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Grid>
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button variant="outlined" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Client'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
