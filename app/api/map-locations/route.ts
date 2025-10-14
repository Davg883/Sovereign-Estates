import { NextResponse } from 'next/server';

type MockEntry = {
  id: string;
  type: string;
  title: string;
  summary: string;
  narrativeContent: string;
  url: string;
  tags: string[];
  associatedPlaceIds: string[];
};

type MockCompositeLocation = {
  location_id: string;
  location_name: string;
  location_address: string;
  location_place_id: string;
  location_lat: number;
  location_lng: number;
  entries: MockEntry[];
};

const mockLocationsPayload: MockCompositeLocation[] = [
  {
    location_id: 'final-trace-location-001',
    location_name: 'Final Trace A',
    location_address: '1 Sovereign Way, Newport, Isle of Wight',
    location_place_id: 'final-gpid-a',
    location_lat: 50.705,
    location_lng: -1.295,
    entries: [
      {
        id: 'final-trace-entry-001',
        type: 'Accommodation',
        title: 'Final Trace A',
        summary: 'Seafront retreat crafted for the Sovereign itinerary.',
        narrativeContent: 'A guaranteed mock payload entry ensuring the map renders at least one marker.',
        url: '#',
        tags: ['fix', 'final', 'accommodation'],
        associatedPlaceIds: ['final-gpid-a'],
      },
    ],
  },
  {
    location_id: 'final-trace-location-002',
    location_name: 'Final Trace B',
    location_address: '22 Crestline Terrace, Cowes, Isle of Wight',
    location_place_id: 'final-gpid-b',
    location_lat: 50.655,
    location_lng: -1.155,
    entries: [
      {
        id: 'final-trace-entry-002',
        type: 'Dining',
        title: 'Final Trace B',
        summary: 'Culinary atelier serving the Isle’s twilight tastings.',
        narrativeContent: 'Ensures the client receives multiple entries to validate marker clustering paths.',
        url: '#',
        tags: ['fix', 'final', 'dining'],
        associatedPlaceIds: ['final-gpid-b'],
      },
      {
        id: 'final-trace-entry-003',
        type: 'Experience',
        title: 'Sovereign Twilight Voyage',
        summary: 'Private sail tracing the royal regatta route.',
        narrativeContent: 'This secondary entry shares the same location to exercise grouped markers.',
        url: '#',
        tags: ['fix', 'final', 'experience'],
        associatedPlaceIds: ['final-gpid-b'],
      },
    ],
  },
  {
    location_id: 'final-trace-location-003',
    location_name: 'Final Trace C',
    location_address: 'Highfield Downs, Shorwell, Isle of Wight',
    location_place_id: 'final-gpid-c',
    location_lat: 50.685,
    location_lng: -1.225,
    entries: [
      {
        id: 'final-trace-entry-004',
        type: 'Event',
        title: 'Final Trace C',
        summary: 'Lantern-lit storytelling on the downs.',
        narrativeContent: 'Completes the payload with a third discrete marker for verification.',
        url: '#',
        tags: ['fix', 'final', 'event'],
        associatedPlaceIds: ['final-gpid-c'],
      },
    ],
  },
];

const DATA_PIPELINE_URL = process.env.MAP_LOCATIONS_SOURCE_URL ?? null;

const coerceCompositeLocations = (input: unknown): MockCompositeLocation[] | null => {
  if (!input) {
    return null;
  }
  if (Array.isArray(input)) {
    return input as MockCompositeLocation[];
  }
  if (typeof input === 'object' && Array.isArray((input as any).locations)) {
    return (input as any).locations as MockCompositeLocation[];
  }
  return null;
};

export async function GET() {
  console.log(`[API TRACE] /api/map-locations HIT. Returning ${mockLocationsPayload.length} records.`);

  let sourceLocations = mockLocationsPayload;

  if (DATA_PIPELINE_URL) {
    try {
      const response = await fetch(DATA_PIPELINE_URL, { cache: 'no-store' });
      const rawText = await response.text();
      try {
        const parsed = JSON.parse(rawText);
        const resolved = coerceCompositeLocations(parsed);
        if (resolved) {
          sourceLocations = resolved;
        } else {
          console.warn('[API TRACE] Remote payload shape unexpected; falling back to mock data.');
        }
      } catch (parseError) {
        console.error(`[FATAL JSON PARSE] Server returned invalid JSON. Snippet: ${rawText.substring(0, 200)}...`);
        throw new Error('Data pipeline corruption: Received unparsable response.');
      }
    } catch (error) {
      console.error('[API TRACE] Failed to fetch remote locations payload:', error);
    }
  }

  const sanitizedLocations = sourceLocations.map((location) => ({
    ...location,
    entries: location.entries.map((entry) => {
      const associatedPlaceIds: string[] = Array.isArray(entry.associatedPlaceIds)
        ? entry.associatedPlaceIds
        : [];

      return {
        ...entry,
        associatedPlaceIds,
      };
    }),
  }));

  return NextResponse.json(
    {
      locations: sanitizedLocations,
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=300, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
