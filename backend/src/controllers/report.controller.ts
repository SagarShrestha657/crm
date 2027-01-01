import type { Request, Response } from 'express';
import { writeAuditLog } from '../services/audit.service';
import {
  getBucketSummary,
  getDashboardSummary,
  getTeamPerformance,
} from '../services/report.service';
import { listTasksForExport } from '../services/task.service';
import { buildCsv } from '../utils/csv';
import { getUtcToday } from '../utils/dates';

export async function dashboardSummaryController(req: Request, res: Response): Promise<void> {
  const data = await getDashboardSummary(req.auth!);
  res.json(data);
}

export async function teamPerformanceController(req: Request, res: Response): Promise<void> {
  const items = await getTeamPerformance(req.auth!);
  res.json({ items });
}

export async function bucketSummaryController(req: Request, res: Response): Promise<void> {
  const items = await getBucketSummary(req.auth!);
  res.json({ items });
}

export async function exportTasksCsvController(req: Request, res: Response): Promise<void> {
  const rows = await listTasksForExport(
    {
      search: req.body.search,
      status: req.body.status,
      bucketId: req.body.bucketId,
      assigneeId: req.body.assigneeId,
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      overdueOnly: req.body.overdueOnly,
    },
    req.auth!
  );

  const csv = buildCsv(rows as Array<Record<string, unknown>>, [
    { key: 'taskCode', header: 'Task ID' },
    { key: 'clientName', header: 'Client' },
    { key: 'clientCode', header: 'Client Code / PAN' },
    { key: 'refNo', header: 'Folio / Ref No' },
    { key: 'bucketName', header: 'CRM Bucket' },
    { key: 'bucketNature', header: 'Nature' },
    { key: 'bucketFrequency', header: 'Frequency' },
    { key: 'activityLabel', header: 'Activity' },
    { key: 'assigneeName', header: 'Maker (Assigned To)' },
    { key: 'checkerName', header: 'Checker' },
    { key: 'receivedDate', header: 'Received Date' },
    { key: 'dueDate', header: 'Due Date' },
    { key: 'closedDate', header: 'Closed Date' },
    { key: 'onTimeTat', header: 'TAT Health' },
    { key: 'overdue', header: 'Overdue' },
    { key: 'priority', header: 'Priority' },
    { key: 'status', header: 'Status' },
    { key: 'errorCount', header: 'Rework / Errors' },
    { key: 'firstTimeRight', header: 'First-Time-Right' },
    { key: 'errorCategories', header: 'Error Categories' },
    { key: 'notes', header: 'Notes' },
  ]);

  await writeAuditLog({
    actorId: req.auth!.id,
    actorUsername: req.auth!.username,
    action: 'reports.exported_csv',
    entityType: 'report',
    metadata: { rowCount: rows.length, status: req.body.status ?? 'all' },
    requestMeta: req.requestMeta,
  });

  const filename = `operations-crm-tasks-${getUtcToday()}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}
