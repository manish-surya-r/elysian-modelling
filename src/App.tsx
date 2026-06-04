// ─────────────────────────────────────────────────────────────────────────────
// Zeal Neural — Root Application
//
// Convex setup (Step 6):
//   1. Run: npx convex dev  (creates .env.local with VITE_CONVEX_URL)
//   2. Uncomment the ConvexProvider block below
//   3. The useSaveLoad hook auto-upgrades from localStorage → Convex
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { Canvas }      from './components/Canvas';
import { TopBar }      from './components/TopBar';
import { Sidebar }     from './components/Sidebar';
import { useSaveLoad } from './hooks/useSaveLoad';

// ── Uncomment when Convex is configured ──────────────────────────────────────
// import { ConvexProvider, ConvexReactClient } from 'convex/react';
// const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

function AppInner() {
  // Auto-save to localStorage (upgrades to Convex once configured)
  useSaveLoad();

  return (
    <div className="flex flex-col w-full h-full" style={{ background: '#0a0a0f' }}>
      <TopBar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <div className="flex-1 relative">
          <Canvas />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    // <ConvexProvider client={convex}>
      <AppInner />
    // </ConvexProvider>
  );
}
