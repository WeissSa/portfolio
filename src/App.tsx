import { useCallback, useEffect, useRef, useState } from 'react';
import { MantineProvider } from '@mantine/core';
import { mantineTheme } from './styles/mantine-theme';
import {
  canOptIntoReducedMotion3d,
  clearManualMode,
  detectCapabilities,
  recommendMode,
  resolveMode,
  writeSceneFailure,
  type DeviceTier,
} from './lib/device-tier';
import { usePrefersReducedMotion } from './lib/a11y';
import { DETAIL_RETURN_ID, useDiegeticDetail } from './lib/detail-mode';
import { useRoute, type Route } from './lib/router';
import { UI_COPY } from './content/ui-copy';
import { usePortfolioStore } from './state/store';
import { DetailKind, ViewMode } from './types/enums';
import { MainMenu } from './ui/MainMenu';
import { PointerMenuStrip } from './ui/PointerMenuStrip';
import { HomeControlButton } from './ui/HomeControlButton';
import { SceneLayer } from './ui/SceneLayer';
import { SceneErrorBoundary } from './ui/SceneErrorBoundary';
import { HomeSplash } from './ui/HomeSplash';
import { AboutDesktop } from './ui/AboutDesktop';
import { DetailOverlay } from './ui/DetailOverlay';
import { ExperienceView } from './ui/ExperienceView';
import { ProjectsView } from './ui/ProjectsView';
import { ClimateView } from './ui/ClimateView';

const ZONE_NAMES: Record<Route, string> = {
  '/': 'Home',
  '/about': 'About',
  '/experience': 'Experience',
  '/projects': 'Projects',
  '/climate': 'Climate',
};

/** Presentational helper (lowercase: not a second component in this file). */
function renderZone(route: Route) {
  switch (route) {
    case '/about':
      return <AboutDesktop />;
    case '/experience':
      return <ExperienceView />;
    case '/projects':
      return <ProjectsView />;
    case '/climate':
      return <ClimateView />;
    case '/':
    default:
      return <HomeSplash />;
  }
}

/**
 * 2D P5 shell (REWORK_PLAN commit 3) with the lazy 3D room layered behind it.
 * The DOM menu, hash-routed zones, aria-live announcements and skip link are
 * always authoritative: 3D is an optional enhancement behind capability gates,
 * an error boundary and the mode selector's "Auto" recovery — the experience is
 * complete in 2D and stays usable if the Canvas cannot be created.
 */
export default function App() {
  const route = useRoute();
  const setActiveZone = usePortfolioStore((s) => s.setActiveZone);
  const syncInitialRoute = usePortfolioStore((s) => s.syncInitialRoute);
  const hasNavigated = usePortfolioStore((s) => s.hasNavigated);
  const mode = usePortfolioStore((s) => s.mode);
  const setMode = usePortfolioStore((s) => s.setMode);
  const setAutoMode = usePortfolioStore((s) => s.setAutoMode);
  const setPointerFine = usePortfolioStore((s) => s.setPointerFine);
  const pointerFine = usePortfolioStore((s) => s.pointerFine);
  const sceneReady = usePortfolioStore((s) => s.sceneReady);
  const cameraSettled = usePortfolioStore((s) => s.cameraSettled);
  const closeDetail = usePortfolioStore((s) => s.closeDetail);
  const openDetail = usePortfolioStore((s) => s.openDetail);
  /** The single open detail. When set, the zone behind it is NOT mounted.
   *  About/climate details are 3D-only (a stale flag in 2D must not hide the
   *  authoritative 2D zone); book/project details work in every mode. */
  const activeDetail = usePortfolioStore((s) => s.activeDetail);
  const visibleDetail =
    activeDetail &&
    (mode === ViewMode.ThreeD ||
      activeDetail.kind === DetailKind.Post ||
      activeDetail.kind === DetailKind.Project)
      ? activeDetail
      : null;
  const detailOpen = visibleDetail !== null;
  /** True only when WebGL actually drew a frame — never a bare mode flag. */
  const sceneLive = mode === ViewMode.ThreeD && sceneReady;
  /**
   * Round 6 (owner): a zone change must read old UI → NOTHING → new UI. The
   * outgoing zone disappears while the camera flies; the incoming zone mounts
   * only once the camera settles. Navigation already closes any open detail,
   * so the detail surface vanishes on the same frame. Gated on a real
   * navigation so the initial deep-link paint and a detail close-up are never
   * blanked.
   */
  const zoneInFlight = sceneLive && hasNavigated && !cameraSettled;
  const showZone = !zoneInFlight && !detailOpen;
  const reducedMotionOptIn = usePortfolioStore((s) => s.reducedMotionOptIn);
  const setReducedMotionOptInAvailable = usePortfolioStore(
    (s) => s.setReducedMotionOptInAvailable,
  );
  const prefersReducedMotion = usePrefersReducedMotion();
  /** 3D while reduced motion is active: static cuts + HUD + frozen grain. */
  const static3d = sceneLive && prefersReducedMotion;
  /** Fine-pointer live 3D only: detail lives in-world, DOM is an a11y mirror. */
  const diegeticDetail = useDiegeticDetail();
  const initialRouteSynced = useRef(false);
  // MAJOR 8: DOM content follows the camera, not the hash. In live 3D the
  // column only swaps once the flight settles; in 2D/fallback it swaps at once.
  const [displayRoute, setDisplayRoute] = useState<Route>(route);
  const [tier, setTier] = useState<DeviceTier>('desktop');
  // 3c P10 warm start: after the first 3D visit, DESKTOP keeps the Canvas
  // mounted (frameloop='never' + hidden) so a 2D↔3D toggle costs no WebGL
  // context/render-target rebuild. Mobile/low deliberately unmount: GPU memory
  // matters more than one toggle there, and their tier can change on rotation.
  const [sceneVisited, setSceneVisited] = useState(false);
  /** Transient "no scene" signal (not the sticky crash flag). */
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  useEffect(() => {
    if (mode === ViewMode.ThreeD) setSceneVisited(true);
  }, [mode]);
  const sceneMounted =
    mode === ViewMode.ThreeD || (sceneVisited && tier === 'desktop');

  // If the optional 3D layer ever throws, contain it: force the authoritative
  // 2D shell, clear the manual override AND persist a failure signal, so neither
  // "Auto" nor a reload can re-arm a Canvas this device cannot create.
  const handleSceneError = useCallback(() => {
    writeSceneFailure();
    clearManualMode();
    setAutoMode(ViewMode.TwoD);
    setMode(ViewMode.TwoD);
    setSceneUnavailable(true);
  }, [setAutoMode, setMode]);

  // A Canvas that mounts but never issues a frame (dev context failure, lazy
  // chunk stall) must not leave the visitor in a half-3D shell. Fall back to
  // clean full-width 2D after a generous grace period, WITHOUT writing the
  // sticky crash flag (a slow first compile must not permanently disable 3D).
  useEffect(() => {
    if (mode !== ViewMode.ThreeD || sceneReady) {
      if (mode === ViewMode.ThreeD) setSceneUnavailable(false);
      return;
    }
    const timer = setTimeout(() => {
      if (!usePortfolioStore.getState().sceneReady) {
        setSceneUnavailable(true);
        setMode(ViewMode.TwoD);
      }
    }, 6000);
    return () => clearTimeout(timer);
  }, [mode, sceneReady, setMode]);

  useEffect(() => {
    if (!initialRouteSynced.current) {
      // First paint: adopt whatever route we landed on (including legacy
      // deep-link redirects) without dropping `app-initial` / playing cut-in.
      initialRouteSynced.current = true;
      syncInitialRoute(route);
      return;
    }
    // Navigation always wins over a detail close-up: clear the open panel
    // BEFORE the camera recomputes its viewpoint, otherwise `detail` keeps
    // overriding the destination zone (HOME could change the hash but never
    // fly home). This also covers browser Back/Forward and deep links.
    closeDetail();
    setActiveZone(route);
  }, [route, setActiveZone, syncInitialRoute, closeDetail]);

  // Round 7: the redundant "View climate details" button is gone. The climate
  // zone itself is the readable, scrollable, keyboard/SR-reachable surface;
  // the detail panel remains reachable by picking the diegetic projector or by
  // this shareable deep link (`?detail=climate#/climate`). One-shot: an in-page
  // hash change never re-opens a panel the visitor just closed.
  const climateDeepLinkUsed = useRef(false);
  useEffect(() => {
    if (climateDeepLinkUsed.current || route !== '/climate') return;
    if (
      new URLSearchParams(window.location.search).get('detail') !== 'climate'
    ) {
      return;
    }
    climateDeepLinkUsed.current = true;
    openDetail({ kind: DetailKind.Climate });
  }, [route, openDetail]);

  useEffect(() => {
    // Read the live settle flag from the store: the route effect above has
    // already flipped it to false in the same commit, so a closure value would
    // be stale and swap the column one frame early (the old desync bug).
    const state = usePortfolioStore.getState();
    const live = state.mode === ViewMode.ThreeD && state.sceneReady;
    if (!live || state.cameraSettled) {
      setDisplayRoute(route);
      // Arrival focus (round 6): keyboard users land in the new zone panel.
      if (live && hasNavigated && !state.activeDetail)
        document.getElementById('main')?.focus({ preventScroll: true });
    }
    // cameraSettled/sceneLive are deliberately dependencies so the settled
    // flight commits the pending zone; the read above stays authoritative.
  }, [route, cameraSettled, sceneLive, hasNavigated]);

  // Device-tier gate runs AFTER the 2D shell has painted (§4.5): the store
  // starts in 2D, capable devices opt into 3D, conservative devices stay 2D.
  // Runs once; later toggles are driven only by ModeToggle's manual override.
  useEffect(() => {
    const caps = detectCapabilities();
    const decision = resolveMode(caps);
    const optInAvailable = canOptIntoReducedMotion3d(caps, decision.tier);
    setReducedMotionOptInAvailable(optInAvailable);
    setTier(decision.tier);
    // Reduced motion stays authoritative for AUTO mode; only the explicit,
    // informed opt-in (ModeToggle) may put this session into 3D.
    setMode(
      optInAvailable &&
        reducedMotionOptIn &&
        decision.reason === 'reduced-motion'
        ? ViewMode.ThreeD
        : decision.mode,
    );
    // The toggle uses the ungated recommendation to decide whether 3D is even
    // offered and to restore "Auto" after a manual override is cleared.
    setAutoMode(recommendMode(caps));
    // Canvas picking is enabled only for a fine pointer; keyboard/assistive
    // users always have the DOM equivalent (§3.3, commit 6).
    setPointerFine(caps.pointerType === 'fine');
  }, [
    setMode,
    setAutoMode,
    setPointerFine,
    setReducedMotionOptInAvailable,
    reducedMotionOptIn,
  ]);

  return (
    <MantineProvider theme={mantineTheme} forceColorScheme="dark">
      <div
        className={`min-h-screen bg-p5-black text-white${
          hasNavigated ? '' : ' app-initial'
        }${mode === ViewMode.ThreeD ? ' app-3d' : ''}${
          pointerFine ? ' app-fine-pointer' : ''
        }${static3d ? ' app-static-3d' : ''}${
          sceneLive ? ' app-scene-live' : ''
        }${detailOpen ? ' app-detail-open' : ''}`}
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-p5-yellow focus:px-4 focus:py-2 focus:font-bold focus:text-p5-black"
        >
          {UI_COPY.skipToContent}
        </a>

        {sceneUnavailable && mode === ViewMode.TwoD && (
          <p className="scene-unavailable-notice" role="status">
            {UI_COPY.viewUnavailable}
          </p>
        )}

        {/* Zone changes announced to screen readers (plan §3.3). */}
        <p aria-live="polite" className="sr-only">
          {UI_COPY.zoneAnnouncement(ZONE_NAMES[route])}
        </p>

        {/* Reduced-motion 3D opt-in: no camera flights, so the visible ZONE
            HUD is the substitute for motion as a navigation cue (commit 4). */}
        {static3d && (
          <div className="zone-title-hud" aria-hidden="true">
            <span className="p5-display">{ZONE_NAMES[route]}</span>
            <span className="zone-title-hud__note">{UI_COPY.stillView}</span>
          </div>
        )}

        {/* 3c warm start: desktop keeps the lazy Canvas mounted after the first
          visit (hidden + zero frames while in 2D); mobile/low unmount as before.
          The boundary keeps a Canvas-creation failure from unmounting the root. */}
        {sceneMounted && (
          <SceneErrorBoundary onError={handleSceneError}>
            <SceneLayer quality={tier} active={mode === ViewMode.ThreeD} />
          </SceneErrorBoundary>
        )}

        {/* Discoverable pointer menu for the in-world room. Outside .app-shell
            so it survives the inert shell of an open detail dialog, and above
            the detail scrim so HOME works during a close-up. */}
        {diegeticDetail && <PointerMenuStrip />}
        <HomeControlButton />

        {/* F2 focus-return proxy for a picked 3D object. It precedes the
            overlay in DOM order so a forward Tab from it lands in the detail
            panel without a wrap-around hack. Absent in fallback modes. */}
        {diegeticDetail && (
          <button
            id={DETAIL_RETURN_ID}
            type="button"
            tabIndex={-1}
            aria-label={UI_COPY.backToRoom}
            className="sr-only"
          />
        )}

        {/* ONE detail surface. The zone content behind it is NOT mounted, so
            the same heading/body can never appear twice (round-5 bug). */}
        <DetailOverlay enabled={detailOpen} />

        <div className="app-shell mx-auto flex max-w-7xl flex-col gap-4 p-3 md:flex-row md:p-6">
          <div className="md:w-64 md:shrink-0">
            <MainMenu />
          </div>
          <main
            id="main"
            tabIndex={-1}
            aria-hidden={zoneInFlight}
            inert={zoneInFlight}
            className="min-w-0 flex-1"
          >
            {showZone && renderZone(displayRoute)}
          </main>
        </div>
      </div>
    </MantineProvider>
  );
}
