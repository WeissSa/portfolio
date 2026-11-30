/**
 * Shared string enums for the values that cross module boundaries and storage.
 *
 * These are string enums whose VALUES are deliberately identical to the literals
 * they replace: persisted mode overrides (`portfolio:mode`), store state and
 * `data-*` attributes must keep their exact strings across the refactor. Use
 * the enum members (never a bare literal) so a typo is a compile error.
 *
 * No React / JSX / DOM dependency: the 2D shell, the lazy 3D chunk and tests
 * can all import this module without pulling in a renderer.
 */

/** Rendering mode. Persisted value: `'2d'` / `'3d'`. */
export enum ViewMode {
  TwoD = '2d',
  ThreeD = '3d',
}

/** Which About desktop window is open. */
export enum AboutWindowId {
  Bio = 'bio',
  Now = 'now',
  Hobbies = 'hobbies',
  Skills = 'skills',
  Links = 'links',
}

/** The single active detail (what content the one overlay shows). */
export enum DetailKind {
  Post = 'post',
  Project = 'project',
  About = 'about',
  Climate = 'climate',
}

/** The in-world object that lights up while a detail is open. */
export enum DetailSurface {
  Book = 'book',
  Case = 'case',
  Monitor = 'monitor',
  Projector = 'projector',
}
