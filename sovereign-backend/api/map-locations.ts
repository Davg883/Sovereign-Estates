import { ensurePineconeIndex, ApiRequest, ApiResponse, createApiResponse, sendNodeJsonResponse } from './_shared';

interface PropertyMediaAsset {
  url: string;
  width?: number | null;
  height?: number | null;
  description?: string | null;
}

interface PropertyMetrics {
  priceDisplay?: string | null;
  priceValue?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  squareFootage?: number | null;
  propertyType?: string | null;
  propertyStatus?: string | null;
  isSovereignListing?: boolean;
  sovereignTier?: 'signature' | 'sovereign' | 'curated' | 'standard';
}

// Individual entry within a location
export interface LocationEntry extends PropertyMetrics {
  id: string;
  type: string | null;
  title: string;
  summary: string | null;
  narrativeContent: string | null;
  url: string | null;
  startDate?: string | null;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  imageUrls?: PropertyMediaAsset[];
}

// Composite location with multiple entries
export interface CompositeLocation extends PropertyMetrics {
  location_id: string; // Primary identifier (Google Place ID if available, otherwise first entry ID)
  location_name: string | null;
  location_address: string | null;
  location_place_id: string | null;
  location_lat: number;
  location_lng: number;
  heroImageUrl?: string | null;
  imageGallery?: PropertyMediaAsset[];
  entries: LocationEntry[];
}

const toNullableString = (value: unknown): string | null => {
  if (typeof value === 'string') {
    return value.trim() || null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
};

const toNullableNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const numeric = Number(value.replace(/[^\d.-]+/g, ''));
    return Number.isFinite(numeric) ? numeric : null;
  }
  return null;
};

const toBoolean = (value: unknown): boolean => {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  if (typeof value === 'string') {
    return ['true', '1', 'yes', 'y'].includes(value.toLowerCase());
  }
  return false;
};

const normaliseImageAssets = (value: unknown): PropertyMediaAsset[] | undefined => {
  if (!value) {
    return undefined;
  }
  if (Array.isArray(value)) {
    const mapped = value
      .map((item) => {
        if (typeof item === 'string') {
          const clean = item.trim();
          return clean ? { url: clean } : null;
        }
        if (item && typeof item === 'object' && 'url' in item) {
          const anyItem = item as Record<string, unknown>;
          const url = toNullableString(anyItem.url);
          if (!url) return null;
          return {
            url,
            width: toNullableNumber(anyItem.width),
            height: toNullableNumber(anyItem.height),
            description: toNullableString(anyItem.description),
          };
        }
        return null;
      })
      .filter((asset): asset is NonNullable<typeof asset> => asset !== null);
    return mapped.length ? mapped : undefined;
  }
  if (typeof value === 'string') {
    const urls = value
      .split(',')
      .map((segment) => segment.trim())
      .filter(Boolean)
      .map((url) => ({ url }));
    return urls.length ? urls : undefined;
  }
  return undefined;
};

export const handleMapLocationsRequest = async (req: ApiRequest): Promise<ApiResponse> => {
  try {
    if (req.method !== 'GET') {
      return createApiResponse({ error: 'Method not allowed' }, 405);
    }

    // Check for required environment variables
    if (!process.env.PINECONE_API_KEY) {
      console.error('Missing PINECONE_API_KEY environment variable');
      return { status: 500, body: { error: 'Server configuration error: Missing Pinecone API key' } };
    }
    if (!process.env.PINECONE_INDEX_NAME && !process.env.PINECONE_INDEX) {
      console.error('Missing PINECONE_INDEX_NAME environment variable');
      return { status: 500, body: { error: 'Server configuration error: Missing Pinecone index name' } };
    }

    console.log('[MapLocations] Pinecone index env values', {
      name: process.env.PINECONE_INDEX_NAME,
      fallback: process.env.PINECONE_INDEX,
    });

    const index = ensurePineconeIndex();

    // Query Pinecone for all records with location coordinates
    const queryResponse = await index.query({
      vector: new Array(384).fill(0), // Dummy vector for metadata-only query (matching Pinecone index dimensions)
      topK: 1000,
      includeMetadata: true,
      filter: {
        location_lat: { $gte: -90, $lte: 90 },
        location_lng: { $gte: -180, $lte: 180 },
      },
    });

    const matches = queryResponse.matches || [];

    // Group by location (using Google Place ID as primary key, fallback to coordinates)
    const locationsMap = new Map<string, CompositeLocation>();
    const processedBaseIds = new Set<string>();

    for (const match of matches) {
      const metadata = match.metadata || {};

      // Skip if coordinates are missing
      if (typeof metadata.location_lat !== 'number' || typeof metadata.location_lng !== 'number') continue;

      // Extract base ID (remove chunk suffix)
      const baseId = match.id.replace(/-chunk-\d+$/, '');

      // Only process chunk-0 (the first chunk) for each base ID to avoid duplicates
      if (!match.id.endsWith('-chunk-0') && match.id.includes('-chunk-')) {
        continue;
      }

      // Additional check to prevent duplicate base IDs
      if (processedBaseIds.has(baseId)) continue;
      processedBaseIds.add(baseId);

      // Determine the location key (prefer Google Place ID, fallback to coordinates)
      const locationKey = metadata.location_place_id
        ? String(metadata.location_place_id)
        : `${metadata.location_lat}_${metadata.location_lng}`;

      const priceDisplay = toNullableString(metadata.price_display ?? metadata.price_label ?? metadata.price);
      const priceValue = toNullableNumber(metadata.price_value ?? metadata.priceNumeric ?? metadata.price);
      const bedrooms = toNullableNumber(metadata.bedrooms ?? metadata.beds);
      const bathrooms = toNullableNumber(metadata.bathrooms ?? metadata.baths);
      const squareFootage = toNullableNumber(metadata.square_footage ?? metadata.squareFeet ?? metadata.sqft);
      const propertyType = toNullableString(metadata.property_type ?? metadata.asset_type);
      const propertyStatus = toNullableString(metadata.property_status ?? metadata.status);
      const sovereignTierRaw = toNullableString(metadata.sovereign_tier ?? metadata.collectionTier);
      const isSovereignListing = toBoolean(metadata.is_sovereign_listing ?? metadata.sovereign_flag);
      const imageAssets = normaliseImageAssets(metadata.image_urls ?? metadata.images);
      const heroImage = toNullableString(metadata.hero_image_url) || imageAssets?.[0]?.url || null;
      const sovereignTier = sovereignTierRaw && (['signature', 'sovereign', 'curated', 'standard'] as const).includes(sovereignTierRaw as any)
        ? (sovereignTierRaw as PropertyMetrics['sovereignTier'])
        : isSovereignListing
          ? 'sovereign'
          : 'standard';

      // Create the entry for this record
      const entry: LocationEntry = {
        id: baseId,
        type: metadata.type ? String(metadata.type) : null,
        title: String(metadata.title || 'Untitled'),
        summary: metadata.summary ? String(metadata.summary) : null,
        narrativeContent: metadata.narrativeContent ? String(metadata.narrativeContent) : null,
        url: metadata.url ? String(metadata.url) : null,
        startDate: metadata.startDate ? String(metadata.startDate) : undefined,
        endDate: metadata.endDate ? String(metadata.endDate) : undefined,
        startTime: metadata.startTime ? String(metadata.startTime) : undefined,
        endTime: metadata.endTime ? String(metadata.endTime) : undefined,
        priceDisplay,
        priceValue,
        bedrooms,
        bathrooms,
        squareFootage,
        propertyType,
        propertyStatus,
        isSovereignListing,
        sovereignTier,
        imageUrls: imageAssets,
      };

      // Check if we already have a composite location for this key
      if (locationsMap.has(locationKey)) {
        const existingLocation = locationsMap.get(locationKey)!;
        existingLocation.entries.push(entry);
        existingLocation.imageGallery = imageAssets
          ? [...(existingLocation.imageGallery ?? []), ...imageAssets]
          : existingLocation.imageGallery;
        if (!existingLocation.heroImageUrl && heroImage) {
          existingLocation.heroImageUrl = heroImage;
        }
        existingLocation.priceDisplay = existingLocation.priceDisplay ?? priceDisplay ?? null;
        existingLocation.priceValue = existingLocation.priceValue ?? priceValue ?? null;
        existingLocation.bedrooms = existingLocation.bedrooms ?? bedrooms ?? null;
        existingLocation.bathrooms = existingLocation.bathrooms ?? bathrooms ?? null;
        existingLocation.squareFootage = existingLocation.squareFootage ?? squareFootage ?? null;
        existingLocation.propertyType = existingLocation.propertyType ?? propertyType ?? null;
        existingLocation.propertyStatus = existingLocation.propertyStatus ?? propertyStatus ?? null;
        existingLocation.isSovereignListing = existingLocation.isSovereignListing || isSovereignListing;
        existingLocation.sovereignTier = existingLocation.sovereignTier === 'sovereign'
          ? existingLocation.sovereignTier
          : sovereignTier;
      } else {
        const compositeLocation: CompositeLocation = {
          location_id: locationKey,
          location_name: metadata.location_name ? String(metadata.location_name) : null,
          location_address: metadata.location_address ? String(metadata.location_address) : null,
          location_place_id: metadata.location_place_id ? String(metadata.location_place_id) : null,
          location_lat: Number(metadata.location_lat),
          location_lng: Number(metadata.location_lng),
          priceDisplay,
          priceValue,
          bedrooms,
          bathrooms,
          squareFootage,
          propertyType,
          propertyStatus,
          isSovereignListing,
          sovereignTier,
          heroImageUrl: heroImage,
          imageGallery: imageAssets,
          entries: [entry],
        };
        locationsMap.set(locationKey, compositeLocation);
      }
    }

    // Convert map to array and sort entries within each location
    const locations = Array.from(locationsMap.values()).map((location) => {
      const typePriority: Record<string, number> = {
        Residence: 1,
        Property: 2,
        'Sovereign Listing': 3,
        Event: 4,
        Accommodation: 5,
        Restaurant: 6,
        Attraction: 7,
      };

      location.entries.sort((a, b) => {
        const aPriority = typePriority[a.type || ''] || 999;
        const bPriority = typePriority[b.type || ''] || 999;
        return aPriority - bPriority;
      });

      if (location.imageGallery?.length) {
        const seen = new Set<string>();
        location.imageGallery = location.imageGallery.filter((asset) => {
          if (!asset.url) {
            return false;
          }
          if (seen.has(asset.url)) {
            return false;
          }
          seen.add(asset.url);
          return true;
        });
      }
      if (!location.heroImageUrl && location.imageGallery?.length) {
        location.heroImageUrl = location.imageGallery[0].url;
      }
      return location;
    });

    return createApiResponse({ locations }, 200);
  } catch (error) {
    const err = error as any;
    console.error('Error fetching map locations:', err?.message ?? err);
    if (err?.response) {
      console.error('Pinecone response status:', err.response?.status);
      if (err.response?.data) {
        try {
          console.error('Pinecone response data:', JSON.stringify(err.response.data));
        } catch {
          console.error('Pinecone response data (raw):', err.response.data);
        }
      }
    } else if (err?.body) {
      console.error('Error body:', err.body);
    } else if (err?.stack) {
      console.error(err.stack);
    }

    return createApiResponse({
      error: 'Unexpected server error.',
      detail: err?.message ?? null,
      pineconeStatus: err?.response?.status ?? null,
    }, 500);
  }
};

export default async function handler(req: any, res: any) {
  try {
    const response = await handleMapLocationsRequest({ method: req.method ?? 'GET' });
    await sendNodeJsonResponse(res, response.body, response.status, response.headers);
  } catch (error) {
    console.error('Unhandled error in map locations handler:', error);
    await sendNodeJsonResponse(res, { error: 'Unexpected server error.' }, 500);
  }
}
