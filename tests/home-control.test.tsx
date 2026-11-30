/**
 * Round 7: HOME is a DOM control pinned to the bottom-left of the viewport,
 * not a camera-space plate projecting to screen centre. Kept as a real
 * <button> so keyboard/SR users and pointer users share one 44px affordance;
 * the semantic DOM menu remains the canonical navigation surface.
 */
import { render, screen } from '@testing-library/react';
import userEventSetup from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { UI_COPY } from '../src/content/ui-copy';
import {
  homeControlVisible,
  navigateAndCloseDetail,
} from '../src/lib/navigation';
import { HomeControlButton } from '../src/ui/HomeControlButton';
import {
  usePortfolioStore,
  detailPostId,
  detailProjectId,
} from '../src/state/store';

beforeEach(() => {
  window.location.hash = '';
  usePortfolioStore.setState({
    mode: '3d',
    sceneReady: true,
    activeZone: '/experience',
    pointerFine: true,
  });
});

describe('bottom-left HOME control', () => {
  it('renders a labelled 44px button in a zone and navigates home on click', async () => {
    const user = userEventSetup.setup();
    render(<HomeControlButton />);
    const button = screen.getByRole('button', {
      name: UI_COPY.homeControl,
    });
    expect(button).toBeInTheDocument();
    expect(button).toHaveClass('diegetic-home-control');
    expect(button.className).toContain('diegetic-home-control');

    // HOME wins even while a detail owns the camera: navigation closes it first.
    usePortfolioStore
      .getState()
      .openDetail({ kind: 'post', id: 'detail-post' });
    window.location.hash = '#/experience';
    expect(detailPostId(usePortfolioStore.getState().activeDetail)).toBe(
      'detail-post',
    );

    await user.click(button);
    expect(window.location.hash).toBe('#/');
    const afterHome = usePortfolioStore.getState();
    expect(detailPostId(afterHome.activeDetail)).toBeNull();
    expect(detailProjectId(afterHome.activeDetail)).toBeNull();
    expect(afterHome.activeDetail?.kind === 'climate').toBe(false);
    expect(afterHome.activeDetail?.kind === 'about').toBe(false);
  });

  it('is absent at home, for coarse pointers, in 2D and before the scene draws', () => {
    usePortfolioStore.setState({ activeZone: '/' });
    const home = render(<HomeControlButton />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    home.unmount();

    usePortfolioStore.setState({ activeZone: '/climate', pointerFine: false });
    const coarse = render(<HomeControlButton />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    coarse.unmount();

    usePortfolioStore.setState({ pointerFine: true, mode: '2d' });
    const flat = render(<HomeControlButton />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    flat.unmount();

    usePortfolioStore.setState({ mode: '3d', sceneReady: false });
    const loading = render(<HomeControlButton />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    loading.unmount();
  });

  it('shares one pure visibility rule with the scene', () => {
    expect(homeControlVisible('3d', '/projects', true)).toBe(true);
    expect(homeControlVisible('3d', '/', true)).toBe(false);
    expect(homeControlVisible('3d', '/projects', false)).toBe(false);
    expect(homeControlVisible('2d', '/projects', true)).toBe(false);
  });

  it('closes the detail before changing the hash', () => {
    usePortfolioStore
      .getState()
      .openDetail({ kind: 'post', id: 'detail-post' });
    navigateAndCloseDetail('/');
    expect(window.location.hash).toBe('#/');
    expect(detailPostId(usePortfolioStore.getState().activeDetail)).toBeNull();
  });
});
