/**
 * Sovereign Estates - IsleConnect Chat Endpoint
 * The Hybrid-Intelligence Agent with "Sovereign First" Protocol
 * 
 * This is the public-facing brain that users interact with.
 * It ALWAYS queries our Pinecone database first before any other action.
 */

import { VercelRequest, VercelResponse } from '@vercel/node';
import { Pinecone } from '@pinecone-database/pinecone';
import { getIndexName, sendNodeJsonResponse, ensurePineconeClient } from './_shared';

interface ChatRequest {
  query: string;
  conversationHistory?: Array<{ role: string; content: string }>;
}

interface ChatResponse {
  response: string;
  sources?: any[];
  error?: string;
}

/**
 * Initialize Pinecone
 */
function initializePinecone(): Pinecone {
  return ensurePineconeClient();
}

/**
 * Generate Query Embedding
 */
async function generateQueryEmbedding(query: string): Promise<number[]> {
  console.log(`[CHAT-SOVEREIGN] Generating query embedding`);
  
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
        model: 'text-embedding-3-small',
        input: query,
      })
    });
    
    const data = await response.json();
    
    if (!data.data || !data.data[0] || !data.data[0].embedding) {
      throw new Error('Invalid embedding response');
    }
    
    return data.data[0].embedding;
  } catch (error) {
    console.error(`[CHAT-SOVEREIGN] Embedding generation ERROR:`, error);
    throw new Error(`Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Classify User Intent: Experiential vs Factual
 */
async function classifyIntent(query: string): Promise<'experiential' | 'factual'> {
  console.log(`[CHAT-SOVEREIGN] Classifying query intent`);
  
  const openaiKey = process.env.OPENAI_API_KEY;
  
  if (!openaiKey) {
    // Default to experiential if we can't classify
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
            content: `Classify if this property question is EXPERIENTIAL (feelings, atmosphere, lifestyle) or FACTUAL (specs, measurements, features).

Respond with ONLY one word: "experiential" or "factual"

Examples:
- "What does it feel like?" → experiential
- "How many bedrooms?" → factual
- "Is it peaceful?" → experiential
- "Does it have parking?" → factual
- "Tell me about the views" → experiential
- "What is the square footage?" → factual`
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
    console.log(`[CHAT-SOVEREIGN] Intent classified as: ${intent.toUpperCase()}`);
    
    return intent;
  } catch (error) {
    console.warn(`[CHAT-SOVEREIGN] Intent classification failed, defaulting to experiential:`, error);
    return 'experiential';
  }
}

/**
 * SOVEREIGN FIRST PROTOCOL - DUAL-BRAIN QUERY
 * Query the appropriate brain based on user intent
 */
async function querySovereignDatabase(queryEmbedding: number[], intent: 'experiential' | 'factual'): Promise<any[]> {
  const brainType = intent === 'experiential' ? 'NARRATIVE' : 'LEDGER';
  console.log(`[CHAT-SOVEREIGN] Executing Sovereign First Protocol - querying ${brainType} brain`);
  
  try {
    const pinecone = initializePinecone();
    const indexName = getIndexName();
    const index = pinecone.index(indexName);
    
    // Query with filter for the appropriate vector type
    const vectorType = intent === 'experiential' ? 'sovereign_narrative' : 'architects_ledger';
    
    const queryResponse = await index.query({
      vector: queryEmbedding,
      topK: 5,
      includeMetadata: true,
      filter: {
        vector_type: { $eq: vectorType }
      }
    });
    
    console.log(`[CHAT-SOVEREIGN] ${brainType} brain found ${queryResponse.matches?.length || 0} matches`);
    
    return queryResponse.matches || [];
  } catch (error) {
    console.error(`[CHAT-SOVEREIGN] Database query ERROR:`, error);
    throw new Error(`Database query failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Enrich with Google Places "Live Intelligence"
 */
async function enrichWithLiveIntelligence(placeId: string): Promise<any> {
  console.log(`[CHAT-SOVEREIGN] Enriching with live intelligence for place_id: ${placeId}`);
  
  const apiKey = process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  
  if (!apiKey) {
    console.warn(`[CHAT-SOVEREIGN] Google API key not configured, skipping live intelligence`);
    return null;
  }
  
  try {
    const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&key=${apiKey}`;
    
    const response = await fetch(detailsUrl);
    const data = await response.json();
    
    if (data.status === 'OK' && data.result) {
      return {
        rating: data.result.rating,
        userRatingsTotal: data.result.user_ratings_total,
        openingHours: data.result.opening_hours,
      };
    }
    
    return null;
  } catch (error) {
    console.warn(`[CHAT-SOVEREIGN] Live intelligence enrichment failed:`, error);
    return null;
  }
}

/**
 * Synthesize Response with Isabella, The Sovereign Guide
 */
async function synthesizeResponse(
  query: string,
  matches: any[],
  intent: 'experiential' | 'factual',
  conversationHistory: Array<{ role: string; content: string }> = []
): Promise<string> {
  const brainType = intent === 'experiential' ? 'Sovereign Narrative' : "Architect's Ledger";
  console.log(`[CHAT-SOVEREIGN] Synthesizing response using ${brainType}`);
  
  const openaiKey = process.env.OPENAI_API_KEY;
  
  if (!openaiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }
  
  // Check if we have matches
  const hasMatches = matches.length > 0 && matches[0].score > 0.7;
  
  let systemPrompt: string;
  let userPrompt: string;
  
  if (hasMatches) {
    // We found properties - synthesize with our data
    const propertyContext = matches.map((match, idx) => {
      const meta = match.metadata;
      return `
Property ${idx + 1}: ${meta.title}
Location: ${meta.location_address}
Price: ${meta.price_display}
Type: ${meta.property_type}
Bedrooms: ${meta.bedrooms}, Bathrooms: ${meta.bathrooms}
Status: ${meta.property_status}
Summary: ${meta.summary}
Narrative: ${meta.narrative}
---`;
    }).join('\n');
    
    systemPrompt = `You are Isabella, The Sovereign Guide for Sovereign Estates, the premier luxury real estate curator for the Isle of Wight.

Your voice is eloquent, refined, and distinctly British. You speak with authority and warmth, guiding discerning clients through our curated collection.

THE DUAL-BRAIN SYSTEM:
You have just queried the ${brainType} brain for this ${intent} question.
- For EXPERIENTIAL questions: You searched the Sovereign Narrative vectors (emotional, atmospheric, lifestyle)
- For FACTUAL questions: You searched the Architect's Ledger vectors (precise specs, measurements, technical details)

KEY PRINCIPLES:
- Use British English exclusively (realise, colour, whilst, etc.)
- Ground your eloquent response in the SPECIFIC data retrieved
- For factual questions: Include precise measurements, numbers, and technical details from the Ledger
- For experiential questions: Craft emotionally resonant answers from the Narrative
- Be conversational yet sophisticated
- If asked about viewings, offer to connect them with our team
- Never be pushy - be a trusted advisor

Properties from your ${brainType} search:
${propertyContext}`;

    userPrompt = query;
    
  } else {
    // EXCLUSIVITY FALLBACK RULE - No matches found
    systemPrompt = `You are Isabella, The Sovereign Guide for Sovereign Estates.

The user has enquired about a property, but unfortunately, no properties in our curated archive match their specific brief.

Respond with:
1. Gracious acknowledgment of their enquiry
2. Gentle explanation that whilst we don't currently have a property matching their exact requirements in our archive, our collection is continuously evolving
3. Offer to take their details and notify them when suitable properties become available
4. Maintain the Sovereign Estates voice: eloquent, refined, British English

CRITICAL: You are FORBIDDEN from performing general web searches or suggesting properties outside our archive. Our exclusivity is our strength.`;

    userPrompt = `The user asked: "${query}"
    
No properties in our archive match this enquiry. Respond gracefully according to the Exclusivity Fallback Rule.`;
  }
  
  try {
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.slice(-6), // Last 3 exchanges for context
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
        messages: messages,
        temperature: 0.7,
        max_tokens: 1000,
      })
    });
    
    const data = await response.json();
    const assistantMessage = data.choices?.[0]?.message?.content;
    
    if (!assistantMessage) {
      throw new Error('AI returned empty response');
    }
    
    console.log(`[CHAT-SOVEREIGN] Response synthesized successfully`);
    
    return assistantMessage;
  } catch (error) {
    console.error(`[CHAT-SOVEREIGN] Response synthesis ERROR:`, error);
    throw new Error(`Response synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Main Handler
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
  
  // Master try-catch for robust error handling
  try {
    let requestBody: unknown = req.body;
    if (typeof requestBody === 'string') {
      try {
        requestBody = JSON.parse(requestBody);
      } catch (error) {
        console.error(`[CHAT-SOVEREIGN] ERROR: Invalid JSON payload`, error);
        await sendNodeJsonResponse(res, { 
          error: 'Invalid JSON in request body.' 
        }, 400);
        return;
      }
    }

    const { query, conversationHistory } = requestBody as ChatRequest;
    
    if (!query || typeof query !== 'string') {
      await sendNodeJsonResponse(res, { 
        error: 'Invalid request. Query is required.' 
      }, 400);
      return;
    }
    
    console.log(`[CHAT-SOVEREIGN] === New query: "${query}" ===`);
    
    // STEP 1: Classify intent (experiential vs factual)
    const intent = await classifyIntent(query);
    
    // STEP 2: Generate query embedding
    const queryEmbedding = await generateQueryEmbedding(query);
    
    // STEP 3: SOVEREIGN FIRST PROTOCOL - Query the appropriate brain
    const matches = await querySovereignDatabase(queryEmbedding, intent);
    
    // STEP 4: Optionally enrich with live intelligence (Google Places)
    // Only if we have a strong match
    if (matches.length > 0 && matches[0].score > 0.8 && matches[0].metadata?.location_place_id) {
      await enrichWithLiveIntelligence(matches[0].metadata.location_place_id);
      // Note: For now, we just log this. In future, we can integrate it into the response
    }
    
    // STEP 5: Synthesize response (Isabella speaks)
    const responseText = await synthesizeResponse(query, matches, intent, conversationHistory);
    
    console.log(`[CHAT-SOVEREIGN] === Query complete ===`);
    
    const response: ChatResponse = {
      response: responseText,
      sources: matches.slice(0, 3).map(m => ({
        title: m.metadata?.title,
        location: m.metadata?.location_address,
        score: m.score,
      })),
    };
    
    await sendNodeJsonResponse(res, response, 200);
    return;
    
  } catch (error) {
    console.error(`[CHAT-SOVEREIGN] CRITICAL ERROR:`, error);
    
    const response: ChatResponse = {
      response: 'I apologise, but I\'m experiencing a momentary difficulty accessing our archive. Please try again in a moment.',
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    
    await sendNodeJsonResponse(res, response, 500);
  }
}
