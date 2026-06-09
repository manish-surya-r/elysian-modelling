// ─────────────────────────────────────────────────────────────────────────────
// Elysian [modelling] — Convex Mutations & Queries
// ─────────────────────────────────────────────────────────────────────────────

import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

// ── Save / upsert a layout ────────────────────────────────────────────────────

export const saveLayout = mutation({
  args: {
    slug:          v.string(),
    title:         v.string(),
    layersJson:    v.string(),
    pipelinesJson: v.string(),
    settingsJson:  v.string(),
  },
  handler: async (ctx, args) => {
    const now = new Date().toISOString();

    // Try to find an existing document with this slug
    const existing = await ctx.db
      .query('layouts')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug))
      .first();

    if (existing) {
      // Update in place
      await ctx.db.patch(existing._id, {
        title:         args.title,
        layersJson:    args.layersJson,
        pipelinesJson: args.pipelinesJson,
        settingsJson:  args.settingsJson,
        updatedAt:     now,
      });
      return { slug: args.slug, isNew: false };
    }

    // Insert new
    await ctx.db.insert('layouts', {
      slug:          args.slug,
      title:         args.title,
      layersJson:    args.layersJson,
      pipelinesJson: args.pipelinesJson,
      settingsJson:  args.settingsJson,
      createdAt:     now,
      updatedAt:     now,
    });

    return { slug: args.slug, isNew: true };
  },
});

// ── Load a layout by slug ─────────────────────────────────────────────────────

export const loadLayout = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const doc = await ctx.db
      .query('layouts')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .first();

    if (!doc) return null;

    return {
      slug:          doc.slug,
      title:         doc.title,
      layersJson:    doc.layersJson,
      pipelinesJson: doc.pipelinesJson,
      settingsJson:  doc.settingsJson,
      createdAt:     doc.createdAt,
      updatedAt:     doc.updatedAt,
    };
  },
});

// ── List recent public layouts (for a gallery / share page) ──────────────────

export const listRecentLayouts = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit = 20 }) => {
    const docs = await ctx.db.query('layouts').order('desc').take(limit);
    return docs.map((d) => ({
      slug:      d.slug,
      title:     d.title,
      updatedAt: d.updatedAt,
    }));
  },
});

// ── Delete a layout ───────────────────────────────────────────────────────────

export const deleteLayout = mutation({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const doc = await ctx.db
      .query('layouts')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .first();
    if (doc) await ctx.db.delete(doc._id);
    return { deleted: !!doc };
  },
});
