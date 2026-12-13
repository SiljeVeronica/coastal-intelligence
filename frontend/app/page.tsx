"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Header from "../components/Header";
import Statistics from "../components/Statistics";
import Sidebar from "../components/Sidebar";
import VesselMap from "../components/VesselMap";
import { SavedArea, SavedAreaBounds } from "../types/savedArea";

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

const STORAGE_KEY = "coastal_intelligence_saved_areas";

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

  // Saved Areas state
  const [savedAreas, setSavedAreas] = useState<SavedArea[]>([]);
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [isDrawingArea, setIsDrawingArea] = useState(false);
  const [drawingStep, setDrawingStep] = useState<"idle" | "corner1" | "corner2" | "naming">("idle");
  const [drawingCorner1, setDrawingCorner1] = useState<{ lat: number; lon: number } | null>(null);
  const [draftBounds, setDraftBounds] = useState<SavedAreaBounds | null>(null);

  // Editing Area state
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [editBounds, setEditBounds] = useState<SavedAreaBounds | null>(null);
  const [originalEditBounds, setOriginalEditBounds] = useState<SavedAreaBounds | null>(null);

  // Environmental Intelligence state
  const [isInspectMode, setIsInspectMode] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [environmentData, setEnvironmentData] = useState<EnvironmentResponse | null>(null);
  const [isLoadingEnvironment, setIsLoadingEnvironment] = useState(false);
  const [environmentError, setEnvironmentError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Load saved areas from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: SavedArea[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedAreas(parsed);
        }
      }
    } catch (e) {
      console.error("Failed to load saved areas from localStorage", e);
    }
  }, []);

  // Save areas to localStorage on change
  const persistSavedAreas = useCallback((areas: SavedArea[]) => {
    setSavedAreas(areas);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(areas));
    } catch (e) {
      console.error("Failed to save areas to localStorage", e);
    }
  }, []);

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

  // Saved Areas Handlers
  const handleStartNewArea = () => {
    if (editingAreaId) handleCancelEdit();
    setIsInspectMode(false);
    setSelectedAreaId(null);
    setIsDrawingArea(true);
    setDrawingStep("corner1");
    setDrawingCorner1(null);
    setDraftBounds(null);
  };

  const handleCancelDraw = () => {
    setIsDrawingArea(false);
    setDrawingStep("idle");
    setDrawingCorner1(null);
    setDraftBounds(null);
  };

  const handleMapClickDraw = (lat: number, lon: number) => {
    if (!isDrawingArea) return;

    if (drawingStep === "corner1") {
      setDrawingCorner1({ lat, lon });
      setDrawingStep("corner2");
    } else if (drawingStep === "corner2" && drawingCorner1) {
      const southWest = {
        lat: Math.min(drawingCorner1.lat, lat),
        lon: Math.min(drawingCorner1.lon, lon),
      };
      const northEast = {
        lat: Math.max(drawingCorner1.lat, lat),
        lon: Math.max(drawingCorner1.lon, lon),
      };
      setDraftBounds({ southWest, northEast });
      setDrawingStep("naming");
    }
  };

  const handleSaveDraftArea = (name: string) => {
    if (!draftBounds) return;
    const newArea: SavedArea = {
      id: crypto.randomUUID ? crypto.randomUUID() : `area_${Date.now()}_${Math.random()}`,
      name: name.trim() || `Area ${savedAreas.length + 1}`,
      bounds: draftBounds,
      createdAt: Date.now(),
    };

    const updated = [newArea, ...savedAreas];
    persistSavedAreas(updated);
    setSelectedAreaId(newArea.id);
    handleCancelDraw();
  };

  const handleSelectArea = (areaId: string) => {
    if (editingAreaId) return;
    setSelectedAreaId(areaId);
    if (isDrawingArea) {
      handleCancelDraw();
    }
  };

  const handleDeselectArea = () => {
    if (editingAreaId) return;
    setSelectedAreaId(null);
  };

  const handleRenameArea = (areaId: string, newName: string) => {
    const updated = savedAreas.map((a) => (a.id === areaId ? { ...a, name: newName } : a));
    persistSavedAreas(updated);
  };

  const handleDeleteArea = (areaId: string) => {
    if (editingAreaId === areaId) {
      handleCancelEdit();
    }
    const updated = savedAreas.filter((a) => a.id !== areaId);
    persistSavedAreas(updated);
    if (selectedAreaId === areaId) {
      setSelectedAreaId(null);
    }
  };

  // Editing Area Handlers
  const handleStartEditArea = (area: SavedArea) => {
    if (isDrawingArea) handleCancelDraw();
    setSelectedAreaId(area.id);
    setEditingAreaId(area.id);
    setEditBounds(JSON.parse(JSON.stringify(area.bounds)));
    setOriginalEditBounds(JSON.parse(JSON.stringify(area.bounds)));
  };

  const handleUpdateEditBounds = (newBounds: SavedAreaBounds) => {
    setEditBounds(newBounds);
  };

  const handleSaveEdit = () => {
    if (!editingAreaId || !editBounds) return;
    const updated = savedAreas.map((a) => (a.id === editingAreaId ? { ...a, bounds: editBounds } : a));
    persistSavedAreas(updated);
    setEditingAreaId(null);
    setEditBounds(null);
    setOriginalEditBounds(null);
  };

  const handleCancelEdit = () => {
    setEditingAreaId(null);
    setEditBounds(null);
    setOriginalEditBounds(null);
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
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const res = await fetch(
          `${apiUrl}/api/v1/environment?lat=${selectedLocation!.lat}&lon=${selectedLocation!.lon}`,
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
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const res = await fetch(`${apiUrl}/health`);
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
          savedAreas={savedAreas}
          selectedAreaId={selectedAreaId}
          editingAreaId={editingAreaId}
          isDrawingArea={isDrawingArea}
          drawingStep={drawingStep}
          draftBounds={draftBounds}
          onStartNewArea={handleStartNewArea}
          onCancelDraw={handleCancelDraw}
          onSaveDraftArea={handleSaveDraftArea}
          onSelectArea={handleSelectArea}
          onDeselectArea={handleDeselectArea}
          onRenameArea={handleRenameArea}
          onDeleteArea={handleDeleteArea}
          onStartEditArea={handleStartEditArea}
          onSaveEdit={handleSaveEdit}
          onCancelEdit={handleCancelEdit}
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
            savedAreas={savedAreas}
            selectedAreaId={selectedAreaId}
            editingAreaId={editingAreaId}
            editBounds={editBounds}
            isDrawingArea={isDrawingArea}
            drawingStep={drawingStep}
            drawingCorner1={drawingCorner1}
            draftBounds={draftBounds}
            onMapClickDraw={handleMapClickDraw}
            onSelectArea={handleSelectArea}
            onUpdateEditBounds={handleUpdateEditBounds}
          />
        </section>
      </div>
    </main>
  );
}
