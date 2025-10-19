/**
 * Sovereign Estates - URL Cleanup Endpoint
 * Deletes vectors from Pinecone based on URL metadata
 * Used after successfully downloading and saving a property listing
 */

import { VercelRequest, VercelResponse } from '@vercel/node';
import { getIndexName, sendNodeJsonResponse, ensurePineconeClient } from '../_shared';

/**
 * Main Handler - Delete vectors by URL
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    await sendNodeJsonResponse(res, {}, 200);
    return;
  }
  
  // Accept POST or DELETE
  if (req.method !== 'POST' && req.method !== 'DELETE') {
    await sendNodeJsonResponse(res, { 
      success: false,
      error: 'Method not allowed. Use POST or DELETE.' 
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
  
  try {
    let requestBody: unknown = req.body;
    if (typeof requestBody === 'string') {
      try {
        requestBody = JSON.parse(requestBody);
      } catch (error) {
        console.error('[URL-CLEANUP] ERROR: Invalid JSON payload', error);
        await sendNodeJsonResponse(res, {
          success: false,
          error: 'Invalid JSON in request body.',
        }, 400);
        return;
      }
    }

    const { url, index_name } = requestBody as { url: string; index_name?: string };
    
    if (!url || typeof url !== 'string') {
      await sendNodeJsonResponse(res, { 
        success: false,
        error: 'Invalid request. URL is required.' 
      }, 400);
      return;
    }
    
    const trimmedIndex = typeof index_name === 'string' ? index_name.trim() : '';
    const indexName = trimmedIndex || getIndexName();
    
    console.log(`[URL-CLEANUP] Deleting vectors for URL: ${url} from index: ${indexName}`);
    
    // Initialize Pinecone
    const pinecone = ensurePineconeClient();
    const index = pinecone.index(indexName);
    
    // Query to find vectors with this URL
    // We need to use a dummy vector for querying, but filter by metadata
    const dummyVector = new Array(1536).fill(0); // text-embedding-3-small dimension
    
    const queryResponse = await index.query({
      vector: dummyVector,
      topK: 100,
      includeMetadata: true,
      filter: {
        url: { $eq: url }
      }
    });
    
    if (!queryResponse.matches || queryResponse.matches.length === 0) {
      console.log(`[URL-CLEANUP] No vectors found for URL: ${url}`);
      await sendNodeJsonResponse(res, { 
        success: true,
        message: 'No vectors found for this URL.',
        deleted_count: 0
      }, 200);
      return;
    }
    
    // Extract IDs to delete
    const idsToDelete = queryResponse.matches.map(match => match.id);
    
    console.log(`[URL-CLEANUP] Found ${idsToDelete.length} vectors to delete: ${idsToDelete.join(', ')}`);
    
    // Delete the vectors
    await index.deleteMany(idsToDelete);
    
    console.log(`[URL-CLEANUP] Successfully deleted ${idsToDelete.length} vectors`);
    
    await sendNodeJsonResponse(res, { 
      success: true,
      message: `Successfully deleted ${idsToDelete.length} vector(s) for URL: ${url}`,
      deleted_count: idsToDelete.length,
      deleted_ids: idsToDelete
    }, 200);
    return;
    
  } catch (error) {
    console.error(`[URL-CLEANUP] ERROR:`, error);
    
    await sendNodeJsonResponse(res, { 
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    }, 500);
  }
}
