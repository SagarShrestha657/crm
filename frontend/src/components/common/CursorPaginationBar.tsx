import { Button, Stack, Tooltip, Typography } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';

interface CursorPaginationBarProps {
  currentPage: number;
  loadedPages: number[];
  hasMoreAfterMax: boolean;
  hasNext: boolean;
  hasPrev: boolean;
  itemCount: number;
  pageSize: number;
  total: number | null;
  loading?: boolean;
  label?: string;
  onPageChange: (page: number) => void;
}

export function CursorPaginationBar({
  currentPage,
  loadedPages,
  hasMoreAfterMax,
  hasNext,
  hasPrev,
  itemCount,
  pageSize,
  total,
  loading = false,
  label = 'record(s)',
  onPageChange,
}: CursorPaginationBarProps) {
  const maxLoaded = loadedPages.length > 0 ? loadedPages[loadedPages.length - 1] : 1;
  const visiblePages = hasMoreAfterMax ? [...loadedPages, maxLoaded + 1] : loadedPages;
  const startIdx = itemCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = itemCount === 0 ? 0 : (currentPage - 1) * pageSize + itemCount;

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems="center"
      spacing={1}
    >
      <Typography variant="caption" color="text.secondary" className="tabular-nums">
        {itemCount === 0
          ? `0 ${label}`
          : total !== null
            ? `Showing ${startIdx}–${endIdx} of ${total} ${label}`
            : `Showing ${startIdx}–${endIdx} ${label}`}
      </Typography>

      <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
        <Button
          size="small"
          variant="outlined"
          disabled={!hasPrev || loading}
          onClick={() => onPageChange(currentPage - 1)}
          startIcon={<ChevronLeftRoundedIcon fontSize="small" />}
          sx={{ minWidth: 0, px: 1.1, height: 30, fontSize: '0.76rem' }}
        >
          Prev
        </Button>

        {visiblePages.map((p) => {
          const isCurrent = p === currentPage;
          const isCached = loadedPages.includes(p);
          return (
            <Tooltip
              key={p}
              title={
                isCurrent
                  ? `Page ${p}`
                  : isCached
                    ? `Page ${p} (instant · cached in memory)`
                    : `Fetch next ${pageSize} ${label}`
              }
            >
              <span>
                <Button
                  size="small"
                  variant={isCurrent ? 'contained' : 'outlined'}
                  disabled={loading && !isCached}
                  onClick={() => onPageChange(p)}
                  className="tabular-nums"
                  sx={{
                    minWidth: 32,
                    px: 0.9,
                    height: 30,
                    fontSize: '0.78rem',
                    fontWeight: isCurrent ? 700 : 600,
                    borderStyle: isCached || isCurrent ? 'solid' : 'dashed',
                  }}
                >
                  {p}
                </Button>
              </span>
            </Tooltip>
          );
        })}

        <Button
          size="small"
          variant="outlined"
          disabled={!hasNext || loading}
          onClick={() => onPageChange(currentPage + 1)}
          endIcon={<ChevronRightRoundedIcon fontSize="small" />}
          sx={{ minWidth: 0, px: 1.1, height: 30, fontSize: '0.76rem' }}
        >
          Next
        </Button>
      </Stack>
    </Stack>
  );
}
