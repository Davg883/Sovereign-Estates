/**
 * IsleConnect Entity Definitions
 * The canonical data structures for the IsleConnect travel & tourism platform
 * Each entity includes the architectsLedger field for Digital Twin compliance
 */

/**
 * Enum for event types in the IsleConnect system
 */
export enum EventType {
  Festival = 'Festival',
  Concert = 'Concert',
  Tour = 'Tour'
}

/**
 * Enum for restaurant price ranges
 */
export enum PriceRange {
  Budget = '$',
  Moderate = '$$',
  Upscale = '$$$',
  Luxury = '$$$$'
}

/**
 * Location object for events and venues
 */
export interface Location {
  address: string;
  city: string;
  postalCode?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  landmark?: string;
  region?: string;
}

/**
 * Digital Twin compliance field
 * Tracks the provenance and evolution of each entity
 */
export interface ArchitectsLedger {
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  lastModifiedBy: string;
  dataSource: string;
  verificationStatus: 'pending' | 'verified' | 'enhanced';
  enrichmentScore: number; // 0-100 indicating data completeness
  aiEnhancements?: {
    timestamp: string;
    model: string;
    modifications: string[];
  }[];
  revision: number;
  signature: string; // Digital signature for data integrity
}

/**
 * SovereignEvent Entity
 * Represents cultural events, festivals, concerts, and tours
 */
export interface SovereignEvent {
  // Core identifiers
  eventId: string;
  eventName: string;
  eventType: EventType;
  
  // Temporal properties
  startDate: string; // ISO 8601 format
  endDate: string; // ISO 8601 format
  
  // Spatial properties
  location: Location;
  
  // Content properties
  description: string;
  historical_significance: string;
  
  // Extended properties for rich experiences
  capacity?: number;
  ticketPrice?: {
    currency: string;
    min: number;
    max: number;
  };
  performers?: string[];
  organizer?: string;
  imageUrl?: string;
  websiteUrl?: string;
  tags?: string[];
  accessibility?: string[];
  weatherContingency?: string;
  localTransport?: string[];
  
  // Digital Twin mandate
  architectsLedger: ArchitectsLedger;
}

/**
 * Hotel amenity categories
 */
export interface HotelAmenity {
  category: 'wellness' | 'dining' | 'business' | 'leisure' | 'family' | 'accessibility';
  name: string;
  description?: string;
  premium?: boolean;
}

/**
 * SovereignHotel Entity
 * Represents accommodation establishments with historical context
 */
export interface SovereignHotel {
  // Core identifiers
  hotelId: string;
  hotelName: string;
  
  // Quality indicators
  starRating: 1 | 2 | 3 | 4 | 5;
  
  // Facilities and services
  amenities: HotelAmenity[];
  
  // Historical and cultural context
  building_history: string;
  
  // Extended properties for comprehensive profiles
  location?: Location;
  roomCount?: number;
  roomTypes?: {
    type: string;
    count: number;
    maxOccupancy: number;
  }[];
  checkInTime?: string;
  checkOutTime?: string;
  contactInfo?: {
    phone?: string;
    email?: string;
    website?: string;
  };
  sustainabilityRating?: string;
  localArtConnections?: string;
  architecturalStyle?: string;
  notableGuests?: string[];
  yearEstablished?: number;
  renovationHistory?: {
    year: number;
    description: string;
  }[];
  imageGallery?: string[];
  seasonalRates?: {
    season: string;
    rateMultiplier: number;
  }[];
  partnershipsLocal?: string[];
  
  // Digital Twin mandate
  architectsLedger: ArchitectsLedger;
}

/**
 * Cuisine type classification
 */
export interface CuisineType {
  primary: string;
  secondary?: string[];
  dietary?: ('vegetarian' | 'vegan' | 'gluten-free' | 'halal' | 'kosher')[];
  specialty?: string;
}

/**
 * SovereignRestaurant Entity
 * Represents dining establishments with local culinary context
 */
export interface SovereignRestaurant {
  // Core identifiers
  restaurantId: string;
  restaurantName: string;
  
  // Culinary profile
  servesCuisine: CuisineType | string; // Flexible to accept both structured and simple string
  
  // Economic indicator
  priceRange: PriceRange;
  
  // Cultural and local significance
  local_context: string;
  
  // Extended properties for rich dining profiles
  location?: Location;
  capacity?: {
    indoor: number;
    outdoor?: number;
    private?: number;
  };
  operatingHours?: {
    [key: string]: {
      open: string;
      close: string;
    };
  };
  chefProfile?: {
    name: string;
    bio: string;
    awards?: string[];
  };
  signature_dishes?: {
    name: string;
    description: string;
    price?: number;
    dietary?: string[];
  }[];
  localSourcing?: {
    percentage: number;
    suppliers?: string[];
  };
  ambiance?: string;
  dressCode?: string;
  reservationRequired?: boolean;
  contactInfo?: {
    phone?: string;
    email?: string;
    website?: string;
  };
  reviews?: {
    platform: string;
    rating: number;
    reviewCount: number;
  }[];
  sustainabilityPractices?: string[];
  historicalNotes?: string;
  imageGallery?: string[];
  seasonalMenus?: boolean;
  privateEvents?: boolean;
  deliveryOptions?: string[];
  
  // Digital Twin mandate
  architectsLedger: ArchitectsLedger;
}

/**
 * Aggregated entity for unified search and display
 */
export type IsleConnectEntity = SovereignEvent | SovereignHotel | SovereignRestaurant;

/**
 * Helper type guards for entity discrimination
 */
export const isSovereignEvent = (entity: IsleConnectEntity): entity is SovereignEvent => {
  return 'eventId' in entity && 'eventType' in entity;
};

export const isSovereignHotel = (entity: IsleConnectEntity): entity is SovereignHotel => {
  return 'hotelId' in entity && 'starRating' in entity;
};

export const isSovereignRestaurant = (entity: IsleConnectEntity): entity is SovereignRestaurant => {
  return 'restaurantId' in entity && 'servesCuisine' in entity;
};

/**
 * Metadata for IsleConnect database operations
 */
export interface IsleConnectMetadata {
  indexName: 'isle-connect-db';
  namespace: 'isleconnect';
  version: string;
  lastSync?: string;
  entityCounts?: {
    events: number;
    hotels: number;
    restaurants: number;
  };
}

/**
 * Search and filter parameters for IsleConnect queries
 */
export interface IsleConnectSearchParams {
  entityType?: 'event' | 'hotel' | 'restaurant' | 'all';
  query?: string;
  location?: {
    center: [number, number];
    radiusKm: number;
  };
  dateRange?: {
    start: string;
    end: string;
  };
  priceRange?: PriceRange[];
  starRating?: number[];
  eventType?: EventType[];
  cuisineType?: string[];
  amenities?: string[];
  tags?: string[];
  limit?: number;
  offset?: number;
  sortBy?: 'relevance' | 'date' | 'price' | 'rating' | 'distance';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Response wrapper for IsleConnect API operations
 */
export interface IsleConnectResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  metadata?: {
    timestamp: string;
    requestId: string;
    processingTime: number;
  };
}
