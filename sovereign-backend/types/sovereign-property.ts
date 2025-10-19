/**
 * Sovereign Estates - Enhanced Canonical Property Data Schema
 * Now with "Architect's Ledger" for Dual-Brain RAG System
 */

export interface SovereignProperty {
  // Core Identification
  listing_id: string; // Unique identifier (slug-based)
  source: string; // e.g., "admin/rightmove/spencewillard"
  
  // Location Data
  location: {
    address: string; // Full formatted address
    town: string;
    county: string;
    postcode?: string;
    country: string; // Default: "United Kingdom"
    // Google Places Enrichment (CRITICAL)
    place_id: string;
    latitude: number;
    longitude: number;
  };
  
  // Price Details
  price_details: {
    display: string; // e.g., "£2,750,000" or "£1,350 pcm"
    value: number; // Numeric value for filtering
    currency: string; // Default: "GBP"
    listing_type: "For Sale" | "For Rent" | "To Let" | "Available";
  };
  
  // Property Attributes
  property_attributes: {
    type: string; // e.g., "Apartment", "House", "Huf Haus"
    bedrooms: number | null;
    bathrooms: number | null;
    square_footage: number | null;
    // Feature Flags
    features: {
      hasGarage: boolean;
      hasParking: boolean;
      parkingSpaces?: number;
      hasGarden: boolean;
      gardenType?: string; // "Private", "Shared", "Front & Rear"
      hasSeaView: boolean;
      hasBalcony: boolean;
      hasConservatory: boolean;
      furnished?: "Furnished" | "Unfurnished" | "Part Furnished";
      petFriendly: boolean;
      epcRating?: string; // "A", "B", "C", etc.
      councilTaxBand?: string;
      tenureType?: "Freehold" | "Leasehold";
      yearBuilt?: number;
      hasFireplace: boolean;
      hasOffice: boolean;
      hasUtilityRoom: boolean;
      hasEnSuite: boolean;
      hasCentralHeating: boolean;
      heatingType?: string;
      doubleGlazing: boolean;
      newBuild: boolean;
      chainFree: boolean;
      wheelchairAccessible: boolean;
    };
    // Complete amenities list
    allAmenities?: string[]; // Every single feature mentioned
  };
  
  // Media Assets
  media: {
    hero_image_url: string; // Primary display image
    image_urls: string[]; // All property images (high resolution)
  };
  
  // Textual Content - THE DUAL-BRAIN FOUNDATION
  textual_content: {
    // The Architect's Ledger - GROUND TRUTH (NEW)
    architectsLedger: string; // Complete, unmodified raw description text
    
    // Sovereign Narrative - EMOTIONAL BRAIN
    sovereignTitle: string; // Our elegant, branded title
    sovereignSummary: string; // 1-2 sentence refined summary (British English)
    narrativeContent: string; // 2-3 paragraph eloquent narrative (British English)
    
    // Legacy/Utility
    rawDescription?: string; // Deprecated - use architectsLedger instead
    text_for_embedding: string; // Concatenated text for vector search
  };
  
  // Metadata
  metadata: {
    isSovereignListing: boolean; // True for our curated properties
    sovereignTier: "signature" | "sovereign" | "curated" | "standard";
    originalUrl: string; // Source URL from Rightmove, SpenceWillard, etc.
    createdAt: string; // ISO 8601 timestamp
    updatedAt: string; // ISO 8601 timestamp
    index_name: string; // Which Pinecone index this belongs to
  };
}

/**
 * Request/Response Types for API Endpoints
 */

export interface PrefillDossierRequest {
  url: string;
}

export interface PrefillDossierResponse {
  success: boolean;
  dossier: SovereignProperty;
  message?: string;
  error?: string;
}

export interface UpsertDossierRequest {
  index_name: string;
  dossier: SovereignProperty;
}

export interface UpsertDossierResponse {
  success: boolean;
  listing_id: string;
  message: string;
  error?: string;
}

export interface ChatRequest {
  query: string;
  conversationHistory?: Array<{ role: string; content: string }>;
}

export interface ChatResponse {
  response: string;
  sources?: any[];
  brainUsed?: 'sovereign_narrative' | 'architects_ledger';
  intent?: 'experiential' | 'factual';
  error?: string;
  context?: any[];
}
