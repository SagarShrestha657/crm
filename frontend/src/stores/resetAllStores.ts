import { useClientStore } from './useClientStore';
import { useMetaStore } from './useMetaStore';
import { useReportStore } from './useReportStore';
import { useTaskStore } from './useTaskStore';

/**
 * Wipes every client-side entity cache when switching users or logging out
 * so shared workstations never flash the previous employee's data.
 */
export function resetAllDataStores(): void {
  useTaskStore.getState().reset();
  useClientStore.getState().reset();
  useMetaStore.getState().reset();
  useReportStore.getState().reset();
}

export function invalidateAfterTaskMutation(): void {
  useTaskStore.getState().invalidateAll();
  useReportStore.getState().invalidateAll();
  useClientStore.getState().invalidateAll();
}
