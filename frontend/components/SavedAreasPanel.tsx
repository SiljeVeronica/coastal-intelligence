"use client";

import { useEffect, useRef, useState } from "react";
import { SavedArea, SavedAreaBounds } from "../types/savedArea";

interface SavedAreasPanelProps {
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

export default function SavedAreasPanel({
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
}: SavedAreasPanelProps) {
  const [draftName, setDraftName] = useState("");
  const [renamingAreaId, setRenamingAreaId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const namingInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Focus naming input when entering "naming" step
  useEffect(() => {
    if (drawingStep === "naming") {
      setDraftName(`Area ${savedAreas.length + 1}`);
      setTimeout(() => {
        namingInputRef.current?.focus();
        namingInputRef.current?.select();
      }, 50);
    }
  }, [drawingStep, savedAreas.length]);

  // Focus rename input when editing starts
  useEffect(() => {
    if (renamingAreaId) {
      setTimeout(() => {
        renameInputRef.current?.focus();
        renameInputRef.current?.select();
      }, 50);
    }
  }, [renamingAreaId]);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = draftName.trim() || `Area ${savedAreas.length + 1}`;
    onSaveDraftArea(finalName);
    setDraftName("");
  };

  const handleStartRename = (area: SavedArea, e: React.MouseEvent) => {
    e.stopPropagation();
    setRenamingAreaId(area.id);
    setEditName(area.name);
  };

  const handleConfirmRename = (areaId: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = editName.trim();
    if (trimmed) {
      onRenameArea(areaId, trimmed);
    }
    setRenamingAreaId(null);
  };

  const handleCancelRename = () => {
    setRenamingAreaId(null);
    setEditName("");
  };

  const handleDelete = (areaId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onDeleteArea(areaId);
  };

  const handleEditClick = (area: SavedArea, e: React.MouseEvent) => {
    e.stopPropagation();
    onStartEditArea(area);
  };

  return (
    <div className="mb-4 rounded-lg border border-slate-800 bg-[#0b1623] p-3 text-white">
      {/* Header with Title and "New area" button */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Saved Areas
          </h2>
          {savedAreas.length > 0 && (
            <span className="rounded-full bg-slate-800 px-1.5 py-0.2 text-[10px] font-medium text-slate-400">
              {savedAreas.length}
            </span>
          )}
        </div>

        {!isDrawingArea && !editingAreaId ? (
          <button
            type="button"
            onClick={onStartNewArea}
            className="flex items-center space-x-1 rounded border border-teal-500/50 bg-teal-500/10 px-2.5 py-1 text-xs font-medium text-teal-400 transition-colors hover:border-teal-400 hover:bg-teal-500/20 hover:text-teal-300"
          >
            <span>+</span>
            <span>New area</span>
          </button>
        ) : isDrawingArea ? (
          <button
            type="button"
            onClick={onCancelDraw}
            className="rounded border border-slate-700 bg-[#070f18] px-2 py-0.5 text-xs text-slate-400 transition-colors hover:border-slate-600 hover:text-white"
          >
            Cancel
          </button>
        ) : null}
      </div>

      {/* Editing Area Mode Card */}
      {editingAreaId && (
        <div className="mb-3 rounded-lg border border-teal-500/50 bg-teal-950/30 p-2.5 text-xs shadow-md">
          <p className="font-semibold text-teal-300">Editing Area Bounds</p>
          <p className="mt-1 text-[11px] text-slate-400">
            Drag rectangle handles on the map to resize or move.
          </p>
          <div className="mt-2 flex items-center space-x-2">
            <button
              type="button"
              onClick={onSaveEdit}
              className="flex-1 rounded bg-teal-500 py-1 text-center text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-400"
            >
              Save changes
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              className="rounded border border-slate-700 bg-[#070f18] px-2.5 py-1 text-xs text-slate-400 transition-colors hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Drawing Mode State Card */}
      {isDrawingArea && (
        <div className="mb-3 rounded-lg border border-teal-500/30 bg-teal-950/20 p-2.5 text-xs">
          {drawingStep === "corner1" && (
            <div>
              <p className="font-medium text-teal-300">1. Select First Corner</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Click anywhere on the map to place the first corner of your rectangle.
              </p>
            </div>
          )}

          {drawingStep === "corner2" && (
            <div>
              <p className="font-medium text-teal-300">2. Select Opposite Corner</p>
              <p className="mt-1 text-[11px] text-slate-400">
                Move cursor and click the opposite corner to enclose the area.
              </p>
            </div>
          )}

          {drawingStep === "naming" && (
            <form onSubmit={handleSaveSubmit} className="space-y-2">
              <p className="font-medium text-teal-300">3. Name Your Area</p>
              <input
                ref={namingInputRef}
                type="text"
                placeholder="Area name..."
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded border border-teal-500/50 bg-[#070f18] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-teal-400 focus:outline-none"
              />
              {draftBounds && (
                <p className="text-[10px] text-slate-400">
                  Bounds: {draftBounds.southWest.lat.toFixed(2)}°N, {draftBounds.southWest.lon.toFixed(2)}°E to {draftBounds.northEast.lat.toFixed(2)}°N, {draftBounds.northEast.lon.toFixed(2)}°E
                </p>
              )}
              <div className="flex items-center space-x-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 rounded bg-teal-500 py-1 text-center text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-400"
                >
                  Save Area
                </button>
                <button
                  type="button"
                  onClick={onCancelDraw}
                  className="rounded border border-slate-700 bg-[#070f18] px-2.5 py-1 text-xs text-slate-400 transition-colors hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Selected Area Indicator and Deselect Option */}
      {!isDrawingArea && !editingAreaId && selectedAreaId && (
        <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>Active selection highlighted on map</span>
          <button
            type="button"
            onClick={onDeselectArea}
            className="text-teal-400 hover:text-teal-300 hover:underline"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isDrawingArea && savedAreas.length === 0 && (
        <p className="text-xs italic text-slate-500">
          No saved areas yet. Click &quot;New area&quot; to draw a rectangular region on the map.
        </p>
      )}

      {/* List of Saved Areas */}
      {!isDrawingArea && savedAreas.length > 0 && (
        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-0.5">
          {savedAreas.map((area) => {
            const isSelected = area.id === selectedAreaId;
            const isEditing = area.id === renamingAreaId;
            const isCurrentlyEditingThis = area.id === editingAreaId;

            if (isEditing) {
              return (
                <form
                  key={area.id}
                  onSubmit={(e) => handleConfirmRename(area.id, e)}
                  className="flex items-center space-x-1.5 rounded-lg border border-teal-500/50 bg-[#070f18] p-1.5"
                >
                  <input
                    ref={renameInputRef}
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") handleCancelRename();
                    }}
                    className="min-w-0 flex-1 rounded bg-[#0b1623] px-2 py-1 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    title="Save name"
                    className="rounded bg-teal-500 px-2 py-1 text-[11px] font-semibold text-slate-950 hover:bg-teal-400"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelRename}
                    title="Cancel edit"
                    className="rounded px-1.5 py-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    ✕
                  </button>
                </form>
              );
            }

            return (
              <div
                key={area.id}
                onClick={() => {
                  if (editingAreaId) return;
                  if (isSelected) {
                    onDeselectArea();
                  } else {
                    onSelectArea(area.id);
                  }
                }}
                className={`group flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  isCurrentlyEditingThis
                    ? "border border-teal-400 bg-teal-950/60 text-white shadow-md ring-1 ring-teal-400/50"
                    : isSelected
                    ? "border border-teal-500 bg-teal-950/40 text-white shadow-sm"
                    : "border border-slate-800 bg-[#070f18] text-slate-300 hover:border-slate-700 hover:text-white"
                }`}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="flex items-center space-x-1.5">
                    <span
                      className={`h-2 w-2 rounded-sm ${
                        isSelected || isCurrentlyEditingThis ? "bg-teal-400 shadow-sm" : "border border-slate-500 bg-transparent"
                      }`}
                    />
                    <span className="truncate font-medium">{area.name}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-slate-500">
                    {area.bounds.southWest.lat.toFixed(2)}°, {area.bounds.southWest.lon.toFixed(2)}° to{" "}
                    {area.bounds.northEast.lat.toFixed(2)}°, {area.bounds.northEast.lon.toFixed(2)}°
                  </p>
                </div>

                <div className="flex items-center space-x-1 opacity-70 transition-opacity group-hover:opacity-100">
                  {!editingAreaId && (
                    <button
                      type="button"
                      onClick={(e) => handleEditClick(area, e)}
                      title="Edit area bounds"
                      aria-label={`Edit bounds for ${area.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
                        />
                      </svg>
                    </button>
                  )}

                  {!editingAreaId && (
                    <button
                      type="button"
                      onClick={(e) => handleStartRename(area, e)}
                      title="Rename area"
                      aria-label={`Rename ${area.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-teal-300"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                        />
                      </svg>
                    </button>
                  )}

                  {!editingAreaId && (
                    <button
                      type="button"
                      onClick={(e) => handleDelete(area.id, e)}
                      title="Delete area"
                      aria-label={`Delete ${area.name}`}
                      className="rounded p-1 text-slate-400 hover:bg-red-950/40 hover:text-red-400"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
