"use client";

import { useEffect, useState } from "react";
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

export default function Home() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [allVessels, setAllVessels] = useState<Vessel[]>([]);
  const [filteredCount, setFilteredCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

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

  const handleDataLoaded = (vessels: Vessel[], count: number) => {
    setAllVessels(vessels);
    setFilteredCount(count);
    setLastUpdated(new Date().toISOString());
  };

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

      <Statistics vessels={allVessels} />

      <div className="flex min-h-0 flex-1">
        <Sidebar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCategories={selectedCategories}
          toggleCategory={toggleCategory}
          resetFilters={resetFilters}
          totalCount={allVessels.length}
          filteredCount={filteredCount}
        />

        <section className="relative min-h-0 flex-1">
          <VesselMap
            searchQuery={searchQuery}
            selectedCategories={selectedCategories}
            onDataLoaded={handleDataLoaded}
          />
        </section>
      </div>
    </main>
  );
}
