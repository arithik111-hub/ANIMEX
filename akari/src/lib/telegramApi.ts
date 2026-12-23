import { User } from 'firebase/auth';
import { TelegramVideoCandidate } from '../types/anime';

export interface TelegramBotStatus {
  configured: boolean;
  bot: {
    id: number;
    username: string;
    firstName: string;
  } | null;
  webhookActive?: boolean;
  error?: string;
}

export interface TelegramUpdatesResponse {
  items: TelegramVideoCandidate[];
  nextOffset: number | null;
}

export interface ResolvedTelegramFile {
  ok: boolean;
  fileId: string;
  fileSizeBytes: number;
  mimeType: string;
}

async function authHeaders(user: User): Promise<Record<string, string>> {
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function fetchTelegramBotStatus(user: User): Promise<TelegramBotStatus> {
  const headers = await authHeaders(user);
  const res = await fetch('/api/telegram/status', { headers });
  const raw = (await res.json().catch(() => ({}))) as Partial<TelegramBotStatus> & {
    error?: string;
  };
  if (!res.ok && typeof raw.configured !== 'boolean') {
    throw new Error(raw.error || 'Failed to check Telegram bot status.');
  }
  return {
    configured: Boolean(raw.configured),
    bot: raw.bot ?? null,
    webhookActive: raw.webhookActive,
    error: raw.error,
  };
}

export async function fetchTelegramVideoUpdates(
  user: User,
  offset?: number | null
): Promise<TelegramUpdatesResponse> {
  const headers = await authHeaders(user);
  const qs = new URLSearchParams({ limit: '50' });
  if (offset && offset > 0) qs.set('offset', String(offset));
  const res = await fetch(`/api/telegram/updates?${qs.toString()}`, { headers });
  const data = (await res.json().catch(() => ({}))) as TelegramUpdatesResponse & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Failed to fetch Telegram video updates.');
  }
  return data;
}

export async function resolveTelegramFileId(
  user: User,
  fileId: string
): Promise<ResolvedTelegramFile> {
  const headers = await authHeaders(user);
  const res = await fetch('/api/telegram/resolve-file', {
    method: 'POST',
    headers,
    body: JSON.stringify({ fileId }),
  });
  const data = (await res.json().catch(() => ({}))) as ResolvedTelegramFile & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to verify Telegram file_id.');
  }
  return data;
}
