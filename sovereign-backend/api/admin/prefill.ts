import { VercelRequest, VercelResponse } from "@vercel/node";
import { ensureOpenAI, createApiResponse, sendNodeJsonResponse } from "../_shared";

interface PrefillRequest {
  url: string;
  type?: string;
}

interface PropertyFeatures {
  hasGarage?: boolean;
  hasParking?: boolean;
  parkingSpaces?: number | null;
  hasGarden?: boolean;
  gardenType?: string | null; // e.g., "Private", "Shared", "Front & Rear"
  hasSeaView?: boolean;
  hasBalcony?: boolean;
  hasConservatory?: boolean;
  furnished?: string | null; // "Furnished", "Unfurnished", "Part Furnished"
  petFriendly?: boolean;
  epcRating?: string | null; // e.g., "A", "B", "C"
  councilTaxBand?: string | null;
  tenureType?: string | null; // "Freehold", "Leasehold"
  yearBuilt?: number | null;
  hasFireplace?: boolean;
  hasOffice?: boolean;
  hasUtilityRoom?: boolean;
  hasEnSuite?: boolean;
  hasCentralHeating?: boolean;
  heatingType?: string | null;
  doubleGlazing?: boolean;
  newBuild?: boolean;
  chainFree?: boolean;
  wheelchairAccessible?: boolean;
}

interface ExtractedProperty {
  listingUrl: string;
  title: string;
  id: string;
  priceDisplay: string;
  priceValue: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  squareFootage: number | null;
  propertyType: string;
  propertyStatus: string;
  location: string;
  summary: string;
  narrative: string;
  content: string; // CRITICAL: Comprehensive structured content for vector embedding
  imageUrls: string[];
  features?: PropertyFeatures; // Make optional
  isSovereignListing: boolean;
  structuredLocation?: {
    name: string;
    formatted_address: string;
    place_id: string;
    lat: number;
    lng: number;
  };
}

interface PrefillResponse {
  entries: ExtractedProperty[];
  message: string;
}

// Initialize OpenAI client when needed

interface ScrapedData {
  textContent: string;
  imageUrls: string[];
  structuredData: any;
}

async function scrapeWebContent(url: string): Promise<ScrapedData> {
  console.log(`[PREFILL] Step 1: Beginning enhanced web scraping for URL: ${url}`);
  
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-GB,en;q=0.9",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const html = await response.text();
    
    // Extract images from various sources
    const imageUrls = new Set<string>();
    
    // Rightmove specific image extraction
    if (url.includes('rightmove.co.uk')) {
      console.log(`[PREFILL] Detected Rightmove URL - using specialized extraction`);
      
      // Extract from img tags with src
      const imgSrcMatches = html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi);
      for (const match of imgSrcMatches) {
        const src = match[1];
        if (src && (src.includes('images.ctfassets.net') || src.includes('st.rmcdn.co.uk') || src.includes('media.rightmove.co.uk'))) {
          // Get the highest quality version
          const cleanUrl = src.replace(/_max_\d+x\d+/, '_max_2000x2000').split('?')[0];
          imageUrls.add(cleanUrl);
        }
      }
      
      // Extract from data-src attributes (lazy loaded images)
      const dataSrcMatches = html.matchAll(/data-src=["']([^"']+)["']/gi);
      for (const match of dataSrcMatches) {
        const src = match[1];
        if (src && (src.includes('images.ctfassets.net') || src.includes('st.rmcdn.co.uk') || src.includes('media.rightmove.co.uk'))) {
          const cleanUrl = src.replace(/_max_\d+x\d+/, '_max_2000x2000').split('?')[0];
          imageUrls.add(cleanUrl);
        }
      }
      
      // Extract from JSON-LD structured data
      const jsonLdMatch = html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s);
      if (jsonLdMatch) {
        try {
          const jsonData = JSON.parse(jsonLdMatch[1]);
          if (jsonData.image) {
            if (Array.isArray(jsonData.image)) {
              jsonData.image.forEach((img: string) => imageUrls.add(img));
            } else if (typeof jsonData.image === 'string') {
              imageUrls.add(jsonData.image);
            }
          }
        } catch (e) {
          console.warn(`[PREFILL] Failed to parse JSON-LD: ${e}`);
        }
      }
    }
    
    // Generic image extraction for other estate agents
    else {
      console.log(`[PREFILL] Using generic image extraction`);
      
      // Extract all img src attributes
      const imgMatches = html.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi);
      for (const match of imgMatches) {
        let src = match[1];
        // Skip tiny images, icons, logos
        if (src && !src.includes('logo') && !src.includes('icon') && !src.includes('avatar') 
            && !src.includes('favicon') && !src.includes('sprite')) {
          // Make relative URLs absolute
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
      
      // Extract from picture/source elements
      const sourceMatches = html.matchAll(/<source[^>]+srcset=["']([^"']+)["'][^>]*>/gi);
      for (const match of sourceMatches) {
        const srcset = match[1];
        // Take the highest resolution from srcset
        const urls = srcset.split(',').map(s => s.trim().split(' ')[0]);
        urls.forEach(u => {
          if (u.startsWith('http')) {
            imageUrls.add(u);
          }
        });
      }
    }
    
    // Extract JSON-LD structured data
    let structuredData: any = null;
    const jsonLdMatches = html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/gs);
    for (const match of jsonLdMatches) {
      try {
        const data = JSON.parse(match[1]);
        if (data['@type'] === 'Product' || data['@type'] === 'RealEstateListing' || data['@type'] === 'Apartment' || data['@type'] === 'House') {
          structuredData = data;
          break;
        }
      } catch (e) {
        // Ignore parsing errors
      }
    }
    
    // Convert HTML to text (preserve structure)
    const textContent = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, " ")
      .trim();

    const imageArray = Array.from(imageUrls);
    console.log(`[PREFILL] Step 1: Scraping successful. Found ${imageArray.length} images. Content length: ${textContent.length} characters`);
    
    return {
      textContent,
      imageUrls: imageArray,
      structuredData
    };
  } catch (scrapeError) {
    console.error(`[PREFILL] Step 1 ERROR: Scraping failed - ${scrapeError}`);
    throw new Error(`Scraping failed: ${scrapeError instanceof Error ? scrapeError.message : "Unknown error"}`);
  }
}

async function enhanceWithAI(scrapedData: ScrapedData, url: string): Promise<ExtractedProperty> {
  console.log(`[PREFILL] Step 2: Beginning AI enhancement and extraction with OpenAI`);
  console.log(`[PREFILL] Step 2: Using ${scrapedData.imageUrls.length} pre-scraped images`);
  
  try {
    const systemPrompt = `You are The Sovereign Archivist, a meticulous AI agent specializing in transforming unstructured real estate listings into high-fidelity, structured database entries for vector embedding and semantic search.

CRITICAL REQUIREMENTS:
1. Use British English spelling and grammar throughout ALL text fields
2. Create RICH, DETAILED content suitable for vector database storage
3. Extract ALL available property details with precision

You must return a valid JSON object with these REQUIRED fields:

{
  "listingUrl": "the original URL",
  "title": "compelling, descriptive property title",
  "id": "url-friendly-slug-from-title",
  "priceDisplay": "exact price as shown (e.g., '£2,750,000' or '£1,350 pcm')",
  "priceValue": numeric value (2750000 for sale, 1350 for monthly rent) or null,
  "bedrooms": number or null,
  "bathrooms": number or null,
  "squareFootage": number or null,
  "propertyType": "Detached House" or "Semi-Detached" or "Apartment" or "Flat" etc (be specific),
  "propertyStatus": "For Sale" OR "For Rent" OR "To Let" OR "Available",
  "location": "full property address/location",
  "summary": "1-2 sentence compelling summary in British English that captures the essence and unique selling points",
  "narrative": "3-5 rich, evocative paragraphs in Sovereign Estates voice describing the property, its features, location, and lifestyle. Use British English, be descriptive and atmospheric. This will be embedded in a vector database.",
  "content": "COMPREHENSIVE structured text containing ALL property details: specifications, room descriptions, dimensions if available, features, amenities, location details, tenure, council tax, EPC rating, services, etc. Format as clear, searchable text blocks. This is CRITICAL for vector search.",
  "imageUrls": [],
  "isSovereignListing": false,
  "features": {
    "hasGarage": boolean,
    "hasParking": boolean,
    "parkingSpaces": number or null,
    "hasGarden": boolean,
    "gardenType": "description" or null,
    "hasSeaView": boolean,
    "hasBalcony": boolean,
    "hasConservatory": boolean,
    "furnished": "Furnished" or "Unfurnished" or "Part Furnished" or null,
    "petFriendly": boolean,
    "epcRating": "A" through "G" or null,
    "councilTaxBand": "A" through "H" or null,
    "tenureType": "Freehold" or "Leasehold" or null,
    "yearBuilt": number or null,
    "hasEnSuite": boolean,
    "hasCentralHeating": boolean,
    "heatingType": "description" or null,
    "doubleGlazing": boolean,
    "newBuild": boolean
  }
}

CRITICAL EXTRACTION RULES:
1. Search meticulously for bedroom/bathroom counts ("X bed", "X bedroom", "X bath", etc.)
2. The "content" field is ESSENTIAL - extract EVERY detail from the listing including room descriptions, specifications, measurements, features, location context
3. The "narrative" field should be evocative and atmospheric, suitable for inspiring property seekers
4. Extract ALL features with precision - check for mentions of garage, parking, garden, sea views, balconies, etc.
5. Look for EPC ratings, council tax bands, tenure type, heating systems, and year built

Return ONLY valid JSON, no additional text.`;

    const userPrompt = `URL: ${url}

Content to analyze:
${scrapedData.textContent.substring(0, 15000)}

${scrapedData.imageUrls.length > 0 ? `\nFound ${scrapedData.imageUrls.length} images on the page.` : ''}

Extract all property details and return as a complete JSON object.`;

    // Use OpenAI instead of Anthropic
    const openai = ensureOpenAI();
    
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // Using the same model as configured for other OpenAI operations
      messages: [
        {
          role: "system",
          content: systemPrompt
        },
        {
          role: "user",
          content: userPrompt
        }
      ],
      temperature: 0.3,
      max_tokens: 4000,
      response_format: { type: "json_object" } // Ensure JSON response
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("AI response was empty");
    }

    // Clean the response to ensure it's valid JSON
    let jsonString = content.trim();
    
    // Remove any markdown code blocks if present
    jsonString = jsonString.replace(/```json\n?/g, "").replace(/```\n?/g, "");
    
    // Parse the JSON
    const extractedData = JSON.parse(jsonString) as ExtractedProperty;
    
    // Merge AI-extracted images with pre-scraped images (prefer pre-scraped as they're direct from HTML)
    const combinedImages = new Set<string>();
    
    // Add pre-scraped images first (highest priority)
    scrapedData.imageUrls.forEach(img => combinedImages.add(img));
    
    // Add AI-extracted images if any
    if (Array.isArray(extractedData.imageUrls)) {
      extractedData.imageUrls.forEach(img => combinedImages.add(img));
    }
    
    extractedData.imageUrls = Array.from(combinedImages);
    
    console.log(`[PREFILL] Step 2: AI enhancement complete. Title: ${extractedData.title}, Total images: ${extractedData.imageUrls.length}`);
    return extractedData;
  } catch (aiError) {
    console.error(`[PREFILL] Step 2 ERROR: AI enhancement failed - ${aiError}`);
    throw new Error(`AI enhancement failed: ${aiError instanceof Error ? aiError.message : "Unknown error"}`);
  }
}

async function validateAndStructureData(data: ExtractedProperty): Promise<ExtractedProperty> {
  console.log(`[PREFILL] Step 3: Beginning data validation and structuring`);
  
  try {
    // Validate critical fields
    if (!data.title || typeof data.title !== "string") {
      throw new Error("Failed to extract valid title");
    }
    
    if (!data.id || typeof data.id !== "string") {
      // Generate ID from title if missing
      data.id = data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    }
    
    // Validate numeric fields - ensure they're numbers or null
    if (data.bedrooms !== null && (typeof data.bedrooms !== "number" || isNaN(data.bedrooms))) {
      console.warn(`[PREFILL] Warning: Invalid bedroom count detected: ${data.bedrooms}`);
      data.bedrooms = null;
    }
    
    if (data.bathrooms !== null && (typeof data.bathrooms !== "number" || isNaN(data.bathrooms))) {
      console.warn(`[PREFILL] Warning: Invalid bathroom count detected: ${data.bathrooms}`);
      data.bathrooms = null;
    }
    
    if (data.priceValue !== null && (typeof data.priceValue !== "number" || isNaN(data.priceValue))) {
      console.warn(`[PREFILL] Warning: Invalid price value detected: ${data.priceValue}`);
      data.priceValue = null;
    }
    
    if (data.squareFootage !== null && (typeof data.squareFootage !== "number" || isNaN(data.squareFootage))) {
      console.warn(`[PREFILL] Warning: Invalid square footage detected: ${data.squareFootage}`);
      data.squareFootage = null;
    }
    
    // Ensure arrays are arrays
    if (!Array.isArray(data.imageUrls)) {
      data.imageUrls = [];
    }
    
    // Set defaults for missing fields
    data.propertyStatus = data.propertyStatus || "Available";
    data.propertyType = data.propertyType || "Residential Property";
    data.isSovereignListing = false;
    
    // CRITICAL: Ensure content field exists
    if (!data.content || typeof data.content !== "string" || data.content.trim().length === 0) {
      console.error(`[PREFILL] CRITICAL: content field is missing or empty!`);
      throw new Error("AI failed to generate comprehensive content field - this is required for vector search");
    }
    
    console.log(`[PREFILL] Step 3: Content field length: ${data.content.length} characters`);
    
    // Initialize features object if missing or ensure it has defaults
    if (!data.features || typeof data.features !== 'object') {
      data.features = {};
    }
    
    // Ensure all boolean features default to false if not explicitly set
    const booleanFeatures = [
      'hasGarage', 'hasParking', 'hasGarden', 'hasSeaView', 'hasBalcony', 
      'hasConservatory', 'petFriendly', 'hasFireplace', 'hasOffice', 
      'hasUtilityRoom', 'hasEnSuite', 'hasCentralHeating', 'doubleGlazing', 
      'newBuild', 'chainFree', 'wheelchairAccessible'
    ] as const;
    
    booleanFeatures.forEach(feature => {
      if (data.features[feature] !== true) {
        (data.features as any)[feature] = false;
      }
    });
    
    console.log(`[PREFILL] Step 3: Validation complete. Bedrooms: ${data.bedrooms}, Bathrooms: ${data.bathrooms}, Price: ${data.priceValue}`);
    console.log(`[PREFILL] Step 3: Features extracted: ${Object.keys(data.features).filter(k => data.features[k as keyof PropertyFeatures] === true).join(', ')}`);
    return data;
  } catch (validationError) {
    console.error(`[PREFILL] Step 3 ERROR: Validation failed - ${validationError}`);
    throw new Error(`Data validation failed: ${validationError instanceof Error ? validationError.message : "Unknown error"}`);
  }
}

async function enrichWithGooglePlaces(data: ExtractedProperty): Promise<ExtractedProperty> {
  console.log(`[PREFILL] Step 4: CRITICAL - Google Places enrichment for location: ${data.location}`);
  
  try {
    if (!data.location) {
      throw new Error(`[PREFILL] Step 4: CRITICAL ERROR - No location found in scraped data`);
    }

    // Try both API keys - backend key first (usually less restricted)
    const apiKeys = [
      process.env.GOOGLE_API_KEY,
      process.env.VITE_GOOGLE_MAPS_API_KEY
    ].filter(Boolean);
    
    if (apiKeys.length === 0) {
      throw new Error(`[PREFILL] Step 4: CRITICAL ERROR - No Google API key configured`);
    }

    let searchData: any = null;
    let successfulKey: string | undefined;
    
    // Try each API key until one works
    for (const apiKey of apiKeys) {
      console.log(`[PREFILL] Step 4: Attempting Google Places search with key ending in ...${apiKey?.slice(-4)}`);
      
      // Build a precise search query - add "Isle of Wight" if not already present
      let searchQuery = data.location;
      if (!searchQuery.toLowerCase().includes('isle of wight')) {
        searchQuery = `${searchQuery}, Isle of Wight, UK`;
      }
      
      // Use Text Search for more robust results
      const searchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(
        searchQuery
      )}&fields=place_id,name,formatted_address,geometry&key=${apiKey}`;

      try {
        const searchResponse = await fetch(searchUrl);
        const responseData = await searchResponse.json();
        
        if (responseData.status === "OK" && responseData.results && responseData.results.length > 0) {
          searchData = responseData;
          successfulKey = apiKey;
          console.log(`[PREFILL] Step 4: Successfully found ${responseData.results.length} place(s)`);
          break;
        } else if (responseData.status === "ZERO_RESULTS") {
          console.log(`[PREFILL] Step 4: No results for this query, trying fallback...`);
          
          // Fallback: Try with just the first part of the address
          const simplifiedQuery = data.location.split(',')[0].trim() + ", Isle of Wight";
          const fallbackUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(
            simplifiedQuery
          )}&fields=place_id,name,formatted_address,geometry&key=${apiKey}`;
          
          const fallbackResponse = await fetch(fallbackUrl);
          const fallbackData = await fallbackResponse.json();
          
          if (fallbackData.status === "OK" && fallbackData.results && fallbackData.results.length > 0) {
            searchData = fallbackData;
            successfulKey = apiKey;
            console.log(`[PREFILL] Step 4: Fallback search successful`);
            break;
          }
        } else {
          console.warn(`[PREFILL] Step 4: API returned status: ${responseData.status} - ${responseData.error_message || ''}`);
        }
      } catch (error) {
        console.error(`[PREFILL] Step 4: Error with API key ...${apiKey?.slice(-4)}: ${error}`);
      }
    }

    if (!searchData || searchData.results.length === 0) {
      throw new Error(`[PREFILL] Step 4: CRITICAL - Could not find Google Place ID for "${data.location}"`);
    }

    // Take the first (most relevant) result
    const place = searchData.results[0];
    
    // CRITICAL: Ensure we have all required location data
    if (!place.place_id || !place.geometry?.location?.lat || !place.geometry?.location?.lng) {
      throw new Error(`[PREFILL] Step 4: CRITICAL - Incomplete location data from Google Places API`);
    }
    
    data.structuredLocation = {
      name: place.name || data.location,
      formatted_address: place.formatted_address || data.location,
      place_id: place.place_id,
      lat: place.geometry.location.lat,
      lng: place.geometry.location.lng,
    };
    
    console.log(`[PREFILL] Step 4: SUCCESS - Google Places enrichment complete`);
    console.log(`[PREFILL] Step 4: Place ID: ${place.place_id}`);
    console.log(`[PREFILL] Step 4: Coordinates: ${place.geometry.location.lat}, ${place.geometry.location.lng}`);
    console.log(`[PREFILL] Step 4: Address: ${place.formatted_address}`);
    
    return data;
  } catch (placesError) {
    console.error(`[PREFILL] Step 4: CRITICAL ERROR - Google Places enrichment failed: ${placesError}`);
    // This is now a critical error - we MUST have location data
    throw new Error(`Google Places enrichment failed: ${placesError instanceof Error ? placesError.message : 'Unknown error'}`);
  }
}

async function handler(req: VercelRequest, res: VercelResponse) {
  console.log(`[PREFILL] === Starting new prefill request ===`);
  
  // Master try-catch block
  try {
    // Handle CORS
    if (req.method === "OPTIONS") {
      await sendNodeJsonResponse(res, {}, 200);
      return;
    }

    // Validate request method
    if (req.method !== "POST") {
      console.error(`[PREFILL] ERROR: Invalid method ${req.method}`);
      await sendNodeJsonResponse(res, { error: "Method not allowed. Use POST." }, 405);
      return;
    }

    // Parse and validate request body
    let requestBody: unknown = req.body;
    if (typeof requestBody === "string") {
      try {
        requestBody = JSON.parse(requestBody);
      } catch (parseError) {
        console.error(`[PREFILL] ERROR: Invalid JSON payload`, parseError);
        await sendNodeJsonResponse(res, { error: "Invalid JSON in request body" }, 400);
        return;
      }
    }

    const { url, type = "property" } = (requestBody ?? {}) as PrefillRequest;

    if (!url || typeof url !== "string") {
      console.error(`[PREFILL] ERROR: Invalid or missing URL in request`);
      await sendNodeJsonResponse(res, { error: "Invalid request. URL is required." }, 400);
      return;
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      console.error(`[PREFILL] ERROR: Malformed URL provided: ${url}`);
      await sendNodeJsonResponse(res, { error: "Invalid URL format provided." }, 400);
      return;
    }

    console.log(`[PREFILL] Processing URL: ${url}, Type: ${type}`);

    // Step 1: Scrape web content
    let scrapedData: ScrapedData;
    try {
      scrapedData = await scrapeWebContent(url);
    } catch (scrapeError) {
      await sendNodeJsonResponse(res, { 
        error: "Prefill failed during the web scraping phase.",
        details: scrapeError instanceof Error ? scrapeError.message : "Unknown scraping error"
      }, 500);
      return;
    }

    // Step 2: Enhance with AI
    let extractedData: ExtractedProperty;
    try {
      extractedData = await enhanceWithAI(scrapedData, url);
    } catch (aiError) {
      await sendNodeJsonResponse(res, { 
        error: "Prefill failed during the AI enhancement phase.",
        details: aiError instanceof Error ? aiError.message : "Unknown AI error"
      }, 500);
      return;
    }

    // Step 3: Validate and structure
    let validatedData: ExtractedProperty;
    try {
      validatedData = await validateAndStructureData(extractedData);
    } catch (validationError) {
      await sendNodeJsonResponse(res, { 
        error: "Prefill failed during the data validation phase.",
        details: validationError instanceof Error ? validationError.message : "Unknown validation error"
      }, 500);
      return;
    }

    // Step 4: Enrich with Google Places (CRITICAL - MUST SUCCEED)
    let enrichedData: ExtractedProperty;
    try {
      enrichedData = await enrichWithGooglePlaces(validatedData);
    } catch (placesError) {
      // Google Places enrichment is now CRITICAL - we cannot proceed without location data
      await sendNodeJsonResponse(res, { 
        error: "Prefill failed during the Google Places enrichment phase.",
        details: placesError instanceof Error ? placesError.message : "Unknown Places API error",
        suggestion: "Ensure the property has a valid address on the Isle of Wight and that Google API keys are configured correctly."
      }, 500);
      return;
    }

    // Success - return the complete data
    console.log(`[PREFILL] === Prefill completed successfully ===`);
    const response: PrefillResponse = {
      entries: [enrichedData],
      message: "Property data extracted and enhanced successfully",
    };

    await sendNodeJsonResponse(res, response, 200);
    return;

  } catch (unexpectedError) {
    // Catch any unexpected errors
    console.error(`[PREFILL] CRITICAL ERROR: Unexpected failure - ${unexpectedError}`);
    await sendNodeJsonResponse(res, { 
      error: "Prefill encountered an unexpected error.",
      details: unexpectedError instanceof Error ? unexpectedError.message : "Unknown critical error"
    }, 500);
  }
}

// Export as named export for Vite dev server
export const handleAdminPrefillRequest = async ({ method, body }: { method: string; body: any }) => {
  // Parse body if it's a string
  let parsedBody = body;
  if (typeof body === 'string') {
    try {
      parsedBody = JSON.parse(body);
    } catch (e) {
      console.error('[PREFILL] ERROR: Invalid JSON in request body for dev handler', e);
      return createApiResponse({ error: "Invalid JSON in request body" }, 400);
    }
  }

  if (method === 'OPTIONS') {
    return createApiResponse({}, 200);
  }

  // Create a mock request/response for the handler
  const mockReq = {
    method,
    body: parsedBody
  } as VercelRequest;

  // Use the actual handler function
  return new Promise((resolve) => {
    const headers: Record<string, string> = {};

    const mockRes = {
      statusCode: 200,
      setHeader: (key: string, value: string) => {
        headers[key] = value;
      },
      status: (code: number) => {
        (mockRes as any).statusCode = code;
        return mockRes;
      },
      send: (payload?: any) => {
        let bodyValue = payload;
        if (typeof payload === "string") {
          try {
            bodyValue = JSON.parse(payload);
          } catch {
            // leave as string
          }
        }
        resolve({
          status: (mockRes as any).statusCode,
          headers: { ...headers },
          body: bodyValue ?? {}
        });
      },
      json: (data: any) => {
        resolve({
          status: (mockRes as any).statusCode,
          headers: { ...headers },
          body: data
        });
      },
      end: (payload?: any) => {
        if (payload) {
          try {
            const parsed = typeof payload === "string" ? JSON.parse(payload) : payload;
            resolve({
              status: (mockRes as any).statusCode,
              headers: { ...headers },
              body: parsed ?? {}
            });
            return;
          } catch {
            resolve({
              status: (mockRes as any).statusCode,
              headers: { ...headers },
              body: payload
            });
            return;
          }
        }
        resolve({
          status: (mockRes as any).statusCode,
          headers: { ...headers },
          body: {}
        });
      },
    } as unknown as VercelResponse;

    handler(mockReq, mockRes).catch((error) => {
      console.error('[PREFILL] Mock handler error:', error);
      resolve(createApiResponse({
        error: "Prefill encountered an unexpected error.",
        details: error instanceof Error ? error.message : "Unknown critical error"
      }, 500));
    });
  });
};

// Default export for Vercel
export default handler;
