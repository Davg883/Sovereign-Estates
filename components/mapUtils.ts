// --- Required Interfaces ---

export interface PriceRange {
  min: number | null;
  max: number | null;
}

// Type definitions (from isabellaService)
export interface PropertyMediaAsset {
  url: string;
  width?: number | null;
  height?: number | null;
  description?: string | null;
}

export interface LocationEntry {
  id: string;
  type: string | null;
  title: string;
  summary: string | null;
  narrativeContent: string | null;
  url: string | null;
  priceDisplay?: string | null;
  priceValue?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  squareFootage?: number | null;
  propertyType?: string | null;
  propertyStatus?: string | null;
  imageUrls?: PropertyMediaAsset[];
}

export interface CompositeLocation {
  location_id: string;
  location_name: string | null;
  location_address: string | null;
  location_place_id: string | null;
  location_lat: number;
  location_lng: number;
  heroImageUrl?: string | null;
  imageGallery?: PropertyMediaAsset[];
  entries: LocationEntry[];
  priceDisplay?: string | null;
  priceValue?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  squareFootage?: number | null;
  propertyType?: string | null;
  propertyStatus?: string | null;
  isSovereignListing?: boolean;
  sovereignTier?: 'signature' | 'sovereign' | 'curated' | 'standard';
}

const MIN_PRICE = 250_000;
const MAX_PRICE = 12_000_000;

// --- FUNCTION 1: BUILD LOCATION FILTERS ---

export const buildFilterOptions = (locations: CompositeLocation[]): string[] => {
  const towns = new Set<string>();

  locations.forEach((loc) => {
    // CRITICAL FIX: Ensure safe access to location name
    if (loc.location_name) {
      towns.add(loc.location_name);
    }
  });

  // Returns a sorted array of unique towns, prefixed by 'All Destinations'
  return ['All Destinations', ...Array.from(towns).sort()];
};

// --- FUNCTION 2: DERIVE PRICE RANGE ---

export const derivePriceRange = (locations: CompositeLocation[]): PriceRange => {
  let min = MAX_PRICE;
  let max = MIN_PRICE;

  locations.forEach((loc) => {
    const values = loc.entries
      .map((entry) => entry.priceValue ?? loc.priceValue ?? null)
      .filter((val): val is number => typeof val === 'number');
    values.forEach((value) => {
      min = Math.min(min, value);
      max = Math.max(max, value);
    });
  });

  if (!Number.isFinite(min) || min === MAX_PRICE) min = MIN_PRICE;
  if (!Number.isFinite(max) || max === MIN_PRICE) max = MAX_PRICE;
  if (min > max) {
    return { min: MIN_PRICE, max: MAX_PRICE };
  }

  return { min, max };
};
