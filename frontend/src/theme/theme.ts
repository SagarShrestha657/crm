import { createTheme, alpha } from '@mui/material/styles';

declare module '@mui/material/styles' {
  interface Palette {
    sidebar: {
      bg: string;
      surface: string;
      border: string;
      text: string;
      muted: string;
      active: string;
    };
  }
  interface PaletteOptions {
    sidebar?: {
      bg: string;
      surface: string;
      border: string;
      text: string;
      muted: string;
      active: string;
    };
  }
}

const PRIMARY = '#2563EB';
const PRIMARY_DARK = '#1D4ED8';
const INK = '#0F172A';
const MUTED = '#64748B';
const BORDER = '#E2E8F0';
const CANVAS = '#F4F6FB';

export const crmTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: PRIMARY,
      dark: PRIMARY_DARK,
      light: '#60A5FA',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#4F46E5',
      dark: '#4338CA',
      light: '#818CF8',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#059669',
      dark: '#047857',
      light: '#D1FAE5',
    },
    warning: {
      main: '#D97706',
      dark: '#B45309',
      light: '#FEF3C7',
    },
    error: {
      main: '#E11D48',
      dark: '#BE123C',
      light: '#FFE4E6',
    },
    info: {
      main: '#7C3AED',
      dark: '#6D28D9',
      light: '#EDE9FE',
    },
    background: {
      default: CANVAS,
      paper: '#FFFFFF',
    },
    text: {
      primary: INK,
      secondary: MUTED,
    },
    divider: BORDER,
    sidebar: {
      bg: '#0B1324',
      surface: '#13203A',
      border: 'rgba(148, 163, 184, 0.14)',
      text: '#E2E8F0',
      muted: '#8DA0C0',
      active: '#2563EB',
    },
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`,
    h4: {
      fontFamily: `'Plus Jakarta Sans', 'Inter', sans-serif`,
      fontWeight: 800,
      letterSpacing: '-0.03em',
    },
    h5: {
      fontFamily: `'Plus Jakarta Sans', 'Inter', sans-serif`,
      fontWeight: 700,
      letterSpacing: '-0.025em',
    },
    h6: {
      fontFamily: `'Plus Jakarta Sans', 'Inter', sans-serif`,
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    subtitle1: {
      fontWeight: 600,
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
      letterSpacing: '-0.01em',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: CANVAS,
          color: INK,
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
        },
        '*, *::before, *::after': {
          boxSizing: 'border-box',
        },
        '.tabular-nums': {
          fontVariantNumeric: 'tabular-nums',
        },
        '::-webkit-scrollbar': {
          width: 8,
          height: 8,
        },
        '::-webkit-scrollbar-track': {
          backgroundColor: 'transparent',
        },
        '::-webkit-scrollbar-thumb': {
          backgroundColor: '#CBD5E1',
          borderRadius: 8,
        },
        '::-webkit-scrollbar-thumb:hover': {
          backgroundColor: '#94A3B8',
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 10,
          paddingInline: 16,
          paddingBlock: 9,
          transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease, background-color 180ms ease',
          '&:hover': {
            transform: 'translateY(-1px)',
          },
          '&:active': {
            transform: 'translateY(0px)',
          },
        },
        containedPrimary: {
          backgroundImage: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
          boxShadow: `0 6px 16px -4px ${alpha(PRIMARY, 0.42)}`,
          '&:hover': {
            backgroundImage: 'linear-gradient(135deg, #1D4ED8 0%, #2563EB 100%)',
            boxShadow: `0 10px 22px -6px ${alpha(PRIMARY, 0.52)}`,
          },
        },
        outlined: {
          borderColor: BORDER,
          color: INK,
          backgroundColor: '#FFFFFF',
          '&:hover': {
            borderColor: '#CBD5E1',
            backgroundColor: '#F8FAFC',
          },
        },
        sizeSmall: {
          paddingInline: 11,
          paddingBlock: 5,
          fontSize: '0.8rem',
          borderRadius: 8,
        },
      },
    },
    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
        outlined: {
          borderColor: BORDER,
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03), 0 6px 20px -10px rgba(15, 23, 42, 0.07)',
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
        variant: 'outlined',
      },
      styleOverrides: {
        root: {
          borderRadius: 16,
          borderColor: BORDER,
          boxShadow: '0 1px 2px rgba(15, 23, 42, 0.03), 0 8px 24px -12px rgba(15, 23, 42, 0.08)',
          transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 200ms ease',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          borderRadius: 999,
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-head': {
            backgroundColor: '#F8FAFC',
            color: MUTED,
            fontSize: '0.72rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            borderBottom: `1px solid ${BORDER}`,
            paddingBlock: 13,
            whiteSpace: 'nowrap',
          },
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'background-color 140ms ease',
          '&.MuiTableRow-hover:hover': {
            backgroundColor: alpha(PRIMARY, 0.035),
          },
          '&:last-child td': {
            borderBottom: 0,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        body: {
          fontSize: '0.84rem',
          borderBottom: '1px solid #EEF2F7',
          paddingBlock: 13,
          whiteSpace: 'nowrap',
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        size: 'small',
        fullWidth: true,
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: '#FFFFFF',
          transition: 'box-shadow 160ms ease, border-color 160ms ease',
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#94A3B8',
          },
          '&.Mui-focused': {
            boxShadow: `0 0 0 3px ${alpha(PRIMARY, 0.14)}`,
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 20,
          border: `1px solid ${BORDER}`,
          boxShadow: '0 25px 60px -15px rgba(15, 23, 42, 0.25)',
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: INK,
          fontSize: '0.75rem',
          borderRadius: 8,
          paddingInline: 10,
          paddingBlock: 6,
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          backgroundColor: '#E2E8F0',
        },
        bar: {
          borderRadius: 999,
        },
      },
    },
  },
});
