import React, { useCallback, useMemo, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  AdminEntryPayload,
  AdminPrefillEntry,
  fetchAdminPrefill,
  submitAdminEntry,
  deleteUrlFromPinecone,
} from '../services/adminService';

interface StructuredLocation {
  name: string;
  formatted_address: string;
  place_id: string;
  lat: number;
  lng: number;
}

type AdminFormState = AdminEntryPayload & {
  priceValueInput?: string;
  bedroomsInput?: string;
  bathroomsInput?: string;
  squareFootageInput?: string;
  heroImageUrl?: string;
};

const DEFAULT_GALLERY_URLS = [
  'https://images.sovereign-estates.com/albion/front.jpg',
  'https://images.sovereign-estates.com/albion/library.jpg',
];

const defaultState: AdminFormState = {
  title: '',
  id: '',
  url: '',
  location: '',
  summary: '',
  content: '',
  type: 'Property',
  tags: '',
  priceDisplay: '',
  priceValueInput: '',
  priceValue: undefined,
  bedrooms: undefined,
  bedroomsInput: '',
  bathrooms: undefined,
  bathroomsInput: '',
  squareFootage: undefined,
  squareFootageInput: '',
  propertyType: '',
  propertyStatus: '',
  isSovereignListing: false,
  sovereignTier: 'standard',
  heroImageUrl: '',
};

const suggestionDefaults: Record<string, string> = {
  title: 'The Albion Estate Residence',
  id: 'albion-estate',
  url: 'https://sovereignestates.uk/listings/the-albion',
  location: 'Freshwater Bay, Isle of Wight',
  summary: 'An ocean-facing manor crafted for contemporary heritage seekers.',
  content:
    'The Albion Residence crowns Freshwater Bay with cinematic Solent views, marrying 19th-century romanticism with bespoke sustainability detailing. Private terraces, a torchlit winter garden, and curated library suites invite Sovereign members into a timeless narrative of accessible luxury.',
  priceDisplay: 'Guide Price GBP 2,750,000',
  priceValueInput: '2750000',
  bedroomsInput: '5',
  bathroomsInput: '4',
  squareFootageInput: '4200',
  propertyType: 'Waterfront Residence',
  propertyStatus: 'Available',
  heroImageUrl: 'https://images.sovereign-estates.com/albion/hero.jpg',
};

const PROPERTY_PREFILL_TYPE = 'venue' as const;

const sanitizeUrl = (value: string) => value.trim();

const sanitizeNumberInput = (value?: string) => {
  if (!value) return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
};

const PlaceAutocompleteInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  onPlaceSelect: (location: StructuredLocation) => void;
  placeholder?: string;
}> = ({ value, onChange, onPlaceSelect, placeholder }) => {
  const places = useMapsLibrary('places');
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!places || !inputRef.current) {
      return;
    }

    const autocompleteInstance = new places.Autocomplete(inputRef.current, {
      componentRestrictions: { country: 'gb' },
      fields: ['place_id', 'name', 'formatted_address', 'geometry'],
    });

    autocompleteInstance.addListener('place_changed', () => {
      const place = autocompleteInstance.getPlace();
      if (place.geometry?.location && place.place_id) {
        const locationData: StructuredLocation = {
          name: place.name || '',
          formatted_address: place.formatted_address || '',
          place_id: place.place_id,
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng(),
        };
        onPlaceSelect(locationData);
      }
    });

    return () => {
      google.maps.event.clearInstanceListeners(autocompleteInstance);
    };
  }, [onPlaceSelect, places]);

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
      placeholder={placeholder}
    />
  );
};

interface AdminPanelProps {
  onComplete?: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onComplete }) => {
  const [form, setForm] = useState<AdminFormState>({ ...defaultState });
  const [galleryImageUrls, setGalleryImageUrls] = useState<string[]>([...DEFAULT_GALLERY_URLS]);
  const [structuredLocation, setStructuredLocation] = useState<StructuredLocation | null>(null);
  const [prefillCandidates, setPrefillCandidates] = useState<AdminPrefillEntry[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPrefilling, setIsPrefilling] = useState(false);
  const [urlValidationError, setUrlValidationError] = useState<string | null>(null);

  const apiKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';

  const updateFormField = useCallback(
    (field: keyof AdminFormState) => (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ) => {
      const value = event.target.value;
      setForm((prev) => ({ ...prev, [field]: value }));
      if (field === 'url') {
        validateUrl(value);
      }
    },
    [],
  );

  const handleSuggestionKey = useCallback(
    (field: keyof typeof suggestionDefaults) => (
      event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      if (event.key !== 'Tab' || event.shiftKey) {
        return;
      }
      const target = event.currentTarget;
      if (target.value.trim().length > 0) {
        return;
      }
      const suggestion = suggestionDefaults[field];
      if (!suggestion) {
        return;
      }
      event.preventDefault();
      target.value = suggestion;
      setForm((prev) => ({ ...prev, [field]: suggestion }));
    },
    [],
  );

  const validateUrl = useCallback((value: string) => {
    const trimmed = sanitizeUrl(value);
    if (!trimmed) {
      setUrlValidationError(null);
      return false;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        setUrlValidationError(null);
        return true;
      }
    } catch {
      // fall through to error message below
    }
    setUrlValidationError('Please enter a valid website URL.');
    return false;
  }, []);

  const handlePlaceSelect = useCallback((locationData: StructuredLocation) => {
    setStructuredLocation(locationData);
    setForm((prev) => ({
      ...prev,
      location: locationData.name || locationData.formatted_address,
    }));
  }, []);

  const handleGalleryChange = useCallback((index: number, value: string) => {
    setGalleryImageUrls((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  }, []);

  const handleAddGalleryImage = useCallback(() => {
    setGalleryImageUrls((prev) => [...prev, '']);
  }, []);

  const handleRemoveGalleryImage = useCallback((index: number) => {
    setGalleryImageUrls((prev) => (prev.length === 1 ? prev : prev.filter((_, idx) => idx !== index)));
  }, []);

  const resetForm = useCallback(() => {
    setForm({ ...defaultState });
    setGalleryImageUrls([...DEFAULT_GALLERY_URLS]);
    setStructuredLocation(null);
    setPrefillCandidates([]);
    setStatus(null);
    setError(null);
    setUrlValidationError(null);
  }, []);

  const applyPrefillEntry = useCallback((entry: AdminPrefillEntry) => {
    setForm((prev) => ({
      ...prev,
      title: prev.title || entry.title || '',
      id: prev.id || entry.id || '',
      url: entry.url || prev.url,
      type: entry.type || prev.type || 'Property',
      tags: entry.tags?.join(', ') || prev.tags || '',
      summary: prev.summary || entry.summary || '',
      content: prev.content || entry.narrative || '',
      location: prev.location || entry.location || prev.location,
      priceDisplay: prev.priceDisplay || entry.priceDisplay || '',
      priceValueInput:
        prev.priceValueInput || (entry.priceValue != null ? String(entry.priceValue) : prev.priceValueInput),
      bedroomsInput:
        prev.bedroomsInput || (entry.bedrooms != null ? String(entry.bedrooms) : prev.bedroomsInput),
      bathroomsInput:
        prev.bathroomsInput || (entry.bathrooms != null ? String(entry.bathrooms) : prev.bathroomsInput),
      squareFootageInput:
        prev.squareFootageInput || (entry.squareFootage != null ? String(entry.squareFootage) : prev.squareFootageInput),
      propertyType: prev.propertyType || entry.propertyType || '',
      propertyStatus: prev.propertyStatus || entry.propertyStatus || '',
      isSovereignListing: entry.isSovereignListing ?? prev.isSovereignListing ?? false,
      heroImageUrl: prev.heroImageUrl || entry.imageUrls?.[0] || '',
    }));

    if (entry.structuredLocation) {
      setStructuredLocation(entry.structuredLocation);
    }
    if (entry.imageUrls && entry.imageUrls.length > 0) {
      setGalleryImageUrls(entry.imageUrls);
    }
    setPrefillCandidates([]);
  }, []);

  const executePrefill = useCallback(async () => {
    const urlToPrefill = sanitizeUrl(form.url || '');
    if (!validateUrl(urlToPrefill)) {
      return;
    }
    setIsPrefilling(true);
    setStatus(null);
    setError(null);
    setPrefillCandidates([]);

    try {
      const response = await fetchAdminPrefill(urlToPrefill, PROPERTY_PREFILL_TYPE);
      if (!response.entries.length) {
        setError('No dossier could be composed from that listing.');
        return;
      }
      if (response.entries.length === 1) {
        applyPrefillEntry(response.entries[0]);
        setStatus('Prefill completed. Review the dossier before saving.');
      } else {
        setPrefillCandidates(response.entries);
        setStatus(`Multiple dossiers detected (${response.entries.length}). Select one to apply.`);
      }
    } catch (prefillError: any) {
      const message = prefillError instanceof Error ? prefillError.message : 'Prefill could not interpret that URL.';
      setError(message);
    } finally {
      setIsPrefilling(false);
    }
  }, [applyPrefillEntry, form.url, validateUrl]);

  const handleSubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault();
      setIsSubmitting(true);
      setStatus(null);
      setError(null);

      const savedUrl = form.url; // Store URL for cleanup

      try {
        const {
          priceValueInput,
          bedroomsInput,
          bathroomsInput,
          squareFootageInput,
          ...rest
        } = form;

        const payload: AdminEntryPayload & { structuredLocation?: StructuredLocation } = {
          ...rest,
          priceValue: sanitizeNumberInput(priceValueInput),
          bedrooms: sanitizeNumberInput(bedroomsInput),
          bathrooms: sanitizeNumberInput(bathroomsInput),
          squareFootage: sanitizeNumberInput(squareFootageInput),
          imageUrls: galleryImageUrls.map((url) => url.trim()).filter((url) => url.length > 0),
        };

        if (structuredLocation) {
          payload.structuredLocation = structuredLocation;
        }

        const response = await submitAdminEntry(payload);
        
        // Clean up: Delete the URL from Pinecone after successful save
        if (savedUrl && savedUrl.trim()) {
          try {
            await deleteUrlFromPinecone(savedUrl.trim());
            console.log(`[AdminPanel] Successfully deleted URL from Pinecone: ${savedUrl}`);
          } catch (deleteError) {
            // Log but don't fail the whole operation
            console.warn(`[AdminPanel] Failed to delete URL from Pinecone:`, deleteError);
          }
        }
        
        setStatus(`${response.message} (ID: ${response.id}, Chunks: ${response.chunks})`);
        
        // Clear prefill candidates to prevent card from showing again
        setPrefillCandidates([]);
        
        if (typeof onComplete === 'function') {
          onComplete();
        }
        resetForm();
      } catch (submissionError: any) {
        const message = submissionError instanceof Error ? submissionError.message : 'Failed to save to the DataVault.';
        setError(message);
      } finally {
        setIsSubmitting(false);
      }
    },
    [form, galleryImageUrls, onComplete, resetForm, structuredLocation],
  );

  const galleryControlsDisabled = useMemo(() => isPrefilling || isSubmitting, [isPrefilling, isSubmitting]);

  return (
    <APIProvider apiKey={apiKey}>
      <div className="w-full max-w-4xl mx-auto text-[#1D2A38]">
        <div className="mb-6">
          <h1 className="font-serif-elegant text-4xl text-[#1D2A38]">Memory Scriptorium</h1>
          <p className="mt-2 text-sm text-[#4A5B6E]">
            Curate the Sovereign Estates canon with precision dossiers for extraordinary residential listings.
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.22em] text-[#5B6B7C]">
            Intelligent onboarding accelerates DataVault enrichment while preserving bespoke authorship.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6" aria-label="Memory Scriptorium property form">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col">
              <span className="text-sm uppercase tracking-[0.3em] text-[#5B6B7C] mb-2">Title *</span>
              <input
                required
                type="text"
                value={form.title}
                onChange={updateFormField('title')}
                onKeyDown={handleSuggestionKey('title')}
                className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                placeholder={suggestionDefaults.title}
              />
            </label>
            <label className="flex flex-col">
              <span className="text-sm uppercase tracking-[0.3em] text-[#5B6B7C] mb-2">Custom ID</span>
              <input
                type="text"
                value={form.id}
                onChange={updateFormField('id')}
                onKeyDown={handleSuggestionKey('id')}
                className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                placeholder={suggestionDefaults.id}
              />
            </label>
          </div>

          <div className="space-y-2 rounded-3xl border border-[#E1D9CE] bg-white/90 p-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-[#5B6B7C]">Intelligent Onboarding</p>
                <h2 className="font-serif-elegant text-xl">Launch property dossier ingestion</h2>
              </div>
              <div className="text-xs uppercase tracking-[0.28em] text-[#8A95A5]">AI-guided</div>
            </div>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex-1">
                <label className="flex flex-col gap-2">
                  <span className="text-xs uppercase tracking-[0.25em] text-[#5B6B7C]">Property Listing URL</span>
                  <input
                    type="text"
                    value={form.url}
                    onChange={updateFormField('url')}
                    onKeyDown={handleSuggestionKey('url')}
                    placeholder={suggestionDefaults.url}
                    className="rounded-xl border border-[#E1D9CE] bg-[#FDFBF6] px-3 py-2 text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={executePrefill}
                disabled={isPrefilling || !sanitizeUrl(form.url)}
                className="inline-flex items-center justify-center rounded-full bg-[#1D2A38] px-5 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#F9F6F2] transition hover:bg-[#14202C] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPrefilling ? 'Prefilling...' : 'Prefill Dossier'}
              </button>
            </div>
            {urlValidationError && <p className="text-xs text-rose-500">{urlValidationError}</p>}
          </div>

          <label className="flex flex-col">
            <span className="text-sm uppercase tracking-[0.3em] text-[#5B6B7C] mb-2">Location</span>
            <PlaceAutocompleteInput
              value={form.location ?? ''}
              onChange={(value) => setForm((prev) => ({ ...prev, location: value }))}
              onPlaceSelect={handlePlaceSelect}
              placeholder={suggestionDefaults.location}
            />
            {structuredLocation && (
              <div className="mt-2 text-xs text-[#8A95A5] space-y-1">
                <div>Place ID: {structuredLocation.place_id}</div>
                <div>
                  Coordinates: {structuredLocation.lat.toFixed(6)}, {structuredLocation.lng.toFixed(6)}
                </div>
              </div>
            )}
          </label>

          <div className="rounded-3xl border border-[#E1D9CE] bg-white/90 p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#5B6B7C]">Core Property Dossier</p>
                <h3 className="font-serif-elegant text-xl text-[#1D2A38]">Valuation & structural essentials</h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    isSovereignListing: !prev.isSovereignListing,
                  }))
                }
                className={[
                  'relative inline-flex h-8 w-16 flex-shrink-0 items-center rounded-full border border-[#D4AF37]/40',
                  form.isSovereignListing ? 'bg-[#1D2A38]' : 'bg-white',
                  'transition',
                ].join(' ')}
              >
                <span
                  className={[
                    'absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow transition-transform',
                    form.isSovereignListing ? 'translate-x-8 bg-[#F5E6C8]' : 'translate-x-0',
                  ].join(' ')}
                />
                <span className="w-full text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-[#1D2A38]">
                  Sovereign Listing
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex flex-col">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Price Display</span>
                <input
                  type="text"
                  value={form.priceDisplay ?? ''}
                  onChange={updateFormField('priceDisplay')}
                  onKeyDown={handleSuggestionKey('priceDisplay')}
                  className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  placeholder={suggestionDefaults.priceDisplay}
                />
              </label>
              <label className="flex flex-col">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Price Value</span>
                <input
                  type="number"
                  min={0}
                  value={form.priceValueInput ?? ''}
                  onChange={updateFormField('priceValueInput')}
                  className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  placeholder={suggestionDefaults.priceValueInput}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="flex flex-col">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Bedrooms</span>
                <input
                  type="number"
                  min={0}
                  value={form.bedroomsInput ?? ''}
                  onChange={updateFormField('bedroomsInput')}
                  className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  placeholder={suggestionDefaults.bedroomsInput}
                />
              </label>
              <label className="flex flex-col">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Bathrooms</span>
                <input
                  type="number"
                  min={0}
                  value={form.bathroomsInput ?? ''}
                  onChange={updateFormField('bathroomsInput')}
                  className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  placeholder={suggestionDefaults.bathroomsInput}
                />
              </label>
              <label className="flex flex-col">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Square Footage</span>
                <input
                  type="number"
                  min={0}
                  value={form.squareFootageInput ?? ''}
                  onChange={updateFormField('squareFootageInput')}
                  className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  placeholder={suggestionDefaults.squareFootageInput}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex flex-col">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Property Type</span>
                <input
                  type="text"
                  value={form.propertyType ?? ''}
                  onChange={updateFormField('propertyType')}
                  onKeyDown={handleSuggestionKey('propertyType')}
                  className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  placeholder={suggestionDefaults.propertyType}
                />
              </label>
              <label className="flex flex-col">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Status</span>
                <input
                  type="text"
                  value={form.propertyStatus ?? ''}
                  onChange={updateFormField('propertyStatus')}
                  onKeyDown={handleSuggestionKey('propertyStatus')}
                  className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                  placeholder={suggestionDefaults.propertyStatus}
                />
              </label>
            </div>
          </div>

          <div className="rounded-3xl border border-[#E1D9CE] bg-white/90 p-5 space-y-4">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#5B6B7C]">Visual Assets</p>
              <h3 className="font-serif-elegant text-xl text-[#1D2A38]">Imagery & gallery orchestration</h3>
            </div>
            <label className="flex flex-col">
              <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Hero Image URL</span>
              <input
                type="text"
                value={form.heroImageUrl ?? ''}
                onChange={updateFormField('heroImageUrl')}
                onKeyDown={handleSuggestionKey('heroImageUrl')}
                className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                placeholder={suggestionDefaults.heroImageUrl}
              />
            </label>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C]">Gallery Image URLs</span>
                <button
                  type="button"
                  disabled={galleryControlsDisabled}
                  onClick={handleAddGalleryImage}
                  className="rounded-full border border-[#D4AF37] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#1D2A38] transition hover:bg-[#F4E8D4] disabled:opacity-50"
                >
                  Add Image URL
                </button>
              </div>
              <div className="space-y-2">
                {galleryImageUrls.map((url, index) => (
                  <div key={`gallery-${index}`} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={url}
                      onChange={(event) => handleGalleryChange(index, event.target.value)}
                      className="flex-1 rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                      placeholder={`https://images.sovereign-estates.com/gallery/${index + 1}.jpg`}
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveGalleryImage(index)}
                      disabled={galleryControlsDisabled}
                      aria-label="Remove image URL"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E1D9CE] text-[#5B6B7C] hover:bg-[#F8F4EC] disabled:opacity-40"
                    >
                      X
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#E1D9CE] bg-white/90 p-5 space-y-4">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#5B6B7C]">The Sovereign Story</p>
              <h3 className="font-serif-elegant text-xl text-[#1D2A38]">Narrative craftsmanship</h3>
            </div>
            <label className="flex flex-col">
              <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Summary</span>
              <textarea
                rows={3}
                value={form.summary ?? ''}
                onChange={updateFormField('summary')}
                onKeyDown={handleSuggestionKey('summary')}
                className="rounded-xl border border-[#E1D9CE] bg-white px-3 py-2 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                placeholder={suggestionDefaults.summary}
              />
            </label>
            <label className="flex flex-col">
              <span className="text-xs uppercase tracking-[0.2em] text-[#5B6B7C] mb-1">Narrative Content *</span>
              <textarea
                required
                rows={10}
                value={form.content ?? ''}
                onChange={updateFormField('content')}
                onKeyDown={handleSuggestionKey('content')}
                className="rounded-2xl border border-[#E1D9CE] bg-white px-4 py-3 text-sm text-[#1D2A38] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40"
                placeholder={suggestionDefaults.content}
              />
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-full bg-[#1D2A38] px-6 py-2 text-sm font-semibold uppercase tracking-[0.3em] text-[#F9F6F2] transition hover:bg-[#14202C] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save to DataVault'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-full border border-[#D4AF37] px-6 py-2 text-sm font-semibold uppercase tracking-[0.3em] text-[#4A5B6E] transition hover:bg-[#F4E8D4]"
            >
              Reset
            </button>
          </div>
        </form>

        {prefillCandidates.length > 1 && (
          <div className="mt-6 rounded-xl border border-[#E1D9CE] bg-white/80 p-4 space-y-4">
            <div>
              <h2 className="text-sm uppercase tracking-[0.3em] text-[#5B6B7C]">Select Prefill Dossier</h2>
              <p className="mt-1 text-sm text-[#5B6B7C]">
                Our parser discovered multiple property narratives. Choose the dossier that best reflects this listing.
              </p>
            </div>
            <div className="space-y-3">
              {prefillCandidates.map((candidate, index) => (
                <div key={`${candidate.id}-${index}`} className="rounded-lg border border-[#E1D9CE] bg-white p-3 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.22em] text-[#5B6B7C]">{candidate.type || 'Listing'}</p>
                      <h3 className="font-serif-elegant text-lg text-[#1D2A38]">{candidate.title}</h3>
                      {candidate.location && <p className="text-sm text-[#4A5B6E] mt-1">{candidate.location}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        applyPrefillEntry(candidate);
                        setStatus(`Prefill applied: ${candidate.title}`);
                      }}
                      className="rounded-full border border-[#D4AF37] bg-[#1D2A38] px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-[#F9F6F2] transition hover:bg-[#14202C]"
                    >
                      Apply
                    </button>
                  </div>
                  {candidate.summary && <p className="text-sm text-[#4A5B6E]">{candidate.summary}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {status && (
          <div className="mt-6 rounded-lg border border-emerald-500/50 bg-emerald-50 p-4 text-emerald-800">
            {status}
          </div>
        )}
        {error && (
          <div className="mt-6 rounded-lg border border-rose-400 bg-rose-50 p-4 text-rose-700">
            {error}
          </div>
        )}
      </div>
    </APIProvider>
  );
};

export default AdminPanel;
