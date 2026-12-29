import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Loader2, MapPin, Navigation, RotateCcw, Search, Share2 } from 'lucide-react';
import { buildSectionShareUrl } from '../lib/shareUtils';
import type { SharePayload } from '../lib/shareUtils';
import { SANCTUARY_IMAGES } from '../lib/videoUtils';

interface FoundPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  googleMapsURI: string;
}

const DEFAULT_CHURCH_QUERY = 'Full Gospel Churches of Kenya Shiloh Nakuru';
const NAKURU_CITY_CENTER = { lat: -0.3031, lng: 36.08 };
const MAPS_SEARCH_FALLBACK_URL =
  'https://www.google.com/maps/search/?api=1&query=Full+Gospel+Churches+of+Kenya+Shiloh+Nakuru';

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const errObj = err as { code?: string | number; status?: string | number; message?: string };
  const combined = `${errObj.code ?? ''} ${errObj.status ?? ''} ${errObj.message ?? ''} ${String(err)}`;
  return (
    errObj.status === 429 ||
    errObj.code === 429 ||
    combined.includes('RESOURCE_EXHAUSTED') ||
    combined.includes('OVER_QUERY_LIMIT') ||
    combined.includes('OverQuotaMapError') ||
    combined.includes('QuotaExceededError') ||
    combined.includes('429')
  );
}

function normalizePlace(place: google.maps.places.Place): FoundPlace | null {
  const loc = place.location;
  if (!loc) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const displayName = place.displayName?.trim() || 'Location';
  const formattedAddress = place.formattedAddress?.trim() || '';
  const fallbackUri = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${displayName} ${formattedAddress}`.trim()
  )}`;

  return {
    id: place.id || `${lat.toFixed(6)},${lng.toFixed(6)}`,
    displayName,
    formattedAddress,
    location: { lat, lng },
    googleMapsURI: place.googleMapsURI || fallbackUri,
  };
}

interface InnerMapContentProps {
  queryToRun: string;
  searchNonce: number;
  isDefaultQuery: boolean;
  cachedChurchResults: FoundPlace[] | null;
  onChurchResultsLoaded: (results: FoundPlace[]) => void;
  onResultsChange: (results: FoundPlace[]) => void;
  onSelectedIdChange: (id: string | null) => void;
  onStatusChange: (status: 'idle' | 'loading' | 'error' | 'empty') => void;
  onErrorMessageChange: (msg: string) => void;
  results: FoundPlace[];
  selectedPlaceId: string | null;
}

function InnerMapContent({
  queryToRun,
  searchNonce,
  isDefaultQuery,
  cachedChurchResults,
  onChurchResultsLoaded,
  onResultsChange,
  onSelectedIdChange,
  onStatusChange,
  onErrorMessageChange,
  results,
  selectedPlaceId,
}: InnerMapContentProps) {
  const map = useMap();
  const placesLibrary = useMapsLibrary('places');

  const inFlightRef = useRef(false);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const hasCenteredForKeyRef = useRef<string | null>(null);

  const selectedPlace = results.find((p) => p.id === selectedPlaceId) || null;

  useEffect(() => {
    if (!placesLibrary || !queryToRun.trim()) return;

    // Restore cached default church results without making another API request
    if (isDefaultQuery && cachedChurchResults !== null && searchNonce === 0) {
      onResultsChange(cachedChurchResults);
      onStatusChange(cachedChurchResults.length > 0 ? 'idle' : 'empty');
      onSelectedIdChange(cachedChurchResults[0]?.id ?? null);
      return;
    }

    const requestKey = `${searchNonce}:${queryToRun.trim().toLowerCase()}`;
    if (inFlightRef.current || lastFetchedKeyRef.current === requestKey) {
      return;
    }

    inFlightRef.current = true;
    onStatusChange('loading');
    onErrorMessageChange('');

    let cancelled = false;

    const runSearch = async () => {
      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: queryToRun.trim(),
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'googleMapsURI'],
          region: 'KE',
          language: 'en',
          maxResultCount: 5,
          locationBias: {
            center: NAKURU_CITY_CENTER,
            radius: 25000,
          },
        };

        const response = await placesLibrary.Place.searchByText(request);
        lastFetchedKeyRef.current = requestKey;

        if (cancelled) return;

        const places = (response?.places ?? [])
          .map(normalizePlace)
          .filter((item): item is FoundPlace => item !== null);

        onResultsChange(places);
        if (isDefaultQuery) {
          onChurchResultsLoaded(places);
        }

        if (places.length === 0) {
          onSelectedIdChange(null);
          onStatusChange('empty');
        } else {
          onSelectedIdChange(places[0].id);
          onStatusChange('idle');
          if (map) {
            map.panTo(places[0].location);
            map.setZoom(places.length === 1 ? 16 : 14);
            hasCenteredForKeyRef.current = requestKey;
          }
        }
      } catch (err) {
        lastFetchedKeyRef.current = requestKey;
        if (cancelled) return;

        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          onErrorMessageChange(
            'Interactive place lookup is temporarily unavailable because the Google Maps request limit was reached. You can still open the location directly in Google Maps.'
          );
        } else {
          onErrorMessageChange(
            'Could not load location details right now. Please try again or open Google Maps directly.'
          );
        }
        onResultsChange([]);
        onSelectedIdChange(null);
        onStatusChange('error');
      } finally {
        inFlightRef.current = false;
      }
    };

    void runSearch();

    return () => {
      cancelled = true;
    };
  }, [
    placesLibrary,
    queryToRun,
    searchNonce,
    isDefaultQuery,
    cachedChurchResults,
    map,
    onChurchResultsLoaded,
    onResultsChange,
    onSelectedIdChange,
    onStatusChange,
    onErrorMessageChange,
  ]);

  // Smoothly pan map when user clicks a different result in the sidebar or resets
  useEffect(() => {
    if (!map || !selectedPlace) return;
    map.panTo(selectedPlace.location);
    if ((map.getZoom() ?? 12) < 14) {
      map.setZoom(15);
    }
  }, [map, selectedPlace]);

  // If the first result loaded before `map` finished initializing, center once `map` is ready
  useEffect(() => {
    const requestKey = `${searchNonce}:${queryToRun.trim().toLowerCase()}`;
    if (map && results.length > 0 && hasCenteredForKeyRef.current !== requestKey) {
      map.panTo(results[0].location);
      map.setZoom(results.length === 1 ? 16 : 14);
      hasCenteredForKeyRef.current = requestKey;
    }
  }, [map, results, searchNonce, queryToRun]);

  return (
    <>
      {results.map((place, index) => {
        const isSelected = place.id === selectedPlaceId;
        return (
          <AdvancedMarker
            key={place.id}
            position={place.location}
            title={place.displayName}
            zIndex={isSelected ? 20 : 10 - index}
            onClick={() => onSelectedIdChange(place.id)}
          >
            <Pin
              background={isSelected ? '#1D4ED8' : '#FFFFFF'}
              borderColor="#0B1F44"
              glyphColor={isSelected ? '#FFFFFF' : '#1D4ED8'}
            />
          </AdvancedMarker>
        );
      })}

      {selectedPlace && (
        <InfoWindow
          position={selectedPlace.location}
          pixelOffset={[0, -40]}
          onCloseClick={() => onSelectedIdChange(null)}
        >
          <div className="max-w-[240px] space-y-2 p-0.5 text-left">
            <h4 className="font-semibold text-sm text-[#0B1F44] leading-snug">
              {selectedPlace.displayName}
            </h4>
            {selectedPlace.formattedAddress && (
              <p className="text-xs text-slate-600 leading-relaxed">
                {selectedPlace.formattedAddress}
              </p>
            )}
            <a
              href={selectedPlace.googleMapsURI}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-2"
            >
              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Get Directions</span>
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface LocationMapProps {
  onShare: (payload: SharePayload) => void;
}

export function LocationMap({ onShare }: LocationMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState(DEFAULT_CHURCH_QUERY);
  const [searchNonce, setSearchNonce] = useState(0);

  const [cachedChurchResults, setCachedChurchResults] = useState<FoundPlace[] | null>(null);
  const [results, setResults] = useState<FoundPlace[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error' | 'empty'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const isDefaultQuery = activeQuery === DEFAULT_CHURCH_QUERY;
  const primaryPlace = results.find((p) => p.id === selectedPlaceId) || results[0] || null;

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    setActiveQuery(trimmed.toLowerCase().includes('nakuru') ? trimmed : `${trimmed} Nakuru Kenya`);
    setSearchNonce((n) => n + 1);
  };

  const handleResetToChurch = () => {
    setSearchInput('');
    setActiveQuery(DEFAULT_CHURCH_QUERY);
    if (cachedChurchResults !== null) {
      setResults(cachedChurchResults);
      setSelectedPlaceId(cachedChurchResults[0]?.id ?? null);
      setStatus(cachedChurchResults.length > 0 ? 'idle' : 'empty');
      setErrorMessage('');
    } else {
      setSearchNonce((n) => n + 1);
    }
  };

  return (
    <section
      id="location"
      className="py-16 sm:py-20 bg-gradient-to-br from-[#EFF6FF] via-[#F0F9FF] to-[#DBEAFE] border-t border-sky-200/80"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-medium tracking-widest uppercase text-blue-700">
              Find Our Sanctuary
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#0B1F44]">
              Visit FGCK Shiloh Nakuru
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Explore our location in Nakuru, check directions before Sunday worship, or search
              nearby landmarks and transport routes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                onShare({
                  kind: 'location',
                  title: primaryPlace?.displayName || 'FGCK Shiloh Nakuru Location',
                  text: primaryPlace?.formattedAddress
                    ? `Visit FGCK Shiloh Nakuru (${primaryPlace.formattedAddress}). View map & directions:`
                    : 'Find FGCK Shiloh Nakuru on the map and get directions for our services:',
                  url: primaryPlace?.googleMapsURI || buildSectionShareUrl('#location'),
                  imageUrl: SANCTUARY_IMAGES.hero,
                })
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-900 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>Share Location</span>
            </button>

            <a
              href={primaryPlace?.googleMapsURI || MAPS_SEARCH_FALLBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-90" aria-hidden="true" />
            </a>
          </div>
        </div>

        {!apiKey ? (
          <div className="rounded-2xl border border-blue-100 bg-[#EFF6FF] p-8 sm:p-10 text-center space-y-4">
            <MapPin className="w-8 h-8 text-blue-700 mx-auto" aria-hidden="true" />
            <div className="space-y-1.5 max-w-md mx-auto">
              <h3 className="font-display text-xl font-medium text-[#0B1F44]">
                Interactive Map Unavailable
              </h3>
              <p className="text-sm text-slate-600">
                The map preview is not configured right now. You can still view FGCK Shiloh Nakuru
                and get turn-by-turn directions directly on Google Maps.
              </p>
            </div>
            <a
              href={MAPS_SEARCH_FALLBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-800 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span>Search on Google Maps</span>
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Search & Matched Locations Column */}
            <div className="lg:col-span-4 flex flex-col gap-5">
              <form onSubmit={handleSearchSubmit} className="space-y-2.5">
                <label
                  htmlFor="location-map-search"
                  className="block text-xs font-medium uppercase tracking-wider text-slate-600"
                >
                  Search Place or Landmark
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="location-map-search"
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="e.g. Nakuru Town, landmark..."
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-blue-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={status === 'loading' || !searchInput.trim()}
                    className="px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-300 rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    Find
                  </button>
                </div>

                {!isDefaultQuery && (
                  <button
                    type="button"
                    onClick={handleResetToChurch}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer pt-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Back to FGCK Shiloh Nakuru</span>
                  </button>
                )}
              </form>

              <div className="flex-1 rounded-2xl border border-blue-100 bg-[#EFF6FF]/60 p-5 flex flex-col">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-blue-100 mb-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-900">
                    {isDefaultQuery ? 'Sanctuary Listing' : 'Search Results'}
                  </p>
                  {status === 'loading' && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-blue-700">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Searching</span>
                    </span>
                  )}
                </div>

                {status === 'error' ? (
                  <div className="space-y-3 py-4 text-sm text-slate-700">
                    <p>{errorMessage}</p>
                    <a
                      href={MAPS_SEARCH_FALLBACK_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-4"
                    >
                      <span>Open FGCK Shiloh on Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                ) : status === 'empty' ? (
                  <div className="space-y-3 py-4 text-sm text-slate-600">
                    <p>
                      No exact Google Maps match was returned for &ldquo;{activeQuery}&rdquo;. Try a
                      broader search term or open Google Maps directly.
                    </p>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activeQuery)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 underline underline-offset-4"
                    >
                      <span>Search on Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                ) : results.length === 0 && status === 'loading' ? (
                  <div className="space-y-3 py-2" aria-hidden="true">
                    <div className="h-16 rounded-xl bg-white/80 animate-pulse" />
                    <div className="h-16 rounded-xl bg-white/60 animate-pulse" />
                  </div>
                ) : (
                  <ul className="divide-y divide-blue-100 -my-1 overflow-y-auto max-h-[300px]">
                    {results.map((place) => {
                      const isSelected = place.id === selectedPlaceId;
                      return (
                        <li key={place.id} className="py-3 first:pt-1 last:pb-1">
                          <button
                            type="button"
                            onClick={() => setSelectedPlaceId(place.id)}
                            className={`w-full text-left rounded-xl p-3 transition-colors cursor-pointer border ${
                              isSelected
                                ? 'bg-white border-blue-300 shadow-xs'
                                : 'bg-transparent border-transparent hover:bg-white/80 hover:border-blue-100'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <MapPin
                                className={`w-4 h-4 mt-0.5 shrink-0 ${
                                  isSelected ? 'text-blue-700' : 'text-slate-400'
                                }`}
                                aria-hidden="true"
                              />
                              <div className="min-w-0 space-y-1">
                                <p className="text-sm font-semibold text-[#0B1F44] leading-snug">
                                  {place.displayName}
                                </p>
                                {place.formattedAddress && (
                                  <p className="text-xs text-slate-600 leading-relaxed">
                                    {place.formattedAddress}
                                  </p>
                                )}
                                <a
                                  href={place.googleMapsURI}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 underline underline-offset-2 pt-0.5"
                                >
                                  <span>Get Directions</span>
                                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                </a>
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            {/* Interactive Map Column */}
            <div className="lg:col-span-8 flex flex-col">
              <div className="h-[400px] sm:h-[460px] w-full rounded-2xl overflow-hidden border border-blue-200/80 bg-[#EFF6FF] shadow-xs">
                <APIProvider apiKey={apiKey} language="en" region="KE">
                  <Map
                    mapId="DEMO_MAP_ID"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    defaultCenter={NAKURU_CITY_CENTER}
                    defaultZoom={12}
                    gestureHandling="cooperative"
                    streetViewControl={true}
                    mapTypeControl={true}
                    fullscreenControl={true}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <InnerMapContent
                      queryToRun={activeQuery}
                      searchNonce={searchNonce}
                      isDefaultQuery={isDefaultQuery}
                      cachedChurchResults={cachedChurchResults}
                      onChurchResultsLoaded={setCachedChurchResults}
                      onResultsChange={setResults}
                      onSelectedIdChange={setSelectedPlaceId}
                      onStatusChange={setStatus}
                      onErrorMessageChange={setErrorMessage}
                      results={results}
                      selectedPlaceId={selectedPlaceId}
                    />
                  </Map>
                </APIProvider>
              </div>
              <p className="text-xs text-slate-500 mt-2.5">
                Map and place details are provided live by Google Maps.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
