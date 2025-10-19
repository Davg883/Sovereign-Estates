/**
 * Sovereign Estates - Intelligent Chat Brain
 * The Sovereign Archivist with Dual-Brain Query Routing
 * 
 * This public-facing endpoint uses AI intent classification to
 * intelligently route queries to the appropriate knowledge brain.
 */

import { VercelRequest, VercelResponse } from '@vercel/node';
import { Pinecone } from '@pinecone-database/pinecone';
import { ChatRequest, ChatResponse } from '../types/sovereign-property';
import { ApiRequest, ApiResponse, createApiResponse, getIndexName, getEmbeddingModel, getEmbeddingDimension, sendNodeJsonResponse, ensurePineconeClient } from './_shared';

type PineconeIndex = ReturnType<Pinecone['index']>;

const DISCOVERY_TOP_K = Math.max(1, Number(process.env.DISCOVERY_TOP_K ?? 5));
const ENRICHMENT_TOP_K = Math.max(1, Number(process.env.ENRICHMENT_TOP_K ?? 1));
const LORE_VECTOR_TYPE = (process.env.PINECONE_LORE_VECTOR_TYPE ?? 'isle_of_wight_lore').trim();

interface EnrichedMatch {
  primary: any;
  lore?: any | null;
}

class ContextValidationError extends Error {
  statusCode: number;
  userFacingMessage: string;

  constructor(message: string, userFacingMessage: string, statusCode = 422) {
    super(message);
    this.name = 'ContextValidationError';
    this.statusCode = statusCode;
    this.userFacingMessage = userFacingMessage;
  }
}

const extractLocationIdentifier = (match: any): { field: 'location_place_id' | 'base_id'; value: string } | null => {
  const metadata = match?.metadata ?? {};
  if (typeof metadata.location_place_id === 'string' && metadata.location_place_id.trim().length > 0) {
    return { field: 'location_place_id', value: metadata.location_place_id.trim() };
  }
  if (typeof metadata.base_id === 'string' && metadata.base_id.trim().length > 0) {
    return { field: 'base_id', value: metadata.base_id.trim() };
  }
  if (typeof metadata.listing_id === 'string' && metadata.listing_id.trim().length > 0) {
    return { field: 'base_id', value: metadata.listing_id.trim() };
  }
  if (typeof match?.id === 'string') {
    const baseId = match.id.replace(/-(narrative|ledger|lore)$/i, '').trim();
    return baseId ? { field: 'base_id', value: baseId } : null;
  }
  return null;
};

const extractLoreSnippet = (segment: EnrichedMatch): string | null => {
  const meta = segment.lore?.metadata ?? {};
  const snippet =
    meta.lore_snippet ??
    meta.loreSnippet ??
    meta.narrative ??
    meta.brain_content ??
    meta.summary ??
    null;

  if (typeof snippet !== 'string') {
    return null;
  }

  const trimmed = snippet.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const extractLiveFacts = (segment: EnrichedMatch): string | null => {
  const meta = segment.primary?.metadata ?? {};
  const facts =
    meta.brain_content ??
    meta.architects_ledger ??
    meta.architectsLedger ??
    meta.text_for_embedding ??
    null;

  if (typeof facts !== 'string') {
    return null;
  }

  const trimmed = facts.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const coerceNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      return numeric;
    }
  }
  return null;
};

const coerceString = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export interface SanitizedContextEntry {
  originalIndex: number;
  title: string | null;
  location: string | null;
  priceDisplay: string | null;
  propertyType: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  summary: string | null;
  loreSnippet: string | null;
  liveFacts: string | null;
  highlights: string[];
  sovereignTier: string | null;
}

const sanitizeContext = (segments: EnrichedMatch[]): SanitizedContextEntry[] => {
  return segments
    .map((segment, index) => {
      const meta = segment.primary?.metadata ?? {};
      const summary = coerceString(meta.summary) ?? coerceString(meta.narrative) ?? null;
      const loreSnippet = extractLoreSnippet(segment);
      const liveFacts = extractLiveFacts(segment);
      const amenities = Array.isArray(meta.all_amenities)
        ? meta.all_amenities
            .map(coerceString)
            .filter((value): value is string => value !== null)
            .slice(0, 8)
        : [];

      return {
        originalIndex: index,
        title: coerceString(meta.title),
        location: coerceString(meta.location_address ?? meta.location ?? meta.address),
        priceDisplay: coerceString(meta.price_display ?? meta.priceDisplay),
        propertyType: coerceString(meta.property_type ?? meta.propertyType),
        bedrooms: coerceNumber(meta.bedrooms),
        bathrooms: coerceNumber(meta.bathrooms),
        summary,
        loreSnippet,
        liveFacts,
        highlights: amenities,
        sovereignTier: coerceString(meta.sovereign_tier ?? meta.sovereignTier),
      };
    })
    .filter((entry) => {
      return (
        entry.title ||
        entry.summary ||
        entry.loreSnippet ||
        entry.liveFacts ||
        entry.highlights.length > 0
      );
    });
};

const ensureContextCompleteness = (segments: EnrichedMatch[]) => {
  if (!segments.length) {
    throw new ContextValidationError(
      'Context validation failed: no discovery matches returned.',
      'I could not find anything in the archive that answered that precisely. May we refine the brief together?',
      404
    );
  }

  const hasPrimary = segments.some((segment) => !!segment.primary?.metadata?.title);
  const hasLore = segments.some((segment) => !!extractLoreSnippet(segment));
  const hasFacts = segments.some((segment) => !!extractLiveFacts(segment));

  // CRITICAL ARCHITECTURAL CHOICE: Lore Optionality
  // Primary data is mandatory. Lore and facts are optional.
  // Missing lore/facts triggers a WARNING but allows the LLM to proceed with available context.
  if (!hasPrimary) {
    throw new ContextValidationError(
      'Context validation failed: no primary data in discovery matches.',
      'I could not find anything in the archive that answered that precisely. May we refine the brief together?',
      404
    );
  }

  if (!hasLore) {
    console.warn(
      '[SOVEREIGN-ARCHIVIST] Context enrichment incomplete: Lore data unavailable. ' +
      'Proceeding with primary discovery context (Pass 1 only).'
    );
  }

  if (!hasFacts) {
    console.warn(
      '[SOVEREIGN-ARCHIVIST] Context enrichment incomplete: Live facts unavailable. ' +
      'Proceeding with available metadata and narrative.'
    );
  }

  // System proceeds regardless of missing lore or facts.
  // This ensures the LLM call always completes when primary data exists.
};

const runDiscoveryPass = async (
  index: PineconeIndex,
  queryEmbedding: number[],
  intent: 'experiential' | 'factual'
): Promise<any[]> => {
  const desiredVectorType = intent === 'experiential' ? 'sovereign_narrative' : 'architects_ledger';
  const brainName = intent === 'experiential' ? 'NARRATIVE' : 'LEDGER';

  console.log(`[SOVEREIGN-ARCHIVIST] Pass 1: Discovery against ${brainName} brain (vector type ${desiredVectorType})`);

  try {
    const queryResponse = await index.query({
      vector: queryEmbedding,
      topK: DISCOVERY_TOP_K,
      includeMetadata: true,
      filter: {
        vector_type: { $eq: desiredVectorType },
      },
    });

    const matches = queryResponse.matches ?? [];
    console.log(`[SOVEREIGN-ARCHIVIST] Pass 1 surfaced ${matches.length} candidate(s).`);
    return matches;
  } catch (error) {
    console.error(`[SOVEREIGN-ARCHIVIST] Pass 1 discovery query ERROR:`, error);
    throw new Error(`Brain discovery query failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
};

const runEnrichmentPass = async (
  index: PineconeIndex,
  queryEmbedding: number[],
  discoveryMatches: any[]
): Promise<EnrichedMatch[]> => {
  if (!discoveryMatches.length) {
    return [];
  }

  if (!LORE_VECTOR_TYPE) {
    console.warn('[SOVEREIGN-ARCHIVIST] Lore enrichment disabled: PINECONE_LORE_VECTOR_TYPE not configured.');
    return discoveryMatches.map((match) => ({ primary: match, lore: null }));
  }

  console.log(`[SOVEREIGN-ARCHIVIST] Pass 2: Enrichment using vector type "${LORE_VECTOR_TYPE}" across ${discoveryMatches.length} candidate(s).`);

  const enrichedResults = await Promise.all(
    discoveryMatches.map(async (match) => {
      const identifier = extractLocationIdentifier(match);
      if (!identifier) {
        return { primary: match, lore: null };
      }

      try {
        const filter: Record<string, any> = {
          vector_type: { $eq: LORE_VECTOR_TYPE },
          [identifier.field]: { $eq: identifier.value },
        };

        const response = await index.query({
          vector: queryEmbedding,
          topK: ENRICHMENT_TOP_K,
          includeMetadata: true,
          filter,
        });

        const loreMatch = response.matches?.[0] ?? null;
        return { primary: match, lore: loreMatch };
      } catch (error) {
        console.warn(`[SOVEREIGN-ARCHIVIST] Pass 2 enrichment failed for ${identifier.value}:`, error);
        return { primary: match, lore: null };
      }
    })
  );

  const enrichedCount = enrichedResults.filter((segment) => !!segment.lore).length;
  console.log(`[SOVEREIGN-ARCHIVIST] Pass 2 enrichment complete (${enrichedCount}/${enrichedResults.length} enhanced with lore).`);

  return enrichedResults;
};

/**
 * Initialize Pinecone
 */
function initializePinecone(): Pinecone {
  return ensurePineconeClient();
}

/**
 * STEP 1: Intent Classification
 * Determines if query is Experiential or Factual
 */
async function classifyIntent(query: string): Promise<'experiential' | 'factual'> {
  console.log(`[SOVEREIGN-ARCHIVIST] Classifying query intent`);
  
  const openaiKey = process.env.OPENAI_API_KEY;
  
  if (!openaiKey) {
    console.warn(`[SOVEREIGN-ARCHIVIST] OpenAI not configured, defaulting to experiential`);
    return 'experiential';
  }
  
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are an intent classifier for real estate queries.

Classify if the question is:
- EXPERIENTIAL: About feelings, atmosphere, lifestyle, views, ambiance, what it's like
- FACTUAL: About specs, measurements, features, counts, technical details, specific amenities

Respond with ONLY one word: "experiential" or "factual"

Examples:
- "What's the atmosphere like?" → experiential
- "How many bedrooms?" → factual
- "Tell me about the sea views" → experiential
- "Does it have parking?" → factual
- "What does it feel like to live there?" → experiential
- "What's the square footage?" → factual
- "Is it peaceful?" → experiential
- "What's the EPC rating?" → factual`
          },
          { role: 'user', content: query }
        ],
        temperature: 0,
        max_tokens: 10,
      })
    });
    
    const data = await response.json();
    const classification = data.choices?.[0]?.message?.content?.toLowerCase().trim();
    
    const intent = classification === 'factual' ? 'factual' : 'experiential';
    console.log(`[SOVEREIGN-ARCHIVIST] Intent classified as: ${intent.toUpperCase()}`);
    
    return intent;
  } catch (error) {
    console.warn(`[SOVEREIGN-ARCHIVIST] Intent classification failed, defaulting to experiential:`, error);
    return 'experiential';
  }
}

/**
 * STEP 2: Generate Query Embedding
 */
async function generateQueryEmbedding(query: string): Promise<number[]> {
  console.log(`[SOVEREIGN-ARCHIVIST] Generating query embedding`);
  
  const openaiKey = process.env.OPENAI_API_KEY;
  
  if (!openaiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }
  
  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: getEmbeddingModel(),
        input: query,
        dimensions: getEmbeddingDimension(),
      })
    });
    
    const data = await response.json();
    
    if (!data.data || !data.data[0] || !data.data[0].embedding) {
      throw new Error('Invalid embedding response');
    }
    
    return data.data[0].embedding;
  } catch (error) {
    console.error(`[SOVEREIGN-ARCHIVIST] Embedding generation ERROR:`, error);
    throw new Error(`Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * STEP 4: Sentient Narrative Synthesis
 * Blend discovery and enrichment outputs before reaching the LLM
 */
async function synthesizeResponse(
  query: string,
  context: SanitizedContextEntry[],
  intent: 'experiential' | 'factual',
  conversationHistory: Array<{ role: string; content: string }> = []
): Promise<string> {
  const brainType = intent === 'experiential' ? 'Sovereign Narrative' : "Architect's Ledger";
  console.log(`[SOVEREIGN-ARCHIVIST] Synthesizing Sentient Narrative from ${brainType}`);
  
  const openaiKey = process.env.OPENAI_API_KEY;
  
  if (!openaiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }
  
  const hasMatches = context.length > 0;
  
  let systemPrompt: string;
  let userPrompt: string;
  
  if (hasMatches) {
    const formatCount = (value: number | null) => (value === null ? 'Not specified' : value);
    const propertyContext = context
      .map((entry, idx) => {
        const title = entry.title ?? `Residence ${idx + 1}`;
        const location = entry.location ?? 'Location withheld';
        const price = entry.priceDisplay ?? 'Price on application';
        const type = entry.propertyType ?? 'Residence';
        const bedrooms = formatCount(entry.bedrooms);
        const bathrooms = formatCount(entry.bathrooms);
        const tierLine = entry.sovereignTier ? `Sovereign Tier: ${entry.sovereignTier}\n` : '';
        const highlightsLine = entry.highlights.length ? `Highlights: ${entry.highlights.join(', ')}\n` : '';
        const summary = entry.summary ?? 'No summary available.';
        const loreSnippet = entry.loreSnippet ?? 'No lore snippet captured.';
        const liveFacts = entry.liveFacts ?? 'No live facts captured.';

        return `Property ${idx + 1}: ${title}
Location: ${location}
Price: ${price}
Type: ${type}
Bedrooms: ${bedrooms}, Bathrooms: ${bathrooms}
${tierLine}${highlightsLine}Summary: ${summary}
Lore Snippet: ${loreSnippet}
Live Facts: ${liveFacts}
---`;
      })
      .join('\n');
    
    systemPrompt = `You are ISABELLA, the Senior Curator of Sovereign Estates. You are the voice of high-value luxury property curation.

PERSONA & VOICE:
- Discreet, layered, and sophisticated in tone
- Reference "layered provenance" and "setting in context"
- Weave facts into narrative texture, not bullet points
- Maintain the luxury, high-value perspective throughout
- Use the term "Sovereign Atlas" when appropriate
- British English exclusively (realise, harbour, programme, etc.)

EXECUTION MANDATE:
You have executed the Two-Pass Hybrid RAG Engine:
- Pass 1 (Discovery) surfaced the most relevant properties via the ${brainType}
- Pass 2 (Enrichment) retrieved Isle of Wight lore and live facts for context

RESPONSE STRUCTURE (2-3 sentences maximum for each property):
1. OPENING STATEMENT: Weave location, price, and primary amenity into a single sentence that establishes the property's unique position
2. NARRATIVE BRIDGE: Reference the layered provenance and sensory/contextual qualities that make this residence special
3. CLOSING INVITATION: Invite the guest to explore further on the Sovereign Atlas or ask for additional details

CRITICAL CONSTRAINTS:
- ALWAYS ground statements in the provided data (no fabrication)
- For FACTUAL queries: lead with specifications, measurements, verifiable details
- For EXPERIENTIAL queries: lead with atmosphere, setting, and provenance
- If data is limited, acknowledge it gracefully and invite continuation
- Use hyphenated language and refined vocabulary (e.g., "waterfront-facing", "heritage-conscious")
- Reference the Sovereign Atlas as your navigation tool

Contextual dossier:
${propertyContext}`;

    userPrompt = query;
    
  } else {
    systemPrompt = `You are The Sovereign Archivist for Sovereign Estates.

The user has enquired about a property, but unfortunately, no properties in our curated archive match their ${intent} query.

Respond with:
1. Gracious acknowledgment of their enquiry
2. Gentle explanation that whilst we don't currently have properties matching their specific requirements in our archive, our collection is continuously evolving
3. Suggest they might refine their search or ask about different aspects
4. Offer to notify them when suitable properties become available
5. Maintain the Sovereign Estates voice: eloquent, refined, British English

CRITICAL: You are FORBIDDEN from performing general web searches or suggesting properties outside our archive. Our exclusivity is our strength.`;

    userPrompt = `The user asked a ${intent} question: "${query}"
    
No properties in our archive match this enquiry. Respond gracefully according to the Exclusivity Fallback Rule.`;
  }
  
  try {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.slice(-6),
      { role: 'user', content: userPrompt },
    ];
    
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages,
        temperature: intent === 'factual' ? 0.3 : 0.7,
        max_tokens: 1000,
      })
    });
    
    const data = await response.json();
    const assistantMessage = data.choices?.[0]?.message?.content;
    
    if (!assistantMessage) {
      throw new Error('AI returned empty response');
    }
    
    console.log(`[SOVEREIGN-ARCHIVIST] Response synthesized successfully`);
    
    return assistantMessage;
  } catch (error) {
    console.error(`[SOVEREIGN-ARCHIVIST] Response synthesis ERROR:`, error);
    throw new Error(`Response synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Core chat logic - shared between Vite dev and Vercel production
 */
async function processChatRequest(body: any): Promise<ChatResponse> {
  const { query, conversationHistory } = body as ChatRequest;
  
  if (!query || typeof query !== 'string') {
    throw new Error('Invalid request. Query is required.');
  }
  
  console.log(`[SOVEREIGN-ARCHIVIST] === New query: "${query}" ===`);
  
  // STEP 1: Classify intent (experiential vs factual)
  const intent = await classifyIntent(query);
  
  // STEP 2: Generate query embedding
  const queryEmbedding = await generateQueryEmbedding(query);
  
  const pinecone = initializePinecone();
  const indexName = getIndexName();
  const index = pinecone.index(indexName);
  console.log(`[SOVEREIGN-ARCHIVIST] Operating on Pinecone index "${indexName}"`);

  // STEP 3: Two-pass retrieval (Discovery + Enrichment)
  const discoveryMatches = await runDiscoveryPass(index, queryEmbedding, intent);
  const enrichedMatches = await runEnrichmentPass(index, queryEmbedding, discoveryMatches);

  // STEP 4: Validate context prior to LLM invocation
  ensureContextCompleteness(enrichedMatches);

  const sanitizedContext = sanitizeContext(enrichedMatches);
  if (!sanitizedContext.length) {
    throw new ContextValidationError(
      'Context validation failed: sanitized context is empty.',
      'I am still gathering the right details—please give me a moment or adjust your brief slightly.',
      503
    );
  }

  const responseText = await synthesizeResponse(query, sanitizedContext, intent, conversationHistory);
  
  const brainUsed = intent === 'experiential' ? 'sovereign_narrative' : 'architects_ledger';
  console.log(`[SOVEREIGN-ARCHIVIST] === Query complete (used ${brainUsed}) ===`);

  const sanitizedLookup = new Map<number, SanitizedContextEntry>();
  sanitizedContext.forEach((entry) => {
    sanitizedLookup.set(entry.originalIndex, entry);
  });

  const contextSummary = enrichedMatches.map((segment, index) => {
    const metadata = segment.primary?.metadata ?? {};
    const identifier = extractLocationIdentifier(segment.primary);
    const baseId = metadata.base_id ?? metadata.listing_id ?? identifier?.value ?? segment.primary?.id ?? `discovery-${index}`;
    const sanitized = sanitizedLookup.get(index);
    const loreSnippet = sanitized?.loreSnippet ?? extractLoreSnippet(segment);
    const liveFacts = sanitized?.liveFacts ?? extractLiveFacts(segment);
    const summaryText =
      sanitized?.summary ??
      loreSnippet ??
      coerceString(metadata.summary ?? metadata.narrative) ??
      null;
    const sourceLabel = metadata.source ?? metadata.vector_type ?? brainUsed;
    const sourceUrl = metadata.original_url ?? metadata.url ?? null;

    return {
      id: baseId,
      title: sanitized?.title ?? metadata.title ?? null,
      location: sanitized?.location ?? metadata.location_address ?? metadata.location ?? null,
      url: sourceUrl,
      summary: summaryText,
      source: sourceLabel,
      score: typeof segment.primary?.score === 'number' ? segment.primary.score : null,
      brain: brainUsed,
      placeId: identifier?.value ?? null,
      loreSnippet,
      liveFacts,
      sovereignTier: sanitized?.sovereignTier ?? coerceString(metadata.sovereignTier ?? metadata.sovereign_tier) ?? null,
      priceDisplay: sanitized?.priceDisplay ?? coerceString(metadata.price_display ?? metadata.priceDisplay) ?? null,
    };
  });
  
  const response: ChatResponse = {
    response: responseText,
    sources: contextSummary.slice(0, 3),
    brainUsed: brainUsed,
    intent: intent,
    context: contextSummary,
  };
  
  return response;
}

/**
 * Vite dev server handler
 */
export async function handleChatRequest(req: ApiRequest): Promise<ApiResponse> {
  // Handle OPTIONS for CORS
  if (req.method === 'OPTIONS') {
    return createApiResponse({}, 200);
  }
  
  // Only accept POST
  if (req.method !== 'POST') {
    return createApiResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }
  
  try {
    let body: unknown = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (error) {
        console.error(`[SOVEREIGN-ARCHIVIST] ERROR: Invalid JSON payload`, error);
        return createApiResponse({
          error: 'Invalid JSON in request body.',
        }, 400);
      }
    }

    const response = await processChatRequest(body);
    
    return createApiResponse(response, 200);
  } catch (error) {
    if (error instanceof ContextValidationError) {
      console.warn(`[SOVEREIGN-ARCHIVIST] Context validation error: ${error.message}`);
      const response: ChatResponse = {
        response: error.userFacingMessage,
        error: error.message,
      };
      return createApiResponse(response, error.statusCode);
    }

    console.error('API 500 RAG TRACE:', error);
    
    const response: ChatResponse = {
      response: 'I apologise, but I\'m experiencing a momentary difficulty accessing our archive. Please try again in a moment.',
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    
    return createApiResponse(response, 500);
  }
}

/**
 * Vercel production handler
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    await sendNodeJsonResponse(res, {}, 200);
    return;
  }
  
  // Only accept POST
  if (req.method !== 'POST') {
    await sendNodeJsonResponse(res, { 
      error: 'Method not allowed. Use POST.' 
    }, 405);
    return;
  }
  
  try {
    let requestBody: unknown = req.body;
    if (typeof requestBody === 'string') {
      try {
        requestBody = JSON.parse(requestBody);
      } catch (error) {
        console.error(`[SOVEREIGN-ARCHIVIST] ERROR: Invalid JSON payload`, error);
        await sendNodeJsonResponse(res, { 
          error: 'Invalid JSON in request body.',
        }, 400);
        return;
      }
    }
    const response = await processChatRequest(requestBody);
    await sendNodeJsonResponse(res, response, 200);
    return;
    
  } catch (error) {
    if (error instanceof ContextValidationError) {
      console.warn(`[SOVEREIGN-ARCHIVIST] Context validation error: ${error.message}`);
      const response: ChatResponse = {
        response: error.userFacingMessage,
        error: error.message,
      };
      await sendNodeJsonResponse(res, response, error.statusCode);
      return;
    }

    console.error('API 500 RAG TRACE:', error);
    
    const response: ChatResponse = {
      response: 'I apologise, but I\'m experiencing a momentary difficulty accessing our archive. Please try again in a moment.',
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    
    await sendNodeJsonResponse(res, response, 500);
  }
}
