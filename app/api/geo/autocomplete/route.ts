import { NextResponse } from 'next/server';
import { z } from 'zod';

import { checkRateLimit } from '@/lib/middleware/rate-limiter';
import { fetchAutocompleteSuggestions } from '@/services/placesService';

const autocompleteSchema = z.object({
  query: z.string().min(2),
  sessionId: z.string().optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const parsed = autocompleteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.format() }, { status: 400 });
  }

  const { query, sessionId } = parsed.data;

  const rateDecision = await checkRateLimit({
    identifier: sessionId ?? 'anonymous',
    limit: 10,
    windowMs: 60_000,
  });

  if (!rateDecision.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const suggestions = await fetchAutocompleteSuggestions(query);

  return NextResponse.json({ suggestions });
}
