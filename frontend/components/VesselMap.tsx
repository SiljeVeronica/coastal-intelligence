
"use client";

import { useEffect, useRef, useState } from "react";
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
}

function getVesselType(type: number | null): string {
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

export default function VesselMap() {
  const mapContainer = useRef<HTMLDivElement>(null);

  const [selectedVessel, setSelectedVessel] =
    useState<Vessel | null>(null);

  const [vesselCount, setVesselCount] = useState(0);

  const vesselsRef = useRef<Vessel[]>([]);

  useEffect(() => {
    if (!mapContainer.current) return;

    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/dark",
      center: [10.0, 63.5],
      zoom: 5,
    });

    map.addControl(
      new maplibregl.NavigationControl(),
      "top-right"
    );

    let interval: ReturnType<typeof setInterval>;
    const controller = new AbortController();

    async function loadVessels() {
      try {
        const response = await fetch(
          "http://localhost:8000/api/v1/vessels",
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Failed to fetch vessels");
        }

        const data: { vessels: Vessel[] } =
          await response.json();

        if (controller.signal.aborted) return;

        vesselsRef.current = data.vessels;

        const geojson: FeatureCollection<Point> = {
          type: "FeatureCollection",
          features: data.vessels
            .filter(
              (v): v is Vessel & {
                latitude: number;
                longitude: number;
              } =>
                v.latitude !== null &&
                v.longitude !== null
            )
            .map((v) => ({
              type: "Feature",
              geometry: {
                type: "Point",
                coordinates: [v.longitude, v.latitude],
              },
              properties: {
                mmsi: v.mmsi,
                name: v.name,
                speed: v.speed,
                course: v.course,
                heading: v.heading,
              },
            })),
        };

        setVesselCount(geojson.features.length);

        setSelectedVessel((previous) => {
          if (!previous) return null;

          return (
            data.vessels.find(
              (v) => v.mmsi === previous.mmsi
            ) ?? null
          );
        });

        const source = map.getSource(
          "vessels"
        ) as maplibregl.GeoJSONSource;

        source?.setData(geojson);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Error loading vessels:", error);
        }
      }
    }

    map.on("load", () => {
      map.addSource("vessels", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
      });

      map.addLayer({
        id: "vessels-layer",
        type: "circle",
        source: "vessels",
        paint: {
          "circle-radius": 5,
          "circle-color": "#14b8a6",
          "circle-stroke-width": 1,
          "circle-stroke-color": "#0f766e",
        },
      });

      map.on("click", "vessels-layer", (event) => {
        const feature = event.features?.[0];

        if (!feature) return;

        const mmsi = Number(feature.properties.mmsi);

        const vessel = vesselsRef.current.find(
          (v) => v.mmsi === mmsi
        );

        if (vessel) {
          setSelectedVessel(vessel);
        }
      });

      map.on("mouseenter", "vessels-layer", () => {
        map.getCanvas().style.cursor = "pointer";
      });

      map.on("mouseleave", "vessels-layer", () => {
        map.getCanvas().style.cursor = "";
      });

      loadVessels();

      interval = setInterval(loadVessels, 10000);
    });

    return () => {
      clearInterval(interval);
      controller.abort();
      map.remove();
    };
  }, []);

  return (
    <div className="relative h-full w-full">

      <div
        ref={mapContainer}
        className="h-full w-full"
      />

      {/* Vessel counter */}
      <div className="absolute left-4 top-4 rounded-lg border border-slate-700 bg-[#0b1623] px-5 py-3 shadow-lg">
        <p className="text-xs uppercase tracking-wider text-slate-400">
          Mapped vessels
        </p>

        <p className="text-2xl font-semibold text-teal-400">
          {vesselCount.toLocaleString("en-US")}
        </p>
      </div>

      {/* Selected vessel panel */}
      {selectedVessel && (
        <div className="absolute bottom-8 right-4 w-80 max-w-[calc(100%-2rem)] rounded-xl border border-slate-700 bg-[#0b1623] p-5 text-white shadow-xl">

          <div className="mb-5 flex items-start justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                {selectedVessel.name || "Unknown vessel"}
              </h2>

              <p className="text-sm text-teal-400">
                {getVesselType(selectedVessel.vessel_type)}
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

          <div className="grid grid-cols-2 gap-4 border-y border-slate-700 py-4">
            <div>
              <p className="text-xs text-slate-400">
                Speed
              </p>
              <p className="text-xl font-semibold text-teal-400">
                {selectedVessel.speed !== null
                  ? `${selectedVessel.speed} kn`
                  : "N/A"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">
                Course
              </p>
              <p className="text-xl font-semibold">
                {selectedVessel.course !== null
                  ? `${selectedVessel.course}°`
                  : "N/A"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">
                MMSI
              </p>
              <p className="text-sm">
                {selectedVessel.mmsi}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">
                Callsign
              </p>
              <p className="text-sm">
                {selectedVessel.callsign || "N/A"}
              </p>
            </div>

            <div className="col-span-2">
              <p className="text-xs text-slate-400">
                Destination
              </p>
              <p className="text-sm">
                {selectedVessel.destination || "N/A"}
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            Source: Kystverket AIS
          </p>
        </div>
      )}
    </div>
  );
}
