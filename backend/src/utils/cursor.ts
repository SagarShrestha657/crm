import { Errors } from './AppError';

export interface DateIdCursor {
  createdAt: string;
  id: string;
}

export interface DateNumericIdCursor {
  createdAt: string;
  id: number;
}

export interface NameIdCursor {
  name: string;
  id: string;
}

export function encodeCursor(payload: Record<string, string | number>): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeDateIdCursor(raw: string): DateIdCursor {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<DateIdCursor>;
    if (
      typeof parsed?.createdAt !== 'string' ||
      Number.isNaN(Date.parse(parsed.createdAt)) ||
      typeof parsed?.id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(parsed.id)
    ) {
      throw new Error('bad cursor');
    }
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    throw Errors.badRequest('Invalid pagination cursor.', undefined, 'INVALID_CURSOR');
  }
}

export function decodeDateNumericIdCursor(raw: string): DateNumericIdCursor {
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf8')
    ) as Partial<DateNumericIdCursor>;
    if (
      typeof parsed?.createdAt !== 'string' ||
      Number.isNaN(Date.parse(parsed.createdAt)) ||
      typeof parsed?.id !== 'number' ||
      !Number.isInteger(parsed.id) ||
      parsed.id < 0
    ) {
      throw new Error('bad cursor');
    }
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    throw Errors.badRequest('Invalid pagination cursor.', undefined, 'INVALID_CURSOR');
  }
}

export function decodeNameIdCursor(raw: string): NameIdCursor {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<NameIdCursor>;
    if (
      typeof parsed?.name !== 'string' ||
      typeof parsed?.id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(parsed.id)
    ) {
      throw new Error('bad cursor');
    }
    return { name: parsed.name, id: parsed.id };
  } catch {
    throw Errors.badRequest('Invalid pagination cursor.', undefined, 'INVALID_CURSOR');
  }
}
