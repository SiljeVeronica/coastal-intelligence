"use client";

interface Vessel {
  speed: number | null;
  latitude: number | null;
  longitude: number | null;
}

interface StatisticsProps {
  globalVessels: Vessel[];
  viewportVessels: Vessel[];
  filteredCount: number;
}

export default function Statistics({ globalVessels, viewportVessels, filteredCount }: StatisticsProps) {
  const globalTotal = globalVessels.length;
  const viewportTotal = viewportVessels.length;
  const moving = viewportVessels.filter((v) => v.speed !== null && v.speed > 0.5).length;
  const stationary = viewportVessels.filter((v) => v.speed !== null && v.speed <= 0.5).length;

  const stats = [
    { label: "Global Mapped", value: globalTotal, color: "text-teal-400" },
    { label: "Viewport Mapped", value: viewportTotal, color: "text-sky-400" },
    { label: "Filtered Count", value: filteredCount, color: "text-amber-400" },
    { label: "Moving (Viewport)", value: moving, color: "text-emerald-400" },
    { label: "Stationary", value: stationary, color: "text-blue-400" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 border-b border-slate-800 bg-[#070f18] p-4 sm:grid-cols-5">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-lg border border-slate-800 bg-[#0b1623] p-3"
        >
          <p className="text-[11px] uppercase tracking-wider text-slate-400">
            {stat.label}
          </p>
          <p className={`mt-1 text-xl font-semibold ${stat.color}`}>
            {stat.value.toLocaleString()}
          </p>
        </div>
      ))}
    </div>
  );
}
