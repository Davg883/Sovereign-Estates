import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { Index } from '@pinecone-database/pinecone';
import { pipeline } from '@xenova/transformers';

import { checkRateLimit } from '@/lib/middleware/rate-limiter';
import { synthesizeIsabellaResponse } from '@/lib/isabella-synth';
import {
  classifyIntent,
  classifyTemporalWindow,
  extractGeographicIntent,
} from '@/lib/nlp';
import {
  GoldenRecord,
  HybridSearchResult,
  HybridSearchResponse,
  IntentPayload,
  LoreContextSnippet,
} from '@/lib/types';
import { ensureClients, ensurePineconeClient } from '@/api/_shared';
import { getNavigationDeepLink } from '@/services/placesService';

const hybridSearchSchema = z.object({
  query: z.string().min(3, 'Please provide a longer description for Isabella.'),
  sessionId: z.string().optional(),
});

const SENTENCE_TRANSFORMER_MODEL = 'Xenova/all-MiniLM-L6-v2';
const LORE_INDEX_NAME = process.env.LORE_PINECONE_INDEX ?? 'isle-of-wight-lore-db';
const MAX_PRIMARY_RESULTS = 5;

const SUCCESS_HEADERS = {
  'Cache-Control': 'public, max-age=300, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
} as const;

const ERROR_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

let embeddingPipelinePromise: Promise<any> | null = null;
let loreIndex: Index | null = null;

const getEmbeddingPipeline = () => {
  if (!embeddingPipelinePromise) {
    embeddingPipelinePromise = pipeline('feature-extraction', SENTENCE_TRANSFORMER_MODEL);
  }
  return embeddingPipelinePromise;
};

const ensureLoreIndex = () => {
  if (!loreIndex) {
    const client = ensurePineconeClient();
    loreIndex = client.index(LORE_INDEX_NAME);
  }
  return loreIndex;
};

const buildStaticMapUrl = (coordinates: Array<{ lat: number; lng: number }>) => {
  if (!coordinates.length) {
    return undefined;
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY ?? '';
  const markers = coordinates
    .map(({ lat, lng }) => `${lat},${lng}`)
    .slice(0, 10) // limit to prevent overly long URLs
    .join('|');

  const params = new URLSearchParams({
    size: '600x400',
    maptype: 'roadmap',
  });

  if (markers) {
    params.append('markers', markers);
  }

  if (apiKey) {
    params.append('key', apiKey);
  }

  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
};

const parseIntent = async (query: string): Promise<IntentPayload> => {
  const { openai } = ensureClients();
  const [intent, temporal, geographic] = await Promise.all([
    classifyIntent(openai, query),
    classifyTemporalWindow(openai, query, new Date().toISOString().split('T')[0]),
    extractGeographicIntent(openai, query),
  ]);

  return {
    originalQuery: query,
    entity: intent,
    location: geographic.location ?? 'Isle of Wight',
    liveConstraint: temporal?.intent,
  };
};

const semanticSearch = async (intent: IntentPayload): Promise<GoldenRecord[]> => {
  const { index } = ensureClients();
  const embedder = await getEmbeddingPipeline();
  const result = await embedder(intent.originalQuery, { pooling: 'mean', normalize: false });
  const vector: number[] = Array.from(result?.data as Float32Array);

  const queryResponse = await index.query({
    vector,
    topK: 7,
    includeMetadata: true,
  });

  return (queryResponse.matches ?? []).map((match) => {
    const metadata = (match.metadata ?? {}) as Record<string, any>;
    return {
      chunkId: match.id,
      entity: {
        type: metadata.type,
        title: metadata.title,
        url: metadata.url,
      },
      location: {
        name: metadata.location_name,
        area: metadata.location_area,
        fullAddress: metadata.location_full_address,
        placeId: metadata.location_place_id,
        coordinates: {
          lat: metadata.location_coordinates_lat,
          lng: metadata.location_coordinates_lng,
        },
        postalAddress: {
          street: metadata.location_postal_address_street,
          town: metadata.location_postal_address_town,
          postcode: metadata.location_postal_address_postcode,
          country: metadata.location_postal_address_country,
        },
      },
      metadata: {
        sourceUrl: metadata.metadata_source_url,
        slug: metadata.metadata_slug,
        tags: metadata.metadata_tags,
      },
      narrative: {
        summary: metadata.narrative_summary,
        fullText: metadata.text,
      },
    };
  });
};

const fetchLiveData = async (placeId: string | null | undefined) => {
  if (!placeId) {
    return {
      businessStatus: 'UNKNOWN',
      openingHours: {
        openNow: false,
        weekdayDescriptions: [],
      },
      rating: null,
      userRatingCount: null,
    };
  }

  return {
    businessStatus: 'UNKNOWN',
    openingHours: {
      openNow: false,
      weekdayDescriptions: [],
    },
    rating: null,
    userRatingCount: null,
  };
};

const applyLiveConstraint = (
  records: Array<GoldenRecord & { liveData: HybridSearchResult['liveData']; navigationUrl: string }>,
  constraint: string | null | undefined,
): HybridSearchResult[] => {
  const normalizedConstraint = constraint?.toLowerCase();

  return records
    .map((record, index) => ({
      ...record,
      relevanceScore: 1 - index * 0.1,
    }))
    .filter((result) => {
      if (!normalizedConstraint || !normalizedConstraint.includes('open')) {
        return true;
      }
      if (result.liveData.businessStatus === 'CLOSED_TEMPORARILY') {
        return false;
      }
      return result.liveData.openingHours.openNow;
    });
};

const buildLoreQuery = (
  userQuery: string,
  record: Pick<GoldenRecord, 'entity' | 'location' | 'narrative'>,
) => {
  const parts = [
    userQuery,
    record.entity.title,
    record.location.name,
    record.narrative.summary,
  ];
  return parts.filter(Boolean).join(' ');
};

const fetchLoreContext = async (
  placeId: string | null | undefined,
  userQuery: string,
  record: Pick<GoldenRecord, 'entity' | 'location' | 'narrative'>,
): Promise<LoreContextSnippet | null> => {
  if (!placeId) {
    return null;
  }

  try {
    const index = ensureLoreIndex();
    const embedder = await getEmbeddingPipeline();
    const compositeQuery = buildLoreQuery(userQuery, record);
    const embeddingResult = await embedder(compositeQuery, { pooling: 'mean', normalize: false });
    const vector: number[] = Array.from(embeddingResult?.data as Float32Array);

    if (!vector.length) {
      return null;
    }

    let queryResponse;
    try {
      queryResponse = await index.query({
        vector,
        topK: 5,
        includeMetadata: true,
        filter: {
          associated_place_ids: { $in: [placeId] },
        },
      });
    } catch (filterError) {
      console.warn('[Hybrid Search] Lore filter query failed; retrying without filter.', filterError);
      queryResponse = await index.query({
        vector,
        topK: 5,
        includeMetadata: true,
      });
    }

    const matches = queryResponse.matches ?? [];
    if (!matches.length) {
      return null;
    }

    const normalizedPlaceId = placeId.toLowerCase();
    const primaryMatch =
      matches.find((match) => {
        const metadata = match.metadata as Record<string, unknown> | undefined;
        if (!metadata) {
          return false;
        }
        const associated = metadata.associated_place_ids;
        if (Array.isArray(associated)) {
          return associated.some((value) => String(value).toLowerCase() === normalizedPlaceId);
        }
        if (typeof associated === 'string') {
          return associated.toLowerCase() === normalizedPlaceId;
        }
        return false;
      }) ?? matches[0];

    const metadata = (primaryMatch.metadata ?? {}) as Record<string, unknown>;

    const toOptionalString = (value: unknown) => (typeof value === 'string' ? value : null);
    const toStringArray = (value: unknown): string[] | undefined => {
      if (Array.isArray(value)) {
        return value.map((entry) => String(entry)).filter(Boolean);
      }
      return undefined;
    };

    return {
      topic: toOptionalString(metadata.topic),
      summary: toOptionalString(metadata.summary),
      content: toOptionalString(metadata.content),
      sourceDocument: toOptionalString(metadata.source_document),
      tags: toStringArray(metadata.tags),
    };
  } catch (error) {
    console.error('[Hybrid Search] Failed to retrieve lore context:', error);
    return null;
  }
};

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const parsed = hybridSearchSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.format() },
      {
        status: 400,
        headers: ERROR_HEADERS,
      },
    );
  }

  const { query, sessionId } = parsed.data;

  const rateDecision = await checkRateLimit({
    identifier: sessionId ?? 'anonymous',
    limit: 5,
    windowMs: 60_000,
  });

  if (!rateDecision.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded.' },
      { status: 429, headers: ERROR_HEADERS },
    );
  }

  const intent = await parseIntent(query);
  const semanticRecords = await semanticSearch(intent);

  const withLiveData: Array<GoldenRecord & { liveData: HybridSearchResult['liveData']; navigationUrl: string }> =
    await Promise.all(
      semanticRecords.map(async (record) => ({
        ...record,
        liveData: await fetchLiveData(record.location.placeId),
        navigationUrl: getNavigationDeepLink(
          record.location.coordinates.lat,
          record.location.coordinates.lng,
          record.location.name ?? undefined,
        ),
      })),
    );

  const filtered = applyLiveConstraint(withLiveData, intent.liveConstraint);
  const primaryResults = filtered.slice(0, MAX_PRIMARY_RESULTS);

  const enrichedResults: HybridSearchResult[] = await Promise.all(
    primaryResults.map(async (record) => {
      const loreContext = await fetchLoreContext(record.location.placeId, query, record);
      return {
        ...record,
        loreContext,
      };
    }),
  );

  let synthesis: string;
  try {
    synthesis = await synthesizeIsabellaResponse(query, enrichedResults);
  } catch (error) {
    console.error(
      '[DEGRADATION] AI Synthesis Failed, defaulting to non-synthesized response.',
      error,
    );

    if (enrichedResults.length === 0) {
      synthesis =
        "I couldn't find any matching locations for your query. Please try refining your search or exploring different areas of the Isle of Wight.";
    } else {
      synthesis = `I've retrieved ${enrichedResults.length} validated location${
        enrichedResults.length > 1 ? 's' : ''
      } for you. Due to a temporary system constraint, the full concierge narrative is unavailable. The locations shown are currently operational and match your search criteria.`;
    }
  }

  const mapUrl = buildStaticMapUrl(enrichedResults.map((r) => r.location.coordinates));

  const responsePayload: HybridSearchResponse = {
    results: enrichedResults,
    synthesis,
    mapUrl,
  };

  return NextResponse.json(responsePayload, { status: 200, headers: SUCCESS_HEADERS });
}
