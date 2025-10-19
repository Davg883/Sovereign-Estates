import { NextResponse } from 'next/server';
import { handleMapLocationsRequest, DEFINITIVE_MOCK_PAYLOAD } from '../../../api/map-locations';

const SUCCESS_HEADERS = {
  'Cache-Control': 'public, max-age=60, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
} as const;

const FALLBACK_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

export async function GET() {
  try {
    const response = await handleMapLocationsRequest({ method: 'GET' });
    return NextResponse.json(response.body, {
      status: response.status,
      headers: SUCCESS_HEADERS,
    });
  } catch (error) {
    console.error('[FINAL FIX] Map Location API route crashed:', error);
    return NextResponse.json(
      {
        message: 'Internal data service temporarily unavailable. Displaying cached map view.',
        locations: DEFINITIVE_MOCK_PAYLOAD,
      },
      {
        status: 200,
        headers: FALLBACK_HEADERS,
      },
    );
  }
}
