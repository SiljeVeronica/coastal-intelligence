
"use client";

import { useEffect, useRef } from "react";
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
}

export default function VesselMap() {
  const mapContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mapContainer.current) return;

    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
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

        if (controller.signal.aborted) return;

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
          "circle-radius": 4,
          "circle-color": "#14b8a6",
          "circle-stroke-width": 1,
          "circle-stroke-color": "#0f766e",
        },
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
    <div
      ref={mapContainer}
      className="h-full w-full"
    />
  );
}
