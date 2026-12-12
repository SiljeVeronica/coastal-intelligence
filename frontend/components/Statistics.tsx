"use client";

interface Vessel {
  speed: number | null;
}

interface StatisticsProps {
  vessels: Vessel[];
}

export default function Statistics({ vessels }: StatisticsProps) {
  const total = vessels.length;
  const moving = vessels.filter((v) => v.speed !== null && v.speed > 0.5).length;
  const stationary = vessels.filter((v) => v.speed !== null && v.speed <= 0.5).length;
  const unknownSpeed = total - moving - stationary;

  const stats = [
    { label: "Total Mapped", value: total, color: "text-teal-400" },
    { label: "Moving (>0.5 kn)", value: moving, color: "text-emerald-400" },
    { label: "Stationary", value: stationary, color: "text-blue-400" },
    { label: "Unknown Speed", value: unknownSpeed, color: "text-slate-400" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 border-b border-slate-800 bg-[#070f18] p-4 sm:grid-cols-4">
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
