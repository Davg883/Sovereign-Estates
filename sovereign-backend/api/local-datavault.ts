import type { NextApiRequest, NextApiResponse } from "next";
import {
  ensureClients,
  getEmbeddingModel,
  normalizeEmbeddingVector,
} from "./_shared";

type LocalDatavaultRequestBody = {
  query?: unknown;
};

type LocalDatavaultMatch = {
  id: string;
  score: number | null;
  metadata: Record<string, unknown>;
};

type LocalDatavaultResponse = {
  indexName: string;
  embeddingModel: string;
  topK: number;
  matches: LocalDatavaultMatch[];
};

type ErrorResponse = {
  error: string;
  details?: string;
};

const DEFAULT_TOP_K = Number.parseInt(process.env.PINECONE_TOP_K ?? "8", 10);

const sanitizeString = (value: unknown) => {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const requireEnvVar = (key: string) => {
  const value = sanitizeString(process.env[key]);
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const parseRequestBody = (body: NextApiRequest["body"]): LocalDatavaultRequestBody => {
  if (typeof body === "string") {
    try {
      return JSON.parse(body) as LocalDatavaultRequestBody;
    } catch {
      throw new Error("Request body must be valid JSON.");
    }
  }

  if (body && typeof body === "object") {
    return body as LocalDatavaultRequestBody;
  }

  return {};
};

const resolveTopK = () => {
  if (Number.isNaN(DEFAULT_TOP_K) || DEFAULT_TOP_K <= 0) {
    return 8;
  }
  return DEFAULT_TOP_K;
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<LocalDatavaultResponse | ErrorResponse>,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed. Use POST." });
  }

  try {
    requireEnvVar("PINECONE_API_KEY");
    requireEnvVar("OPENAI_API_KEY");
    const pineconeIndexName =
      sanitizeString(process.env.PINECONE_INDEX_NAME) ??
      sanitizeString(process.env.PINECONE_INDEX);

    if (!pineconeIndexName) {
      throw new Error("Missing required environment variable: PINECONE_INDEX_NAME");
    }

    const body = parseRequestBody(req.body);
    const query = sanitizeString(body.query);

    if (!query) {
      return res.status(400).json({ error: "The request body must include a non-empty 'query' field." });
    }

    const { openai, index } = ensureClients({ indexName: pineconeIndexName });
    const embeddingModel = getEmbeddingModel();

    const embeddingResponse = await openai.embeddings.create({
      model: embeddingModel,
      input: query,
    });

    let vector = embeddingResponse.data?.[0]?.embedding;
    if (!vector) {
      throw new Error("OpenAI did not return an embedding vector for the supplied query.");
    }

    vector = normalizeEmbeddingVector(vector);

    const topK = resolveTopK();
    const pineconeResponse = await index.query({
      vector,
      topK,
      includeMetadata: true,
    });

    const matches: LocalDatavaultMatch[] = (pineconeResponse.matches ?? []).map((match) => ({
      id: match.id,
      score: typeof match.score === "number" ? match.score : null,
      metadata: (match.metadata ?? {}) as Record<string, unknown>,
    }));

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      indexName: pineconeIndexName,
      embeddingModel,
      topK,
      matches,
    });
  } catch (error) {
    console.error("[api/local-datavault] Unhandled error:", error);
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return res.status(500).json({
      error: "Failed to execute local DataVault query.",
      details: message,
    });
  }
}
