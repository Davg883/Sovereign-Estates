# IsleConnect Integration Documentation

## Architecture Overview

The IsleConnect platform leverages the existing "Aegis OS" backend infrastructure, repurposing it for travel and tourism through the proven "Dual-Brain" architecture.

## Database Layer Configuration

### Index Name: `isle-connect-db`

The multi-tenant database system uses the index name `isle-connect-db` for all IsleConnect operations.

### Database Schema Mapping

The database stores each entity type with its complete schema as defined in `types/isleconnect-entities.ts`:

```typescript
// Database document structure
{
  _id: string,                    // Unique document identifier
  _type: 'event' | 'hotel' | 'restaurant',
  _indexed: timestamp,
  _namespace: 'isleconnect',
  
  // Entity-specific fields
  ...SovereignEvent | SovereignHotel | SovereignRestaurant,
  
  // Dual-Brain fields
  sovereignNarrative: {
    story: string,
    atmosphere: string,
    culturalContext: string,
    localLegends: string[]
  },
  
  // Always includes Digital Twin tracking
  architectsLedger: ArchitectsLedger
}
```

## Prefill-Dossier Configuration

The existing `prefill-dossier.ts` function receives the following configuration when processing IsleConnect entities:

### Configuration Object

```typescript
interface IsleConnectPrefillConfig {
  mode: 'isleconnect',
  entityType: 'event' | 'hotel' | 'restaurant',
  extractionSchema: SovereignEvent | SovereignHotel | SovereignRestaurant,
  enrichmentInstructions: {
    narrative: {
      tone: 'sovereign-poetic',
      focus: ['history', 'atmosphere', 'local-significance'],
      length: 'medium'
    },
    ledger: {
      completeness: 'comprehensive',
      verification: 'cross-reference',
      dataPoints: 'all-available'
    }
  }
}
```

### Prefill Agent Persona for IsleConnect

When the prefill-dossier agent operates on IsleConnect data, it adopts this persona:

"You are a sovereign chronicler, tasked with uncovering and documenting the complete essence of Isle of Wight establishments and events. For each entity, you must:

1. **Extract Sovereign Narrative**: Capture the poetry of the place - its story, atmosphere, and significance to the island's cultural tapestry.

2. **Compile Architect's Ledger**: Document every factual detail with precision - prices, times, capacities, amenities, and all practical information.

3. **Maintain Digital Twin Integrity**: Ensure the architectsLedger field tracks all data provenance and modifications.

Your extraction must be both romantically inspired and factually comprehensive, creating a dual-brain record that Isabella can use to guide travelers."

## Upsert-Dossier Integration

The `upsert-dossier.ts` function handles IsleConnect entities with these parameters:

```typescript
interface IsleConnectUpsertParams {
  index: 'isle-connect-db',
  namespace: 'isleconnect',
  document: {
    id: string,
    type: 'event' | 'hotel' | 'restaurant',
    data: IsleConnectEntity,
    metadata: {
      source: string,
      importedAt: string,
      enrichmentLevel: number,
      validationStatus: string
    }
  }
}
```

## API Endpoints for IsleConnect

### Query Endpoint
```typescript
// POST /api/isleconnect/query
{
  query: string,
  filters: IsleConnectSearchParams,
  mode: 'narrative' | 'ledger' | 'both'
}
```

### Upsert Endpoint
```typescript
// POST /api/admin/isleconnect/upsert
{
  entity: IsleConnectEntity,
  enrichmentRequired: boolean
}
```

### Prefill Endpoint
```typescript
// POST /api/admin/isleconnect/prefill
{
  source: string | URL,
  entityType: 'event' | 'hotel' | 'restaurant',
  autoEnrich: boolean
}
```

## Data Flow Architecture

```
1. Data Ingestion
   ├── Manual Entry (Admin Panel)
   ├── Web Scraping (Prefill-Dossier)
   └── API Import (Partner Integrations)
   
2. Enrichment Pipeline
   ├── Sovereign Narrative Generation
   ├── Architect's Ledger Compilation
   └── Digital Twin Tracking
   
3. Storage Layer (isle-connect-db)
   ├── Event Documents
   ├── Hotel Documents
   └── Restaurant Documents
   
4. Query Layer
   ├── Isabella Agent (Natural Language)
   ├── Search API (Structured Queries)
   └── Map Integration (Spatial Queries)
   
5. Presentation Layer
   ├── Chat Interface (Isabella)
   ├── Map Visualization
   └── Admin Dashboard
```

## Implementation Checklist

### Phase 1: Schema Implementation ✅
- [x] Define SovereignEvent interface
- [x] Define SovereignHotel interface
- [x] Define SovereignRestaurant interface
- [x] Include architectsLedger in all entities

### Phase 2: Database Configuration
- [ ] Configure isle-connect-db index in Pinecone
- [ ] Set up namespace partitioning
- [ ] Implement vector embeddings for semantic search

### Phase 3: Agent Configuration
- [x] Create Isabella Master Prompt
- [ ] Configure prefill-dossier for IsleConnect entities
- [ ] Set up enrichment pipeline

### Phase 4: API Development
- [ ] Implement /api/isleconnect/query endpoint
- [ ] Extend admin/upsert for IsleConnect
- [ ] Extend admin/prefill for IsleConnect

### Phase 5: Testing & Launch
- [ ] Seed database with initial entities
- [ ] Test Isabella agent responses
- [ ] Validate Dual-Brain architecture
- [ ] Performance optimization
- [ ] Launch IsleConnect vertical

## Environment Variables Required

```env
# IsleConnect Configuration
ISLECONNECT_DB_INDEX=isle-connect-db
ISLECONNECT_NAMESPACE=isleconnect
ISLECONNECT_ENRICHMENT_MODEL=gpt-4-turbo-preview
ISLECONNECT_EMBEDDING_MODEL=text-embedding-3-large
ISLECONNECT_MAX_RESULTS=20
ISLECONNECT_SIMILARITY_THRESHOLD=0.7
```

## Example Entity Document

```json
{
  "_id": "hotel_001",
  "_type": "hotel",
  "_indexed": "2024-01-15T10:30:00Z",
  "_namespace": "isleconnect",
  
  "hotelId": "hotel_001",
  "hotelName": "The Royal Hotel",
  "starRating": 4,
  "amenities": [
    {
      "category": "wellness",
      "name": "Spa & Wellness Center",
      "description": "Full-service spa with Victorian-era inspired treatments",
      "premium": true
    }
  ],
  "building_history": "Built in 1832 as a coaching inn, The Royal Hotel has hosted Queen Victoria herself during her frequent visits to the Isle. The building's Georgian façade conceals centuries of stories...",
  
  "sovereignNarrative": {
    "story": "Where Victorian elegance meets modern luxury, The Royal stands as a testament to the island's golden age of tourism...",
    "atmosphere": "Stepping through the mahogany doors is like entering a living museum where every portrait has a story and every room whispers of past grandeur...",
    "culturalContext": "The hotel remains central to Ventnor's identity, its terraces overlooking the same views that inspired Keats and Dickens...",
    "localLegends": [
      "The Ghost of Lady Pemberton still walks the third floor corridor",
      "Churchill's secret wartime meetings in the wine cellar"
    ]
  },
  
  "architectsLedger": {
    "createdAt": "2024-01-15T10:30:00Z",
    "updatedAt": "2024-01-15T10:30:00Z",
    "createdBy": "prefill-dossier",
    "lastModifiedBy": "prefill-dossier",
    "dataSource": "official-website-scrape",
    "verificationStatus": "verified",
    "enrichmentScore": 95,
    "aiEnhancements": [
      {
        "timestamp": "2024-01-15T10:30:00Z",
        "model": "gpt-4-turbo-preview",
        "modifications": ["Added historical context", "Enhanced narrative elements"]
      }
    ],
    "revision": 1,
    "signature": "sha256:7d865e959b2466918c9863afca942d0fb89d7c9ac0c99bafc3749504ded97730"
  }
}
```

## Success Metrics

- **Data Completeness**: >90% of fields populated for each entity
- **Enrichment Score**: Average >85 across all entities
- **Query Response Time**: <500ms for semantic searches
- **Isabella Accuracy**: >95% relevant responses from DataVault
- **User Satisfaction**: >4.5/5 rating for travel recommendations

## Notes for Developers

1. **Dual-Brain Consistency**: Always ensure both Sovereign Narrative and Architect's Ledger are populated for every entity.

2. **Digital Twin Tracking**: The architectsLedger must be updated with every modification to maintain data integrity.

3. **Isabella Integration**: The Isabella agent relies on the specific field structure defined here. Any schema changes must be reflected in her master prompt.

4. **Incremental Enrichment**: Entities can be progressively enhanced over time. Track enrichment scores to identify entities needing attention.

5. **Local Context Priority**: IsleConnect prioritizes deep local knowledge over broad coverage. Quality over quantity.
