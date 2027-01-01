import { Box, Checkbox, FormControlLabel, Grid, Paper, Stack, Typography } from '@mui/material';
import type { PermissionKey } from '../../config/constants';
import type { PermissionDefinition } from '../../types/crm.types';

interface PermissionMatrixEditorProps {
  catalog: PermissionDefinition[];
  selectedKeys: Set<string>;
  disabled?: boolean;
  onToggle: (key: PermissionKey) => void;
}

export function PermissionMatrixEditor({
  catalog,
  selectedKeys,
  disabled = false,
  onToggle,
}: PermissionMatrixEditorProps) {
  const byModule = new Map<string, PermissionDefinition[]>();
  for (const perm of catalog) {
    const arr = byModule.get(perm.module) ?? [];
    arr.push(perm);
    byModule.set(perm.module, arr);
  }

  return (
    <Grid container spacing={1.5}>
      {Array.from(byModule.entries()).map(([moduleName, perms]) => (
        <Grid key={moduleName} size={{ xs: 12, sm: 6 }}>
          <Paper variant="outlined" sx={{ p: 1.8, height: '100%' }}>
            <Typography variant="caption" fontWeight={800} color="primary.main" sx={{ letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              {moduleName}
            </Typography>
            <Stack spacing={0.2} sx={{ mt: 0.8 }}>
              {perms.map((perm) => (
                <FormControlLabel
                  key={perm.key}
                  disabled={disabled}
                  control={
                    <Checkbox
                      size="small"
                      checked={selectedKeys.has(perm.key)}
                      onChange={() => onToggle(perm.key)}
                    />
                  }
                  label={
                    <Box>
                      <Typography variant="body2" fontWeight={600} lineHeight={1.2}>
                        {perm.key}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" lineHeight={1.2}>
                        {perm.description}
                      </Typography>
                    </Box>
                  }
                  sx={{ alignItems: 'flex-start', py: 0.4 }}
                />
              ))}
            </Stack>
          </Paper>
        </Grid>
      ))}
    </Grid>
  );
}
