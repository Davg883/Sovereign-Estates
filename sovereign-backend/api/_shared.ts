import path from 'path';
import { config as loadEnv } from 'dotenv';
import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

export interface ApiRequest {
  method: string;
  body?: any;
}

export interface ApiResponse {
  status: number;
  body: any;
  headers?: Record<string, string>;
}

// CORS headers for API responses
export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "X-Content-Type-Options": "nosniff",
};

const mergeJsonHeaders = (customHeaders?: Record<string, string | undefined>) => {
  const headers = new Headers(corsHeaders);
  headers.set("Content-Type", "application/json");

  if (customHeaders) {
    for (const [key, value] of Object.entries(customHeaders)) {
      if (value === undefined) {
        headers.delete(key);
      } else {
        headers.set(key, value);
      }
    }
  }

  const merged: Record<string, string> = {};
  headers.forEach((value, key) => {
    merged[key] = value;
  });
  return merged;
};

export const createApiResponse = (
  body: unknown,
  status = 200,
  customHeaders?: Record<string, string | undefined>
) : ApiResponse => ({
  status,
  body,
  headers: mergeJsonHeaders(customHeaders),
});

export const createJsonResponse = (
  body: unknown,
  status = 200,
  customHeaders?: Record<string, string | undefined>
) : Response =>
  new Response(JSON.stringify(body ?? null), {
    status,
    headers: mergeJsonHeaders(customHeaders),
  });

export interface NodeLikeResponse {
  setHeader(name: string, value: string): void;
  status?(code: number): NodeLikeResponse;
  statusCode?: number;
  send?(body?: any): void;
  end(body?: any): void;
  json?(body: any): void;
}

export const sendNodeResponse = async <T extends NodeLikeResponse>(
  res: T,
  response: Response
) => {
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });

  const payload = await response.text();

  if (typeof res.status === "function") {
    res.status(response.status);
  } else {
    res.statusCode = response.status;
  }

  if (!payload.length) {
    res.end();
    return;
  }

  if (typeof res.send === "function") {
    res.send(payload);
    return;
  }

  if (typeof res.json === "function") {
    try {
      const parsed = JSON.parse(payload);
      res.json(parsed);
      return;
    } catch {
      // Fall through to res.end when JSON parsing fails
    }
  }

  res.end(payload);
};

export const sendNodeJsonResponse = async <T extends NodeLikeResponse>(
  res: T,
  body: unknown,
  status = 200,
  customHeaders?: Record<string, string | undefined>
) => {
  const response = createJsonResponse(body, status, customHeaders);
  await sendNodeResponse(res, response);
};

const projectRoot = process.cwd();

let envLoaded = false;

const sanitizeEnv = (value?: string | null) => {
  if (typeof value !== 'string') return undefined;
  return value.trim().replace(/^['"]+|['"]+$/g, '');
};

const loadEnvironment = () => {
  if (envLoaded) return;
  if (!process.env.VERCEL) {
    loadEnv({ path: path.join(projectRoot, '.env') });
    loadEnv({ path: path.join(projectRoot, '.env.local'), override: true });
  }
  envLoaded = true;
};

const resolveIndexName = () => {
  const candidates = [
    sanitizeEnv(process.env.PINECONE_INDEX_NAME),
    sanitizeEnv(process.env.PINECONE_INDEX),
  ];

  const name = candidates.find((value) => typeof value === 'string' && value.length > 0);
  if (!name) {
    throw new Error('Pinecone index name not configured. Set PINECONE_INDEX_NAME (or PINECONE_INDEX) in your environment.');
  }
  return name;
};

export const getIndexName = () => resolveIndexName();
export const getEmbeddingModel = () => process.env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-small';
export const getEmbeddingDimension = () => Number(process.env.OPENAI_EMBEDDING_DIMENSION ?? 384);
export const getChatModel = () => process.env.OPENAI_CHAT_MODEL ?? 'gpt-4o-mini';

let pineconeClient: Pinecone | null = null;
const pineconeIndexes = new Map<string, ReturnType<Pinecone['index']>>();
let openaiClient: OpenAI | null = null;

const normalizeIndexName = (value?: string | null) => {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

export const ensureOpenAI = () => {
  loadEnvironment();

  if (!openaiClient) {
    const apiKey = sanitizeEnv(process.env.OPENAI_API_KEY);
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is not set in environment variables.');
    }
    console.log('[OpenAI] Initializing client (key length %d)', apiKey.length);
    openaiClient = new OpenAI({ apiKey });
  }

  return openaiClient;
};

export const ensurePineconeClient = () => {
  loadEnvironment();

  if (!pineconeClient) {
    const apiKey = sanitizeEnv(process.env.PINECONE_API_KEY);
    if (!apiKey) {
      throw new Error('PINECONE_API_KEY is not set in environment variables.');
    }

    const environment =
      sanitizeEnv(process.env.PINECONE_ENVIRONMENT ?? process.env.PINECONE_ENV ?? process.env.PINECONE_PROJECT_ENV);
    const baseUrl = sanitizeEnv(process.env.PINECONE_HOST ?? process.env.PINECONE_BASE_URL ?? process.env.PINECONE_URL);

    const config: { apiKey: string; environment?: string; baseUrl?: string } = { apiKey };
    if (environment) {
      config.environment = environment;
    }
    if (baseUrl) {
      config.baseUrl = baseUrl;
    }

    console.log(
      '[Pinecone] Initializing client (key length %d%s%s)',
      apiKey.length,
      environment ? `, environment: ${environment}` : '',
      baseUrl ? `, baseUrl: ${baseUrl}` : ''
    );
    pineconeClient = new Pinecone(config);
  }

  return pineconeClient;
};

export const ensurePineconeIndex = (explicitName?: string) => {
  const client = ensurePineconeClient();
  const providedName = normalizeIndexName(explicitName);
  const indexName = providedName ?? resolveIndexName();

  if (!pineconeIndexes.has(indexName)) {
    console.log('[Pinecone] Using index "%s"', indexName);
    pineconeIndexes.set(indexName, client.index(indexName));
  }

  return pineconeIndexes.get(indexName)!;
};

export const ensureClients = (options?: { indexName?: string }) => {
  const openai = ensureOpenAI();
  const index = ensurePineconeIndex(options?.indexName);

  return { openai, index };
};

export const normalizeEmbeddingVector = (vector: number[]) => {
  const dimension = getEmbeddingDimension();
  if (!Array.isArray(vector)) {
    return new Array(dimension).fill(0);
  }
  if (vector.length === dimension) {
    return vector;
  }
  if (vector.length > dimension) {
    return vector.slice(0, dimension);
  }
  return [...vector, ...new Array(dimension - vector.length).fill(0)];
};

export const chunkText = (
  text: string,
  maxChunkSize = Number(process.env.CHUNK_SIZE ?? 1000),
  overlap = Number(process.env.CHUNK_OVERLAP ?? 200)
) => {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  if (!cleanText) return [] as string[];

  const chunks: string[] = [];
  let start = 0;
  const step = Math.max(1, maxChunkSize - overlap);

  while (start < cleanText.length) {
    const end = Math.min(start + maxChunkSize, cleanText.length);
    chunks.push(cleanText.slice(start, end));
    if (end === cleanText.length) break;
    start += step;
  }

  return chunks;
};

export const parseTags = (input: unknown): string[] => {
  if (Array.isArray(input)) {
    return input.map((value) => String(value).trim()).filter(Boolean);
  }
  if (typeof input === "string") {
    return input
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  return [];
};

export const sanitizeId = (input: string) =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export const dateStringToIndexNumber = (value?: string | null): number | null => {
  if (!value) {
    return null;
  }
  const normalized = value.replace(/[^0-9]/g, "");
  if (normalized.length < 8) {
    return null;
  }
  const numeric = Number(normalized.slice(0, 8));
  return Number.isFinite(numeric) ? numeric : null;
};
