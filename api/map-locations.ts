import fs from 'fs/promises';
import path from 'path';
import { ApiRequest, ApiResponse } from './_shared.js';

export interface LocationEntry {
  id: string;
  type: string | null;
  title: string;
  summary: string | null;
  narrativeContent: string | null;
  url: string | null;
  tags?: string[] | null;
  associatedPlaceIds?: string[] | null;
  startDate?: string | null;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
}

export interface CompositeLocation {
  location_id: string;
  location_name: string | null;
  location_address: string | null;
  location_place_id: string | null;
  location_lat: number;
  location_lng: number;
  entries: LocationEntry[];
}

export const DEFINITIVE_MOCK_PAYLOAD: CompositeLocation[] = [
  {
    location_id: 'mock-anchor-inn',
    location_name: 'The Anchor Inn',
    location_address: '1 High Street, Cowes, Isle of Wight',
    location_place_id: 'mock-gpid-anchor',
    location_lat: 50.7573,
    location_lng: -1.2977,
    entries: [
      {
        id: 'mock-entry-anchor-inn',
        type: 'PUB',
        title: 'The Anchor Inn',
        summary: 'Historic waterfront pub pouring sovereign ales and maritime tales.',
        narrativeContent:
          'A guaranteed payload entry so the map always renders a beacon in Cowes regardless of upstream data.',
        url: '#',
        tags: ['pub', 'historic', 'harbour'],
        associatedPlaceIds: ['mock-gpid-anchor'],
      },
    ],
  },
  {
    location_id: 'mock-osborne-gardens',
    location_name: 'Osborne House Sunken Gardens',
    location_address: 'York Avenue, East Cowes, Isle of Wight',
    location_place_id: 'mock-gpid-osborne',
    location_lat: 50.7609,
    location_lng: -1.2642,
    entries: [
      {
        id: 'mock-entry-osborne-gardens',
        type: 'ATTRACTION',
        title: 'Osborne House Sunken Gardens',
        summary: 'Victoria and Albert’s private botanical retreat overlooking the Solent.',
        narrativeContent:
          'Ensures the payload carries at least one regal attraction for the Atlas to showcase.',
        url: '#',
        tags: ['heritage', 'gardens', 'family'],
        associatedPlaceIds: ['mock-gpid-osborne'],
      },
      {
        id: 'mock-entry-osborne-evening',
        type: 'EXPERIENCE',
        title: 'Sovereign Twilight Promenade',
        summary: 'Guided dusk walk through the terraces with lanterns and courtly stories.',
        narrativeContent:
          'A second entry on the same location to prove clustering and info-window lists remain functional.',
        url: '#',
        tags: ['experience', 'evening', 'storytelling'],
        associatedPlaceIds: ['mock-gpid-osborne'],
      },
    ],
  },
  {
    location_id: 'mock-ventnor-botanical',
    location_name: 'Ventnor Botanical Microclimate',
    location_address: 'Undercliff Drive, Ventnor, Isle of Wight',
    location_place_id: 'mock-gpid-ventnor',
    location_lat: 50.5893,
    location_lng: -1.2072,
    entries: [
      {
        id: 'mock-entry-ventnor-event',
        type: 'EVENT',
        title: 'Moonlit Orchid Soirée',
        summary: 'Seasonal gathering celebrating the island’s Mediterranean microclimate.',
        narrativeContent:
          'Completes the failover payload with a southern marker to confirm map coverage across the island.',
        url: '#',
        tags: ['event', 'garden', 'nightlife'],
        associatedPlaceIds: ['mock-gpid-ventnor'],
      },
    ],
  },
];

const ZERO_VECTOR_384 = new Array(384).fill(0);

const buildCompositeLocation = (
  metadata: Record<string, any>,
  entry: LocationEntry,
): CompositeLocation => ({
  location_id: metadata.location_place_id
    ? String(metadata.location_place_id)
    : `${metadata.location_lat}_${metadata.location_lng}`,
  location_name: metadata.location_name ? String(metadata.location_name) : null,
  location_address: metadata.location_address ? String(metadata.location_address) : null,
  location_place_id: metadata.location_place_id ? String(metadata.location_place_id) : null,
  location_lat: Number(metadata.location_lat),
  location_lng: Number(metadata.location_lng),
  entries: [entry],
});

let cachedDataset: CompositeLocation[] | null = null;

const normaliseType = (value: string | null) => {
  if (!value) {
    return null;
  }
  const upper = value.trim().toUpperCase();
  switch (upper) {
    case 'CULINARY':
      return 'RESTAURANT';
    case 'VENUE':
      return 'ATTRACTION';
    default:
      return upper;
  }
};

export const loadCompositeLocations = async (): Promise<CompositeLocation[]> => {
  if (cachedDataset) {
    return cachedDataset;
  }

  try {
    const datasetPath = path.join(process.cwd(), 'data', 'local_map_data.json');
    const buffer = await fs.readFile(datasetPath);
    // Remove BOM and any other non-JSON characters at the start
    let raw = buffer.toString('utf-8');
    // Remove UTF-8 BOM (EF BB BF)
    raw = raw.replace(/^\uFEFF/, '');
    // Remove any additional invalid characters at start
    raw = raw.replace(/^[^\{]+/, '');
    const parsed = JSON.parse(raw);
    const locations: CompositeLocation[] = Array.isArray(parsed?.locations) ? parsed.locations : [];

    cachedDataset = locations.map((location) => ({
      ...location,
      entries: (location.entries ?? []).map((entry) => ({
        ...entry,
        type: normaliseType(entry.type) ?? entry.type,
      })),
    }));

    // If the file loaded but contains no locations, use mock data
    if (cachedDataset.length === 0) {
      console.log('[MapLocations] Dataset is empty. Using definitive mock.');
      cachedDataset = DEFINITIVE_MOCK_PAYLOAD;
    }

    return cachedDataset;
  } catch (error) {
    console.error('[MapLocations] Failed to load dataset. Using definitive mock.', error);
    cachedDataset = DEFINITIVE_MOCK_PAYLOAD;
    return cachedDataset;
  }
};

export const handleMapLocationsRequest = async (req?: ApiRequest): Promise<ApiResponse> => {
  const method = req?.method ?? 'GET';
  if (method !== 'GET') {
    return { status: 405, body: { error: 'Method not allowed' } };
  }

  const locations = await loadCompositeLocations();
  return {
    status: 200,
    body: { locations },
  };
};

export default async function handler(req: any, res: any) {
  const response = await handleMapLocationsRequest({ method: req.method ?? 'GET' });
  res.status(response.status).json(response.body);
}
