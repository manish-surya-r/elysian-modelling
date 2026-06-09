// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Convex Schema
// ─────────────────────────────────────────────────────────────────────────────

import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

// We store the full canvas state as a single JSON blob keyed by a short slug.
// No user accounts — anyone with the slug can load the layout.

export default defineSchema({
  layouts: defineTable({
    // Short human-friendly identifier (nanoid 8-char)
    slug: v.string(),

    // Display title
    title: v.string(),

    // Full serialised canvas state as a JSON string
    // (using a string rather than nested objects avoids Convex validator complexity
    //  for deeply nested arbitrary shapes)
    layersJson:   v.string(),
    pipelinesJson: v.string(),
    settingsJson: v.string(),

    // Timestamps (ISO string)
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index('by_slug', ['slug']),
});
