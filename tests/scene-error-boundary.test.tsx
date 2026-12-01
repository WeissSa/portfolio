/**
 * Crash-on-load regression (two independent reviews of commit 5): if the R3F
 * <Canvas> throws while mounting, React must not unmount the authoritative 2D
 * shell, and a persisted "3d" override must not make every reload crash.
 */
import { ViewMode } from '../src/types/enums';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import {
  MODE_STORAGE_KEY,
  SCENE_FAILURE_STORAGE_KEY,
  resolveMode,
  type DeviceCapabilities,
} from '../src/lib/device-tier';
import { usePortfolioStore } from '../src/state/store';

const capable: DeviceCapabilities = {
  webgl2: true,
  deviceMemory: 8,
  hardwareConcurrency: 8,
  saveData: false,
  pointerType: 'fine',
  reducedMotion: false,
};

// Test stub: a child of the boundary that throws on mount, standing in for a
// WebGL2-less Canvas creation failure.
vi.mock('../src/ui/SceneLayer', () => ({
  SceneLayer: () => {
    throw new Error('Canvas creation failed (test stub)');
  },
}));

describe('SceneLayer error boundary', () => {
  beforeEach(() => {
    window.location.hash = '';
    usePortfolioStore.setState({
      mode: ViewMode.TwoD,
      autoMode: ViewMode.ThreeD,
      activeZone: '/',
      hasNavigated: false,
    });
  });

  it('falls back to 2D and keeps the DOM shell when the scene throws', () => {
    // React reports caught boundary errors via console.error; silence it.
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      localStorage.setItem(MODE_STORAGE_KEY, ViewMode.ThreeD);
      render(<App />);

      // jsdom has no WebGL2, so App's gate keeps 2D on mount. Flip to 3D
      // afterwards to force the stubbed SceneLayer to mount and throw.
      act(() => {
        usePortfolioStore.setState({ mode: ViewMode.ThreeD });
      });

      expect(usePortfolioStore.getState().mode).toBe(ViewMode.TwoD);
      expect(localStorage.getItem(MODE_STORAGE_KEY)).toBeNull();
      // "Auto" cannot re-arm the crash: the recommendation is now 2D and the
      // persisted failure signal survives a reload (resolveMode is pure+storage).
      expect(usePortfolioStore.getState().autoMode).toBe(ViewMode.TwoD);
      expect(localStorage.getItem(SCENE_FAILURE_STORAGE_KEY)).toBe('true');
      expect(resolveMode(capable)).toMatchObject({
        mode: ViewMode.TwoD,
        reason: 'scene-failed',
      });
      // The entire 2D root (menu + zone heading) is still usable.
      expect(
        screen.getByRole('navigation', { name: 'Main menu' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 2, name: 'Sam Weiss' }),
      ).toBeVisible();
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
