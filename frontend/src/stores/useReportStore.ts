import { create } from 'zustand';
import { CACHE_STALE_MS } from '../config/constants';
import { reportService } from '../services/report.service';
import type {
  BucketSummaryRow,
  DashboardSummary,
  TeamPerformanceRow,
} from '../types/crm.types';

interface ReportState {
  dashboard: DashboardSummary | null;
  dashboardFetchedAt: number | null;
  team: TeamPerformanceRow[];
  teamFetchedAt: number | null;
  bucketSummary: BucketSummaryRow[];
  bucketFetchedAt: number | null;
  fetchDashboard: (force?: boolean) => Promise<DashboardSummary>;
  fetchTeam: (force?: boolean) => Promise<TeamPerformanceRow[]>;
  fetchBucketSummary: (force?: boolean) => Promise<BucketSummaryRow[]>;
  invalidateAll: () => void;
  reset: () => void;
}

export const useReportStore = create<ReportState>((set, get) => ({
  dashboard: null,
  dashboardFetchedAt: null,
  team: [],
  teamFetchedAt: null,
  bucketSummary: [],
  bucketFetchedAt: null,

  fetchDashboard: async (force = false) => {
    const { dashboard, dashboardFetchedAt } = get();
    if (!force && dashboard && dashboardFetchedAt && Date.now() - dashboardFetchedAt < CACHE_STALE_MS) {
      return dashboard;
    }
    const data = await reportService.getDashboard();
    set({ dashboard: data, dashboardFetchedAt: Date.now() });
    return data;
  },

  fetchTeam: async (force = false) => {
    const { team, teamFetchedAt } = get();
    if (!force && teamFetchedAt && Date.now() - teamFetchedAt < CACHE_STALE_MS) {
      return team;
    }
    const res = await reportService.getTeamPerformance();
    set({ team: res.items, teamFetchedAt: Date.now() });
    return res.items;
  },

  fetchBucketSummary: async (force = false) => {
    const { bucketSummary, bucketFetchedAt } = get();
    if (!force && bucketFetchedAt && Date.now() - bucketFetchedAt < CACHE_STALE_MS) {
      return bucketSummary;
    }
    const res = await reportService.getBucketSummary();
    set({ bucketSummary: res.items, bucketFetchedAt: Date.now() });
    return res.items;
  },

  invalidateAll: () =>
    set({ dashboardFetchedAt: null, teamFetchedAt: null, bucketFetchedAt: null }),

  reset: () =>
    set({
      dashboard: null,
      dashboardFetchedAt: null,
      team: [],
      teamFetchedAt: null,
      bucketSummary: [],
      bucketFetchedAt: null,
    }),
}));
