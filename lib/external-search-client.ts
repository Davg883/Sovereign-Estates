// lib/external-search-client.ts (Managed External Search Client)

import { createHmac } from 'crypto';
import { getFromCache, setCache } from './cache';

// --- CONFIGURATION ---
// In production, these would be secure environment variables
const SERPAPI_KEY = process.env.SERPAPI_KEY || 'mock-serpapi-key';
const SERPAPI_URL = 'https://serpapi.com/search.json';
const CACHE_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days cache for stable search results

/**
 * Mock API call that simulates SerpApi response
 * In production, this would be replaced with actual SerpApi call
 */
const mockApiCall = async (query: string): Promise<any> => {
  // CRITICAL: This mocks the external API call and simulates Structured JSON data
  console.log(`[EXTERNAL SEARCH MOCK] Calling SerpApi for query: "${query}"`);
  await new Promise(resolve => setTimeout(resolve, 500)); // Simulate latency
  
  return {
    // Structured data that the Python pipeline would parse
    search_metadata: { 
      status: "Success", 
      query: query,
      total_time_taken: 0.5,
      engine: "google",
      created_at: new Date().toISOString()
    },
    organic_results: [
      { 
        position: 1,
        title: `Isle of Wight Tourism - ${query}`,
        link: 'https://visitisleofwight.co.uk/search/' + encodeURIComponent(query),
        snippet: 'Discover the best of the Isle of Wight with our comprehensive guide to local attractions, accommodations, and experiences.',
        date: new Date().toISOString()
      },
      {
        position: 2,
        title: `Local Insights: ${query}`,
        link: 'https://isleofwight.com/' + encodeURIComponent(query),
        snippet: 'Explore authentic local recommendations and hidden gems across the Isle of Wight.',
        date: new Date().toISOString()
      },
      {
        position: 3,
        title: `${query} - Island Life Magazine`,
        link: 'https://iwcp.co.uk/lifestyle/' + encodeURIComponent(query),
        snippet: 'Latest news and updates about Isle of Wight venues, events, and local businesses.',
        date: new Date().toISOString()
      }
    ],
    local_results: {
      places: [
        {
          title: `The George Hotel`,
          rating: 4.5,
          reviews: 342,
          type: 'Hotel',
          address: 'Quay Street, Yarmouth, Isle of Wight',
          hours: 'Open 24 hours',
          phone: '+44 1983 760331'
        },
        {
          title: 'Cowes Yacht Haven',
          rating: 4.2,
          reviews: 128,
          type: 'Marina',
          address: 'Vectis Yard, Cowes, Isle of Wight',
          hours: 'Open · Closes 6PM',
          phone: '+44 1983 299975'
        }
      ]
    },
    answer_box: {
      type: 'organic_result',
      snippet: `The Isle of Wight offers diverse experiences for "${query}". Popular locations include Cowes for sailing enthusiasts, Yarmouth for historic charm, and numerous coastal paths for nature lovers.`
    },
    related_searches: [
      `${query} reviews`,
      `best ${query} Isle of Wight`,
      `${query} opening times`,
      `${query} near me`
    ]
  };
};

/**
 * Makes actual SerpApi call (for production use)
 */
const callSerpApi = async (query: string): Promise<any> => {
  const params = new URLSearchParams({
    api_key: SERPAPI_KEY,
    q: query,
    location: 'Isle of Wight, United Kingdom',
    google_domain: 'google.co.uk',
    gl: 'uk',
    hl: 'en',
    num: '10',
    output: 'json'
  });

  const response = await fetch(`${SERPAPI_URL}?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
    }
  });

  if (!response.ok) {
    throw new Error(`SerpApi error: ${response.status} ${response.statusText}`);
  }

  return response.json();
};

/**
 * Generates a deterministic cache key for the query
 */
const generateCacheKey = (query: string): string => {
  return `serpapi:${createHmac('sha256', 'search-cache-key').update(query.toLowerCase().trim()).digest('hex')}`;
};

/**
 * Executes a structured Google Search using a managed API with a cache layer.
 * This function is the single, reliable entry point for external search.
 * 
 * @param query The search query string
 * @returns Structured JSON data from the search result
 */
export async function getStructuredSearchResults(query: string): Promise<any | null> {
  const cacheKey = generateCacheKey(query);

  // Step 1: Check Cache (Primary Cost Shield)
  try {
    const cachedData = getFromCache<any>(cacheKey);
    if (cachedData) {
      console.log(`[EXTERNAL SEARCH] Cache HIT for query: "${query}"`);
      return {
        ...cachedData,
        fromCache: true,
        cacheKey: cacheKey
      };
    }
  } catch (cacheError) {
    console.warn('[EXTERNAL SEARCH] Cache read error:', cacheError);
    // Continue to API call if cache fails
  }

  // Step 2: Cache Miss - Execute Reliable API Call
  try {
    console.log(`[EXTERNAL SEARCH] Cache MISS for query: "${query}" - calling API`);
    
    // Use mock in development, real API in production
    const apiData = process.env.NODE_ENV === 'production' && SERPAPI_KEY !== 'mock-serpapi-key'
      ? await callSerpApi(query)
      : await mockApiCall(query);
    
    // Step 3: Populate Cache
    try {
      setCache(cacheKey, apiData, CACHE_TTL_SECONDS);
      console.log(`[EXTERNAL SEARCH] Cached results for query: "${query}" (TTL: ${CACHE_TTL_SECONDS}s)`);
    } catch (cacheError) {
      console.warn('[EXTERNAL SEARCH] Cache write error:', cacheError);
      // Continue even if caching fails
    }
    
    return {
      ...apiData,
      fromCache: false,
      cacheKey: cacheKey
    };

  } catch (error) {
    console.error(`[EXTERNAL SEARCH FAILED] Could not fetch data for query: "${query}". Error:`, error);
    
    // Return fallback data structure for graceful degradation
    return {
      search_metadata: {
        status: 'Error',
        query: query,
        error: error instanceof Error ? error.message : 'Unknown error',
        created_at: new Date().toISOString()
      },
      organic_results: [],
      local_results: { places: [] },
      fromCache: false,
      error: true
    };
  }
}

/**
 * Clears cached search results for a specific query
 */
export function clearSearchCache(query: string): void {
  const cacheKey = generateCacheKey(query);
  try {
    // Note: We'd need to add a clearCache function to lib/cache.ts
    // For now, this is a placeholder
    console.log(`[EXTERNAL SEARCH] Would clear cache for key: ${cacheKey}`);
  } catch (error) {
    console.error('[EXTERNAL SEARCH] Cache clear error:', error);
  }
}

/**
 * Validates SerpApi configuration
 */
export function validateApiConfiguration(): boolean {
  if (!SERPAPI_KEY || SERPAPI_KEY === 'mock-serpapi-key') {
    console.warn('[EXTERNAL SEARCH] Using mock API - set SERPAPI_KEY environment variable for production');
    return false;
  }
  return true;
}
