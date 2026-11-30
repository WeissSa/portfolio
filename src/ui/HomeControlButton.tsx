/**
 * Round 7: the HOME affordance as a DOM control anchored to the bottom-left of
 * the viewport. The old in-world camera-space plate projected to NDC y = 0
 * (screen centre) and read as a floating bug; a fixed DOM control keeps the
 * brass-plaque diegesis while landing at a predictable corner on every aspect.
 *
 * Rendered by App OUTSIDE `.app-shell` so an open detail's inert shell or scrim
 * can never disable it: HOME still wins during a close-up. A real <button>
 * (not the aria-hidden pointer strip) gives keyboard/SR users the same 44px
 * target. There is no second in-world plate, so no duplicate affordance.
 */
import { UI_COPY } from '../content/ui-copy';
import { homeControlVisible, navigateAndCloseDetail } from '../lib/navigation';
import { usePortfolioStore } from '../state/store';

export function HomeControlButton() {
  const mode = usePortfolioStore((state) => state.mode);
  const activeZone = usePortfolioStore((state) => state.activeZone);
  const pointerFine = usePortfolioStore((state) => state.pointerFine);
  const sceneReady = usePortfolioStore((state) => state.sceneReady);

  if (!sceneReady || !homeControlVisible(mode, activeZone, pointerFine)) {
    return null;
  }

  return (
    <button
      type="button"
      data-testid="home-control"
      className="diegetic-home-control"
      onClick={() => navigateAndCloseDetail('/')}
    >
      {UI_COPY.homeControl}
    </button>
  );
}
