export interface MapLatLngLiteral {
  lat: number;
  lng: number;
}

export interface MapRegionConfig {
  center: MapLatLngLiteral;
  zoom: number;
  bounds?: {
    southWest: MapLatLngLiteral;
    northEast: MapLatLngLiteral;
  };
}

type EnvGetter = () => string | undefined;

type RuntimeEnv = Record<string, string | undefined>;

const getMetaEnv = (): RuntimeEnv | undefined => {
  if (typeof import.meta !== 'undefined') {
    const meta: unknown = import.meta;
    if (typeof meta === 'object' && meta !== null && 'env' in (meta as Record<string, unknown>)) {
      return (meta as ImportMeta & { env: RuntimeEnv }).env;
    }
  }
  return undefined;
};

const getEnvValue: EnvGetter = () => {
  const metaEnv = getMetaEnv();
  if (metaEnv && typeof metaEnv.VITE_APP_REGION === 'string') {
    return metaEnv.VITE_APP_REGION;
  }
  if (typeof process !== 'undefined') {
    return process.env.APP_REGION;
  }
  return undefined;
};

const getEnvNumber = (keys: string[]): number | undefined => {
  const metaEnv = getMetaEnv();
  for (const key of keys) {
    const rawValue =
      (metaEnv ? metaEnv[key] : undefined) ??
      (typeof process !== 'undefined' ? process.env[key] : undefined);
    if (rawValue === undefined) {
      continue;
    }
    if (typeof rawValue === 'string' && rawValue.trim().length === 0) {
      continue;
    }
    const numeric = Number(rawValue);
    if (Number.isFinite(numeric)) {
      return numeric;
    }
  }
  return undefined;
};

const sanitizeCoordinate = (value: number | undefined, fallback: number, min: number, max: number) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  if (value < min || value > max) {
    return fallback;
  }
  return value;
};

const sanitizeZoom = (value: number | undefined, fallback: number) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  if (value < 3 || value > 20) {
    return fallback;
  }
  return value;
};

const REGION_KEY = (getEnvValue() ?? 'ISLE_OF_WIGHT').toUpperCase();

const DEFAULT_REGIONS: Record<string, MapRegionConfig> = {
  ISLE_OF_WIGHT: {
    center: { lat: 50.68, lng: -1.3 },
    zoom: 11,
    bounds: {
      southWest: { lat: 50.57, lng: -1.43 },
      northEast: { lat: 50.78, lng: -1.12 },
    },
  },
  LAKE_COMO: {
    center: { lat: 45.992, lng: 9.254 },
    zoom: 11,
    bounds: {
      southWest: { lat: 45.78, lng: 8.88 },
      northEast: { lat: 46.18, lng: 9.5 },
    },
  },
};

const overrideable = DEFAULT_REGIONS[REGION_KEY] ?? DEFAULT_REGIONS.ISLE_OF_WIGHT;

const resolvedCenterLat = getEnvNumber(['VITE_MAP_DEFAULT_LAT', 'MAP_DEFAULT_LAT']);
const resolvedCenterLng = getEnvNumber(['VITE_MAP_DEFAULT_LNG', 'MAP_DEFAULT_LNG']);
const resolvedZoom = getEnvNumber(['VITE_MAP_DEFAULT_ZOOM', 'MAP_DEFAULT_ZOOM']);

const resolvedBounds =
  overrideable.bounds && {
    southWest: {
      lat: sanitizeCoordinate(getEnvNumber(['VITE_MAP_BOUND_SW_LAT', 'MAP_BOUND_SW_LAT']), overrideable.bounds.southWest.lat, -90, 90),
      lng: sanitizeCoordinate(getEnvNumber(['VITE_MAP_BOUND_SW_LNG', 'MAP_BOUND_SW_LNG']), overrideable.bounds.southWest.lng, -180, 180),
    },
    northEast: {
      lat: sanitizeCoordinate(getEnvNumber(['VITE_MAP_BOUND_NE_LAT', 'MAP_BOUND_NE_LAT']), overrideable.bounds.northEast.lat, -90, 90),
      lng: sanitizeCoordinate(getEnvNumber(['VITE_MAP_BOUND_NE_LNG', 'MAP_BOUND_NE_LNG']), overrideable.bounds.northEast.lng, -180, 180),
    },
  };

export const MAP_REGION = REGION_KEY;

export const MAP_CONFIG: MapRegionConfig = {
  center: {
    lat: sanitizeCoordinate(resolvedCenterLat, overrideable.center.lat, -90, 90),
    lng: sanitizeCoordinate(resolvedCenterLng, overrideable.center.lng, -180, 180),
  },
  zoom: sanitizeZoom(resolvedZoom, overrideable.zoom),
  bounds: resolvedBounds ?? overrideable.bounds,
};

export const getMapConfig = (): MapRegionConfig => MAP_CONFIG;
