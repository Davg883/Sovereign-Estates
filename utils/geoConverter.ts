export interface GeoPoint {
  lat: number;
  lng: number;
}

export type GeoInput = GeoPoint | [number, number] | string;

const LAT_LNG_DELIMITER = /[,|:\s]+/;

const coerceNumber = (value: unknown): number | undefined => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric)) {
      return numeric;
    }
  }
  return undefined;
};

const fromTuple = (input: [number, number]): GeoPoint | null => {
  const [lat, lng] = input;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return { lat, lng };
};

const fromString = (input: string): GeoPoint | null => {
  const [latRaw, lngRaw] = input.split(LAT_LNG_DELIMITER);
  const lat = coerceNumber(latRaw);
  const lng = coerceNumber(lngRaw);
  if (lat === undefined || lng === undefined) {
    return null;
  }
  return { lat, lng };
};

export const normalizePoint = (input: GeoInput): GeoPoint | null => {
  if (Array.isArray(input)) {
    return fromTuple(input);
  }
  if (typeof input === 'string') {
    return fromString(input);
  }
  if (input && typeof input === 'object' && 'lat' in input && 'lng' in input) {
    const lat = coerceNumber((input as GeoPoint).lat);
    const lng = coerceNumber((input as GeoPoint).lng);
    if (lat === undefined || lng === undefined) {
      return null;
    }
    return { lat, lng };
  }
  return null;
};

export const normalizeSequence = (inputs: GeoInput[]): GeoPoint[] =>
  inputs
    .map((value) => normalizePoint(value))
    .filter((point): point is GeoPoint => point !== null);

export const calculateBoundingBox = (points: GeoPoint[]): { southWest: GeoPoint; northEast: GeoPoint } | null => {
  if (!points.length) {
    return null;
  }

  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;
  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;

  points.forEach(({ lat, lng }) => {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
  });

  if (!Number.isFinite(minLat) || !Number.isFinite(maxLat) || !Number.isFinite(minLng) || !Number.isFinite(maxLng)) {
    return null;
  }

  return {
    southWest: { lat: minLat, lng: minLng },
    northEast: { lat: maxLat, lng: maxLng },
  };
};

export const getMapFitBoundsLiteral = (points: GeoInput[]): { southWest: GeoPoint; northEast: GeoPoint } | null => {
  const normalized = normalizeSequence(points);
  return calculateBoundingBox(normalized);
};

