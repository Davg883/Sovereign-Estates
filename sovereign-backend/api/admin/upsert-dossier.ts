/**
 * Sovereign Estates - Dual-Brain Database Layer
 * Creates TWO distinct vectors for each property
 * 
 * This implements our sophisticated multi-vector RAG architecture
 * with separate embeddings for emotional and factual queries.
 */

import { VercelRequest, VercelResponse } from '@vercel/node';
import { Pinecone } from '@pinecone-database/pinecone';
import { UpsertDossierRequest, UpsertDossierResponse, SovereignProperty } from '../../types/sovereign-property';
import { sendNodeJsonResponse, ensurePineconeClient } from '../_shared';

/**
 * Initialize Pinecone Client
 */
function initializePinecone(): Pinecone {
  return ensurePineconeClient();
}

/**
 * Generate Vector Embedding for Text
 * Used for both Narrative and Ledger brains
 */
async function generateEmbedding(text: string, brainType: string): Promise<number[]> {
  console.log(`[DUAL-BRAIN] Generating ${brainType} embedding (${text.length} chars)`);
  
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
        input: text.substring(0, 8000), // Limit to prevent token overflow
      })
    });
    
    const data = await response.json();
    
    if (!data.data || !data.data[0] || !data.data[0].embedding) {
      throw new Error('Invalid embedding response from OpenAI');
    }
    
    console.log(`[DUAL-BRAIN] ${brainType} embedding generated successfully`);
    
    return data.data[0].embedding;
  } catch (error) {
    console.error(`[DUAL-BRAIN] Embedding generation ERROR:`, error);
    throw new Error(`Embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Transform SovereignProperty to Pinecone Metadata Format
 * Creates comprehensive metadata for vector storage
 */
function transformToMetadata(dossier: SovereignProperty): Record<string, any> {
  return {
    // Core identification
    listing_id: dossier.listing_id,
    source: dossier.source,
    
    // Location (flattened for Pinecone)
    location: dossier.location.address,
    location_address: dossier.location.address,
    location_name: dossier.location.town,
    location_town: dossier.location.town,
    location_county: dossier.location.county,
    location_postcode: dossier.location.postcode || '',
    location_country: dossier.location.country,
    location_place_id: dossier.location.place_id,
    location_lat: dossier.location.latitude,
    location_lng: dossier.location.longitude,
    
    // Price details
    price_display: dossier.price_details.display,
    price_value: dossier.price_details.value,
    price_currency: dossier.price_details.currency,
    property_status: dossier.price_details.listing_type,
    
    // Property attributes
    property_type: dossier.property_attributes.type,
    bedrooms: dossier.property_attributes.bedrooms || 0,
    bathrooms: dossier.property_attributes.bathrooms || 0,
    square_footage: dossier.property_attributes.square_footage || 0,
    
    // Key features for filtering
    has_garage: dossier.property_attributes.features.hasGarage,
    has_parking: dossier.property_attributes.features.hasParking,
    parking_spaces: dossier.property_attributes.features.parkingSpaces || 0,
    has_garden: dossier.property_attributes.features.hasGarden,
    garden_type: dossier.property_attributes.features.gardenType || '',
    has_sea_view: dossier.property_attributes.features.hasSeaView,
    has_balcony: dossier.property_attributes.features.hasBalcony,
    has_conservatory: dossier.property_attributes.features.hasConservatory,
    furnished: dossier.property_attributes.features.furnished || '',
    pet_friendly: dossier.property_attributes.features.petFriendly,
    epc_rating: dossier.property_attributes.features.epcRating || '',
    council_tax_band: dossier.property_attributes.features.councilTaxBand || '',
    tenure_type: dossier.property_attributes.features.tenureType || '',
    year_built: dossier.property_attributes.features.yearBuilt || 0,
    
    // Complete amenities list
    all_amenities: dossier.property_attributes.allAmenities || [],
    
    // Media
    hero_image_url: dossier.media.hero_image_url,
    image_urls: dossier.media.image_urls,
    
    // Textual content - BOTH BRAINS
    architects_ledger: dossier.textual_content.architectsLedger, // Factual brain
    title: dossier.textual_content.sovereignTitle, // Narrative brain
    summary: dossier.textual_content.sovereignSummary, // Narrative brain
    narrative: dossier.textual_content.narrativeContent, // Narrative brain
    
    // Metadata
    is_sovereign_listing: dossier.metadata.isSovereignListing,
    sovereign_tier: dossier.metadata.sovereignTier,
    url: dossier.metadata.originalUrl,
    created_at: dossier.metadata.createdAt,
    updated_at: dossier.metadata.updatedAt,
    index_name: dossier.metadata.index_name,
  };
}

/**
 * Main Handler - The Dual-Brain Orchestrator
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
      success: false,
      error: 'Method not allowed. Use POST.' 
    }, 405);
    return;
  }
  
  // Security: Bearer token authentication
  const authHeader = req.headers.authorization;
  const expectedToken = process.env.BEARER_TOKEN;
  
  if (!expectedToken || authHeader !== `Bearer ${expectedToken}`) {
    await sendNodeJsonResponse(res, { 
      success: false,
      error: 'Unauthorized. Invalid or missing bearer token.' 
    }, 401);
    return;
  }
  
  // Master try-catch for robust error handling
  try {
    let requestBody: unknown = req.body;
    if (typeof requestBody === 'string') {
      try {
        requestBody = JSON.parse(requestBody);
      } catch (error) {
        console.error('[DUAL-BRAIN] ERROR: Invalid JSON payload', error);
        await sendNodeJsonResponse(res, {
          success: false,
          error: 'Invalid JSON in request body.',
        }, 400);
        return;
      }
    }

    const { index_name, dossier } = requestBody as UpsertDossierRequest;
    
    // Validate inputs
    if (!index_name || typeof index_name !== 'string') {
      await sendNodeJsonResponse(res, { 
        success: false,
        error: 'Invalid request. index_name is required.' 
      }, 400);
      return;
    }
    
    if (!dossier || typeof dossier !== 'object') {
      await sendNodeJsonResponse(res, { 
        success: false,
        error: 'Invalid request. dossier is required.' 
      }, 400);
      return;
    }
    
    console.log(`[DUAL-BRAIN] === Starting dual-vector upsert for ${dossier.listing_id} ===`);
    
    // Initialize Pinecone
    const pinecone = initializePinecone();
    const index = pinecone.index(index_name);
    
    // THE DUAL-BRAIN SYSTEM
    
    // BRAIN 1: SOVEREIGN NARRATIVE (Emotional/Experiential)
    // This brain responds to questions about feelings, atmosphere, lifestyle
    const narrativeText = `${dossier.textual_content.sovereignTitle}. ${dossier.textual_content.sovereignSummary}. ${dossier.textual_content.narrativeContent}`;
    const narrativeEmbedding = await generateEmbedding(narrativeText, 'NARRATIVE');
    
    // BRAIN 2: ARCHITECT'S LEDGER (Factual/Technical)
    // This brain responds to questions about specs, measurements, features
    const ledgerText = dossier.textual_content.architectsLedger;
    const ledgerEmbedding = await generateEmbedding(ledgerText, 'LEDGER');
    
    // Transform dossier to metadata
    const baseMetadata = transformToMetadata(dossier);
    
    // Create TWO distinct vectors for the same property
    const vectors = [
      {
        // Narrative Vector - for experiential queries
        id: `${dossier.listing_id}-narrative`,
        values: narrativeEmbedding,
        metadata: {
          ...baseMetadata,
          vector_type: 'sovereign_narrative', // CRITICAL: Used for filtering
          base_id: dossier.listing_id, // Links back to base property
          brain_content: narrativeText, // What this brain contains
        },
      },
      {
        // Ledger Vector - for factual queries
        id: `${dossier.listing_id}-ledger`,
        values: ledgerEmbedding,
        metadata: {
          ...baseMetadata,
          vector_type: 'architects_ledger', // CRITICAL: Used for filtering
          base_id: dossier.listing_id, // Links back to base property
          brain_content: ledgerText.substring(0, 2000), // Sample of what this brain contains
        },
      },
    ];
    
    // Upsert both vectors to Pinecone in a single call
    console.log(`[DUAL-BRAIN] Upserting dual-brain vectors to Pinecone index: ${index_name}`);
    console.log(`[DUAL-BRAIN] - NARRATIVE vector: ${dossier.listing_id}-narrative (${narrativeText.length} chars)`);
    console.log(`[DUAL-BRAIN] - LEDGER vector: ${dossier.listing_id}-ledger (${ledgerText.length} chars)`);
    
    await index.upsert(vectors);
    
    console.log(`[DUAL-BRAIN] === Dual-vector upsert complete ===`);
    
    const response: UpsertDossierResponse = {
      success: true,
      listing_id: dossier.listing_id,
      message: `Dual-brain vectors successfully stored in ${index_name}. Property now searchable via both emotional and factual queries.`,
    };
    
    await sendNodeJsonResponse(res, response, 200);
    return;
    
  } catch (error) {
    console.error(`[DUAL-BRAIN] CRITICAL ERROR:`, error);
    
    const response: UpsertDossierResponse = {
      success: false,
      listing_id: '',
      message: '',
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    
    await sendNodeJsonResponse(res, response, 500);
  }
}
