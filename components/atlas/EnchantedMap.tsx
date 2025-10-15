'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MarkerClusterer, type Renderer } from '@googlemaps/markerclusterer';
import InfoWindow from './InfoWindow';

type TraceRecord = {
  id: string;
  entity: {
    type: string;
    title: string;
    url: string;
  };
  location: {
    coordinates: {
      lat: number;
      lng: number;
    };
    googlePlaceId: string;
  };
  metadata: {
    tags: string[];
  };
  narrative: {
    summary: string;
  };
};

type ApiCompositeLocation = {
  location_id?: string | null;
  location_name?: string | null;
  location_address?: string | null;
  location_place_id?: string | null;
  location_lat?: number | null;
  location_lng?: number | null;
  entries?: Array<{
    id?: string | null;
    type?: string | null;
    title?: string | null;
    summary?: string | null;
    narrativeContent?: string | null;
    url?: string | null;
    tags?: string[] | null;
    associatedPlaceIds?: string[] | null;
  }> | null;
};

type EnchantedMapProps = {
  onSelectLocation?: (record: TraceRecord) => void;
  focusPlaceId?: string | null;
};

const DEFAULT_CENTER = { lat: 50.68, lng: -1.3 };

// HARDCODED MOCK DATA - Direct injection for guaranteed demo functionality
const HARDCODED_MOCK_LOCATIONS: TraceRecord[] = [
  {
    id: 'demo-white-hart-ryde',
    entity: {
      type: 'PUB',
      title: 'The White Hart Inn - Pub in Ryde',
      url: '#',
    },
    location: {
      coordinates: { lat: 50.7273, lng: -1.1619 },
      googlePlaceId: 'ChIJX-wF3UqKdEgRygmZupWwKZQ',
    },
    metadata: {
      tags: ['pub', 'food', 'traditional'],
    },
    narrative: {
      summary: 'A beloved Ryde institution since 1834, The White Hart weaves maritime heritage with modern hospitality. Isabella notes the oak-beamed bar where sailors once charted their courses now serves craft ales alongside tales of the Solent.',
    },
  },
  {
    id: 'demo-spyglass-ventnor',
    entity: {
      type: 'PUB',
      title: 'The Spyglass Inn',
      url: '#',
      },
    location: {
      coordinates: { lat: 50.5893, lng: -1.2072 },
      googlePlaceId: 'ChIJudwpg9JidEgRle44Giy5PYU',
    },
    metadata: {
      tags: ['pub', 'seafood', 'views'],
    },
    narrative: {
      summary: 'Perched on Ventnor\'s dramatic Undercliff, this smugglers\' haunt turned gastropub commands breathtaking views across St. Catherine\'s Deep. Isabella recommends the sunset terrace where Victorian poets found inspiration in the same panoramas.',
    },
  },
  {
    id: 'demo-needles',
    entity: {
      type: 'ATTRACTION',
      title: 'The Needles',
      url: '#',
    },
    location: {
      coordinates: { lat: 50.6639, lng: -1.5893 },
      googlePlaceId: 'ChIJ7VCjpWsLdkgR8VuTw-vJw4k',
    },
    metadata: {
      tags: ['landmark', 'nature', 'iconic'],
    },
    narrative: {
      summary: 'These magnificent chalk sentinels have guarded the western approaches for millennia. Isabella reveals how their distinctive red and white lighthouse, built in 1859, witnessed countless ships navigate these treacherous waters during the age of sail.',
    },
  },
];

const TYPE_COLOURS: Record<string, string> = {
  PUB: '#E2A70B',
  RESTAURANT: '#C34343',
  ACCOMMODATION: '#0E639C',
  ATTRACTION: '#6A4FB7',
  EVENT: '#FF6B6B',
  EXPERIENCE: '#9B59B6',
  Unspecified: '#5D5D5D',
};

const getSurveyorMarkSVG = (type: string) => {
  const colour = TYPE_COLOURS[type] ?? TYPE_COLOURS.Unspecified;

  return `
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="rgba(0,0,0,0.35)"/>
        </filter>
      </defs>
      <circle cx="24" cy="24" r="20" fill="${colour}" stroke="rgba(255,255,255,0.35)" stroke-width="2" filter="url(#glow)"/>
      <path d="M24 12 L27.8 18.2 L24 16.6 L20.2 18.2 Z" fill="white"/>
      <circle cx="24" cy="26" r="5" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.4)" stroke-width="1.5"/>
    </svg>
  `;
};

const formatTypeLabel = (value: string) =>
  value
    .toLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const normalizeType = (value?: string | null) =>
  value?.trim().replace(/\s+/g, '_').toUpperCase() ?? '';

// Define the authoritative list of types (matching database cleanup)
const AUTHORITATIVE_TYPES = new Set(['PUB', 'RESTAURANT', 'ACCOMMODATION', 'ATTRACTION', 'EVENT', 'EXPERIENCE']);

const TYPE_LABEL_OVERRIDES: Record<string, string> = {
  PUB: 'Pub & Restaurant',
  PUB_RESTAURANT: 'Pub & Restaurant',
  RESTAURANT: 'Restaurant',
  ACCOMMODATION: 'Accommodation',
  ATTRACTION: 'Attraction',
  EVENT: 'Event',
  EXPERIENCE: 'Experience',
};

const IGNORED_TYPES = new Set(['', 'UNSPECIFIED', 'ALL', 'ALL_LOCATIONS', 'ALL-LOCATIONS']);

const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_WEEK = MINUTES_PER_DAY * 7;

const padTimeUnit = (value: number) => value.toString().padStart(2, '0');

const toTimeString = (entry?: { hour?: number | null; minute?: number | null } | null): string | null => {
  if (!entry) {
    return null;
  }
  const { hour, minute } = entry;
  if (typeof hour !== 'number' || typeof minute !== 'number') {
    return null;
  }
  return `${padTimeUnit(hour)}${padTimeUnit(minute)}`;
};

const normalizeDay = (value: number) => ((value % 7) + 7) % 7;

const toMinutes = (day: number, hhmm: string) => {
  const normalizedDay = normalizeDay(day);
  const hours = Number.parseInt(hhmm.slice(0, 2), 10);
  const minutes = Number.parseInt(hhmm.slice(2), 10);
  return normalizedDay * MINUTES_PER_DAY + hours * 60 + minutes;
};

const alignWindowAroundReference = (start: number, end: number, reference: number): [number, number] => {
  let adjustedStart = start;
  let adjustedEnd = end;

  if (adjustedEnd <= adjustedStart) {
    adjustedEnd += MINUTES_PER_WEEK;
  }

  while (reference >= adjustedEnd) {
    adjustedStart += MINUTES_PER_WEEK;
    adjustedEnd += MINUTES_PER_WEEK;
  }

  while (reference < adjustedStart) {
    adjustedStart -= MINUTES_PER_WEEK;
    adjustedEnd -= MINUTES_PER_WEEK;
  }

  return [adjustedStart, adjustedEnd];
};

const isOpenNowFromRegular = (place: google.maps.places.Place): boolean | null => {
  const periods = place.regularOpeningHours?.periods;
  const offsetMinutes = place.utcOffsetMinutes;

  if (!periods || typeof offsetMinutes !== 'number') {
    return null;
  }

  const nowUtc = new Date();
  const local = new Date(nowUtc.getTime() + offsetMinutes * 60 * 1000);
  const referenceMinutes =
    local.getUTCDay() * MINUTES_PER_DAY + local.getUTCHours() * 60 + local.getUTCMinutes();

  for (const period of periods) {
    const openPart: any = period.open ?? (period as any).opening ?? null;
    const closePart: any = period.close ?? (period as any).closing ?? null;

    const openDay =
      typeof openPart?.day === 'number'
        ? openPart.day
        : typeof openPart?.dayIndex === 'number'
        ? openPart.dayIndex
        : null;
    const openTime = toTimeString(openPart);

    if (openDay === null || !openTime) {
      continue;
    }

    const closeDayCandidate =
      typeof closePart?.day === 'number'
        ? closePart.day
        : typeof closePart?.dayIndex === 'number'
        ? closePart.dayIndex
        : openDay;
    const closeTime = toTimeString(closePart);

    let start = toMinutes(openDay, openTime);
    let end =
      closeTime && typeof closeDayCandidate === 'number'
        ? toMinutes(closeDayCandidate, closeTime)
        : start + MINUTES_PER_DAY;

    [start, end] = alignWindowAroundReference(start, end, referenceMinutes);

    if (start <= referenceMinutes && referenceMinutes < end) {
      return true;
    }
  }

  return false;
};

const EnchantedMap: React.FC<EnchantedMapProps> = ({ onSelectLocation, focusPlaceId }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const clusterRef = useRef<MarkerClusterer | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const infoWindowRootRef = useRef<Root | null>(null);
  const infoWindowContentRef = useRef<HTMLDivElement | null>(null);
  const infoWindowCloseListenerRef = useRef<google.maps.MapsEventListener | null>(null);
  const infoWindowMapClickListenerRef = useRef<google.maps.MapsEventListener | null>(null);
  const activeInfoWindowRecordRef = useRef<string | null>(null);
  const markerMapRef = useRef<
    Map<string, { marker: google.maps.marker.AdvancedMarkerElement; record: TraceRecord }>
  >(new Map());
  const infoWindowCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const infoWindowAnchorRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const markerLibraryRef = useRef<typeof google.maps.marker | null>(null);
  const placesLibraryRef = useRef<typeof google.maps.places | null>(null);

  const [mapInitialized, setMapInitialized] = useState(false);
  // CRITICAL FIX: Initialize with hardcoded data for immediate rendering
  const [locations, setLocations] = useState<TraceRecord[]>(HARDCODED_MOCK_LOCATIONS);
  const [filteredLocations, setFilteredLocations] = useState<TraceRecord[]>(HARDCODED_MOCK_LOCATIONS);
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typeOptions = useMemo(() => {
    const types = new Map<string, string>();

    locations.forEach((record) => {
      // Enforce standardization and use a readable label
      const normalized = normalizeType(record.entity.type);

      if (AUTHORITATIVE_TYPES.has(normalized)) {
        const label = TYPE_LABEL_OVERRIDES[normalized] || formatTypeLabel(normalized.replace(/_/g, ' '));
        types.set(normalized, label);
      }
    });

    // Return the cleaned list for the dropdown
    return Array.from(types.entries()).map(([value, label]) => ({ value, label }));
  }, [locations]);

  useEffect(() => {
    if (typeof window === 'undefined' || mapRef.current || !mapContainerRef.current) {
      return;
    }

    let isCancelled = false;

    const initializeMap = async () => {
      if (!window.google?.maps?.importLibrary) {
        console.error('Google Maps JavaScript API is not available.');
        return;
      }

      try {
        const [{ Map }, markerLib, placesLib] = await Promise.all([
          window.google.maps.importLibrary('maps') as Promise<{ Map: typeof google.maps.Map }>,
          window.google.maps.importLibrary('marker') as Promise<typeof google.maps.marker>,
          window.google.maps.importLibrary('places') as Promise<typeof google.maps.places>,
        ]);

        if (isCancelled) {
          return;
        }

        markerLibraryRef.current = markerLib;
        placesLibraryRef.current = placesLib;

        mapRef.current = new Map(mapContainerRef.current, {
          center: DEFAULT_CENTER,
          zoom: 11,
          disableDefaultUI: true,
          mapId: (import.meta as any).env?.VITE_GOOGLE_MAP_ID ?? undefined,
        });

        setMapInitialized(true);
      } catch (initializationError) {
        console.error('Failed to initialize Google Maps libraries.', initializationError);
      }
    };

    initializeMap();

    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch('/api/map-locations');

        if (!response.ok) {
          throw new Error(`Failed to fetch map locations. HTTP status: ${response.status}`);
        }

        const responseData: { locations?: ApiCompositeLocation[] } = await response.json();
        const rawLocations = Array.isArray(responseData.locations) ? responseData.locations : [];

        const parsedLocations: TraceRecord[] = rawLocations
          .map((location) => {
            if (
              !location.location_lat ||
              !location.location_lng ||
              !location.location_place_id ||
              !location.entries ||
              !location.entries.length
            ) {
              return null;
            }

            const primaryEntry = location.entries[0];

            return {
              id: primaryEntry?.id ?? location.location_place_id ?? crypto.randomUUID(),
              entity: {
                type: primaryEntry?.type ?? 'Unspecified',
                title: primaryEntry?.title ?? location.location_name ?? 'Unknown Location',
                url: primaryEntry?.url ?? '#',
              },
              location: {
                coordinates: {
                  lat: Number(location.location_lat),
                  lng: Number(location.location_lng),
                },
                googlePlaceId: location.location_place_id,
              },
              metadata: {
                tags: primaryEntry?.tags ?? [],
              },
              narrative: {
                summary: primaryEntry?.summary ?? 'No summary available.',
              },
            };
          })
          .filter(Boolean) as TraceRecord[];

        if (isMounted) {
          setLocations(parsedLocations);
          setFilteredLocations(parsedLocations);
        }
      } catch (fetchError) {
        console.error('Error fetching map locations:', fetchError);
        if (isMounted) {
          setError(
            fetchError instanceof Error ? fetchError.message : 'Unknown error occurred while loading the map.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (activeFilter === 'All') {
      setFilteredLocations(locations);
      return;
    }

    const target = activeFilter;
    setFilteredLocations(
      locations.filter((record) => normalizeType(record.entity.type) === target),
    );
  }, [activeFilter, locations]);

  useEffect(() => {
    if (activeFilter !== 'All' && !typeOptions.some((option) => option.value === activeFilter)) {
      setActiveFilter('All');
    }
  }, [activeFilter, typeOptions]);

  // Hook 3: Initialize the singleton InfoWindow + persistent React root once the map exists.
  useEffect(() => {
    if (!mapInitialized || !mapRef.current || infoWindowRef.current) {
      return;
    }

    const contentDiv = document.createElement('div');
    contentDiv.style.width = '400px';
    contentDiv.style.maxWidth = '90vw';

        const infoWindow = new window.google.maps.InfoWindow({
          content: contentDiv,
          disableAutoPan: true,
          ariaLabel: 'Location Details',
        });

        infoWindowRef.current = infoWindow;
        infoWindowContentRef.current = contentDiv;
        infoWindowRootRef.current = createRoot(contentDiv);

    if (infoWindowCloseListenerRef.current) {
      infoWindowCloseListenerRef.current.remove();
    }

        infoWindowCloseListenerRef.current = infoWindow.addListener('closeclick', () => {
          activeInfoWindowRecordRef.current = null;
          infoWindowRootRef.current?.render(null);
        });

        if (infoWindowMapClickListenerRef.current) {
          infoWindowMapClickListenerRef.current.remove();
        }

        infoWindowMapClickListenerRef.current = infoWindow.addListener('mapclick', (event: google.maps.MapMouseEvent) => {
          if (typeof event.stop === 'function') {
            event.stop();
          }
          if (event.domEvent) {
            event.domEvent.preventDefault();
            event.domEvent.stopPropagation();
          }
          if (infoWindowRef.current && infoWindowAnchorRef.current && mapRef.current) {
            infoWindowRef.current.open(mapRef.current, infoWindowAnchorRef.current);
          }
        });

    return () => {
      infoWindowCloseListenerRef.current?.remove();
      infoWindowCloseListenerRef.current = null;
      infoWindowRef.current?.close();
      infoWindowRef.current = null;
      infoWindowRootRef.current?.render(null);
      infoWindowRootRef.current = null;
      infoWindowContentRef.current = null;
      activeInfoWindowRecordRef.current = null;
    };
  }, [mapInitialized]);

  const handleMarkerClick = useCallback(
    async (marker: google.maps.marker.AdvancedMarkerElement, record: TraceRecord) => {
      const map = mapRef.current;
      const infoWindow = infoWindowRef.current;
      const root = infoWindowRootRef.current;
      const container = infoWindowContentRef.current;

      if (!map || !infoWindow || !root || !container) {
        console.error('InfoWindow infrastructure not ready for marker interaction.');
        return;
      }

      if (infoWindowCloseTimeoutRef.current) {
        clearTimeout(infoWindowCloseTimeoutRef.current);
        infoWindowCloseTimeoutRef.current = null;
      }

      infoWindowAnchorRef.current = marker;

      const requestId = record.id;
      activeInfoWindowRecordRef.current = requestId;

      const { lat, lng } = record.location.coordinates;

      let photos: string[] = [];
      let liveData:
        | {
            rating?: number | null;
            userRatingCount?: number | null;
            openingHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
            businessStatus?: string;
          }
        | null = null;

      const handleClose = () => {
        // CRITICAL FIX: The close must be deferred only if a closure sequence is not already running.
        if (!infoWindowCloseTimeoutRef.current) {
          infoWindowCloseTimeoutRef.current = setTimeout(() => {
            infoWindowRef.current?.close();
            if (infoWindowRootRef.current) {
              infoWindowRootRef.current.render(null);
              infoWindowRootRef.current = null;
            }
            activeInfoWindowRecordRef.current = null;
            infoWindowCloseTimeoutRef.current = null;
            infoWindowAnchorRef.current = null;
          }, 500);
        }
      };

      const renderInfoWindow = (
        contentPhotos: string[],
        contentLiveData: typeof liveData,
      ) => {
        root.render(
          <InfoWindow
            record={record as any}
            photos={contentPhotos}
            liveData={contentLiveData as any}
            onClose={handleClose}
            onAskIsabella={(title) => {
              onSelectLocation?.(record);
              console.log('Ask Isabella about:', title);
            }}
            onDiscover={() => {
              window.open(
                `https://www.google.com/search?q=${encodeURIComponent(`${record.entity.title} Isle of Wight`)}`,
                '_blank',
              );
            }}
            onGetDirections={() => {
              const destination = record.location.googlePlaceId || `${lat},${lng}`;
              window.open(
                `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
                '_blank',
              );
            }}
            onShare={() => {
              if (!navigator.share) {
                return;
              }
              navigator
                .share({
                  title: record.entity.title,
                  text: record.narrative.summary,
                  url: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
                })
                .catch(() => {
                  // Share cancellation is non-fatal; swallow to avoid console noise.
                });
            }}
          />,
        );
      };

      renderInfoWindow([], null);
      infoWindow.setContent(container);
      infoWindow.open(map, marker);

      map.panTo({ lat, lng });
      map.setZoom(Math.max(map.getZoom() ?? 11, 13));

      const placesLib = placesLibraryRef.current ?? window.google?.maps?.places ?? null;

      console.log('[EnchantedMap] Starting Places API fetch for:', record.entity.title, {
        placeId: record.location.googlePlaceId,
        hasPlacesLib: !!placesLib
      });

      if (record.location.googlePlaceId && placesLib) {
        try {
          const PlaceCtor = (placesLib as any).Place as
            | (new (...args: any[]) => google.maps.places.Place)
            | undefined;

          console.log('[EnchantedMap] Using Places API path:', PlaceCtor ? 'Modern Place class' : 'Legacy PlacesService');

          if (PlaceCtor) {
            const place = new PlaceCtor({
              id: record.location.googlePlaceId,
              requestedLanguage: 'en',
              requestedRegion: 'GB',
            });

            const fields = [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'businessStatus',
              'rating',
              'userRatingCount',
              'photos',
              'regularOpeningHours',
              'utcOffsetMinutes',
              'internationalPhoneNumber',
              'nationalPhoneNumber',
            ];

            const detailsResult = await place.fetchFields({ fields });
            const details =
              (detailsResult as { place?: google.maps.places.Place }).place ??
              (detailsResult as unknown as google.maps.places.Place | undefined);

            if (details) {
              if (Array.isArray(details.photos)) {
                photos = details.photos
                  .slice(0, 6)
                  .map((photo) => {
                    const photoAny = photo as any;
                    if (typeof photoAny.getURI === 'function') {
                      return photoAny.getURI({ maxHeight: 300, maxWidth: 400 });
                    }
                    if (typeof photoAny.getUrl === 'function') {
                      return photoAny.getUrl({ maxWidth: 400, maxHeight: 300 });
                    }
                    return null;
                  })
                  .filter((url): url is string => typeof url === 'string' && url.length > 0);
              }

              const rawOpenNow = isOpenNowFromRegular(details);
              const openNow = rawOpenNow === null ? undefined : rawOpenNow;
              const weekdayDescriptions = details.regularOpeningHours?.weekdayDescriptions;
              const openingHours =
                weekdayDescriptions || openNow !== undefined
                  ? {
                      openNow,
                      weekdayDescriptions,
                    }
                  : undefined;

              liveData = {
                rating: details.rating ?? undefined,
                userRatingCount: details.userRatingCount ?? undefined,
                openingHours,
                businessStatus: details.businessStatus ?? undefined,
              };
            }
          } else {
            console.warn('Modern Place class unavailable, falling back to legacy service.');
            const PlacesServiceCtor = (placesLib as any).PlacesService;
            const placesService =
              typeof PlacesServiceCtor === 'function'
                ? new PlacesServiceCtor(map)
                : new window.google.maps.places.PlacesService(map);
            await new Promise<void>((resolve) => {
              placesService.getDetails(
                {
                  placeId: record.location.googlePlaceId,
                  fields: ['photos', 'rating', 'user_ratings_total', 'opening_hours', 'business_status'],
                },
                (place, status) => {
                  if (status === window.google.maps.places.PlacesServiceStatus.OK && place) {
                    if (place.photos) {
                      photos = place.photos
                        .slice(0, 6)
                        .map((photo) =>
                          typeof (photo as any).getUrl === 'function'
                            ? (photo as any).getUrl({ maxWidth: 400, maxHeight: 300 })
                            : null,
                        )
                        .filter((url): url is string => typeof url === 'string' && url.length > 0);
                    }

                  const weekdayDescriptions = place.opening_hours?.weekday_text;
                  const legacyOpenNow = place.opening_hours?.isOpen?.();

                  liveData = {
                    rating: place.rating,
                    userRatingCount: place.user_ratings_total,
                    openingHours: place.opening_hours
                      ? {
                          openNow: typeof legacyOpenNow === 'boolean' ? legacyOpenNow : undefined,
                          weekdayDescriptions,
                        }
                      : undefined,
                    businessStatus: place.business_status ?? undefined,
                  };
                }
                  resolve();
                },
              );
            });
          }
        } catch (fetchError) {
          console.error('Error fetching live place details:', fetchError);
        }
      }

      if (activeInfoWindowRecordRef.current !== requestId) {
        return;
      }

      console.log('[EnchantedMap] Rendering InfoWindow with live data:', {
        photos: photos.length,
        liveData,
        record: record.entity.title
      });
      renderInfoWindow(photos, liveData);
    },
    [onSelectLocation],
  );

  useEffect(() => {
    if (!mapInitialized || !mapRef.current) {
      return;
    }

    const map = mapRef.current;
    const markerLib = markerLibraryRef.current ?? window.google?.maps?.marker ?? null;

    if (!markerLib) {
      console.warn('Marker library not available; skipping marker rendering.');
      return;
    }

      markersRef.current.forEach((marker) => {
        marker.map = null;
        if (window.google?.maps?.event) {
          window.google.maps.event.clearInstanceListeners(marker);
        }
      });
    markersRef.current = [];
    markerMapRef.current.clear();

    if (clusterRef.current) {
      clusterRef.current.clearMarkers();
      clusterRef.current = null;
    }

    if (!filteredLocations.length) {
      return;
    }

    const { AdvancedMarkerElement } = markerLib;

    const createMarkerContent = (type: string, size: number) => {
      const wrapper = document.createElement('div');
      wrapper.style.width = `${size}px`;
      wrapper.style.height = `${size}px`;
      wrapper.style.display = 'flex';
      wrapper.style.alignItems = 'center';
      wrapper.style.justifyContent = 'center';
      wrapper.style.pointerEvents = 'auto';
      wrapper.style.cursor = 'pointer';
      wrapper.style.transition = 'transform 0.2s ease';
      wrapper.innerHTML = getSurveyorMarkSVG(type);

      const svg = wrapper.firstElementChild as SVGElement | null;
      if (svg) {
        svg.setAttribute('width', `${size}`);
        svg.setAttribute('height', `${size}`);
        svg.style.display = 'block';
      }

      return wrapper;
    };

    const markers = filteredLocations.map((record) => {
      const { lat, lng } = record.location.coordinates;
      const baseSize = 48;
      const element = createMarkerContent(record.entity.type, baseSize);

      const marker = new AdvancedMarkerElement({
        position: { lat, lng },
        map,
        content: element,
        title: record.entity.title,
      });

      element.addEventListener('mouseenter', () => {
        element.style.transform = 'scale(1.15)';
      });
      element.addEventListener('mouseleave', () => {
        element.style.transform = 'scale(1)';
      });

      marker.addListener('click', () => {
        void handleMarkerClick(marker, record);
      });

      if (record.location.googlePlaceId) {
        markerMapRef.current.set(record.location.googlePlaceId, { marker, record });
      }

      return marker;
    });

    markersRef.current = markers;

    const clusterRenderer: Renderer = {
      render: ({ count, position }) => {
        const isHighDensity = count > 10;
        const backgroundColor = isHighDensity ? 'rgba(255, 215, 0, 0.9)' : 'rgba(30, 40, 50, 0.95)';
        const textColor = isHighDensity ? '#000' : '#FFF';
        const size = 30 + (Math.log(count) / Math.log(10)) * 20;

        const clusterRoot = document.createElement('div');
        clusterRoot.style.cssText = `
          width: ${size}px;
          height: ${size}px;
          background: ${backgroundColor};
          color: ${textColor};
          border-radius: 50%;
          border: 2px solid white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'Suisse Intl', sans-serif;
          font-size: ${size / 3}px;
          font-weight: bold;
          box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
        `;
        clusterRoot.textContent = String(count);

        return new AdvancedMarkerElement({
          position,
          content: clusterRoot,
          zIndex: Number(window.google.maps.Marker?.MAX_ZINDEX ?? 1000) + count,
        });
      },
    };

    clusterRef.current = new MarkerClusterer({
      map,
      markers,
      renderer: clusterRenderer,
    });

    return () => {
      clusterRef.current?.clearMarkers();
      clusterRef.current = null;
      markers.forEach((marker) => {
        marker.map = null;
        if (window.google?.maps?.event) {
          window.google.maps.event.clearInstanceListeners(marker);
        }
      });
    };
  }, [mapInitialized, filteredLocations, handleMarkerClick]);

  useEffect(() => {
    if (!mapInitialized || !mapRef.current || !focusPlaceId) {
      return;
    }

    const markerData = markerMapRef.current.get(focusPlaceId);

    if (!markerData) {
      console.warn(`Map synchronization failed: Marker for Place ID ${focusPlaceId} not found.`);
      return;
    }

    const map = mapRef.current;
    const { marker, record } = markerData;
    const { lat, lng } = record.location.coordinates;

    map.panTo({ lat, lng });
    map.setZoom(16);

    setTimeout(() => {
      if (window.google?.maps?.event) {
        window.google.maps.event.trigger(marker, 'click');
      }
    }, 600);
  }, [mapInitialized, focusPlaceId]);

  useEffect(
    () => () => {
      markersRef.current.forEach((marker) => {
        marker.map = null;
        if (window.google?.maps?.event) {
          window.google.maps.event.clearInstanceListeners(marker);
        }
      });
      markersRef.current = [];

      clusterRef.current?.clearMarkers();
      clusterRef.current = null;

      if (infoWindowRef.current) {
        infoWindowRef.current.close();
        infoWindowRef.current = null;
      }

      if (infoWindowRootRef.current) {
        infoWindowRootRef.current.render(null);
        infoWindowRootRef.current = null;
      }

      infoWindowContentRef.current = null;
      activeInfoWindowRecordRef.current = null;
      if (infoWindowCloseTimeoutRef.current) {
        clearTimeout(infoWindowCloseTimeoutRef.current);
        infoWindowCloseTimeoutRef.current = null;
      }
      infoWindowAnchorRef.current = null;

      if (infoWindowCloseListenerRef.current) {
        infoWindowCloseListenerRef.current.remove();
        infoWindowCloseListenerRef.current = null;
      }

      if (infoWindowMapClickListenerRef.current) {
        infoWindowMapClickListenerRef.current.remove();
        infoWindowMapClickListenerRef.current = null;
      }

      if (mapRef.current && window.google?.maps?.event) {
        window.google.maps.event.clearInstanceListeners(mapRef.current);
      }
    },
    [],
  );

  return (
    <div className="relative h-full w-full">
      {isLoading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40 text-white">
          Loading map locations.
        </div>
      )}
      {error && !isLoading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 text-rose-300">
          {error}
        </div>
      )}

      <div className="absolute top-6 left-6 z-20">
        <div className="relative">
          <select
            value={activeFilter}
            onChange={(event) => setActiveFilter(event.target.value)}
            className="bg-black/70 backdrop-blur-sm text-[#FFD700] font-serif text-lg font-semibold py-3 px-5 pr-12 rounded-lg border border-gray-600 shadow-xl cursor-pointer appearance-none hover:bg-black/90 focus:outline-none focus:ring-2 focus:ring-[#FFD700] focus:border-[#FFD700] transition-all duration-200"
            style={{ letterSpacing: '0.05em' }}
            title="Filter locations by category"
            aria-label="Filter locations by category"
          >
            <option value="All" style={{ backgroundColor: '#1A1A1A', color: '#FFD700' }}>
              ALL LOCATIONS
            </option>
            {typeOptions.map(({ value, label }) => (
              <option
                key={value}
                value={value}
                style={{ backgroundColor: '#1A1A1A', color: '#FFD700' }}
              >
                {label}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#FFD700]">
            
          </span>
        </div>
      </div>

      <div ref={mapContainerRef} className="h-full w-full rounded-[28px] overflow-hidden" />
    </div>
  );
};

export default EnchantedMap;
