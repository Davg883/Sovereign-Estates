import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { APIProvider, useApiIsLoaded } from '@vis.gl/react-google-maps';
import {
  CompositeLocation,
  LocationEntry,
  PriceRange,
  buildFilterOptions,
  derivePriceRange,
} from './mapUtils';
// Static map data - no API calls needed
import { sovereignFleurSVG, buyKeyFleurSVG, rentKeyTagSVG } from './MapIcons';
import { MAP_CONFIG } from '../config/maps';
import { normalizePoint } from '../utils/geoConverter';

const ensureAbsoluteImageUrl = (url?: string | null): string | undefined => {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  return trimmed;
};

interface MapProps {
<<<<<<< HEAD
  onMapSelect: (prompt: string) => void;
  itinerary?: Array<{ name: string; lat: number; lng: number; placeId: string }>;
  filterType?: string;
=======
    onMapSelect: (prompt: string) => void;
    onLocationSelect?: (title: string) => void;
    itinerary?: Array<{ name: string; lat: number; lng: number; placeId: string }>;
    filterType?: string; // Optional prop for external filter control
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
}

interface SelectedLocationState {
  location: CompositeLocation;
  entry: LocationEntry;
  isExpanded: boolean;
}

type ListingType = 'all' | 'sale' | 'rent';

const {
  center: DEFAULT_CENTER,
  zoom: DEFAULT_ZOOM,
  bounds: DEFAULT_BOUNDS,
} = MAP_CONFIG;
const MIN_PRICE = 250_000;
const MAX_PRICE = 12_000_000;

export const SOVEREIGN_ESTATES_LIGHT_STYLE = [
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#F9F6F2' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#E3E4E8' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#D4AF37' }, { lightness: -5 }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#E3D6C4' }] },
  { featureType: 'road.local', elementType: 'geometry', stylers: [{ color: '#F4E8D4' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#4A5B6E' }] },
  { featureType: 'transit.line', elementType: 'geometry', stylers: [{ color: '#D8C9B0' }] },
  { featureType: 'administrative', elementType: 'labels.text.fill', stylers: [{ color: '#1D2A38' }] },
  { featureType: 'road', elementType: 'labels.text.stroke', stylers: [{ color: '#F9F6F2' }] },
];

const bedroomOptions = [0, 3, 4, 5, 6];

const formatCurrency = (price?: number | null, display?: string | null): string => {
  if (display) {
    return display;
  }
  if (price && price > 0) {
    return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(price);
  }
  return 'Price on application';
};

const extractHeroImage = (location: CompositeLocation, entry: LocationEntry): string | undefined => {
  const entryImage = entry.imageUrls?.[0]?.url;
  if (entryImage) return entryImage;
  const galleryImage = location.imageGallery?.[0]?.url;
  if (galleryImage) return galleryImage;
  return location.heroImageUrl || undefined;
};

// Parse an SVG string into a proper SVGElement (avoids any innerHTML edge cases)
const svgFromString = (svg: string): SVGElement => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svg.trim(), 'image/svg+xml');
  return doc.documentElement as unknown as SVGElement;
};

const createMarkerElement = (location: CompositeLocation): HTMLElement => {
  const isSovereign = location.isSovereignListing || location.sovereignTier === 'sovereign';
  const listingType = location.entries[0]?.propertyStatus?.toLowerCase().includes('rent') || location.entries[0]?.propertyStatus?.toLowerCase().includes('let') ? 'rent' :
                      location.entries[0]?.propertyStatus?.toLowerCase().includes('sale') || location.entries[0]?.propertyStatus?.toLowerCase().includes('buy') ? 'buy' : 'all';

  let svgIcon = '';
  let iconColor = '#1D2A38'; // Default ring color

  if (isSovereign) {
    svgIcon = sovereignFleurSVG({ size: 22 });            // gold by default
    iconColor = '#D4AF37';
  } else if (listingType === 'buy') {
    svgIcon = buyKeyFleurSVG({ size: 22, stroke: '#1D2A38' });
    iconColor = '#1D2A38';
  } else if (listingType === 'rent') {
    svgIcon = rentKeyTagSVG({ size: 22, stroke: '#1D2A38' });
    iconColor = '#1D2A38';
  } else {
    // fallback to buy-key silhouette for unknown status
    svgIcon = buyKeyFleurSVG({ size: 22, stroke: '#1D2A38' });
    iconColor = '#1D2A38';
  }

  const marker = document.createElement('div');
  marker.setAttribute('data-marker', 'sovereign');
  const surface = isSovereign ? '#F6EEDB' : '#F9F6F2'; // Background color for marker

<<<<<<< HEAD
  // Build DOM nodes explicitly to ensure SVG renders in all environments
  const outer = document.createElement('div');
  outer.style.cssText = `
      width:44px;
      height:44px;
      border-radius:50%;
      background:${surface};
      border:3px solid ${iconColor};
      box-shadow:0 14px 28px rgba(29,42,56,0.26);
      display:flex;
      align-items:center;
      justify-content:center;
      position:relative;
      overflow:visible;
  `;
  const svgEl = svgFromString(svgIcon);
  // Ensure sizing in case the generator omitted it
  if (!svgEl.getAttribute('width')) svgEl.setAttribute('width', '22');
  if (!svgEl.getAttribute('height')) svgEl.setAttribute('height', '22');
  svgEl.style.display = 'block';
  outer.appendChild(svgEl);
  marker.appendChild(outer);
  return marker;
=======
    return (
        <div
            className="w-full max-w-md bg-gradient-to-b from-black/95 to-black/90 text-white"
            style={{ maxHeight: '450px', overflowY: 'auto' }}
        >
            {/* Header with location name */}
            <header className="p-3 border-b border-[#D4AF37]/20 bg-black/50 sticky top-0 z-10">
                <h3 className="font-serif-elegant text-base text-[#FFD700]">
                    {location.location_name || 'Sovereign Location'}
                </h3>
                {location.location_address && (
                    <p className="text-xs text-gray-400 mt-1">{location.location_address}</p>
                )}
            </header>

            {/* Entry Tags */}
            {location.entries.length > 1 && (
                <div className="p-3 border-b border-[#D4AF37]/10">
                    <div className="flex flex-wrap gap-2">
                        {location.entries.map((entry) => (
                            <button
                                key={entry.id}
                                onClick={() => onSelectEntry(entry.id)}
                                className={`px-3 py-1 rounded-full text-xs transition-all ${
                                    location.selectedEntryId === entry.id
                                        ? 'bg-[#FFD700] text-black font-semibold'
                                        : 'bg-[#D4AF37]/20 text-[#FFD700] hover:bg-[#D4AF37]/30'
                                } flex items-center gap-1`}
                            >
                                <span>{getIconForType(entry.type)}</span>
                                <span>{entry.type || 'Info'}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Selected Entry Content */}
            <div className="p-3 border-b border-[#D4AF37]/10">
                <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg">{getIconForType(selectedEntry?.type)}</span>
                    <h4 className="font-serif-elegant text-sm text-[#FFD700]">{selectedEntry?.title}</h4>
                </div>
                <p className="text-gray-300 text-xs leading-relaxed italic whitespace-pre-wrap">
                    "{displayContent}"
                </p>
                {selectedEntry?.url && (
                    <a 
                        href={selectedEntry.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block mt-2 text-xs text-blue-400 hover:text-blue-300"
                    >
                        Learn more →
                    </a>
                )}
            </div>

            {/* Live Google Places Data */}
            {placeDetails && (
                <div className="p-3">
                    <div className="flex items-center gap-2 mb-2">
                        <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
                            <path
                                fillRule="evenodd"
                                d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
                                clipRule="evenodd"
                            />
                        </svg>
                        <h4 className="font-serif-elegant text-sm text-blue-400">Live Intelligence</h4>
                    </div>

                    {isLoadingDetails && (
                        <div className="flex items-center justify-center py-4">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#FFD700]" />
                        </div>
                    )}

                    {!isLoadingDetails && placeDetails && (
                        <div className="space-y-3">
                            {placeDetails.photos && placeDetails.photos.length > 0 && (
                                <div className="relative">
                                    <div
                                        ref={scrollContainerRef}
                                        className="flex gap-2 overflow-x-auto scrollbar-hide"
                                        style={{ scrollbarWidth: 'none' }}
                                    >
                                        {placeDetails.photos.slice(0, 5).map((photo, idx) => (
                                            <img
                                                key={idx}
                                                src={getPhotoUrl(photo.name, 300)}
                                                alt={`Photo ${idx + 1}`}
                                                className="h-24 min-w-[150px] object-cover rounded"
                                            />
                                        ))}
                                    </div>
                                    {placeDetails.photos.length > 1 && (
                                        <div className="absolute inset-y-0 left-0 right-0 flex items-center justify-between px-1 pointer-events-none">
                                            <button
                                                onClick={() => scrollPhotos('left')}
                                                className="pointer-events-auto bg-black/60 text-white rounded-full p-1 text-xs"
                                            >
                                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => scrollPhotos('right')}
                                                className="pointer-events-auto bg-black/60 text-white rounded-full p-1 text-xs"
                                            >
                                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                </svg>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="flex items-center gap-3 flex-wrap text-xs">
                                {(() => {
                                    const rating = placeDetails?.rating;
                                    const ratingLabel = (rating !== null && rating !== undefined && typeof rating === 'number') 
                                        ? rating.toFixed(1) 
                                        : null;
                                    
                                    return ratingLabel && (
                                        <div className="flex items-center gap-1">
                                            <span className="text-yellow-400">★</span>
                                            <span className="font-semibold">{ratingLabel}</span>
                                            {placeDetails.userRatingsTotal && (
                                                <span className="text-gray-400">({placeDetails.userRatingsTotal.toLocaleString()})</span>
                                            )}
                                        </div>
                                    );
                                })()}
                                {placeDetails.currentOpeningHours?.openNow !== undefined && (
                                    <div
                                        className={`px-2 py-0.5 rounded-full text-xs ${
                                            placeDetails.currentOpeningHours.openNow
                                                ? "bg-green-500/20 text-green-400"
                                                : "bg-red-500/20 text-red-400"
                                        }`}
                                    >
                                        {placeDetails.currentOpeningHours.openNow ? "Open" : "Closed"}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Actions Footer */}
            <footer className="p-3 border-t border-[#D4AF37]/20 bg-black/50 space-y-2">
                <div className="grid grid-cols-3 gap-2 text-xs">
                    <button
                        onClick={onToggleExpanded}
                        className="px-2 py-1.5 bg-blue-500/20 border border-blue-400/30 rounded-full text-blue-300 flex items-center justify-center gap-1"
                    >
                        {location.isExpanded ? 'Show Less' : 'Discover'}
                    </button>
                    <button
                        onClick={onGetDirections}
                        className="px-2 py-1.5 bg-[#D4AF37]/20 border border-[#D4AF37]/30 rounded-full text-[#FFD700] flex items-center justify-center gap-1"
                    >
                        {isLoadingRoute ? (
                            <span className="flex items-center gap-1">
                                <span className="animate-spin h-3 w-3 border-b border-[#FFD700] rounded-full" />
                                Loading
                            </span>
                        ) : (
                            'Directions'
                        )}
                    </button>
                    <button
                        onClick={() => onAskIsabella(`Tell me about ${selectedEntry?.title || location.location_name}`)}
                        className="px-2 py-1.5 bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-full text-[#FFD700] flex items-center justify-center gap-1"
                    >
                        Ask Isabella
                    </button>
                </div>

                {routeInfo && (
                    <div className="p-2 bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded space-y-1.5">
                        <div className="flex justify-between text-xs">
                            <span className="text-gray-300">Distance:</span>
                            <span className="text-[#FFD700] font-semibold">{(routeInfo.distanceMeters / 1000).toFixed(1)} km</span>
                        </div>
                        <div className="flex justify-between text-xs">
                            <span className="text-gray-300">Duration:</span>
                            <span className="text-[#FFD700] font-semibold">{routeInfo.duration.replace('s', ' mins')}</span>
                        </div>
                        <a
                            href={getNavigationDeepLink(
                                location.location_lat,
                                location.location_lng,
                                location.location_name || 'Location',
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full px-3 py-1.5 bg-green-500/20 border border-green-400/30 rounded-full text-green-300 text-xs text-center"
                        >
                            Start Navigation
                        </a>
                    </div>
                )}
            </footer>
        </div>
    );
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
};

const FilterPanel: React.FC<{
  locations: CompositeLocation[];
  priceRange: PriceRange;
  activeRange: PriceRange;
  onPriceChange: (range: PriceRange) => void;
  bedroomMin: number;
  onBedroomChange: (value: number) => void;
  selectedTown: string;
  onTownChange: (value: string) => void;
  listingType: ListingType;
  onListingTypeChange: (type: ListingType) => void;
}> = ({ locations, priceRange, activeRange, onPriceChange, bedroomMin, onBedroomChange, selectedTown, onTownChange, listingType, onListingTypeChange }) => {
  const townOptions = useMemo(() => buildFilterOptions(locations), [locations]);

  return (
    <div className="absolute top-4 left-4 z-20 w-72 rounded-3xl bg-[#FFFFFF]/90 shadow-sovereign p-4 space-y-4 border border-[#E1D9CE]">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#5B6B7C]">Listing Type</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(['all', 'sale', 'rent'] as const).map((type) => (
            <button
              key={type}
              onClick={() => onListingTypeChange(type)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                listingType === type
                  ? 'bg-[#1D2A38] text-[#F9F6F2] border-[#1D2A38]'
                  : 'border-[#D4AF37]/50 text-[#1D2A38] bg-white'
              }`}
            >
              {type === 'all' ? 'All' : type === 'sale' ? 'Buy' : 'Rent'}
            </button>
          ))}
        </div>
<<<<<<< HEAD
      </div>
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#5B6B7C]">Locale</p>
        <select
          value={selectedTown}
          onChange={(event) => onTownChange(event.target.value)}
          className="mt-2 w-full rounded-full border border-[#D4AF37]/40 bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
        >
          {townOptions.map((town) => (
            <option key={town} value={town}>
              {town}
            </option>
          ))}
        </select>
      </div>
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#5B6B7C]">Price band (GBP)</p>
        <div className="mt-2 flex gap-2">
          <div className="flex-1">
            <label className="text-[11px] text-[#5B6B7C]">Min</label>
            <input
              type="number"
              value={Math.round(activeRange.min)}
              min={priceRange.min}
              max={activeRange.max}
              step={25000}
              onChange={(event) => onPriceChange({ min: Number(event.target.value), max: activeRange.max })}
              className="mt-1 w-full rounded-full border border-[#D4AF37]/40 px-3 py-1.5 text-sm text-[#1D2A38]"
=======
    );
};

// Loading Status Checker Component
const ApiLoadingGuard: React.FC<MapProps> = (props) => {
    const apiLoaded = useApiIsLoaded();

    if (!apiLoaded) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="flex flex-col items-center text-center text-gray-200">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-[#FFD700] mb-4"></div>
                    <p className="font-serif-elegant text-lg text-[#FFD700]">
                        Charting the Enchanted Atlas...
                    </p>
                </div>
            </div>
        );
    }

    return <MapContent {...props} />;
};

// Main Map Component
const MapContent: React.FC<MapProps> = ({ onMapSelect, onLocationSelect, itinerary, filterType }) => {
    const { theme } = useTheme();
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapInstanceRef = useRef<google.maps.Map | null>(null);
    const [mapInitialized, setMapInitialized] = useState(false);
    
    // State for filtering
    const [activeFilter, setActiveFilter] = useState<string>(filterType || 'All');
    const [compositeLocations, setCompositeLocations] = useState<CompositeLocation[]>([]);
    
    // State for selected location
    const [selectedLocation, setSelectedLocation] = useState<SelectedLocationState | null>(null);
    const [placeDetails, setPlaceDetails] = useState<PlaceDetails | null>(null);
    const [isLoadingPlaceDetails, setIsLoadingPlaceDetails] = useState(false);
    const [routeInfo, setRouteInfo] = useState<RouteDetails | null>(null);
    const [isLoadingRoute, setIsLoadingRoute] = useState(false);
    const [userLocation, setUserLocation] = useState<{lat: number; lng: number} | null>(null);
    
    const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
    const routePolylineRef = useRef<google.maps.Polyline | null>(null);
    const markerRefs = useRef<Map<string, google.maps.marker.AdvancedMarkerElement>>(new Map());
    const reactRootRef = useRef<ReactDOM.Root | null>(null);

    // Update filter when external prop changes
    useEffect(() => {
        if (filterType) {
            setActiveFilter(filterType);
        }
    }, [filterType]);

    // Get available types from all locations
    const availableTypes = useMemo(() => {
        const types = new Set<string>();
        compositeLocations.forEach(loc => {
            loc.entries.forEach(entry => {
                if (entry.type) types.add(entry.type);
            });
        });
        return Array.from(types).sort();
    }, [compositeLocations]);

    // Filter locations based on active filter
    const filteredLocations = useMemo(() => {
        if (activeFilter === 'All') {
            return compositeLocations;
        }
        return compositeLocations.filter(location =>
            location.entries.some(entry => entry.type === activeFilter)
        );
    }, [compositeLocations, activeFilter]);

    // Initialize map
    useEffect(() => {
        console.log('Map initialization starting with theme:', theme);

        if (!mapContainerRef.current) {
            console.log('No map container ref - skipping initialization');
            return;
        }

        if (mapInstanceRef.current) {
            handleInfoWindowClose();
        }

        markerRefs.current.forEach((marker) => {
            marker.map = null;
        });
        markerRefs.current.clear();

        if (routePolylineRef.current) {
            routePolylineRef.current.setMap(null);
            routePolylineRef.current = null;
        }

        mapInstanceRef.current = null;
        infoWindowRef.current = null;

        setMapInitialized(false);

        const lightMapId = 'e0df9c01f40e23d5b6c6f64a';
        const darkMapId = 'e0df9c01f40e23d598a19585';
        const activeMapId = theme === 'dark' ? darkMapId : lightMapId;

        const mapConfig: google.maps.MapOptions = {
            center: DEFAULT_CENTER,
            zoom: 11,
            mapId: activeMapId,
            disableDefaultUI: true,
            zoomControl: true,
            mapTypeControl: true,
            mapTypeControlOptions: {
                mapTypeIds: ['roadmap', 'satellite'],
                style: window.google.maps.MapTypeControlStyle.DROPDOWN_MENU,
                position: window.google.maps.ControlPosition.TOP_RIGHT,
            },
            gestureHandling: 'greedy',
            clickableIcons: true,
        };

        console.log('Creating map with config:', mapConfig);
        const map = new window.google.maps.Map(mapContainerRef.current, mapConfig);
        console.log('Map created successfully with Map ID:', activeMapId);

        mapInstanceRef.current = map;

        const infoWindow = new window.google.maps.InfoWindow({
            maxWidth: 450,
        });
        infoWindowRef.current = infoWindow;

        const infoWindowCloseListener = window.google.maps.event.addListener(infoWindow, 'closeclick', () => {
            handleInfoWindowClose();
        });

        setMapInitialized(true);

        return () => {
            setMapInitialized(false);
            handleInfoWindowClose();

            if (infoWindowCloseListener) {
                window.google.maps.event.removeListener(infoWindowCloseListener);
            }

            if (infoWindowRef.current) {
                infoWindowRef.current.close();
                infoWindowRef.current = null;
            }

            if (reactRootRef.current) {
                reactRootRef.current.unmount();
                reactRootRef.current = null;
            }

            markerRefs.current.forEach((marker) => {
                marker.map = null;
            });
            markerRefs.current.clear();

            if (routePolylineRef.current) {
                routePolylineRef.current.setMap(null);
                routePolylineRef.current = null;
            }

            mapInstanceRef.current = null;
        };
    }, [theme]);

    // Fetch composite locations on mount
    useEffect(() => {
        fetchCompositeMapLocations()
            .then((locations) => setCompositeLocations(locations))
            .catch((error) => console.error('Failed to fetch composite locations:', error));
    }, []);

    // Render markers for filtered locations
    useEffect(() => {
        if (!mapInitialized || !mapInstanceRef.current) return;

        // Clear existing markers
        markerRefs.current.forEach(marker => marker.map = null);
        markerRefs.current.clear();

        // Create markers for filtered locations
        filteredLocations.forEach((location) => {
            if (!mapInstanceRef.current) return;

            const markerContent = document.createElement('div');
            markerContent.innerHTML = createCustomMarkerHTML(location, 40);
            markerContent.style.cursor = 'pointer';

            const marker = new window.google.maps.marker.AdvancedMarkerElement({
                map: mapInstanceRef.current,
                position: { lat: location.location_lat, lng: location.location_lng },
                content: markerContent,
                title: location.location_name || 'Sovereign Location',
            });

            marker.addListener('click', () => {
                handleMarkerClick(location, marker);
            });

            markerRefs.current.set(location.location_id, marker);
        });

    }, [mapInitialized, filteredLocations]);

    const handleInfoWindowClose = () => {
        setSelectedLocation(null);
        setPlaceDetails(null);
        setIsLoadingPlaceDetails(false);
        clearRoute();
        if (reactRootRef.current) {
            reactRootRef.current.unmount();
            reactRootRef.current = null;
        }
    };

    const handleMarkerClick = async (location: CompositeLocation, marker: google.maps.marker.AdvancedMarkerElement) => {
        const initialSelection: SelectedLocationState = { 
            ...location, 
            isExpanded: false,
            selectedEntryId: location.entries[0]?.id || null
        };
        setSelectedLocation(initialSelection);
        setPlaceDetails(null);
        setRouteInfo(null);
        setIsLoadingRoute(false);

        if (infoWindowRef.current && mapInstanceRef.current) {
            const content = document.createElement('div');
            content.id = 'infowindow-content';

            if (reactRootRef.current) {
                reactRootRef.current.unmount();
            }
            reactRootRef.current = ReactDOM.createRoot(content);

            infoWindowRef.current.setContent(content);
            infoWindowRef.current.open({
                map: mapInstanceRef.current,
                anchor: marker,
            });
        }

        if (!location.location_place_id) {
            console.warn('No valid place ID for this location. Skipping API call.');
            setIsLoadingPlaceDetails(false);
            return;
        }

        setIsLoadingPlaceDetails(true);

        try {
            const details = await fetchPlaceDetails(location.location_place_id);
            setPlaceDetails(details);
        } catch (error) {
            console.error('Failed to fetch place details:', error);
            setPlaceDetails(null);
        } finally {
            setIsLoadingPlaceDetails(false);
        }
    };

    const updateInfoWindowContent = () => {
        if (!selectedLocation || !reactRootRef.current) {
            return;
        }

        reactRootRef.current.render(
            <CompositeInfoWindowContent
                location={selectedLocation}
                placeDetails={placeDetails}
                isLoadingDetails={isLoadingPlaceDetails}
                routeInfo={routeInfo}
                isLoadingRoute={isLoadingRoute}
                onSelectEntry={(entryId) => {
                    setSelectedLocation(prev => prev ? { ...prev, selectedEntryId: entryId } : prev);
                }}
                onToggleExpanded={() => {
                    setSelectedLocation(prev => prev ? { ...prev, isExpanded: !prev.isExpanded } : prev);
                }}
                onGetDirections={handleGetDirections}
                onAskIsabella={(prompt) => {
                    // Pass the location title to parent for context
                    if (onLocationSelect) {
                        const selectedEntry = selectedLocation.entries.find(e => e.id === selectedLocation.selectedEntryId);
                        const title = selectedEntry?.title || selectedLocation.location_name || '';
                        onLocationSelect(title);
                    }
                    onMapSelect(prompt);
                    if (infoWindowRef.current) {
                        infoWindowRef.current.close();
                    }
                    handleInfoWindowClose();
                }}
>>>>>>> 82706f19fd8f8c10089bfc31469384ced8386982
            />
          </div>
          <div className="flex-1">
            <label className="text-[11px] text-[#5B6B7C]">Max</label>
            <input
              type="number"
              value={Math.round(activeRange.max)}
              min={activeRange.min}
              max={priceRange.max}
              step={25000}
              onChange={(event) => onPriceChange({ min: activeRange.min, max: Number(event.target.value) })}
              className="mt-1 w-full rounded-full border border-[#D4AF37]/40 px-3 py-1.5 text-sm text-[#1D2A38]"
            />
          </div>
        </div>
      </div>
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-[#5B6B7C]">Bedrooms</p>
        <div className="mt-2 grid grid-cols-4 gap-2">
          {bedroomOptions.map((count) => (
            <button
              key={count}
              onClick={() => onBedroomChange(count)}
              className={`rounded-full border px-2 py-1 text-xs font-semibold transition-colors ${
                bedroomMin === count
                  ? 'bg-[#1D2A38] text-[#F9F6F2] border-[#1D2A38]'
                  : 'border-[#D4AF37]/50 text-[#1D2A38] bg-white'
              }`}
            >
              {count === 0 ? 'Any' : `${count}+`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

const InfoWindowCard: React.FC<{
  state: SelectedLocationState;
  onToggleExpanded: () => void;
  onSelectEntry: (entry: LocationEntry) => void;
  onRequestStory: (prompt: string) => void;
}> = ({ state, onToggleExpanded, onSelectEntry, onRequestStory }) => {
  const { location, entry, isExpanded } = state;
  const [showDescriptionModal, setShowDescriptionModal] = useState(false);
  const hero = ensureAbsoluteImageUrl(extractHeroImage(location, entry));
  
  // Get all images from both entry and location
  const allImageCandidates = [
    hero,
    ...(entry.imageUrls?.map((img) => ensureAbsoluteImageUrl(img.url)) || []),
    ...(location.imageGallery?.map((img) => ensureAbsoluteImageUrl(img.url)) || []),
  ];
  const allImages = allImageCandidates
    .filter((url): url is string => typeof url === 'string')
    .filter((url, index, self) => self.indexOf(url) === index); // Remove duplicates
  
  const otherEntries = location.entries.filter((candidate) => candidate.id !== entry.id);
  const priceLabel = formatCurrency(entry.priceValue ?? location.priceValue, entry.priceDisplay ?? location.priceDisplay);
  const bedrooms = entry.bedrooms ?? location.bedrooms;
  const baths = entry.bathrooms ?? location.bathrooms;
  const squareFeet = entry.squareFootage ?? location.squareFootage;
  const address = location.location_address || 'Isle of Wight';
  const propertyType = entry.propertyType ?? location.propertyType ?? 'Residence';
  const propertyStatus = entry.propertyStatus ?? location.propertyStatus;
  const propertyUrl = entry.url;
  
  // Determine if it's for rent or sale
  const statusLower = (propertyStatus ?? '').toLowerCase();
  const listingTypeLabel = statusLower.includes('rent') || statusLower.includes('let') ? 'For Rent' : 
                          statusLower.includes('sale') || statusLower.includes('buy') ? 'For Sale' : 
                          propertyStatus || 'Available';

  return (
    <>
      <div className="w-[320px] rounded-3xl overflow-hidden bg-white text-[#1D2A38] shadow-2xl cursor-auto">
        {/* Scrollable Image Gallery */}
        {allImages.length > 0 && (
          <div className="h-40 w-full bg-[#E6E4DC] overflow-x-auto cursor-grab active:cursor-grabbing">
            <div className="flex h-full gap-1" style={{ width: `${allImages.length * 320}px` }}>
              {allImages.map((imgUrl, idx) => (
                <div key={idx} className="h-full w-[320px] flex-shrink-0">
                  <img src={imgUrl} alt={`${location.location_name ?? entry.title} ${idx + 1}`} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          </div>
        )}
      <div className="p-4 space-y-3">
        <div>
          <p className="uppercase text-xs tracking-[0.18em] text-[#5B6B7C]">{propertyType}</p>
          <h3 className="font-serif-elegant text-xl leading-tight">{entry.title || location.location_name}</h3>
          {propertyUrl ? (
            <a 
              href={propertyUrl} 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-sm text-[#D4AF37] hover:underline cursor-pointer"
            >
              {address}
            </a>
          ) : (
            <p className="text-sm text-[#5B6B7C]">{address}</p>
          )}
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-[#F4E8D4] px-3 py-2">
          <span className="font-semibold">{priceLabel}</span>
          <div className="flex gap-3 text-xs font-semibold">
            {bedrooms && <span>{bedrooms}+ bd</span>}
            {baths && <span>{baths}+ ba</span>}
            {squareFeet && <span>{squareFeet.toLocaleString()} sq ft</span>}
          </div>
        </div>
        {isExpanded && propertyStatus && (
          <div className="rounded-2xl bg-[#1D2A38]/5 px-3 py-2 border border-[#D4AF37]/30">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.16em] text-[#5B6B7C]">Status</span>
              <span className="text-sm font-semibold text-[#1D2A38]">{listingTypeLabel}</span>
            </div>
          </div>
        )}
        <div className="max-h-24 overflow-y-auto text-sm leading-relaxed text-[#38475A] pr-2 scrollbar-thin scrollbar-thumb-[#D4AF37]/30 scrollbar-track-transparent cursor-text">
          {entry.summary || entry.narrativeContent || 'A Sovereign Estates highlight awaiting its next custodian.'}
        </div>
        {otherEntries.length > 0 && (
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#5B6B7C] mb-1">Additional narratives</p>
            <div className="flex flex-wrap gap-2">
              {otherEntries.map((option) => (
                <button
                  key={option.id}
                  onClick={() => onSelectEntry(option)}
                  className="rounded-full border border-[#D4AF37]/40 px-3 py-1 text-xs hover:border-[#D4AF37]"
                >
                  {option.title}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-2">
          <div className="flex gap-2">
            <button
              onClick={() => setShowDescriptionModal(true)}
              className="flex-1 rounded-full bg-[#1D2A38] px-3 py-2 text-sm font-semibold text-[#F9F6F2] hover:bg-[#2A3B4D] cursor-pointer"
            >
              Full Description
            </button>
            <button
              onClick={() => {
                const prompt = `Tell me more about ${entry.title || location.location_name}. I'd like to know about the property details, location, and what makes it special.`;
                onRequestStory(prompt);
              }}
              className="flex-1 rounded-full border border-[#D4AF37] px-3 py-2 text-sm font-semibold text-[#1D2A38] hover:bg-[#D4AF37] hover:text-white cursor-pointer"
            >
              Ask Isabella
            </button>
          </div>
          {propertyUrl && (
            <a
              href={propertyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center rounded-full bg-[#D4AF37] px-3 py-2 text-sm font-semibold text-white hover:bg-[#B8941F] cursor-pointer"
            >
              View on Agent's Site →
            </a>
          )}
        </div>
      </div>
    </div>
    
    {/* Description Modal */}
    {showDescriptionModal && (
      <div 
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
        onClick={() => setShowDescriptionModal(false)}
      >
        <div 
          className="max-w-2xl max-h-[90vh] rounded-3xl bg-white shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between px-6 pt-6 pb-4 flex-shrink-0 border-b border-[#E1D9CE]">
            <div>
              <p className="uppercase text-xs tracking-[0.18em] text-[#5B6B7C]">Property Description</p>
              <h3 className="font-serif-elegant text-2xl text-[#1D2A38]">{entry.title || location.location_name}</h3>
            </div>
            <button 
              onClick={() => setShowDescriptionModal(false)}
              className="text-[#5B6B7C] hover:text-[#1D2A38] text-2xl leading-none flex-shrink-0"
            >
              ×
            </button>
          </div>
          <div className="flex-1 overflow-y-scroll px-6 py-4 text-[#38475A] leading-relaxed scrollbar-thin scrollbar-thumb-[#D4AF37]/40 scrollbar-track-[#E1D9CE]/20 cursor-text scroll-smooth" style={{ minHeight: '0' }}>
            {entry.narrativeContent ? (
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#5B6B7C] mb-4 font-semibold">Full Narrative</p>
                <div className="text-sm leading-relaxed whitespace-pre-wrap break-words text-justify">{entry.narrativeContent}</div>
              </div>
            ) : (entry as any).text ? (
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#5B6B7C] mb-4 font-semibold">Full Details</p>
                <div className="text-sm leading-relaxed whitespace-pre-wrap break-words text-justify">{(entry as any).text}</div>
              </div>
            ) : entry.summary ? (
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[#5B6B7C] mb-4 font-semibold">Summary</p>
                <div className="text-sm leading-relaxed whitespace-pre-wrap break-words text-justify">{entry.summary}</div>
              </div>
            ) : (
              <p className="text-sm text-center py-8">A Sovereign Estates highlight awaiting its next custodian.</p>
            )}
          </div>
          <div className="px-6 pb-6 flex-shrink-0 border-t border-[#E1D9CE] pt-4">
            <button 
              onClick={() => setShowDescriptionModal(false)}
              className="w-full rounded-full bg-[#1D2A38] px-4 py-3 text-sm font-semibold text-[#F9F6F2] hover:bg-[#2A3B4D] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    )}
  </>
  );
};

const itinerariesAreEqual = (a?: MapProps['itinerary'], b?: MapProps['itinerary']) => {
  if (a === b) return true;
  if (!a || !b) {
    return !a && !b;
  }
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    const current = a[index];
    const next = b[index];
    if (
      current.name !== next.name ||
      current.lat !== next.lat ||
      current.lng !== next.lng ||
      current.placeId !== next.placeId
    ) {
      return false;
    }
  }
  return true;
};

const areMapPropsEqual = (prev: MapProps, next: MapProps) =>
  prev.onMapSelect === next.onMapSelect &&
  prev.filterType === next.filterType &&
  itinerariesAreEqual(prev.itinerary, next.itinerary);

function MapCanvasInner({ onMapSelect, itinerary }: MapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const infoWindowRootRef = useRef<ReactDOM.Root | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  // No caching needed - all data is static

  const [locations, setLocations] = useState<CompositeLocation[]>([]);
  const [priceRange, setPriceRange] = useState<PriceRange>({ min: MIN_PRICE, max: MAX_PRICE });
  const [activeRange, setActiveRange] = useState<PriceRange>({ min: MIN_PRICE, max: MAX_PRICE });
  const [selectedTown, setSelectedTown] = useState<string>('All Destinations');
  const [bedroomMin, setBedroomMin] = useState<number>(0);
  const [listingType, setListingType] = useState<ListingType>('all');
  const [selectedState, setSelectedState] = useState<SelectedLocationState | null>(null);
  const [placeDetails] = useState<null>(null);
  const [hoveredLocation, setHoveredLocation] = useState<CompositeLocation | null>(null);

  const mapId = (import.meta as any).env?.VITE_GOOGLE_MAP_ID;

  useEffect(() => {
    let isMounted = true;

    const loadLocations = async () => {
      try {
        const response = await fetch('/api/map-locations');
        if (!response.ok) {
          throw new Error(`Failed to load map locations (status ${response.status})`);
        }
        const data = await response.json();
        const fetched = Array.isArray(data.locations) ? (data.locations as CompositeLocation[]) : [];
        if (!isMounted) return;
        setLocations(fetched);
        const derived = derivePriceRange(fetched);
        setPriceRange(derived);
        setActiveRange(derived);
      } catch (error) {
        console.error('[Map] Failed to load map locations:', error);
      }
    };

    loadLocations();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }
    if (window.google?.maps) {
      const mapOptions: google.maps.MapOptions = {
        center: DEFAULT_CENTER,
        zoom: DEFAULT_ZOOM,
        disableDefaultUI: true,
        zoomControl: true,
      };

      if (mapId) {
        mapOptions.mapId = mapId;
      } else {
        mapOptions.styles = SOVEREIGN_ESTATES_LIGHT_STYLE;
      }

      mapRef.current = new window.google.maps.Map(containerRef.current, mapOptions);
      infoWindowRef.current = new window.google.maps.InfoWindow();
      if (DEFAULT_BOUNDS) {
        const initialBounds = new window.google.maps.LatLngBounds(
          DEFAULT_BOUNDS.southWest,
          DEFAULT_BOUNDS.northEast,
        );
        mapRef.current.fitBounds(initialBounds, 80);
      }
    }
  }, [mapId]);

  const filteredLocations = useMemo(() => {
    return locations.filter((location) => {
      const matchesTown = selectedTown === 'All Destinations' || location.location_name === selectedTown;
      if (!matchesTown) {
        return false;
      }
      return location.entries.some((entry) => {
        const price = entry.priceValue ?? location.priceValue;
        const bedrooms = entry.bedrooms ?? location.bedrooms ?? 0;
        const status = (entry.propertyStatus ?? location.propertyStatus ?? '').toLowerCase();
        
        const matchesPrice = !price || (price >= activeRange.min && price <= activeRange.max);
        const matchesBedrooms = bedroomMin === 0 || bedrooms >= bedroomMin;
        const matchesListingType = listingType === 'all' || 
          (listingType === 'sale' && (status.includes('sale') || status.includes('buy') || status.includes('for sale'))) ||
          (listingType === 'rent' && (status.includes('rent') || status.includes('let') || status.includes('to let')));
        
        return matchesPrice && matchesBedrooms && matchesListingType;
      });
    });
  }, [locations, selectedTown, activeRange, bedroomMin, listingType]);

  const closeInfoWindow = useCallback(() => {
    if (infoWindowRef.current) {
      infoWindowRef.current.close();
    }
    if (infoWindowRootRef.current) {
      infoWindowRootRef.current.unmount();
      infoWindowRootRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    markersRef.current.forEach((marker) => marker.map = null);
    markersRef.current = [];

    filteredLocations.forEach((location) => {
      const markerElement = createMarkerElement(location);
      const marker = new window.google.maps.marker.AdvancedMarkerElement({
        map: mapRef.current!,
        position: { lat: location.location_lat, lng: location.location_lng },
        content: markerElement,
        title: location.location_name || location.entries[0]?.title || 'Sovereign Listing',
      });
      marker.addListener('click', () => {
        const entry = location.entries[0];
        setSelectedState({ location, entry, isExpanded: false });
        mapRef.current?.panTo({ lat: location.location_lat, lng: location.location_lng });
      });
      
      // Add hover listeners for preview card
      marker.addListener('mouseenter', () => {
        setHoveredLocation(location);
      });
      
      marker.addListener('mouseleave', () => {
        setHoveredLocation(null);
      });
      
      markersRef.current.push(marker);
    });

    if (filteredLocations.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      filteredLocations.forEach((location) => bounds.extend({ lat: location.location_lat, lng: location.location_lng }));
      mapRef.current.fitBounds(bounds, 80);
    } else if (DEFAULT_BOUNDS) {
      const defaultBounds = new window.google.maps.LatLngBounds(
        DEFAULT_BOUNDS.southWest,
        DEFAULT_BOUNDS.northEast,
      );
      mapRef.current.fitBounds(defaultBounds, 80);
    } else {
      mapRef.current.setCenter(DEFAULT_CENTER);
      mapRef.current.setZoom(DEFAULT_ZOOM);
    }
  }, [filteredLocations]);

  useEffect(() => {
    if (itinerary && itinerary.length && mapRef.current) {
      const normalizedStops = itinerary
        .map((stop) => normalizePoint({ lat: stop.lat, lng: stop.lng }))
        .filter((point): point is { lat: number; lng: number } => point !== null);
      if (normalizedStops.length) {
        const bounds = new window.google.maps.LatLngBounds();
        normalizedStops.forEach((point) => bounds.extend(point));
        mapRef.current.fitBounds(bounds, 60);
      }
    }
  }, [itinerary]);

  useEffect(() => {
    if (!selectedState || !mapRef.current || !infoWindowRef.current) {
      return;
    }

    const container = document.createElement('div');
    if (infoWindowRootRef.current) {
      infoWindowRootRef.current.unmount();
    }
    infoWindowRootRef.current = ReactDOM.createRoot(container);
    infoWindowRootRef.current.render(
      <InfoWindowCard
        state={selectedState}
        onToggleExpanded={() => setSelectedState((prev) => prev ? { ...prev, isExpanded: !prev.isExpanded } : prev)}
        onSelectEntry={(entry) => setSelectedState((prev) => prev ? { ...prev, entry } : prev)}
        onRequestStory={(prompt) => {
          onMapSelect(prompt);
          closeInfoWindow();
        }}
      />
    );

    infoWindowRef.current.setContent(container);
    infoWindowRef.current.setPosition({
      lat: selectedState.location.location_lat,
      lng: selectedState.location.location_lng,
    });
    infoWindowRef.current.open({ map: mapRef.current });

    // NO API CALLS - Map works entirely offline

    return () => {
      if (infoWindowRootRef.current) {
        const root = infoWindowRootRef.current;
        infoWindowRootRef.current = null;
        setTimeout(() => {
          root.unmount();
        }, 0);
      }
    };
  }, [selectedState, onMapSelect, closeInfoWindow]);

  useEffect(() => {
    return () => {
      closeInfoWindow();
      markersRef.current.forEach((marker) => marker.map = null);
      markersRef.current = [];
    };
  }, [closeInfoWindow]);

  // No place details needed - everything works offline

  return (
    <div className="relative h-full w-full">
      <FilterPanel
        locations={locations}
        priceRange={priceRange}
        activeRange={activeRange}
        onPriceChange={(range) => setActiveRange(range)}
        bedroomMin={bedroomMin}
        onBedroomChange={setBedroomMin}
        selectedTown={selectedTown}
        onTownChange={setSelectedTown}
        listingType={listingType}
        onListingTypeChange={setListingType}
      />
      <div ref={containerRef} className="h-full w-full rounded-3xl" />
      
      {/* Hover Preview Card */}
      {hoveredLocation && (
        <div className="absolute top-4 right-4 z-30 w-72 rounded-2xl bg-white shadow-2xl overflow-hidden cursor-pointer hover:shadow-3xl transition-shadow">
          <HoverPreviewCard location={hoveredLocation} />
        </div>
      )}
    </div>
  );
}

const HoverPreviewCard: React.FC<{ location: CompositeLocation }> = ({ location }) => {
  const entry = location.entries[0];
  const hero = ensureAbsoluteImageUrl(extractHeroImage(location, entry));
  const priceLabel = formatCurrency(entry.priceValue ?? location.priceValue, entry.priceDisplay ?? location.priceDisplay);
  const bedrooms = entry.bedrooms ?? location.bedrooms;

  return (
    <>
      {hero && (
        <div className="h-32 w-full bg-[#E6E4DC] overflow-hidden">
          <img src={hero} alt={entry.title || location.location_name} className="h-full w-full object-cover" />
        </div>
      )}
      <div className="p-4 space-y-2">
        <h3 className="font-serif-elegant text-lg font-semibold text-[#1D2A38] line-clamp-2">{entry.title || location.location_name}</h3>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#D4AF37]">{priceLabel}</span>
          {bedrooms && <span className="text-sm text-[#5B6B7C]">{bedrooms}+ bed</span>}
        </div>
      </div>
    </>
  );
}

const MapCanvas = React.memo<MapProps>(MapCanvasInner, areMapPropsEqual);
MapCanvas.displayName = 'MapCanvas';

const ApiLoadingGuard: React.FC<MapProps> = (props) => {
  const apiLoaded = useApiIsLoaded();
  if (!apiLoaded) {
    return (
      <div className="flex h-full items-center justify-center rounded-3xl border border-[#E1D9CE] bg-white/80 shadow-sovereign">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#D4AF37] border-t-transparent" />
          <p className="font-serif-elegant text-lg text-[#1D2A38]">Calibrating the Sovereign Atlas…</p>
        </div>
      </div>
    );
  }
  return <MapCanvas {...props} />;
};

const MapComponentInner: React.FC<MapProps> = (props) => {
  const mapsApiKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY;
  if (!mapsApiKey) {
    return (
      <div className="flex h-full flex-col rounded-3xl border border-[#E1D9CE] bg-white/85 shadow-sovereign text-center text-[#1D2A38]">
        <div className="p-6">
          <h2 className="font-serif-elegant text-2xl">The Sovereign Atlas</h2>
          <p className="mt-2 text-sm">Please add VITE_GOOGLE_MAPS_API_KEY to initialise the Atlas.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col rounded-[36px] border border-[#E1D9CE] bg-[#FDFBF7]/90 shadow-sovereign">
      <header className="flex items-center justify-between border-b border-[#E1D9CE] px-6 py-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C]">Sovereign Estates</p>
          <h2 className="font-serif-elegant text-2xl text-[#1D2A38]">The Sovereign Atlas</h2>
        </div>
        <div className="text-right text-xs text-[#4A5B6E]">
          <p>Engineered trust · Modern heritage · Waterfront mastery</p>
        </div>
      </header>
      <div className="relative flex-1 overflow-hidden rounded-b-[36px]">
        <APIProvider apiKey={mapsApiKey} libraries={['marker', 'geometry']}>
          <ApiLoadingGuard {...props} />
        </APIProvider>
      </div>
    </div>
  );
};

export const MapComponent = React.memo<MapProps>(MapComponentInner, areMapPropsEqual);
MapComponent.displayName = 'MapComponent';
