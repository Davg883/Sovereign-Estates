import React, { useMemo } from 'react';

import type { GoldenRecord, PlacesLiveData } from '@/lib/types';

interface InfoWindowProps {
  record: GoldenRecord | null;
  liveData?: PlacesLiveData | null;
  photos?: string[];
  onClose: () => void;
  onAskIsabella: (title: string) => void;
  onDiscover?: () => void;
  onGetDirections?: () => void;
  onShare?: () => void;
}

const formatAddress = (record: GoldenRecord) => {
  if (record.location.fullAddress) {
    return record.location.fullAddress;
  }

  const { postalAddress } = record.location;
  if (!postalAddress) {
    return 'Address not available';
  }

  const { street, town, postcode, country } = postalAddress;
  return [street, town, postcode, country].filter(Boolean).join(', ') || 'Address not available';
};

const getBusinessStatusLabel = (liveData?: PlacesLiveData | null) => {
  if (!liveData?.businessStatus) {
    return null;
  }

  const status = liveData.businessStatus.toUpperCase();
  if (status === 'OPERATIONAL') {
    return { label: 'Open', tone: 'open' as const };
  }

  if (status === 'CLOSED_TEMPORARILY') {
    return { label: 'Temporarily Closed', tone: 'temp' as const };
  }

  if (status === 'CLOSED_PERMANENTLY') {
    return { label: 'Closed', tone: 'closed' as const };
  }

  return { label: liveData.businessStatus, tone: 'unknown' as const };
};

const getOpenNow = (liveData?: PlacesLiveData | null) => {
  const openNow = liveData?.openingHours?.openNow;
  if (openNow === undefined) {
    return null;
  }

  return openNow ? 'Open Now' : 'Closed Now';
};

const InfoWindow: React.FC<InfoWindowProps> = ({
  record,
  liveData = null,
  photos = [],
  onClose,
  onAskIsabella,
  onDiscover,
  onGetDirections,
  onShare,
}) => {
  if (!record) {
    return null;
  }

  const cleanTitle = record.entity?.title?.trim() || record.location?.name?.trim() || 'Location Details';
  const cleanAddress = formatAddress(record);
  const summary = record.narrative?.summary?.trim() || 'No summary available.';

  const tags = useMemo(
    () => (Array.isArray(record.metadata?.tags) ? record.metadata.tags.filter(Boolean) : []),
    [record.metadata?.tags],
  );

  const status = useMemo(() => getBusinessStatusLabel(liveData), [liveData]);
  const openNowLabel = useMemo(() => getOpenNow(liveData), [liveData]);

  // --- CRITICAL FIX: Defensive programming for rating field ---
  const rating = liveData?.rating;
  const ratingLabel = (rating !== null && rating !== undefined && typeof rating === 'number') 
    ? rating.toFixed(1) 
    : '—';
  const ratingCount = liveData?.userRatingCount;

  const handleAskIsabella = () => {
    onAskIsabella(cleanTitle);
  };

  const handleGetDirections = () => {
    // FINAL FIX: Direct Google Maps deep link bypasses broken API
    const placeId = record.location?.placeId;
    const lat = record.location?.coordinates?.lat;
    const lng = record.location?.coordinates?.lng;
    
    let destination: string;
    if (placeId) {
      destination = `place_id:${placeId}`;
    } else if (lat !== undefined && lng !== undefined) {
      destination = `${lat},${lng}`;
    } else {
      console.error('No valid destination data available');
      return;
    }
    
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
    window.open(url, '_blank');
  };

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-black/90 text-white shadow-2xl">
      <header className="relative px-4 pb-3 pt-4 border-b border-white/10 bg-black/70">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 rounded-full bg-white/10 p-1 text-white transition hover:bg-white/20"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <h1 className="pr-8 font-serif-elegant text-xl font-semibold text-[#FFD700]">{cleanTitle}</h1>
        <p className="mt-1 text-xs text-gray-300">{cleanAddress}</p>
        {tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {tags.slice(0, 6).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-[#FFD700]/40 bg-[#FFD700]/10 px-2 py-0.5 text-[10px] uppercase tracking-wide text-[#FFD700]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </header>

      <section className="space-y-4 px-4 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#FFD700]/80">Overview</h2>
          <p className="mt-1 text-sm text-gray-200 leading-relaxed">{summary}</p>
        </div>

        {(photos.length > 0 || rating !== undefined || status || openNowLabel) && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-blue-300">Live Intelligence</h3>

            {photos.length > 0 && (
              <div className="mt-2 flex gap-2 overflow-x-auto scrollbar-hide">
                {photos.slice(0, 6).map((url, index) => (
                  <img
                    key={url || index}
                    src={url}
                    alt={`${cleanTitle} photo ${index + 1}`}
                    className="h-24 w-32 flex-shrink-0 rounded-lg object-cover"
                    loading="lazy"
                  />
                ))}
              </div>
            )}

            {(rating !== undefined || status || openNowLabel) && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {/* RATING DISPLAY: Now uses the corrected ratingLabel */}
                {rating !== undefined && (
                  <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 font-semibold text-yellow-300">
                    <span>★</span>
                    <span>{ratingLabel}</span>
                    {ratingCount ? <span className="text-white/60">({ratingCount.toLocaleString()})</span> : null}
                  </span>
                )}
                {status && (
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${
                      status.tone === 'open'
                        ? 'bg-green-500/15 text-green-300'
                        : status.tone === 'temp'
                        ? 'bg-yellow-500/15 text-yellow-300'
                        : status.tone === 'closed'
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-white/10 text-white/70'
                    }`}
                  >
                    {status.label}
                  </span>
                )}
                {openNowLabel && (
                  <span className="rounded-full bg-blue-500/15 px-2 py-1 text-blue-200">{openNowLabel}</span>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <footer className="space-y-2 border-t border-white/10 bg-black/70 px-4 py-3">
        <div className="grid grid-cols-3 gap-2 text-xs">
          <button
            type="button"
            onClick={() => onDiscover?.()}
            className="rounded-full border border-white/20 bg-gray-800 px-3 py-2 font-semibold text-white transition hover:bg-gray-700"
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => onGetDirections?.()}
            className="rounded-full border border-[#FFD700]/40 bg-[#FFD700] px-3 py-2 font-semibold text-black transition hover:bg-[#FFD700]/90"
          >
            Directions
          </button>
          <button
            type="button"
            onClick={handleAskIsabella}
            className="rounded-full border border-white/20 bg-gray-800 px-3 py-2 font-semibold text-white transition hover:bg-gray-700"
          >
            Ask Isabella
          </button>
        </div>
        {onShare && (
          <button
            type="button"
            onClick={onShare}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white/70 transition hover:bg-white/10"
          >
            Share Location
          </button>
        )}
      </footer>
    </div>
  );
};

export default InfoWindow;
