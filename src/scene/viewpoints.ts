/**
 * Per-zone camera viewpoints (REWORK_PLAN §3.3/§4.2, commit 5).
 *
 * Every framing is derived from the furniture placement constants so a tweak
 * to the room layout moves the camera with it. Pure data + a lookup helper —
 * no three/R3F import — so viewpoint selection is unit-testable headlessly.
 */
import type { DeviceTier } from '../lib/device-tier';
import type { Route } from '../lib/router';
import { CLIMATE_VIEWPOINT_DATA, HOME_VIEWPOINT_DATA } from './diegetic';
import {
  DESK_TOP_HEIGHT,
  MONITOR_SCREEN_LOCAL_Y,
  type Vec3,
} from './art/geometry';
import {
  DESK_POSITION,
  MONITOR_POSITION,
  SCREEN_POSITION,
  SHELF_POSITION,
} from './placement';

export interface ZoneViewpoint {
  /** Camera world position. */
  position: Vec3;
  /** Point the camera looks at (damped alongside position). */
  target: Vec3;
}

/**
 * Home / establishing shot — also the camera's start pose on mount. The
 * target sits to the right of centre so the diegetic wall plaque (above/right
 * of the desk) lands in the CLEAN LEFT BAND of the 3D desktop DOM layout;
 * the screen, desk and window stay in shot (commit 4 framing test).
 */
export const HOME_VIEWPOINT: ZoneViewpoint = HOME_VIEWPOINT_DATA;

export const ZONE_VIEWPOINTS: Record<Route, ZoneViewpoint> = {
  '/': HOME_VIEWPOINT,
  // The Desk — About: frame the monitor on the desktop.
  '/about': {
    position: [
      DESK_POSITION[0] + 0.25,
      DESK_TOP_HEIGHT + 1.0,
      DESK_POSITION[2] + 2.0,
    ],
    target: [
      DESK_POSITION[0] - 0.35,
      DESK_TOP_HEIGHT + 0.12,
      DESK_POSITION[2] - 0.18,
    ],
  },
  /**
   * The Library — Experience. Round 7: the old pose framed only 3 of the 6
   * starred volumes in the clear left band (two were below the viewport, one
   * sat under the DOM column) — hence "books are unclickable". Pull back and
   * aim further right so ALL six ★ volumes land inside x∈[55,660], y∈[70,830]
   * at 1440×900 while their spines stay ~96–108 px tall. The readable DOM list
   * remains the single source of full titles; the painted spines are décor.
   */
  '/experience': {
    position: [SHELF_POSITION[0] + 3.3, 1.35, SHELF_POSITION[2] - 0.3],
    target: [SHELF_POSITION[0], 1.3, SHELF_POSITION[2] - 1.0],
  },
  /**
   * Game cases on the desk shelf — Projects. Round 6 (owner): the old pose was
   * too low and too far back, so the painted cartridge labels were foreshortened
   * and unreadable. Move closer and higher for a near-face-on view of the lid
   * art, and aim slightly right of the row so all five cartridges land in the
   * clear LEFT band (the right half is the scrolling DOM column).
   */
  '/projects': {
    position: [
      DESK_POSITION[0] - 0.15,
      DESK_TOP_HEIGHT + 1.05,
      DESK_POSITION[2] + 1.05,
    ],
    target: [
      DESK_POSITION[0] + 0.35,
      DESK_TOP_HEIGHT + 0.02,
      DESK_POSITION[2] + 0.12,
    ],
  },
  // The Projector screen — Climate: close enough that the projected
  // climate-local strip (year / back / info) is legible (4b framing test).
  '/climate': CLIMATE_VIEWPOINT_DATA,
};

/**
 * Close-up of the monitor screen — the camera pose while the 3D monitor's
 * full-screen desktop-OS overlay is open (REWORK_PLAN §3.2.2, commit 7). The
 * camera sits a short distance in front of the screen and looks straight at
 * it; on close, CameraRig flies back to the active zone's normal viewpoint.
 */
export const MONITOR_VIEWPOINT: ZoneViewpoint = {
  position: [
    MONITOR_POSITION[0],
    MONITOR_POSITION[1] + MONITOR_SCREEN_LOCAL_Y,
    MONITOR_POSITION[2] + 0.62,
  ],
  target: [
    MONITOR_POSITION[0],
    MONITOR_POSITION[1] + MONITOR_SCREEN_LOCAL_Y,
    MONITOR_POSITION[2] + 0.03,
  ],
};

/**
 * polish(c) detail close-ups. Derived from the same furniture placement as the
 * in-world detail planes: the open book floats just in front of the shelf, the
 * case card rises above the desk-shelf cases. Both face the entering camera so
 * the painted text is legible; on close CameraRig flies back to the zone.
 */
export const BOOK_VIEWPOINT: ZoneViewpoint = {
  // Aim past the open book so the readable page lands in the clean LEFT band,
  // clear of the 50% DOM column; the camera is ~1.4 m from the page plane.
  position: [SHELF_POSITION[0] + 1.95, 1.5, SHELF_POSITION[2] - 0.45],
  target: [SHELF_POSITION[0] + 0.6, 1.45, SHELF_POSITION[2] - 0.6],
};

export const CASE_VIEWPOINT: ZoneViewpoint = {
  // Pulled back from the cases so the lifted card fits the frame instead of
  // overflowing it; the target sits at the card's world height.
  position: [
    DESK_POSITION[0] + 0.1,
    DESK_TOP_HEIGHT + 0.95,
    DESK_POSITION[2] + 1.8,
  ],
  target: [
    DESK_POSITION[0] + 0.25,
    DESK_TOP_HEIGHT + 0.5,
    DESK_POSITION[2] + 0.18,
  ],
};

/** Which in-world detail owns the camera (fine-pointer live 3D only). */
export type DetailKind = 'book' | 'case' | 'monitor' | 'projector';

export interface ViewpointOptions {
  /** True when the viewport is taller than wide (mobile portrait). */
  portrait?: boolean;
  /** Render tier; only the mobile tier uses the portrait variant (§3.6). */
  tier?: DeviceTier;
}

/**
 * Pull-back factor for mobile portrait. A tall/narrow frustum clips the
 * landscape-composed room, so the camera retreats along its own view vector
 * (and lifts slightly to keep the floor in frame) while still looking at the
 * same zone target. Pure arithmetic — no three/DOM dependency.
 */
const PORTRAIT_PULLBACK = 1.32;
const PORTRAIT_LIFT = 0.08;

function withPortrait(
  base: ZoneViewpoint,
  options: ViewpointOptions,
): ZoneViewpoint {
  if (!options.portrait || options.tier !== 'mobile') return base;
  const [px, py, pz] = base.position;
  const [tx, ty, tz] = base.target;
  return {
    position: [
      tx + (px - tx) * PORTRAIT_PULLBACK,
      ty + (py - ty) * PORTRAIT_PULLBACK + PORTRAIT_LIFT,
      tz + (pz - tz) * PORTRAIT_PULLBACK,
    ],
    target: base.target,
  };
}

/** Safe lookup (unknown hashes are normalised to '/' by the router). */
export function getZoneViewpoint(
  route: Route,
  options: ViewpointOptions = {},
): ZoneViewpoint {
  return withPortrait(ZONE_VIEWPOINTS[route] ?? HOME_VIEWPOINT, options);
}

/**
 * Camera pose for the current UI state: the monitor close-up while the desktop
 * zoom is open, otherwise the active zone's (optionally portrait-adjusted)
 * viewpoint. Pure data — no three/R3F — so the fly-in/fly-back decision is
 * unit-testable without a WebGL context.
 */
export function getCameraViewpoint(
  route: Route,
  desktopOpen: boolean,
  options: ViewpointOptions = {},
  detail: DetailKind | null = null,
): ZoneViewpoint {
  const base =
    detail === 'book'
      ? BOOK_VIEWPOINT
      : detail === 'case'
        ? CASE_VIEWPOINT
        : desktopOpen
          ? MONITOR_VIEWPOINT
          : (ZONE_VIEWPOINTS[route] ?? HOME_VIEWPOINT);
  return withPortrait(base, options);
}
