// lib/campaign-types.ts

/**
 * Coordinates interface for geolocation
 */
export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Core interface for seasonal campaign content (e.g., "Isle of Fright")
 * Extends base geospatial data for seamless map integration
 */
export interface HauntedLocation {
  // Unique ID for relational lookup (connects to GoldenRecord chunkId)
  campaignId: string;

  // Core Identity
  entity: {
    type: string; // 'Venue', 'Event', 'Pub', 'Attraction', etc.
    title: string;
    url: string;
  };

  // Core Location Data
  location: {
    coordinates: Coordinates;
    googlePlaceId: string; // Universal key for deep links & live lookup
  };

  // Campaign-Specific Content
  folkloreSummary: string; // Ghost story/lore for pop-ups and cards

  // Monetization Tiering (Crucial for Premium Package)
  isPartnerVenue: boolean; // Flag for paying 'Haunted Venue' partners
  priorityRank: number; // Controls featured placement/pin styling (partners = 100)

  // Campaign CTAs (for affiliate ticketing)
  affiliateLink?: string; // Link to ticket provider (Blackgang Chine, etc.)
}

/**
 * Campaign metadata for managing seasonal content
 */
export interface CampaignMetadata {
  campaignId: string;
  name: string;
  startDate: string;
  endDate: string;
  theme: string;
  slug: string;
}

/**
 * Response type for campaign data API
 */
export interface CampaignDataResponse {
  metadata: CampaignMetadata;
  locations: HauntedLocation[];
}
