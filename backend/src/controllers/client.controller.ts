import type { Request, Response } from 'express';
import type { KycStatus } from '../config/constants';
import { getValidatedParams, getValidatedQuery } from '../middlewares/validate.middleware';
import { createClient, listClients, updateClient } from '../services/client.service';

export async function listClientsController(_req: Request, res: Response): Promise<void> {
  const query = getValidatedQuery<{
    search: string;
    kycStatus?: KycStatus;
    page: number;
    cursor?: string;
    limit: number;
    includeInactive: boolean;
  }>(res);
  const data = await listClients(query);
  res.json(data);
}

export async function createClientController(req: Request, res: Response): Promise<void> {
  const client = await createClient(req.body, req.auth!, req.requestMeta!);
  res.status(201).json(client);
}

export async function updateClientController(req: Request, res: Response): Promise<void> {
  const { id } = getValidatedParams<{ id: string }>(res);
  const client = await updateClient(id, req.body, req.auth!, req.requestMeta!);
  res.json(client);
}
