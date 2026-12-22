/// <reference types="google.maps" />
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, LocateFixed, MapPin, Train } from 'lucide-react';
import { ACADEMY } from '../config/academy';
import { useI18n } from '../i18n/translations';
import { apiRequest } from '../lib/format';

interface ResolvedPlace {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
}

function toLatLngLiteral(loc: google.maps.LatLng | google.maps.LatLngLiteral): google.maps.LatLngLiteral {
  if (typeof (loc as google.maps.LatLng).lat === 'function') {
    const fnLoc = loc as google.maps.LatLng;
    return { lat: fnLoc.lat(), lng: fnLoc.lng() };
  }
  return loc as google.maps.LatLngLiteral;
}

const CampusMapViewport: React.FC = () => {
  const { t } = useI18n();
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const status = useApiLoadingStatus();

  const [campusPlace, setCampusPlace] = useState<ResolvedPlace | null>(null);
  const [nearbyTransit, setNearbyTransit] = useState<ResolvedPlace[]>([]);
  const [selectedTransit, setSelectedTransit] = useState<ResolvedPlace | null>(null);
  const [showCampusInfo, setShowCampusInfo] = useState(true);
  const [loadingTransit, setLoadingTransit] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const hasRequestedCampusRef = useRef(false);

  const [campusMarkerRef, campusMarker] = useAdvancedMarkerRef();

  // Resolve campus location dynamically via Places API (New) Text Search
  useEffect(() => {
    if (!placesLib || hasRequestedCampusRef.current) return;
    let cancelled = false;

    async function locateCampus() {
      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: ACADEMY.mapQuery,
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
          maxResultCount: 1,
          language: 'en',
          region: 'de',
        };
        const { places } = await placesLib!.Place.searchByText(request);
        if (cancelled) return;
        hasRequestedCampusRef.current = true;
        const first = places?.[0];
        if (first && first.location) {
          setCampusPlace({
            id: first.id,
            displayName: first.displayName || ACADEMY.name,
            formattedAddress: first.formattedAddress || `${ACADEMY.address}, ${ACADEMY.city}`,
            location: toLatLngLiteral(first.location),
          });
        } else {
          setMapError('Campus location could not be resolved right now.');
        }
      } catch (err) {
        if (!cancelled) {
          hasRequestedCampusRef.current = true;
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          setMapError('Unable to load campus location details. Please try again later.');
        }
      }
    }

    locateCampus();
    return () => {
      cancelled = true;
    };
  }, [placesLib]);

  const handleLoadTransit = useCallback(async () => {
    if (!placesLib || !campusPlace) return;
    if (nearbyTransit.length > 0) {
      setNearbyTransit([]);
      setSelectedTransit(null);
      return;
    }

    setLoadingTransit(true);
    try {
      const { places } = await placesLib.Place.searchNearby({
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationRestriction: {
          center: campusPlace.location,
          radius: 1500,
        },
        includedPrimaryTypes: ['bus_station', 'train_station', 'transit_station'],
        maxResultCount: 5,
        language: 'en',
      });
      const resolved: ResolvedPlace[] = (places ?? [])
        .filter((p) => Boolean(p.location))
        .map((p) => ({
          id: p.id,
          displayName: p.displayName || 'Transit Stop',
          formattedAddress: p.formattedAddress || '',
          location: toLatLngLiteral(p.location!),
        }));
      setNearbyTransit(resolved);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('OVER_QUERY_LIMIT')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    } finally {
      setLoadingTransit(false);
    }
  }, [placesLib, campusPlace, nearbyTransit.length]);

  const handleRecenter = useCallback(() => {
    if (map && campusPlace) {
      map.panTo(campusPlace.location);
      map.setZoom(15);
      setShowCampusInfo(true);
    }
  }, [map, campusPlace]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="h-[400px] flex items-center justify-center p-8 bg-[#F8F9FB] text-center">
        <div className="max-w-md">
          <p className="text-sm font-semibold text-[#0F172A]">Google Maps failed to load</p>
          <p className="text-xs text-[#475569] mt-1">
            Verify your Google Maps API key restrictions or quota settings and reload the page.
          </p>
        </div>
      </div>
    );
  }

  if (mapError) {
    return (
      <div className="h-[400px] flex items-center justify-center p-8 bg-[#F8F9FB] text-center">
        <p className="text-sm text-[#475569]">{mapError}</p>
      </div>
    );
  }

  if (!campusPlace) {
    return (
      <div className="h-[400px] flex items-center justify-center bg-[#EFF2F7] text-xs font-mono text-[#475569]">
        {t.map.locating}
      </div>
    );
  }

  const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    campusPlace.displayName
  )}&query_place_id=${encodeURIComponent(campusPlace.id)}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12">
      {/* Left Campus Details Column */}
      <div className="lg:col-span-4 p-6 lg:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-e border-[#E2E6EE] bg-white">
        <div className="space-y-4">
          <div className="text-xs font-mono text-[#1B4396]">
            {t.map.kicker}
          </div>
          <h3 className="font-display text-2xl font-bold text-[#0F172A]">
            {t.map.title}
          </h3>
          <p className="text-sm text-[#475569] leading-relaxed">
            {t.map.description}
          </p>

          <div className="pt-4 border-t border-[#E2E6EE] space-y-2 text-xs">
            <div className="flex items-start gap-2.5 text-[#0F172A]">
              <MapPin className="w-4 h-4 text-[#1B4396] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-semibold">{campusPlace.displayName}</div>
                <div className="text-[#475569] mt-0.5">{campusPlace.formattedAddress}</div>
              </div>
            </div>
          </div>

          {nearbyTransit.length > 0 && (
            <div className="pt-3 border-t border-[#E2E6EE]">
              <div className="text-xs font-semibold text-[#0F172A] mb-2">
                {t.map.nearbyTransitTitle}
              </div>
              <ul className="space-y-1.5 text-xs text-[#475569]">
                {nearbyTransit.map((stop) => (
                  <li key={stop.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTransit(stop);
                        map?.panTo(stop.location);
                      }}
                      className="text-start hover:text-[#1B4396] transition-colors cursor-pointer"
                    >
                      · {stop.displayName}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="pt-6 mt-6 border-t border-[#E2E6EE] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRecenter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8F9FB] border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#1B4396]" aria-hidden="true" />
            {t.map.centerMap}
          </button>

          <button
            type="button"
            onClick={handleLoadTransit}
            disabled={loadingTransit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#F8F9FB] border border-[#D8DFE9] rounded-lg hover:bg-[#EFF2F7] cursor-pointer"
          >
            <Train className="w-3.5 h-3.5 text-[#1B4396]" aria-hidden="true" />
            {loadingTransit
              ? t.map.loading
              : nearbyTransit.length > 0
              ? t.map.hideTransit
              : t.map.nearbyTransitBtn}
          </button>

          <a
            href={mapsLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B4396] rounded-lg hover:bg-[#153578]"
          >
            {t.map.directions}
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Right Interactive Google Map (explicit height per CF2) */}
      <div className="lg:col-span-8 h-[400px] lg:h-[440px] w-full relative">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={campusPlace.location}
          defaultZoom={15}
          gestureHandling="cooperative"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker
            ref={campusMarkerRef}
            position={campusPlace.location}
            title={campusPlace.displayName}
            onClick={() => setShowCampusInfo((prev) => !prev)}
          >
            <Pin background="#1B4396" borderColor="#0F172A" glyphColor="#FFFFFF" />
          </AdvancedMarker>

          {showCampusInfo && campusMarker && (
            <InfoWindow
              anchor={campusMarker}
              onCloseClick={() => setShowCampusInfo(false)}
              maxWidth={260}
            >
              <div className="p-1 text-xs">
                <div className="font-semibold text-[#0F172A]">
                  Hadouch Academy · Campus Hub
                </div>
                <div className="text-[#475569] mt-0.5">
                  {campusPlace.displayName}
                </div>
                <div className="text-[#64748B] mt-0.5">
                  {campusPlace.formattedAddress}
                </div>
              </div>
            </InfoWindow>
          )}

          {nearbyTransit.map((stop) => (
            <AdvancedMarker
              key={stop.id}
              position={stop.location}
              title={stop.displayName}
              onClick={() => setSelectedTransit(stop)}
            >
              <Pin background="#0F766E" borderColor="#0F172A" glyphColor="#FFFFFF" scale={0.85} />
            </AdvancedMarker>
          ))}

          {selectedTransit && (
            <InfoWindow
              position={selectedTransit.location}
              onCloseClick={() => setSelectedTransit(null)}
              maxWidth={220}
            >
              <div className="p-1 text-xs">
                <div className="font-semibold text-[#0F172A]">
                  {selectedTransit.displayName}
                </div>
                {selectedTransit.formattedAddress && (
                  <div className="text-[#475569] mt-0.5">
                    {selectedTransit.formattedAddress}
                  </div>
                )}
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>
    </div>
  );
};

export const AcademyLocationMap: React.FC = () => {
  const [apiKey, setApiKey] = useState<string>(
    () => (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || ''
  );
  const [checkedServer, setCheckedServer] = useState(Boolean(apiKey));

  useEffect(() => {
    if (apiKey) return;
    let cancelled = false;
    apiRequest<{ apiKey: string }>('/api/maps-config')
      .then((res) => {
        if (!cancelled && res.apiKey) {
          setApiKey(res.apiKey);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckedServer(true);
      });
    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  return (
    <section className="max-w-[1280px] mx-auto px-6 py-10">
      <div className="bg-white border border-[#E2E6EE] rounded-xl overflow-hidden">
        {!checkedServer ? (
          <div className="h-[400px] flex items-center justify-center text-xs font-mono text-[#475569]">
            Initializing Google Maps...
          </div>
        ) : !apiKey ? (
          <div className="p-8 text-center">
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              Campus Localization Map
            </h3>
            <p className="text-xs text-[#475569] mt-1">
              Configure <span className="font-mono">VITE_GOOGLE_MAPS_API_KEY</span> to show the academy on an interactive Google Map.
            </p>
          </div>
        ) : (
          <APIProvider
            apiKey={apiKey}
            libraries={['places', 'marker']}
            language="en"
            region="DE"
          >
            <CampusMapViewport />
          </APIProvider>
        )}
      </div>
    </section>
  );
};
