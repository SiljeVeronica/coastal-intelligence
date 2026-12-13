"use client";

import { useEffect, useRef, useState } from "react";
import Header from "../components/Header";
import Statistics from "../components/Statistics";
import Sidebar from "../components/Sidebar";
import VesselMap from "../components/VesselMap";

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

interface EnvironmentResponse {
  latitude: number;
  longitude: number;
  forecast_time: string | null;
  air_temperature: number | null;
  wind_speed: number | null;
  wind_direction: number | null;
  significant_wave_height: number | null;
  wave_direction: number | null;
  sea_temperature: number | null;
  ocean_current_speed: number | null;
  ocean_current_direction: number | null;
  source: string;
  weather_available: boolean;
  ocean_available: boolean;
}

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [allVessels, setAllVessels] = useState<Vessel[]>([]);
  const [viewportVessels, setViewportVessels] = useState<Vessel[]>([]);
  const [filteredCount, setFilteredCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  // Map Layers state
  const [showSymbols, setShowSymbols] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);

  // Environmental Intelligence state
  const [isInspectMode, setIsInspectMode] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [environmentData, setEnvironmentData] = useState<EnvironmentResponse | null>(null);
  const [isLoadingEnvironment, setIsLoadingEnvironment] = useState(false);
  const [environmentError, setEnvironmentError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const toggleCategory = (category: string) => {
    setSelectedCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category]
    );
  };

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategories([]);
  };

  const handleDataLoaded = (globalVessels: Vessel[], count: number, viewportVessels: Vessel[]) => {
    setAllVessels(globalVessels);
    setFilteredCount(count);
    setViewportVessels(viewportVessels);
    setLastUpdated(new Date().toISOString());
  };

  const handleSelectLocation = (lat: number, lon: number) => {
    setSelectedLocation({ lat, lon });
    setIsInspectMode(false);
  };

  const clearLocation = () => {
    setSelectedLocation(null);
    setEnvironmentData(null);
    setEnvironmentError(null);
  };

  // Fetch environment data when selectedLocation changes
  useEffect(() => {
    if (!selectedLocation) {
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    async function fetchEnvironment() {
      setIsLoadingEnvironment(true);
      setEnvironmentError(null);

      try {
        const res = await fetch(
          `http://localhost:8000/api/v1/environment?lat=${selectedLocation!.lat}&lon=${selectedLocation!.lon}`,
          { signal: controller.signal }
        );

        if (!res.ok) {
          throw new Error("Failed to fetch environmental forecast");
        }

        const data: EnvironmentResponse = await res.json();
        if (!controller.signal.aborted) {
          setEnvironmentData(data);
          setIsLoadingEnvironment(false);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== "AbortError" && !controller.signal.aborted) {
          setEnvironmentError("Unable to retrieve forecast for this location.");
          setIsLoadingEnvironment(false);
        }
      }
    }

    fetchEnvironment();

    return () => {
      controller.abort();
    };
  }, [selectedLocation]);

  // Check health and connection status periodically
  useEffect(() => {
    async function checkHealth() {
      try {
        const res = await fetch("http://localhost:8000/health");
        if (res.ok) {
          const data = await res.json();
          setIsConnected(Boolean(data.ais_connected));
        } else {
          setIsConnected(false);
        }
      } catch {
        setIsConnected(false);
      }
    }

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="flex h-screen flex-col bg-[#0b1623] text-white">
      <Header
        isConnected={isConnected}
        lastUpdated={lastUpdated}
        vesselCount={allVessels.length}
      />

      <Statistics
        globalVessels={allVessels}
        viewportVessels={viewportVessels}
        filteredCount={filteredCount}
      />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCategories={selectedCategories}
          toggleCategory={toggleCategory}
          resetFilters={resetFilters}
          totalCount={allVessels.length}
          filteredCount={filteredCount}
          selectedLocation={selectedLocation}
          isInspectMode={isInspectMode}
          setIsInspectMode={setIsInspectMode}
          environmentData={environmentData}
          isLoadingEnvironment={isLoadingEnvironment}
          environmentError={environmentError}
          clearLocation={clearLocation}
          showSymbols={showSymbols}
          setShowSymbols={setShowSymbols}
          showHeatmap={showHeatmap}
          setShowHeatmap={setShowHeatmap}
        />

        <section className="relative min-h-0 flex-1">
          <VesselMap
            searchQuery={searchQuery}
            selectedCategories={selectedCategories}
            onDataLoaded={handleDataLoaded}
            isInspectMode={isInspectMode}
            selectedLocation={selectedLocation}
            onSelectLocation={handleSelectLocation}
            showSymbols={showSymbols}
            showHeatmap={showHeatmap}
          />
        </section>
      </div>
    </main>
  );
}
