/*
 * TRADE PAGE EDITORIAL GRID — CONVENTIONS
 * Last updated: 2026-11-20
 *
 * GRID PATTERN
 * Row 1: 2 product cards → Tile A (2-col, cut-specific video)
 * Then every 8 product cards → next tile (Tile B, Tile C …)
 * Always ends with Tile C ("How it closes" editorial).
 *
 * TILE RULES
 * Tile A — primary video tile. Cut-specific: round filter shows round video,
 *           emerald filter shows EM video. "All" defaults to emerald.
 * Tile B — model/lifestyle image. Currently shared across cuts.
 *           Swap the round model shot here when that image is ready.
 * Tile C — fixed "How it closes" editorial. Same for all cuts.
 *
 * CUT VIDEO SOURCES (Cloudinary path: Jewelry Videos/Bracelets/)
 *   round   → 5FLXR-stretch   (round hand stretch, uploaded 2026-11-20)
 *   emerald → 5FLXEM-stretch  (EM hand stretch, uploaded 2026-11-13)
 *   asscher → 5FLXEM-stretch  (placeholder until asscher video exists)
 *   all     → 5FLXEM-stretch  (defaults to emerald)
 *
 * IMAGE NAMING CONVENTION
 *   Folder:  Jewelry Images/Bracelets/{SKU}/
 *   Files:   {SKU}_{Metal}_{ViewType}
 *   Metals:  Platinum | RoseGold | YellowGold
 *   Views:   Front | Top | Angled | Model_ForearmRaised
 *
 * VIDEO NAMING CONVENTION
 *   Folder:  Jewelry Videos/Bracelets/{SKU}/  (per-piece turntables)
 *            Jewelry Videos/Bracelets/         (editorial/campaign videos)
 *   Files:   {SKU}_{Metal}_Turntable | {SKU}_{Metal}_Turntable_Closeup
 *
 * HOW TO SWAP CONTENT — no code changes needed:
 *   1. Upload new asset to Cloudinary with correct folder/name.
 *   2. Edit the url field in the relevant cut block below.
 *   3. Vercel auto-deploys on git push.
 */

export interface EditorialTileConfig {
  type: 'video' | 'image'
  url: string
  alt?: string
  eyebrow?: string
  headline?: string
  bodyText?: string
}

export interface CutTiles {
  tileA: EditorialTileConfig
  tileB: EditorialTileConfig | null  // null = hide this tile for this cut
  tileC: EditorialTileConfig | null  // null = hide this tile for this cut
}

const FLEXING_VIDEO: EditorialTileConfig = {
  type: 'video',
  url: 'https://res.cloudinary.com/dlg2mou53/video/upload/w_1920,c_limit,q_auto/Jewelry%20Videos/Bracelets/5FLXEM100N/5FLXEM100N_Platinum_Model_Flexing_5s.mp4',
}

const EM_STRETCH_VIDEO: EditorialTileConfig = {
  type: 'video',
  url: 'https://res.cloudinary.com/dlg2mou53/video/upload/w_1920,c_limit,q_auto/Jewelry%20Videos/Bracelets/5FLXEM-stretch.mp4',
}

const ROUND_STRETCH_VIDEO: EditorialTileConfig = {
  type: 'video',
  url: 'https://res.cloudinary.com/dlg2mou53/video/upload/w_1920,c_limit,q_auto/Jewelry%20Videos/Bracelets/5FLXR-stretch.mp4',
}

export const TILES_BY_CUT: Record<'all' | 'round' | 'emerald' | 'asscher', CutTiles> = {
  all: {
    tileA: FLEXING_VIDEO,
    tileB: EM_STRETCH_VIDEO,
    tileC: ROUND_STRETCH_VIDEO,
  },
  round: {
    tileA: FLEXING_VIDEO,     // round version to be swapped in later
    tileB: EM_STRETCH_VIDEO,
    tileC: ROUND_STRETCH_VIDEO,
  },
  emerald: {
    tileA: FLEXING_VIDEO,
    tileB: EM_STRETCH_VIDEO,
    tileC: ROUND_STRETCH_VIDEO,
  },
  asscher: {
    tileA: FLEXING_VIDEO,
    tileB: EM_STRETCH_VIDEO,
    tileC: ROUND_STRETCH_VIDEO,
  },
}
