
import VesselMap from "../components/VesselMap";

export default function Home() {
  return (
    <main className="flex h-screen flex-col bg-[#0b1623] text-white">
      <header className="border-b border-slate-800 px-6 py-4">
        <h1 className="text-xl font-semibold tracking-wider">
          COASTAL INTELLIGENCE
        </h1>
        <p className="text-sm text-slate-400">
          Maritime & Environmental Intelligence
        </p>
      </header>

      <section className="min-h-0 flex-1">
        <VesselMap />
      </section>
    </main>
  );
}
