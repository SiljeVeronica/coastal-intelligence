"use client";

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

interface EnvironmentPanelProps {
  selectedLocation: { lat: number; lon: number } | null;
  isInspectMode: boolean;
  setIsInspectMode: (active: boolean) => void;
  environmentData: EnvironmentResponse | null;
  isLoading: boolean;
  error: string | null;
  clearLocation: () => void;
}

export default function EnvironmentPanel({
  selectedLocation,
  isInspectMode,
  setIsInspectMode,
  environmentData,
  isLoading,
  error,
  clearLocation,
}: EnvironmentPanelProps) {
  return (
    <div className="mt-4 rounded-lg border border-slate-800 bg-[#0b1623] p-3 text-white">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Environmental Intelligence
          </h2>
          <p className="text-[10px] text-slate-500">MET Norway Forecast</p>
        </div>

        <button
          onClick={() => setIsInspectMode(!isInspectMode)}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            isInspectMode
              ? "bg-teal-500 text-slate-950 font-semibold shadow-md animate-pulse"
              : "border border-slate-700 bg-[#070f18] text-slate-300 hover:border-teal-500 hover:text-white"
          }`}
        >
          {isInspectMode ? "Click Map..." : "Inspect Location"}
        </button>
      </div>

      {!selectedLocation && !isLoading && (
        <p className="text-xs text-slate-500 italic">
          Click &quot;Inspect Location&quot; and click anywhere on the map to view weather and ocean conditions.
        </p>
      )}

      {selectedLocation && (
        <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Lat: {selectedLocation.lat.toFixed(4)}, Lon: {selectedLocation.lon.toFixed(4)}
            </span>
            <button
              onClick={clearLocation}
              className="text-[10px] text-teal-400 hover:underline"
            >
              Clear
            </button>
          </div>

          {isLoading && (
            <div className="py-4 text-center text-xs text-slate-400 animate-pulse">
              Fetching MET Norway forecast...
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-950/20 p-2 text-xs text-red-400">
              {error}
            </div>
          )}

          {!isLoading && environmentData && (
            <div className="space-y-3 text-xs">
              {environmentData.forecast_time && (
                <p className="text-[10px] text-slate-500">
                  Forecast time: {new Date(environmentData.forecast_time).toLocaleString()}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-slate-800 bg-[#070f18] p-2">
                  <p className="text-[10px] text-slate-400">Air Temp</p>
                  <p className="text-sm font-semibold text-teal-400">
                    {environmentData.air_temperature !== null
                      ? `${environmentData.air_temperature}°C`
                      : "N/A"}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#070f18] p-2">
                  <p className="text-[10px] text-slate-400">Wind</p>
                  <p className="text-sm font-semibold">
                    {environmentData.wind_speed !== null
                      ? `${environmentData.wind_speed} m/s`
                      : "N/A"}
                    {environmentData.wind_direction !== null &&
                      ` (${environmentData.wind_direction}°)`}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#070f18] p-2">
                  <p className="text-[10px] text-slate-400">Wave Height</p>
                  <p className="text-sm font-semibold text-blue-400">
                    {environmentData.significant_wave_height !== null
                      ? `${environmentData.significant_wave_height} m`
                      : "N/A"}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#070f18] p-2">
                  <p className="text-[10px] text-slate-400">Sea Temp</p>
                  <p className="text-sm font-semibold text-teal-400">
                    {environmentData.sea_temperature !== null
                      ? `${environmentData.sea_temperature}°C`
                      : "N/A"}
                  </p>
                </div>
              </div>

              {environmentData.ocean_current_speed !== null && (
                <div className="rounded-lg border border-slate-800 bg-[#070f18] p-2">
                  <p className="text-[10px] text-slate-400">Ocean Current</p>
                  <p className="text-xs font-semibold text-slate-200">
                    {environmentData.ocean_current_speed} m/s
                    {environmentData.ocean_current_direction !== null &&
                      ` towards ${environmentData.ocean_current_direction}°`}
                  </p>
                </div>
              )}

              {!environmentData.ocean_available && (
                <p className="text-[10px] text-amber-400/80">
                  Note: Marine forecast unavailable for this location (inland).
                </p>
              )}

              <p className="text-[10px] text-slate-500">
                Source: {environmentData.source}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
