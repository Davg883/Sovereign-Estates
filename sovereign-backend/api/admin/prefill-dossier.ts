/**
 * Sovereign Estates - Digital Inquest Engine
 * Total Knowledge Absorption with Architect's Ledger
 * 
 * This is our most critical proprietary tool. It performs a complete
 * "Digital Inquest" on property URLs, extracting EVERYTHING.
 */

import { VercelRequest, VercelResponse } from '@vercel/node';
import { PrefillDossierRequest, PrefillDossierResponse, SovereignProperty } from '../../types/sovereign-property';
import { getIndexName, sendNodeJsonResponse } from '../_shared';

const resolveDefaultIndexName = () => getIndexName();

/**
 * STEP 1: Full-Text Ingestion & Complete Visual Asset Capture
 * Extracts ALL text and images from the target URL
 */
async function performDigitalScraping(url: string): Promise<{
  architectsLedger: string;
  imageUrls: string[];
  rawHtml: string;
}> {
  console.log(`[DIGITAL-INQUEST] Step 1: Total knowledge absorption from ${url}`);
  
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-GB,en;q=0.9',
        'Cache-Control': 'no-cache',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: Failed to fetch URL`);
    }

    const html = await response.text();
    
    // Extract ALL property images (intelligent filtering)
    const imageUrls = new Set<string>();
    
    // Enhanced Rightmove extraction
    if (url.includes('rightmove.co.uk')) {
      // Main gallery images
      const galleryMatches = html.matchAll(/data-galleryimage="([^"]+)"/gi);
      for (const match of galleryMatches) {
        const src = match[1];
        if (src) {
          const cleanUrl = src.replace(/_max_\d+x\d+/, '_max_2000x2000').split('?')[0];
          imageUrls.add(cleanUrl);
        }
      }
      
      // Standard img tags
      const imgMatches = html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi);
      for (const match of imgMatches) {
        const src = match[1];
        if (src && (src.includes('media.rightmove.co.uk') || src.includes('st.rmcdn.co.uk'))) {
          const cleanUrl = src.replace(/_max_\d+x\d+/, '_max_2000x2000').split('?')[0];
          imageUrls.add(cleanUrl);
        }
      }
      
      // Data-src attributes
      const dataSrcMatches = html.matchAll(/data-src=["']([^"']+)["']/gi);
      for (const match of dataSrcMatches) {
        const src = match[1];
        if (src && (src.includes('media.rightmove.co.uk') || src.includes('st.rmcdn.co.uk'))) {
          const cleanUrl = src.replace(/_max_\d+x\d+/, '_max_2000x2000').split('?')[0];
          imageUrls.add(cleanUrl);
        }
      }
    } else {
      // Generic estate agent extraction (intelligent filtering)
      const imgMatches = html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi);
      for (const match of imgMatches) {
        let src = match[1];
        
        // Intelligent filtering: exclude logos, icons, people
        const excludePatterns = [
          'logo', 'icon', 'favicon', 'avatar', 'profile',
          'agent', 'staff', 'team', 'person', 'headshot',
          'facebook', 'twitter', 'instagram', 'social',
          'button', 'arrow', 'banner'
        ];
        
        const shouldExclude = excludePatterns.some(pattern => 
          src.toLowerCase().includes(pattern)
        );
        
        if (!shouldExclude && src) {
          // Convert relative URLs to absolute
          if (src.startsWith('/')) {
            const urlObj = new URL(url);
            src = `${urlObj.protocol}//${urlObj.host}${src}`;
          } else if (!src.startsWith('http')) {
            const urlObj = new URL(url);
            src = `${urlObj.protocol}//${urlObj.host}/${src}`;
          }
          imageUrls.add(src);
        }
      }
    }
    
    // Extract COMPLETE text content - The Architect's Ledger
    const architectsLedger = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/h[1-6]>/gi, '\n\n')
      .replace(/<li>/gi, '\n• ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&pound;/g, '£')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();

    console.log(`[DIGITAL-INQUEST] Step 1: Absorbed ${architectsLedger.length} chars, ${Array.from(imageUrls).length} images`);
    
    return {
      architectsLedger,
      imageUrls: Array.from(imageUrls),
      rawHtml: html
    };
  } catch (error) {
    console.error(`[DIGITAL-INQUEST] Step 1 ERROR:`, error);
    throw new Error(`Digital scraping failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * STEP 2: Meticulous Structured Data Extraction
 * AI performs total knowledge extraction from the Architect's Ledger
 */
async function extractStructuredData(architectsLedger: string, url: string): Promise<any> {
  console.log(`[DIGITAL-INQUEST] Step 2: Meticulous structured data extraction`);
  
  const openaiKey = process.env.OPENAI_API_KEY;
  
  if (!openaiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }
  
  try {
    const systemPrompt = `You are The Sovereign Archivist performing a Digital Inquest. Your mandate: TOTAL KNOWLEDGE ABSORPTION.

Extract EVERYTHING from this property listing and return structured JSON.

EXTRACTION REQUIREMENTS:
1. COMPLETE ADDRESS: Extract the full, exact address as written
2. PRICE: Both display string (e.g., "£2,750,000") AND numeric value
3. LISTING TYPE: Determine if "For Sale", "For Rent", "To Let", or "Available"
4. PROPERTY SPECS: Bedrooms, bathrooms, square footage, property type
5. ALL AMENITIES: Create a complete array of EVERY feature mentioned
6. FEATURE FLAGS: Analyze text to determine boolean values for all features
7. TENURE & DETAILS: Extract tenure type, year built, EPC rating, council tax band

Return this EXACT JSON structure:
{
  "rawAddress": "Complete address exactly as found",
  "town": "Town name",
  "county": "County (usually Isle of Wight)",
  "postcode": "Postcode if found",
  "priceDisplay": "£X,XXX,XXX or £X,XXX pcm",
  "priceValue": numeric_value,
  "listingType": "For Sale" | "For Rent" | "To Let" | "Available",
  "propertyType": "House" | "Apartment" | "Bungalow" | etc,
  "bedrooms": number | null,
  "bathrooms": number | null,
  "squareFootage": number | null,
  "tenure": "Freehold" | "Leasehold" | null,
  "yearBuilt": number | null,
  "epcRating": "A-G" | null,
  "councilTaxBand": "A-H" | null,
  "allAmenities": ["Every", "Single", "Feature", "Listed", "Including", "Parking", "Garden", "etc"],
  "features": {
    "hasGarage": boolean,
    "hasParking": boolean,
    "parkingSpaces": number | null,
    "hasGarden": boolean,
    "gardenType": "Private" | "Shared" | "Front & Rear" | null,
    "hasSeaView": boolean,
    "hasBalcony": boolean,
    "hasConservatory": boolean,
    "furnished": "Furnished" | "Unfurnished" | "Part Furnished" | null,
    "petFriendly": boolean,
    "hasFireplace": boolean,
    "hasOffice": boolean,
    "hasUtilityRoom": boolean,
    "hasEnSuite": boolean,
    "hasCentralHeating": boolean,
    "heatingType": "Gas" | "Electric" | "Oil" | null,
    "doubleGlazing": boolean,
    "newBuild": boolean,
    "chainFree": boolean,
    "wheelchairAccessible": boolean
  }
}

Be METICULOUS. Extract EVERYTHING. Return ONLY valid JSON.`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `URL: ${url}\n\nPROPERTY LISTING TEXT:\n${architectsLedger.substring(0, 25000)}` }
        ],
        temperature: 0.1, // Low temperature for factual extraction
        max_tokens: 4000,
        response_format: { type: 'json_object' }
      })
    });
    
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('AI returned empty response');
    }
    
    const extracted = JSON.parse(content);
    
    console.log(`[DIGITAL-INQUEST] Step 2: Extracted ${extracted.allAmenities?.length || 0} amenities`);
    
    return extracted;
  } catch (error) {
    console.error(`[DIGITAL-INQUEST] Step 2 ERROR:`, error);
    throw new Error(`Structured extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * STEP 3: Google Places Enrichment (CRITICAL)
 * Obtains official place_id, latitude, and longitude
 */
async function enrichWithGooglePlaces(address: string): Promise<{
  place_id: string;
  lat: number;
  lng: number;
  formatted_address: string;
}> {
  console.log(`[DIGITAL-INQUEST] Step 3: Google Places enrichment for "${address}"`);
  
  const apiKey = process.env.GOOGLE_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  
  if (!apiKey) {
    throw new Error('Google API key not configured');
  }
  
  try {
    // Ensure address includes Isle of Wight for better results
    let searchQuery = address;
    if (!searchQuery.toLowerCase().includes('isle of wight') && !searchQuery.toLowerCase().includes('uk')) {
      searchQuery = `${searchQuery}, Isle of Wight, UK`;
    }
    
    const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(searchQuery)}&key=${apiKey}`;
    
    const response = await fetch(searchUrl);
    const data = await response.json();
    
    if (data.status !== 'OK' || !data.results || data.results.length === 0) {
      // Try fallback with simplified query
      const fallbackQuery = address.split(',')[0].trim() + ', Isle of Wight, UK';
      const fallbackUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(fallbackQuery)}&key=${apiKey}`;
      
      const fallbackResponse = await fetch(fallbackUrl);
      const fallbackData = await fallbackResponse.json();
      
      if (fallbackData.status !== 'OK' || !fallbackData.results || fallbackData.results.length === 0) {
        throw new Error(`Google Places returned no results for "${address}"`);
      }
      
      const place = fallbackData.results[0];
      return {
        place_id: place.place_id,
        lat: place.geometry.location.lat,
        lng: place.geometry.location.lng,
        formatted_address: place.formatted_address
      };
    }
    
    const place = data.results[0];
    
    console.log(`[DIGITAL-INQUEST] Step 3: Found place_id ${place.place_id}`);
    
    return {
      place_id: place.place_id,
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
      formatted_address: place.formatted_address
    };
  } catch (error) {
    console.error(`[DIGITAL-INQUEST] Step 3 ERROR:`, error);
    throw new Error(`Google Places enrichment failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * STEP 4: Sovereign Narrative Transformation
 * Creates elegant British English narratives
 */
async function generateSovereignNarrative(
  architectsLedger: string,
  structuredData: any,
  url: string
): Promise<{
  sovereignTitle: string;
  sovereignSummary: string;
  narrativeContent: string;
}> {
  console.log(`[DIGITAL-INQUEST] Step 4: Sovereign narrative transformation`);
  
  const openaiKey = process.env.OPENAI_API_KEY;
  
  if (!openaiKey) {
    throw new Error('OPENAI_API_KEY not configured');
  }
  
  try {
    const systemPrompt = `You are The Sovereign Archivist, transforming property data into elegant British English narratives.

Create refined, eloquent content for Sovereign Estates' discerning clientele.

REQUIREMENTS:
1. sovereignTitle: An elegant, memorable title (e.g., "Coastal Sanctuary with Panoramic Views")
2. sovereignSummary: 1-2 refined sentences capturing the essence
3. narrativeContent: 2-3 eloquent paragraphs painting a lifestyle picture

STYLE GUIDE:
- Use British English exclusively (realise, colour, harbour, etc.)
- Be sophisticated yet warm
- Focus on lifestyle and emotional appeal
- Paint a picture of the life one could lead
- Avoid estate agent clichés

Return ONLY this JSON:
{
  "sovereignTitle": "Elegant title here",
  "sovereignSummary": "1-2 refined sentences",
  "narrativeContent": "2-3 eloquent paragraphs"
}`;

    const userPrompt = `Transform this property into our Sovereign narrative:

Location: ${structuredData.rawAddress}
Type: ${structuredData.propertyType}
Price: ${structuredData.priceDisplay}
Bedrooms: ${structuredData.bedrooms}
Key Features: ${structuredData.allAmenities?.slice(0, 10).join(', ')}

Original Description (excerpt):
${architectsLedger.substring(0, 2000)}`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7, // Higher temperature for creativity
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      })
    });
    
    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('AI returned empty response');
    }
    
    const narrative = JSON.parse(content);
    
    console.log(`[DIGITAL-INQUEST] Step 4: Narrative transformation complete`);
    
    return narrative;
  } catch (error) {
    console.error(`[DIGITAL-INQUEST] Step 4 ERROR:`, error);
    throw new Error(`Narrative generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * STEP 5: Final Assembly
 * Assembles all data into a perfect SovereignProperty dossier
 */
function assembleDossier(
  url: string,
  scrapedData: any,
  structuredData: any,
  placesData: any,
  narrativeData: any
): SovereignProperty {
  console.log(`[DIGITAL-INQUEST] Step 5: Final dossier assembly`);
  
  const timestamp = new Date().toISOString();
  const listingId = (narrativeData.sovereignTitle || 'property')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  
  const dossier: SovereignProperty = {
    listing_id: listingId,
    source: `admin/${url.includes('rightmove') ? 'rightmove' : url.includes('spencewillard') ? 'spencewillard' : 'web'}`,
    
    location: {
      address: placesData.formatted_address,
      town: structuredData.town || 'Isle of Wight',
      county: structuredData.county || 'Isle of Wight',
      postcode: structuredData.postcode || undefined,
      country: 'United Kingdom',
      place_id: placesData.place_id,
      latitude: placesData.lat,
      longitude: placesData.lng,
    },
    
    price_details: {
      display: structuredData.priceDisplay || 'Price on application',
      value: structuredData.priceValue || 0,
      currency: 'GBP',
      listing_type: structuredData.listingType || 'Available',
    },
    
    property_attributes: {
      type: structuredData.propertyType || 'Residential Property',
      bedrooms: structuredData.bedrooms,
      bathrooms: structuredData.bathrooms,
      square_footage: structuredData.squareFootage,
      features: {
        hasGarage: structuredData.features?.hasGarage || false,
        hasParking: structuredData.features?.hasParking || false,
        parkingSpaces: structuredData.features?.parkingSpaces,
        hasGarden: structuredData.features?.hasGarden || false,
        gardenType: structuredData.features?.gardenType,
        hasSeaView: structuredData.features?.hasSeaView || false,
        hasBalcony: structuredData.features?.hasBalcony || false,
        hasConservatory: structuredData.features?.hasConservatory || false,
        furnished: structuredData.features?.furnished,
        petFriendly: structuredData.features?.petFriendly || false,
        epcRating: structuredData.epcRating,
        councilTaxBand: structuredData.councilTaxBand,
        tenureType: structuredData.tenure,
        yearBuilt: structuredData.yearBuilt,
        hasFireplace: structuredData.features?.hasFireplace || false,
        hasOffice: structuredData.features?.hasOffice || false,
        hasUtilityRoom: structuredData.features?.hasUtilityRoom || false,
        hasEnSuite: structuredData.features?.hasEnSuite || false,
        hasCentralHeating: structuredData.features?.hasCentralHeating || false,
        heatingType: structuredData.features?.heatingType,
        doubleGlazing: structuredData.features?.doubleGlazing || false,
        newBuild: structuredData.features?.newBuild || false,
        chainFree: structuredData.features?.chainFree || false,
        wheelchairAccessible: structuredData.features?.wheelchairAccessible || false,
      },
      allAmenities: structuredData.allAmenities || [],
    },
    
    media: {
      hero_image_url: scrapedData.imageUrls[0] || '',
      image_urls: scrapedData.imageUrls,
    },
    
    textual_content: {
      // THE ARCHITECT'S LEDGER - Complete ground truth
      architectsLedger: scrapedData.architectsLedger,
      
      // SOVEREIGN NARRATIVE - Emotional brain
      sovereignTitle: narrativeData.sovereignTitle,
      sovereignSummary: narrativeData.sovereignSummary,
      narrativeContent: narrativeData.narrativeContent,
      
      // CRITICAL: For embedding - MUST include comprehensive data for vector search
      // Combines narrative (emotional) with structured specs (factual)
      text_for_embedding: `${narrativeData.sovereignTitle}

${narrativeData.sovereignSummary}

${narrativeData.narrativeContent}

PROPERTY SPECIFICATIONS:
Location: ${structuredData.rawAddress}
Price: ${structuredData.priceDisplay}
Type: ${structuredData.propertyType}
Bedrooms: ${structuredData.bedrooms || 'Not specified'}
Bathrooms: ${structuredData.bathrooms || 'Not specified'}
${structuredData.squareFootage ? `Square Footage: ${structuredData.squareFootage} sq ft` : ''}
${structuredData.tenure ? `Tenure: ${structuredData.tenure}` : ''}
${structuredData.yearBuilt ? `Year Built: ${structuredData.yearBuilt}` : ''}
${structuredData.epcRating ? `EPC Rating: ${structuredData.epcRating}` : ''}
${structuredData.councilTaxBand ? `Council Tax Band: ${structuredData.councilTaxBand}` : ''}

FEATURES & AMENITIES:
${structuredData.allAmenities?.join('\n• ') || 'Standard features'}

${structuredData.features?.heatingType ? `Heating: ${structuredData.features.heatingType}` : ''}
${structuredData.features?.gardenType ? `Garden: ${structuredData.features.gardenType}` : ''}
${structuredData.features?.furnished ? `Furnished: ${structuredData.features.furnished}` : ''}
${structuredData.features?.parkingSpaces ? `Parking Spaces: ${structuredData.features.parkingSpaces}` : ''}`,
    },
    
    metadata: {
      isSovereignListing: false,
      sovereignTier: 'standard',
      originalUrl: url,
      createdAt: timestamp,
      updatedAt: timestamp,
      index_name: resolveDefaultIndexName(),
    },
  };
  
  console.log(`[DIGITAL-INQUEST] Step 5: Dossier assembled - ID: ${listingId}`);
  
  return dossier;
}

/**
 * Main Handler - The Digital Inquest Orchestrator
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
        console.error('[DIGITAL-INQUEST] ERROR: Invalid JSON payload', error);
        await sendNodeJsonResponse(res, { 
          success: false,
          error: 'Invalid JSON in request body.' 
        }, 400);
        return;
      }
    }

    const { url } = requestBody as PrefillDossierRequest;
    
    if (!url || typeof url !== 'string') {
      await sendNodeJsonResponse(res, { 
        success: false,
        error: 'Invalid request. URL is required.' 
      }, 400);
      return;
    }
    
    // Validate URL format
    try {
      new URL(url);
    } catch {
      await sendNodeJsonResponse(res, { 
        success: false,
        error: 'Invalid URL format.' 
      }, 400);
      return;
    }
    
    console.log(`[DIGITAL-INQUEST] === Starting Digital Inquest for ${url} ===`);
    
    // STEP 1: Full-Text Ingestion & Visual Asset Capture
    const scrapedData = await performDigitalScraping(url);
    
    // STEP 2: Meticulous Structured Data Extraction
    const structuredData = await extractStructuredData(scrapedData.architectsLedger, url);
    
    // STEP 3: Google Places Enrichment (CRITICAL)
    const placesData = await enrichWithGooglePlaces(structuredData.rawAddress);
    
    // STEP 4: Sovereign Narrative Transformation
    const narrativeData = await generateSovereignNarrative(
      scrapedData.architectsLedger,
      structuredData,
      url
    );
    
    // STEP 5: Final Assembly
    const dossier = assembleDossier(url, scrapedData, structuredData, placesData, narrativeData);
    
    console.log(`[DIGITAL-INQUEST] === Digital Inquest complete ===`);
    
    const response: PrefillDossierResponse = {
      success: true,
      dossier,
      message: 'Digital Inquest complete. Dossier assembled successfully.',
    };
    
    await sendNodeJsonResponse(res, response, 200);
    return;
    
  } catch (error) {
    console.error(`[DIGITAL-INQUEST] CRITICAL ERROR:`, error);
    
    const response: PrefillDossierResponse = {
      success: false,
      dossier: null as any,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
    
    await sendNodeJsonResponse(res, response, 500);
  }
}
