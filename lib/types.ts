export interface Coordinate {
  lat: number;
  lng: number;
}

export interface PostalAddress {
  street: string;
  town: string;
  postcode: string;
  country: string;
}

export interface GoldenRecordEntity {
  type: "Entity" | "Event" | "Story" | "Experience" | string;
  title: string;
  url: string;
}

export interface GoldenRecordLocation {
  name: string;
  area: string;
  fullAddress: string;
  placeId: string;
  coordinates: Coordinate;
  postalAddress: PostalAddress;
}

export interface GoldenRecordMetadata {
  sourceUrl: string;
  slug: string;
  tags: string[];
  venuePlaceId?: string;
  venueName?: string;
  associatedPlaceIds?: string[];
}

export interface GoldenRecordNarrative {
  summary: string;
  fullText: string;
}

/**
 * Live data returned from Google Places (New).
 * This is intentionally minimal to satisfy the cost-control mandate.
 */
export interface PlacesLiveData {
  businessStatus?: string;
  openingHours?: {
    openNow?: boolean;
    periods?: Array<{
      openDay?: number;
      closeDay?: number;
      openTime?: string;
      closeTime?: string;
    }>;
    weekdayDescriptions?: string[];
  };
  rating?: number;
  userRatingCount?: number;
}

export interface GoldenRecord {
  chunkId: string;
  entity: GoldenRecordEntity;
  location: GoldenRecordLocation;
  metadata: GoldenRecordMetadata;
  narrative: GoldenRecordNarrative;
  liveData?: PlacesLiveData;
}

export interface LoreContextSnippet {
  topic?: string | null;
  summary?: string | null;
  content?: string | null;
  sourceDocument?: string | null;
  tags?: string[];
}

export interface HybridSearchResult extends GoldenRecord {
  liveData: PlacesLiveData;
  relevanceScore: number;
  navigationUrl?: string;
  loreContext?: LoreContextSnippet | null;
}

export interface HybridSearchResponse {
  results: HybridSearchResult[];
  synthesis: string;
  mapUrl?: string;
}

export interface IntentPayload {
  entity: string | null;
  location: string | null;
  liveConstraint?: string | null;
  originalQuery: string;
}
