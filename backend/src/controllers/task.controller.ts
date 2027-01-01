import type { Request, Response } from 'express';
import { getValidatedParams, getValidatedQuery } from '../middlewares/validate.middleware';
import {
  addTaskFollowup,
  createTask,
  getTaskDetail,
  listFollowups,
  listTasks,
  softDeleteTask,
  submitTaskForReview,
  updateTask,
  updateTaskChecklist,
  verifyTask,
  type FollowupFilterInput,
  type TaskFilterInput,
} from '../services/task.service';

export async function listTasksController(req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<TaskFilterInput>(res);
  const data = await listTasks(query, req.auth!);
  res.json(data);
}

export async function listFollowupsController(req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<FollowupFilterInput>(res);
  const data = await listFollowups(query, req.auth!);
  res.json(data);
}

export async function getTaskDetailController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const data = await getTaskDetail(id, req.auth!);
  res.json(data);
}

export async function createTaskController(req: Request, res: Response): Promise<void> {
  const data = await createTask(req.body, req.auth!, req.requestMeta!);
  res.status(201).json(data);
}

export async function updateTaskController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const data = await updateTask(id, req.body, req.auth!, req.requestMeta!);
  res.json(data);
}

export async function updateTaskChecklistController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const data = await updateTaskChecklist(id, req.body.checklistState, req.auth!);
  res.json(data);
}

export async function addTaskFollowupController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const data = await addTaskFollowup(id, req.body, req.auth!, req.requestMeta!);
  res.status(201).json(data);
}

export async function submitTaskController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const data = await submitTaskForReview(id, req.body?.notes, req.auth!, req.requestMeta!);
  res.json(data);
}

export async function verifyTaskController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const data = await verifyTask(id, req.body, req.auth!, req.requestMeta!);
  res.json(data);
}

export async function deleteTaskController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  await softDeleteTask(id, req.auth!, req.requestMeta!);
  res.json({ ok: true });
}
