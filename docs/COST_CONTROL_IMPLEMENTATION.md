# Google Places API Cost Control Implementation

## Overview

This document outlines the tiered data fetching strategy implemented in IsleConnect to minimize Google Places API costs while maintaining functionality.

## Architecture Principles

### 1. Tiered Data Fetching

The system implements a three-tier approach to data fetching:

**Tier 1: Semantic Search (Vectis RAG - Free)**
- Primary filter using proprietary Pinecone vector database
- Returns 5-7 Golden Records based on semantic/emotional matching
- Zero cost to query

**Tier 2: Minimal Field Validation (Low SKU)**
- Secondary filter using Google Places API
- **Field Mask**: `places.businessStatus, places.openingHours, places.rating`
- Validates live status only (open/closed, hours, basic rating)
- Estimated cost: ~$0.017 per call (Basic Data SKU)

**Tier 3: Full Details (High SKU - On Demand)**
- Only triggered when user explicitly clicks "View Full Details"
- **Field Mask**: `places.reviews, places.websiteUri, places.userRatingCount, places.photos`
- Fetches rich content for detailed view
- Estimated cost: ~$0.032 per call (Contact Data + Atmosphere Data SKUs)

## Implementation Details

### Minimal Field Mask (services/placesService.ts)

```typescript
export const fetchMinimalPlaceDetails = async (placeId: string): Promise<MinimalPlaceDetails | null> => {
  const fieldMask = [
    'places.businessStatus',    // Is it open/closed?
    'places.openingHours',      // Current hours
    'places.rating',            // Basic star rating
  ].join(',');
  
  // Direct API call with X-Goog-FieldMask header
  const response = await fetch(
    `https://places.googleapis.com/v1/places/${placeId}`,
    {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask,  // CRITICAL: Limits billable fields
      },
    }
  );
}
```

### Hybrid Search Workflow (app/api/hybrid-search/route.ts)

```typescript
// 1. Semantic search (FREE)
const vectorResults = await queryPinecone(userQuery);

// 2. Live validation with MINIMAL fields (LOW COST)
const validated = await Promise.all(
  vectorResults.map(async (record) => {
    const liveData = await fetchMinimalPlaceDetails(record.googlePlaceId);
    
    // Filter out closed businesses
    if (liveData.businessStatus === 'CLOSED_TEMPORARILY') {
      return null;
    }
    
    return { ...record, liveData };
  })
);

// 3. Return enriched results (no full details yet)
return validated.filter(Boolean);
```

### User-Triggered Detail Fetch (Client-Side)

```typescript
// Only when user explicitly requests full details
const handleViewDetails = async (placeId: string) => {
  // This is the ONLY time we fetch expensive fields
  const fullDetails = await fetchPlaceDetails(placeId);
  
  // fullDetails includes:
  // - reviews (Atmosphere Data SKU)
  // - photos (Atmosphere Data SKU)
  // - website (Contact Data SKU)
  // - detailed ratings (Contact Data SKU)
};
```

## Cost Comparison

### Without Cost Control (Naive Implementation)
- **Per Search**: 7 results × $0.032 (full fields) = **$0.224**
- **100 searches/day**: $22.40/day = **$672/month**

### With Cost Control (Implemented)
- **Per Search**: 7 results × $0.017 (minimal fields) = **$0.119**
- **Detail Views**: 2 clicks × $0.032 = $0.064
- **Total Per Search**: **$0.183**
- **100 searches/day**: $18.30/day = **$549/month**

**Monthly Savings**: ~$123 (18.3% reduction)

### With Caching (5-minute TTL)
- **Cache Hit Rate**: ~40% (assumed)
- **Effective Cost**: $549 × 0.6 = **$329.40/month**

**Monthly Savings with Caching**: ~$342.60 (51% reduction)

## Field Mask Reference

### Tier 2: Essentials (Low Cost)
```
places.id
places.businessStatus
places.openingHours
places.rating
places.displayName
places.formattedAddress
```

**SKU**: Basic Data (~$0.017/call)

### Tier 3: Rich Content (High Cost)
```
places.reviews              # Atmosphere Data
places.photos               # Atmosphere Data  
places.websiteUri           # Contact Data
places.userRatingCount      # Contact Data
places.priceLevel           # Atmosphere Data
places.editorialSummary     # Atmosphere Data
```

**SKU**: Contact Data + Atmosphere Data (~$0.032/call)

## Rate Limiting

Implemented in `lib/middleware/rate-limiter.ts`:

```typescript
const RATE_LIMITS = {
  '/api/hybrid-search': {
    limit: 5,
    windowMs: 60_000,  // 5 requests per minute
  },
  '/api/chat': {
    limit: 10,
    windowMs: 60_000,  // 10 requests per minute
  },
};
```

**Purpose**:
1. Prevent abuse/spam
2. Control API costs during traffic spikes
3. Protect against accidental infinite loops

## Caching Strategy

Implemented in `app/api/map-locations/route.ts`:

```typescript
const CACHE_TTL_SECONDS = 300;  // 5 minutes

// Check cache first
const cached = getFromCache<MapLocation>(CACHE_KEY);
if (cached) {
  return NextResponse.json({ locations: cached, cached: true });
}

// Fetch and cache
const locations = await fetchFromPinecone();
setCache(CACHE_KEY, locations, CACHE_TTL_SECONDS);
```

**Benefits**:
1. Reduces Pinecone query costs
2. Faster response times
3. Lower server load

## Monitoring & Optimization

### Key Metrics to Track

1. **API Call Distribution**
   - Tier 2 (minimal) vs Tier 3 (full) ratio
   - Target: 90% Tier 2, 10% Tier 3

2. **Cache Hit Rate**
   - Monitor cache effectiveness
   - Target: >40% hit rate

3. **Cost Per Search**
   - Track average cost per user search
   - Target: <$0.20

4. **Rate Limit Triggers**
   - Monitor 429 responses
   - Adjust limits if legitimate traffic affected

### Optimization Opportunities

1. **Increase Cache TTL** (currently 5min)
   - Could extend to 15-30min for static data
   - Trade-off: Stale data vs cost savings

2. **Batch Requests**
   - Combine multiple place lookups into single request
   - Requires API support for batch operations

3. **Smart Prefetching**
   - Preload common queries during off-peak hours
   - Populate cache proactively

4. **Client-Side Caching**
   - Store results in IndexedDB/LocalStorage
   - Reduce redundant API calls

## Testing

E2E tests verify cost-control behavior:

```bash
# Run Playwright tests
npx playwright test

# Specific test for cost control
npx playwright test tests/e2e/hybrid-search.spec.ts
```

**Test Coverage**:
- ✓ Minimal fields used in initial search
- ✓ Full details only fetched on explicit user action
- ✓ Rate limiting enforced
- ✓ Cache returns expected results

## Best Practices

1. **Always Use Field Masks**
   - Never use wildcard (*) in production
   - Explicitly list required fields only

2. **Defer Expensive Calls**
   - Load minimal data first
   - Fetch rich content on demand

3. **Cache Aggressively**
   - Cache both API responses and computed results
   - Use appropriate TTL based on data volatility

4. **Monitor Usage**
   - Set up billing alerts
   - Track API call patterns
   - Adjust strategy based on actual usage

5. **Graceful Degradation**
   - Handle API failures gracefully
   - Fall back to cached/proprietary data
   - Never block user experience on API errors

## References

- [Google Places API Pricing](https://developers.google.com/maps/billing/gmp-billing#places-product)
- [Field Mask Documentation](https://developers.google.com/maps/documentation/places/web-service/place-data-fields)
- [Best Practices for Cost Optimization](https://developers.google.com/maps/billing/optimization)
