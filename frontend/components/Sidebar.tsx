"use client";

import EnvironmentPanel from "./EnvironmentPanel";
import SavedAreasPanel from "./SavedAreasPanel";
import { SavedArea, SavedAreaBounds } from "../types/savedArea";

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

interface SidebarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategories: string[];
  toggleCategory: (category: string) => void;
  resetFilters: () => void;
  totalCount: number;
  filteredCount: number;
  selectedLocation: { lat: number; lon: number } | null;
  isInspectMode: boolean;
  setIsInspectMode: (active: boolean) => void;
  environmentData: EnvironmentResponse | null;
  isLoadingEnvironment: boolean;
  environmentError: string | null;
  clearLocation: () => void;
  showSymbols: boolean;
  setShowSymbols: (show: boolean) => void;
  showHeatmap: boolean;
  setShowHeatmap: (show: boolean) => void;
  savedAreas: SavedArea[];
  selectedAreaId: string | null;
  editingAreaId: string | null;
  isDrawingArea: boolean;
  drawingStep: "idle" | "corner1" | "corner2" | "naming";
  draftBounds: SavedAreaBounds | null;
  onStartNewArea: () => void;
  onCancelDraw: () => void;
  onSaveDraftArea: (name: string) => void;
  onSelectArea: (areaId: string) => void;
  onDeselectArea: () => void;
  onRenameArea: (areaId: string, newName: string) => void;
  onDeleteArea: (areaId: string) => void;
  onStartEditArea: (area: SavedArea) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
}

const CATEGORIES = [
  { label: "Cargo", color: "#2dd4bf" },
  { label: "Tanker", color: "#fb923c" },
  { label: "Passenger", color: "#60a5fa" },
  { label: "Fishing", color: "#facc15" },
  { label: "Sailing & Pleasure", color: "#c084fc" },
  { label: "Other / Unknown", color: "#94a3b8" },
];

export default function Sidebar({
  searchQuery,
  setSearchQuery,
  selectedCategories,
  toggleCategory,
  resetFilters,
  totalCount,
  filteredCount,
  selectedLocation,
  isInspectMode,
  setIsInspectMode,
  environmentData,
  isLoadingEnvironment,
  environmentError,
  clearLocation,
  showSymbols,
  setShowSymbols,
  showHeatmap,
  setShowHeatmap,
  savedAreas,
  selectedAreaId,
  editingAreaId,
  isDrawingArea,
  drawingStep,
  draftBounds,
  onStartNewArea,
  onCancelDraw,
  onSaveDraftArea,
  onSelectArea,
  onDeselectArea,
  onRenameArea,
  onDeleteArea,
  onStartEditArea,
  onSaveEdit,
  onCancelEdit,
}: SidebarProps) {
  const isFiltered = searchQuery !== "" || selectedCategories.length > 0;

  return (
    <aside className="flex w-80 flex-col overflow-y-auto border-r border-slate-800 bg-[#070f18] p-4 text-white">
      {/* Saved Areas Section */}
      <SavedAreasPanel
        savedAreas={savedAreas}
        selectedAreaId={selectedAreaId}
        editingAreaId={editingAreaId}
        isDrawingArea={isDrawingArea}
        drawingStep={drawingStep}
        draftBounds={draftBounds}
        onStartNewArea={onStartNewArea}
        onCancelDraw={onCancelDraw}
        onSaveDraftArea={onSaveDraftArea}
        onSelectArea={onSelectArea}
        onDeselectArea={onDeselectArea}
        onRenameArea={onRenameArea}
        onDeleteArea={onDeleteArea}
        onStartEditArea={onStartEditArea}
        onSaveEdit={onSaveEdit}
        onCancelEdit={onCancelEdit}
      />

      {/* Map Layers Section */}
      <div className="mb-4 rounded-lg border border-slate-800 bg-[#0b1623] p-3 text-white">
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Map Layers
        </h2>
        <div className="space-y-2 text-xs">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">Vessel Symbols</span>
            <input
              type="checkbox"
              checked={showSymbols}
              onChange={(e) => setShowSymbols(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-[#070f18] text-teal-500 focus:ring-teal-400"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-slate-300">Vessel Density Heatmap</span>
            <input
              type="checkbox"
              checked={showHeatmap}
              onChange={(e) => setShowHeatmap(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-[#070f18] text-teal-500 focus:ring-teal-400"
            />
          </label>
        </div>

        {showHeatmap && (
          <div className="mt-3 border-t border-slate-800 pt-3">
            <p className="text-[11px] font-semibold text-slate-300">
              Current Vessel Density
            </p>
            <p className="mt-0.5 text-[10px] text-slate-500">
              Shows the concentration of vessels based on their latest reported positions.
            </p>
            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
              <span>Low</span>
              <div
                className="h-2 flex-1 mx-2 rounded"
                style={{
                  background:
                    "linear-gradient(to right, rgba(45, 212, 191, 0.4), rgba(250, 204, 21, 0.8), rgba(248, 113, 113, 1))",
                }}
              />
              <span>High</span>
            </div>
          </div>
        )}
      </div>

      <div className="mb-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Vessel Filter & Search
        </h2>
      </div>

      {/* Search input */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Search name or MMSI..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-[#0b1623] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-teal-400 focus:outline-none"
        />
      </div>

      {/* Category filters */}
      <div className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider text-slate-400">
            Categories
          </span>
          {isFiltered && (
            <button
              onClick={resetFilters}
              className="text-xs text-teal-400 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
        <div className="space-y-1.5">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategories.includes(cat.label);
            return (
              <button
                key={cat.label}
                onClick={() => toggleCategory(cat.label)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors ${
                  isSelected
                    ? "border border-teal-500/50 bg-teal-950/30 text-white"
                    : "border border-slate-800 bg-[#0b1623] text-slate-300 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span>{cat.label}</span>
                </div>
                <span className="text-[10px] text-slate-500">
                  {isSelected ? "Active" : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Matching count */}
      <div className="mb-2 rounded-lg border border-slate-800 bg-[#0b1623] p-3 text-xs">
        <div className="flex justify-between text-slate-400">
          <span>Matching vessels:</span>
          <span className="font-semibold text-teal-400">
            {filteredCount.toLocaleString()} / {totalCount.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Environmental Intelligence Panel */}
      <EnvironmentPanel
        selectedLocation={selectedLocation}
        isInspectMode={isInspectMode}
        setIsInspectMode={setIsInspectMode}
        environmentData={environmentData}
        isLoading={isLoadingEnvironment}
        error={environmentError}
        clearLocation={clearLocation}
      />
    </aside>
  );
}
