/**
 * Route helper used by every in-world and DOM navigation control.
 *
 * `navigate()` on its own only writes the hash. When a detail panel is open
 * the camera close-up (`detail`) used to take precedence over the destination
 * zone, so HOME could change the DOM hash without ever flying home. Closing
 * all detail state FIRST makes zone navigation win unconditionally — including
 * the case where the visitor is already on `#/` and clicks the HOME badge (no
 * hashchange event would fire to clear it).
 */
import { usePortfolioStore } from '../state/store';
import { ViewMode } from '../types/enums';
import { navigate, type Route } from './router';
import type { Mode } from '../state/store';

/**
 * Round 7: when the diegetic HOME affordance is available. Kept dependency-free
 * (no three import) so the 2D-first shell can decide visibility without pulling
 * the scene chunk into the entry bundle. The scene's diegetic.ts re-exports it.
 */
export function homeControlVisible(
  mode: Mode,
  zone: Route,
  pointerFine: boolean,
): boolean {
  return mode === ViewMode.ThreeD && pointerFine && zone !== '/';
}

export function navigateAndCloseDetail(route: Route): void {
  usePortfolioStore.getState().closeDetail();
  navigate(route);
}
