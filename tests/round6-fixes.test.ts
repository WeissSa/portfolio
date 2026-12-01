/**
 * Round-6 owner fixes, unit-level guards. The real-browser assertions were
 * captured during the original round-6 QA pass; these pin the pure geometry/CSS
 * contracts that a screenshot alone cannot fail on.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DESK_TOP_HEIGHT, createGameCases } from '../src/scene/art/geometry';
import { DESK_POSITION } from '../src/scene/placement';
import { getZoneViewpoint } from '../src/scene/viewpoints';

const FOV = 50;
const DESKTOP = { width: 1440, height: 900 };

describe('round 7: HOME control', () => {
  const css = readFileSync(resolve('src/styles/p5.css'), 'utf8');
  const rule = css.match(/\.diegetic-home-control\s*\{([\s\S]*?)\}/);

  it('is a fixed DOM control anchored to the bottom-left corner', () => {
    expect(rule, 'diegetic-home-control CSS rule exists').not.toBeNull();
    expect(rule?.[1]).toContain('position: fixed');
    expect(rule?.[1]).toMatch(/left:\s*var\(--space-md\)/);
    expect(rule?.[1]).toMatch(/bottom:\s*var\(--space-md\)/);
    // No leftover in-world camera-space badge.
    expect(css).not.toContain('diegetic-home-control__plate');
  });

  it('keeps a 44px touch target in the same rule', () => {
    expect(rule?.[1]).toContain('min-height: 44px');
    expect(rule?.[1]).toContain('min-width: 44px');
  });
});

describe('round 6: projects camera', () => {
  it('frames the cartridge row face-on inside the clear left band', () => {
    const view = getZoneViewpoint('/projects');
    // More overhead than horizontal: the flat lid labels are legible.
    expect(view.position[1] - view.target[1]).toBeGreaterThan(
      view.position[2] - view.target[2],
    );
    // Aim right of the row so the cartridges land left of the DOM column.
    expect(view.target[0]).toBeGreaterThan(view.position[0]);

    const camera = new THREE.PerspectiveCamera(FOV, 1.6, 0.1, 100);
    camera.position.set(...view.position);
    camera.lookAt(new THREE.Vector3(...view.target));
    camera.updateMatrixWorld();
    const cases = createGameCases('the-room', 5).filter(
      (part) => part.id.startsWith('case-body-') && part.position,
    );
    expect(cases).toHaveLength(5);
    for (const part of cases) {
      const [x, y, z] = part.position ?? [0, 0, 0];
      const screen = new THREE.Vector3(
        DESK_POSITION[0] - 0.15 + x,
        DESK_TOP_HEIGHT + 0.035 + y,
        DESK_POSITION[2] + 0.18 + z,
      ).project(camera);
      const screenX = ((screen.x + 1) / 2) * DESKTOP.width;
      expect(screenX, `${part.id} stays in the left band`).toBeLessThan(
        DESKTOP.width / 2,
      );
      expect(screenX, `${part.id} stays on screen`).toBeGreaterThan(0);
    }
  });
});

describe('round 6: scrollable live-3D DOM column', () => {
  const css = readFileSync(resolve('src/styles/p5.css'), 'utf8');

  it('restores pointer events on the scrolling column', () => {
    const rule = css.match(
      /\.app-scene-live\.app-fine-pointer main\s*\{([\s\S]*?)\}/,
    );
    expect(rule, 'live 3D main rule exists').not.toBeNull();
    expect(rule?.[1]).toContain('pointer-events: auto');
    expect(rule?.[1]).toContain('overflow-y: auto');
  });

  it('spaces the last tag row inside the detail panel', () => {
    const card = readFileSync(resolve('src/ui/PostCard.tsx'), 'utf8');
    expect(card).toContain('mb-2 mt-4 flex flex-wrap gap-1');
  });
});
