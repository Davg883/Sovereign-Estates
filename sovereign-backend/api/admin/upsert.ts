import { ensureOpenAI, ensurePineconeIndex, getEmbeddingModel, getEmbeddingDimension, normalizeEmbeddingVector, ApiRequest, ApiResponse } from '../_shared';
import { parseTags, sanitizeId, chunkText } from '../_shared';

interface StructuredLocation {
  name: string;
  formatted_address: string;
  place_id: string;
  lat: number;
  lng: number;
}

interface AdminPayload {
  id?: string;
  title: string;
  summary?: string;
  type?: string;
  location?: string;
  url?: string;
  tags?: string[] | string;
  content: string;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
  structuredLocation?: StructuredLocation;
  priceDisplay?: string;
  priceValue?: number;
  bedrooms?: number;
  bathrooms?: number;
  squareFootage?: number;
  propertyType?: string;
  propertyStatus?: string;
  isSovereignListing?: boolean;
  sovereignTier?: 'signature' | 'sovereign' | 'curated' | 'standard';
  imageUrls?: string[];
  heroImageUrl?: string;
  index_name?: string;
  indexName?: string;
}

export const handleAdminUpsertRequest = async (req: ApiRequest): Promise<ApiResponse> => {
  if (req.method !== 'POST') {
    return { status: 405, body: { error: 'Method not allowed' } };
  }

  try {
    const payload: AdminPayload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {};

    if (!payload.title || !payload.content) {
      return { status: 400, body: { error: 'Title and content are required.' } };
    }

    const requestedIndexName =
      typeof payload.index_name === 'string'
        ? payload.index_name
        : typeof payload.indexName === 'string'
          ? payload.indexName
          : '';
    const trimmedIndexName = requestedIndexName.trim();
    
    // Use the provided index name or fall back to the default from environment
    let index;
    let actualIndexName = trimmedIndexName;
    try {
      if (trimmedIndexName) {
        index = ensurePineconeIndex(trimmedIndexName);
      } else {
        // Get the default index name from environment
        const { getIndexName } = require('../_shared');
        actualIndexName = getIndexName();
        index = ensurePineconeIndex();
      }
    } catch (err: any) {
      const message =
        err instanceof Error ? err.message : 'Unable to resolve Pinecone index.';
      return { status: 400, body: { error: message } };
    }

    const openai = ensureOpenAI();

    const tags = parseTags(payload.tags ?? []);
    const vectorType =
      typeof payload.type === 'string' && payload.type.toLowerCase().includes('narrative')
        ? 'sovereign_narrative'
        : 'architects_ledger';
    const baseId = sanitizeId(payload.id || payload.title || `entry-${Date.now()}`) || `entry-${Date.now()}`;

    // For properties, don't chunk - keep as single entry
    // For other content types, chunk for better search
    const isProperty = payload.type === 'Property' || payload.propertyType || payload.bedrooms !== undefined;
    const chunks = isProperty ? [payload.content] : chunkText(payload.content);
    
    if (chunks.length === 0) {
      return { status: 400, body: { error: 'Content cannot be empty after formatting.' } };
    }

    const embeddingModel = getEmbeddingModel();
    const expectedDimensions = getEmbeddingDimension();
    console.log(`[ADMIN-UPsert] Generating embeddings with model %s (target dimensions %d)`, embeddingModel, expectedDimensions);
    const embeddingResponse = await openai.embeddings.create({
      model: embeddingModel,
      input: chunks,
      dimensions: expectedDimensions,
    });

    const vectors = embeddingResponse.data
      .map((item, idx) => {
        // Build metadata object with non-null values only
        const metadata: Record<string, any> = {
          title: payload.title,
          tags,
          chunk_index: idx,
          text: chunks[idx],
          source: `admin/${baseId}`,
          is_sovereign_listing: Boolean(payload.isSovereignListing),
          sovereign_tier: payload.sovereignTier ?? (payload.isSovereignListing ? 'sovereign' : 'standard'),
          index_name: actualIndexName,
          vector_type: vectorType,
        };

        // Add optional string fields only if they have values
        if (payload.summary) metadata.summary = payload.summary;
        if (payload.type) metadata.type = payload.type;
        if (payload.location) metadata.location = payload.location;
        if (payload.url) metadata.url = payload.url;
        if (payload.startDate) metadata.start_date = payload.startDate;
        if (payload.endDate) metadata.end_date = payload.endDate;
        if (payload.startTime) metadata.start_time = payload.startTime;
        if (payload.endTime) metadata.end_time = payload.endTime;
        if (payload.priceDisplay) metadata.price_display = payload.priceDisplay;
        if (payload.propertyType) metadata.property_type = payload.propertyType;
        if (payload.propertyStatus) metadata.property_status = payload.propertyStatus;

        // Add numeric fields only if they have values
        if (typeof payload.priceValue === 'number') metadata.price_value = payload.priceValue;
        if (typeof payload.bedrooms === 'number') metadata.bedrooms = payload.bedrooms;
        if (typeof payload.bathrooms === 'number') metadata.bathrooms = payload.bathrooms;
        if (typeof payload.squareFootage === 'number') metadata.square_footage = payload.squareFootage;

        // Add arrays only if they have values
        if (Array.isArray(payload.imageUrls) && payload.imageUrls.length > 0) {
          metadata.image_urls = payload.imageUrls;
          metadata.hero_image_url = payload.heroImageUrl || payload.imageUrls[0];
        } else if (payload.heroImageUrl) {
          metadata.hero_image_url = payload.heroImageUrl;
        }

        // Add structured location fields only if they exist
        if (payload.structuredLocation) {
          if (payload.structuredLocation.name) {
            metadata.location_name = payload.structuredLocation.name;
          }
          if (payload.structuredLocation.formatted_address) {
            metadata.location_address = payload.structuredLocation.formatted_address;
          }
          if (payload.structuredLocation.place_id) {
            metadata.location_place_id = payload.structuredLocation.place_id;
          }
          if (typeof payload.structuredLocation.lat === 'number') {
            metadata.location_lat = payload.structuredLocation.lat;
          }
          if (typeof payload.structuredLocation.lng === 'number') {
            metadata.location_lng = payload.structuredLocation.lng;
          }
        }

        const normalizedEmbedding = normalizeEmbeddingVector(item.embedding);

        return {
          id: `${baseId}-chunk-${idx}`,
          values: normalizedEmbedding,
          metadata,
        };
      })
      .filter((vector) => Array.isArray(vector.values) && vector.values.length > 0);

    if (vectors.length === 0) {
      return { status: 500, body: { error: 'Failed to create embeddings for provided content.' } };
    }

    await index.upsert(vectors);

    return {
      status: 200,
      body: {
        message: "Entry stored in Isabella's memory palace.",
        id: baseId,
        chunks: vectors.length,
      },
    };
  } catch (error: any) {
    console.error('Admin upsert error:', error);
    return {
      status: 500,
      body: {
        error:
          error instanceof Error
            ? error.message
            : 'Isabella could not preserve this memory. Please try again shortly.',
      },
    };
  }
};

export default async function handler(req: any, res: any) {
  const response = await handleAdminUpsertRequest({ method: req.method ?? 'GET', body: req.body });
  res.status(response.status).json(response.body);
}
