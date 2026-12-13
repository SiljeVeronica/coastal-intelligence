"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { FeatureCollection, Point } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";

interface Vessel {
  mmsi: number;
  name: string | null;
  latitude: number | null;
  longitude: number | null;
  speed: number | null;
  course: number | null;
  heading: number | null;
  vessel_type: number | null;
  destination: string | null;
  callsign: string | null;
  imo: number | null;
  source?: string | null;
}

function getVesselGroup(type: number | null): string {
  if (type === null) return "Other / Unknown";
  if (type >= 70 && type <= 79) return "Cargo";
  if (type >= 80 && type <= 89) return "Tanker";
  if (type >= 60 && type <= 69) return "Passenger";
  if (type === 30) return "Fishing";
  if (type === 36 || type === 37) return "Sailing & Pleasure";
  return "Other / Unknown";
}

function getVesselTypeDisplay(type: number | null): string {
  if (type === null) return "Unknown";
  if (type >= 70 && type <= 79) return "Cargo";
  if (type >= 80 && type <= 89) return "Tanker";
  if (type >= 60 && type <= 69) return "Passenger";
  if (type === 30) return "Fishing";
  if (type === 36) return "Sailing";
  if (type === 37) return "Pleasure craft";
  if (type === 52) return "Tug";
  return "Other";
}

function createArrowImage(): ImageData {
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "black";
    ctx.beginPath();
    ctx.moveTo(size / 2, 2);
    ctx.lineTo(size - 4, size - 4);
    ctx.lineTo(size / 2, size - 8);
    ctx.lineTo(4, size - 4);
    ctx.closePath();
    ctx.fill();
  }
  return ctx!.getImageData(0, 0, size, size);
}

function createDotImage(): ImageData {
  const size = 20;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "black";
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return ctx!.getImageData(0, 0, size, size);
}

interface VesselMapProps {
  searchQuery: string;
  selectedCategories: string[];
  onDataLoaded: (globalVessels: Vessel[], filteredCount: number, viewportVessels: Vessel[]) => void;
  isInspectMode: boolean;
  selectedLocation: { lat: number; lon: number } | null;
  onSelectLocation: (lat: number, lon: number) => void;
  showSymbols: boolean;
  showHeatmap: boolean;
}

export default function VesselMap({
  searchQuery,
  selectedCategories,
  onDataLoaded,
  isInspectMode,
  selectedLocation,
  onSelectLocation,
  showSymbols,
  showHeatmap,
}: VesselMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const [selectedVessel, setSelectedVessel] = useState<Vessel | null>(null);
  const vesselsRef = useRef<Vessel[]>([]);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const lastGeoJsonSigRef = useRef<string>("");

  const searchQueryRef = useRef(searchQuery);
  const selectedCategoriesRef = useRef(selectedCategories);
  const onDataLoadedRef = useRef(onDataLoaded);
  const isInspectModeRef = useRef(isInspectMode);
  const onSelectLocationRef = useRef(onSelectLocation);
  const showSymbolsRef = useRef(showSymbols);
  const showHeatmapRef = useRef(showHeatmap);

  useEffect(() => {
    searchQueryRef.current = searchQuery;
    selectedCategoriesRef.current = selectedCategories;
    onDataLoadedRef.current = onDataLoaded;
    isInspectModeRef.current = isInspectMode;
    onSelectLocationRef.current = onSelectLocation;
    showSymbolsRef.current = showSymbols;
    showHeatmapRef.current = showHeatmap;
  }, [searchQuery, selectedCategories, onDataLoaded, isInspectMode, onSelectLocation, showSymbols, showHeatmap]);

  // Toggle symbols layer visibility
  useEffect(() => {
    if (!mapRef.current || !mapRef.current.getLayer("vessels-layer")) return;
    mapRef.current.setLayoutProperty(
      "vessels-layer",
      "visibility",
      showSymbols ? "visible" : "none"
    );
  }, [showSymbols]);

  // Toggle heatmap layer visibility
  useEffect(() => {
    if (!mapRef.current || !mapRef.current.getLayer("vessels-heatmap")) return;
    mapRef.current.setLayoutProperty(
      "vessels-heatmap",
      "visibility",
      showHeatmap ? "visible" : "none"
    );
  }, [showHeatmap]);

  // Manage marker when selectedLocation changes
  useEffect(() => {
    if (!mapRef.current) return;
    if (selectedLocation) {
      if (!markerRef.current) {
        markerRef.current = new maplibregl.Marker({ color: "#2dd4bf" })
          .setLngLat([selectedLocation.lon, selectedLocation.lat])
          .addTo(mapRef.current);
      } else {
        markerRef.current.setLngLat([selectedLocation.lon, selectedLocation.lat]);
      }
    } else {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
    }
  }, [selectedLocation]);

  // Manage cursor style when inspect mode changes
  useEffect(() => {
    if (!mapRef.current) return;
    const canvas = mapRef.current.getCanvas();
    canvas.style.cursor = isInspectMode ? "crosshair" : "";
  }, [isInspectMode]);

  const updateMapData = useCallback((vessels: Vessel[]) => {
    const query = searchQueryRef.current.trim().toLowerCase();
    const categories = selectedCategoriesRef.current;
    
    const filtered = vessels.filter((v) => {
      if (query !== "") {
        const nameMatch = v.name ? v.name.toLowerCase().includes(query) : false;
        const mmsiMatch = v.mmsi.toString().includes(query);
        if (!nameMatch && !mmsiMatch) return false;
      }

      if (categories.length > 0) {
        const group = getVesselGroup(v.vessel_type);
        if (!categories.includes(group)) return false;
      }

      return true;
    });

    onDataLoadedRef.current(vessels, filtered.length, vessels);

    const geojson: FeatureCollection<Point> = {
      type: "FeatureCollection",
      features: filtered
        .filter(
          (v): v is Vessel & { latitude: number; longitude: number } =>
            v.latitude !== null && v.longitude !== null
        )
        .map((v) => {
          const direction =
            v.heading !== null && v.heading <= 359
              ? v.heading
              : v.course !== null
              ? v.course
              : null;
          const hasDirection = direction !== null;
          const rotation = direction !== null ? direction : 0;
          const aisGroup = getVesselGroup(v.vessel_type);

          return {
            type: "Feature" as const,
            geometry: {
              type: "Point" as const,
              coordinates: [v.longitude, v.latitude],
            },
            properties: {
              mmsi: v.mmsi,
              name: v.name,
              speed: v.speed,
              course: v.course,
              heading: v.heading,
              aisGroup,
              hasDirection,
              rotation,
            },
          };
        }),
    };

    // Avoid unnecessary GeoJSON updates if signature is identical
    const sig = JSON.stringify(geojson.features.map(f => [f.properties?.mmsi, f.geometry.coordinates, f.properties?.rotation]));
    if (sig === lastGeoJsonSigRef.current) {
      return;
    }
    lastGeoJsonSigRef.current = sig;

    if (mapRef.current) {
      const source = mapRef.current.getSource("vessels") as maplibregl.GeoJSONSource;
      source?.setData(geojson);
    }
  }, []);

  useEffect(() => {
    updateMapData(vesselsRef.current);
  }, [searchQuery, selectedCategories, updateMapData]);

  useEffect(() => {
    if (!mapContainer.current) return;

    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/dark",
      center: [10.0, 63.5],
      zoom: 5,
    });

    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl(), "top-right");

    let interval: ReturnType<typeof setInterval>;
    let fetchController: AbortController | null = null;
    let isFetching = false;

    async function loadVessels() {
      if (isFetching) return;
      isFetching = true;

      if (fetchController) {
        fetchController.abort();
      }
      fetchController = new AbortController();

      try {
        let url = "http://localhost:8000/api/v1/vessels";
        const query = searchQueryRef.current.trim().toLowerCase();
        
        // If no search query, fetch using current viewport bounding box (BBOX optimization)
        if (!query && mapRef.current) {
          try {
            const bounds = mapRef.current.getBounds();
            const sw = bounds.getSouthWest();
            const ne = bounds.getNorthEast();
            url += `?min_lat=${sw.lat}&max_lat=${ne.lat}&min_lon=${sw.lng}&max_lon=${ne.lng}`;
          } catch (e) {
            // fallback to all vessels
          }
        }

        const response = await fetch(url, {
          signal: fetchController.signal,
        });

        if (!response.ok) {
          throw new Error("Failed to fetch vessels");
        }

        const data: { vessels: Vessel[] } = await response.json();

        if (fetchController.signal.aborted) return;

        vesselsRef.current = data.vessels;
        updateMapData(data.vessels);

        setSelectedVessel((previous) => {
          if (!previous) return null;
          return data.vessels.find((v) => v.mmsi === previous.mmsi) ?? null;
        });
      } catch (error) {
        if (!fetchController?.signal.aborted) {
          console.error("Error loading vessels:", error);
        }
      } finally {
        isFetching = false;
      }
    }

    map.on("load", () => {
      map.addImage("vessel-arrow", createArrowImage(), { sdf: true });
      map.addImage("vessel-dot", createDotImage(), { sdf: true });

      map.addSource("vessels", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      });

      // Heatmap layer (below symbols layer)
      map.addLayer(
        {
          id: "vessels-heatmap",
          type: "heatmap",
          source: "vessels",
          layout: {
            visibility: showHeatmapRef.current ? "visible" : "none",
          },
          paint: {
            "heatmap-weight": 1,
            "heatmap-intensity": [
              "interpolate",
              ["linear"],
              ["zoom"],
              0, 1,
              9, 3,
            ],
            "heatmap-color": [
              "interpolate",
              ["linear"],
              ["heatmap-density"],
              0, "rgba(11, 22, 35, 0)",
              0.2, "rgba(45, 212, 191, 0.4)",
              0.4, "rgba(96, 165, 250, 0.6)",
              0.6, "rgba(250, 204, 21, 0.8)",
              0.8, "rgba(251, 146, 60, 0.9)",
              1, "rgba(248, 113, 113, 1)",
            ],
            "heatmap-radius": [
              "interpolate",
              ["linear"],
              ["zoom"],
              3, 15,
              10, 25,
              16, 35,
            ],
            "heatmap-opacity": 0.85,
          },
        },
        undefined
      );

      // Symbols layer
      map.addLayer({
        id: "vessels-layer",
        type: "symbol",
        source: "vessels",
        layout: {
          visibility: showSymbolsRef.current ? "visible" : "none",
          "icon-image": [
            "case",
            ["==", ["get", "hasDirection"], true],
            "vessel-arrow",
            "vessel-dot",
          ],
          "icon-rotate": ["get", "rotation"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3,
            0.6,
            10,
            0.9,
            16,
            1.4,
          ],
        },
        paint: {
          "icon-color": [
            "match",
            ["get", "aisGroup"],
            "Cargo",
            "#2dd4bf",
            "Tanker",
            "#fb923c",
            "Passenger",
            "#60a5fa",
            "Fishing",
            "#facc15",
            "Sailing & Pleasure",
            "#c084fc",
            "#94a3b8",
          ],
        },
      });

      map.on("click", (event) => {
        if (isInspectModeRef.current) {
          onSelectLocationRef.current(event.lngLat.lat, event.lngLat.lng);
        }
      });

      map.on("click", "vessels-layer", (event) => {
        if (isInspectModeRef.current) {
          return;
        }
        const feature = event.features?.[0];
        if (!feature || !feature.properties) return;

        const mmsi = Number(feature.properties.mmsi);
        const vessel = vesselsRef.current.find((v) => v.mmsi === mmsi);
        if (vessel) {
          setSelectedVessel(vessel);
        }
      });

      map.on("mouseenter", "vessels-layer", () => {
        if (!isInspectModeRef.current) {
          map.getCanvas().style.cursor = "pointer";
        }
      });

      map.on("mouseleave", "vessels-layer", () => {
        if (!isInspectModeRef.current) {
          map.getCanvas().style.cursor = "";
        }
      });

      // Debounced viewport move/zoom fetching (300ms)
      let moveTimeout: ReturnType<typeof setTimeout>;
      map.on("moveend", () => {
        clearTimeout(moveTimeout);
        moveTimeout = setTimeout(() => {
          if (!searchQueryRef.current.trim()) {
            loadVessels();
          }
        }, 300);
      });

      loadVessels();

      interval = setInterval(loadVessels, 10000);
    });

    return () => {
      clearInterval(interval);
      if (fetchController) {
        fetchController.abort();
      }
      map.remove();
      mapRef.current = null;
    };
  }, [updateMapData]);

  const isCached = selectedVessel?.source && selectedVessel.source.includes("(Cached)");

  return (
    <div className="relative h-full w-full">
      <div ref={mapContainer} className="h-full w-full" />

      {/* Selected vessel panel */}
      {selectedVessel && (
        <div className="absolute bottom-6 right-6 w-80 max-w-[calc(100%-2rem)] rounded-xl border border-slate-700 bg-[#0b1623] p-5 text-white shadow-xl">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-semibold">
                  {selectedVessel.name || "Unknown vessel"}
                </h2>
                {isCached && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300 border border-amber-500/30">
                    Cached
                  </span>
                )}
              </div>
              <p className="text-sm text-teal-400">
                {getVesselTypeDisplay(selectedVessel.vessel_type)}
              </p>
            </div>

            <button
              onClick={() => setSelectedVessel(null)}
              aria-label="Close vessel details"
              className="cursor-pointer text-xl text-slate-400 hover:text-white"
            >
              ×
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 border-y border-slate-700 py-3">
            <div>
              <p className="text-xs text-slate-400">Speed</p>
              <p className="text-lg font-semibold text-teal-400">
                {selectedVessel.speed !== null
                  ? `${selectedVessel.speed} kn`
                  : "N/A"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Course</p>
              <p className="text-lg font-semibold">
                {selectedVessel.course !== null
                  ? `${selectedVessel.course}°`
                  : "N/A"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">MMSI</p>
              <p className="text-sm">{selectedVessel.mmsi}</p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Callsign</p>
              <p className="text-sm">
                {selectedVessel.callsign || "N/A"}
              </p>
            </div>

            <div className="col-span-2">
              <p className="text-xs text-slate-400">Destination</p>
              <p className="text-sm">
                {selectedVessel.destination || "N/A"}
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Source: {selectedVessel.source || "Kystverket AIS"}
          </p>
        </div>
      )}
    </div>
  );
}
