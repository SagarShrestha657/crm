import type { Request, Response } from 'express';
import { getValidatedParams } from '../middlewares/validate.middleware';
import {
  createActivity,
  createBucket,
  listBucketsWithActivities,
  updateActivity,
  updateBucket,
} from '../services/bucket.service';

export async function listBucketsController(_req: Request, res: Response): Promise<void> {
  const items = await listBucketsWithActivities();
  res.json({ items });
}

export async function createBucketController(req: Request, res: Response): Promise<void> {
  const bucket = await createBucket(req.body, req.auth!, req.requestMeta!);
  res.status(201).json(bucket);
}

export async function updateBucketController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const bucket = await updateBucket(id, req.body, req.auth!, req.requestMeta!);
  res.json(bucket);
}

export async function createActivityController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const activity = await createActivity(id, req.body, req.auth!, req.requestMeta!);
  res.status(201).json(activity);
}

export async function updateActivityController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const activity = await updateActivity(id, req.body, req.auth!, req.requestMeta!);
  res.json(activity);
}
