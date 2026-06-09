// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Save / Load Hook (Convex integration)
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useRef } from 'react';
import { nanoid } from 'nanoid';
import { useCanvasStore } from '@/store/canvasStore';
import { DEFAULT_CANVAS_SETTINGS } from '@/types/modelling';

// Debounce delay for auto-save (ms)
const AUTO_SAVE_DELAY = 2000;

/**
 * Reads the ?layout=<slug> query param on mount, loads the saved state
 * from Convex if found, and provides save / auto-save helpers.
 *
 * NOTE: The Convex useMutation / useQuery hooks require the ConvexProvider
 *       to be set up in App.tsx (see instructions in App.tsx comments).
 *       This hook falls back to localStorage when Convex is not configured
 *       so the app works without a Convex deployment during local development.
 */
export function useSaveLoad() {
  const store        = useCanvasStore();
  const isDirty      = useCanvasStore((s) => s.isDirty);
  const currentSlug  = useCanvasStore((s) => s.currentSlug);
  const markClean    = useCanvasStore((s) => s.markClean);
  const loadFromSaved = useCanvasStore((s) => s.loadFromSaved);

  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Serialise current state ───────────────────────────────────────────────

  const serialise = useCallback(() => {
    const s = useCanvasStore.getState();
    return {
      layersJson:    JSON.stringify(s.layers),
      pipelinesJson: JSON.stringify(s.pipelines),
      settingsJson:  JSON.stringify(s.canvasSettings),
    };
  }, []);

  // ── LocalStorage fallback (works without Convex) ──────────────────────────

  const saveToLocalStorage = useCallback((slug: string, title: string) => {
    const data = serialise();
    try {
      localStorage.setItem(`elysian-modelling:${slug}`, JSON.stringify({ ...data, title, updatedAt: new Date().toISOString() }));
    } catch {
      // Quota exceeded — silently ignore
    }
    markClean(slug);
  }, [serialise, markClean]);

  const loadFromLocalStorage = useCallback((slug: string): boolean => {
    try {
      let raw = localStorage.getItem(`elysian-modelling:${slug}`);
      if (!raw) {
        // Fallback for backwards compatibility with older saves
        raw = localStorage.getItem(`elysian-neural:${slug}`);
      }
      if (!raw) {
        // Fallback for backwards compatibility with oldest saves
        raw = localStorage.getItem(`zeal-neural:${slug}`);
      }
      if (!raw) return false;
      const { layersJson, pipelinesJson, settingsJson } = JSON.parse(raw);
      loadFromSaved(
        JSON.parse(layersJson),
        JSON.parse(pipelinesJson),
        { ...DEFAULT_CANVAS_SETTINGS, ...JSON.parse(settingsJson) },
        slug,
      );
      return true;
    } catch {
      return false;
    }
  }, [loadFromSaved]);

  // ── On mount: check for ?layout= param ────────────────────────────────────

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const slug   = params.get('layout');
    if (!slug) return;

    // Try localStorage first (fast, no network)
    const found = loadFromLocalStorage(slug);
    if (!found) {
      // TODO: call Convex loadLayout query when ConvexProvider is wired up
      // For now just ignore — the canvas starts fresh
    }
  }, [loadFromLocalStorage]);

  // ── Auto-save on dirty ────────────────────────────────────────────────────

  useEffect(() => {
    if (!isDirty) return;

    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      const slug = currentSlug ?? nanoid(8);
      const firstPipeline = Object.values(useCanvasStore.getState().pipelines)[0];
      const title = firstPipeline?.name ?? 'My Architecture';
      saveToLocalStorage(slug, title);

      // Update URL without full navigation
      const url = new URL(window.location.href);
      url.searchParams.set('layout', slug);
      window.history.replaceState({}, '', url.toString());
    }, AUTO_SAVE_DELAY);

    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [isDirty, currentSlug, saveToLocalStorage]);

  // ── Manual save ───────────────────────────────────────────────────────────

  const manualSave = useCallback(() => {
    const slug  = currentSlug ?? nanoid(8);
    const title = Object.values(useCanvasStore.getState().pipelines)[0]?.name ?? 'My Architecture';
    saveToLocalStorage(slug, title);
    const url = new URL(window.location.href);
    url.searchParams.set('layout', slug);
    window.history.replaceState({}, '', url.toString());
    return slug;
  }, [currentSlug, saveToLocalStorage]);

  return { manualSave };
}
