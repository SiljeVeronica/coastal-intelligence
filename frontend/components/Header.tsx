"use client";

interface HeaderProps {
  isConnected: boolean;
  lastUpdated: string | null;
  vesselCount: number;
}

export default function Header({ isConnected, lastUpdated, vesselCount }: HeaderProps) {
  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-800 bg-[#070f18] px-6">
      <div className="flex items-center space-x-4">
        <div>
          <h1 className="text-lg font-semibold tracking-wider text-white">
            COASTAL INTELLIGENCE
          </h1>
          <p className="text-xs text-slate-400">
            Maritime & Environmental Intelligence Platform
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-6">
        {/* Connection status */}
        <div className="flex items-center space-x-2 rounded-full border border-slate-700 bg-[#0b1623] px-3 py-1.5">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
            }`}
          />
          <span className="text-xs font-medium text-slate-300">
            {isConnected ? "Kystverket AIS Connected" : "Connecting / Standby"}
          </span>
          {lastUpdated && (
            <span className="text-[10px] text-slate-500">
              ({new Date(lastUpdated).toLocaleTimeString()})
            </span>
          )}
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-400">Total Tracked</p>
          <p className="text-sm font-semibold text-teal-400">
            {vesselCount.toLocaleString()} vessels
          </p>
        </div>
      </div>
    </header>
  );
}
