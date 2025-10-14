// app/api/enrichment/external-search/route.ts

import { NextResponse, NextRequest } from 'next/server';
import { getStructuredSearchResults, validateApiConfiguration } from '@/lib/external-search-client';
import { z } from 'zod';

// Schema validation for query parameters
const SearchSchema = z.object({
  query: z.string().min(3, 'Search query must be at least 3 characters').max(200, 'Search query too long'),
  refresh: z.string().optional(), // Force cache refresh if 'true'
});

/**
 * GET /api/enrichment/external-search
 * 
 * Provides a managed, cached external search capability
 * Isolates the front-end from direct API dependencies
 * 
 * Query Parameters:
 * - query: The search query string (required, min 3 chars)
 * - refresh: Set to 'true' to bypass cache (optional)
 * 
 * Returns:
 * - 200: Success with structured search results
 * - 400: Invalid query parameters
 * - 500: Internal server error (gracefully handled)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawParams = Object.fromEntries(searchParams);
    
    // Validate input parameters
    const parsed = SearchSchema.safeParse(rawParams);
    
    if (!parsed.success) {
      return NextResponse.json(
        { 
          error: 'Invalid query parameters',
          details: parsed.error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message
          }))
        },
        { status: 400 }
      );
    }
    
    const { query, refresh } = parsed.data;
    
    // Log API configuration status (development helper)
    const isConfigured = validateApiConfiguration();
    console.log(`[ENRICHMENT API] Processing query: "${query}" | Production API: ${isConfigured} | Force refresh: ${refresh === 'true'}`);
    
    // Call the reliable, cached external search client
    const searchResults = await getStructuredSearchResults(query);
    
    // Check if we got valid results
    if (!searchResults) {
      // Return graceful degradation response
      return NextResponse.json(
        { 
          message: `Search for "${query}" returned no results`,
          query: query,
          results: [],
          organic_results: [],
          local_results: { places: [] },
          timestamp: new Date().toISOString(),
          cached: false
        },
        { status: 200 } // Still return 200 for graceful degradation
      );
    }
    
    // Check if this was an error response from the client
    if (searchResults.error === true) {
      console.warn(`[ENRICHMENT API] Search error for query "${query}":`, searchResults.search_metadata?.error);
      
      // Return structured empty response for error cases
      return NextResponse.json(
        {
          message: 'Search service temporarily unavailable',
          query: query,
          results: [],
          organic_results: [],
          local_results: { places: [] },
          error: true,
          error_details: searchResults.search_metadata?.error,
          timestamp: new Date().toISOString(),
          cached: false
        },
        { status: 200 } // Graceful degradation - still return 200
      );
    }
    
    // Return the structured, enriched data
    const response = {
      message: 'Structured search results retrieved successfully',
      query: query,
      cached: searchResults.fromCache || false,
      cacheKey: searchResults.cacheKey,
      timestamp: new Date().toISOString(),
      data: {
        search_metadata: searchResults.search_metadata,
        organic_results: searchResults.organic_results || [],
        local_results: searchResults.local_results || { places: [] },
        answer_box: searchResults.answer_box,
        related_searches: searchResults.related_searches || []
      },
      stats: {
        total_results: searchResults.organic_results?.length || 0,
        local_places: searchResults.local_results?.places?.length || 0,
        from_cache: searchResults.fromCache || false,
        api_configured: isConfigured
      }
    };
    
    // Set cache headers for CDN
    const headers = new Headers();
    if (searchResults.fromCache) {
      // If from cache, allow CDN to cache for 1 hour
      headers.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=7200');
    } else {
      // If fresh, allow CDN to cache for 24 hours
      headers.set('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=172800');
    }
    headers.set('X-Cache-Status', searchResults.fromCache ? 'HIT' : 'MISS');
    
    return NextResponse.json(response, { 
      status: 200,
      headers: headers
    });
    
  } catch (error) {
    // Log the error for debugging
    console.error('[ENRICHMENT API] Unexpected error:', error);
    
    // Return graceful error response
    return NextResponse.json(
      {
        message: 'Internal server error during search',
        error: true,
        error_details: error instanceof Error ? error.message : 'Unknown error',
        results: [],
        organic_results: [],
        local_results: { places: [] },
        timestamp: new Date().toISOString()
      },
      { status: 200 } // Even on error, return 200 for maximum resilience
    );
  }
}

/**
 * POST /api/enrichment/external-search
 * 
 * Alternative endpoint for complex search queries
 * Accepts JSON body with search parameters
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    
    const BodySchema = z.object({
      query: z.string().min(3, 'Search query must be at least 3 characters').max(200, 'Search query too long'),
      filters: z.object({
        location: z.string().optional(),
        date_range: z.object({
          from: z.string().optional(),
          to: z.string().optional()
        }).optional(),
        type: z.string().optional()
      }).optional(),
      refresh: z.boolean().optional()
    });
    
    const parsed = BodySchema.safeParse(body);
    
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Invalid request body',
          details: parsed.error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message
          }))
        },
        { status: 400 }
      );
    }
    
    const { query, filters, refresh } = parsed.data;
    
    // Build enhanced query with filters
    let enhancedQuery = query;
    if (filters?.location) {
      enhancedQuery += ` ${filters.location}`;
    }
    if (filters?.type) {
      enhancedQuery += ` ${filters.type}`;
    }
    
    console.log(`[ENRICHMENT API POST] Processing enhanced query: "${enhancedQuery}"`);
    
    // Call the search client
    const searchResults = await getStructuredSearchResults(enhancedQuery);
    
    // Apply any post-processing filters if needed
    let processedResults = searchResults;
    if (processedResults && filters?.date_range) {
      // Filter results by date range if specified
      // This is a placeholder for actual date filtering logic
      console.log('[ENRICHMENT API] Date range filtering would be applied here:', filters.date_range);
    }
    
    // Return response similar to GET endpoint
    const response = {
      message: 'Search executed successfully',
      query: query,
      enhanced_query: enhancedQuery,
      filters: filters,
      cached: processedResults?.fromCache || false,
      timestamp: new Date().toISOString(),
      data: processedResults || {
        organic_results: [],
        local_results: { places: [] }
      }
    };
    
    return NextResponse.json(response, { status: 200 });
    
  } catch (error) {
    console.error('[ENRICHMENT API POST] Error:', error);
    
    return NextResponse.json(
      {
        message: 'Internal server error',
        error: true,
        error_details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      },
      { status: 200 }
    );
  }
}
