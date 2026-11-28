/**
 * Round-6 owner fixes, unit-level guards. The real-browser assertions live in
 * scripts/qa/round6.spec.ts; these pin the pure geometry/CSS contracts that a
 * screenshot alone cannot fail on.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  HOME_BADGE_SIZE,
  homeControlPlacement,
} from '../src/scene/HomeControl';
import { DESK_TOP_HEIGHT, createGameCases } from '../src/scene/art/geometry';
import { DESK_POSITION } from '../src/scene/placement';
import { getZoneViewpoint } from '../src/scene/viewpoints';

const FOV = 50;
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

describe('round 6: HOME control', () => {
  it('is vertically centred and still a 44px touch target', () => {
    expect(homeControlPlacement(1.6)[1]).toBe(0);
    const worldPx = (height: number): number =>
      (HOME_BADGE_SIZE.height / (2 * 1.1 * Math.tan((FOV * Math.PI) / 360))) *
      height;
    expect(worldPx(DESKTOP.height)).toBeGreaterThanOrEqual(44);
    expect(worldPx(MOBILE.height)).toBeGreaterThanOrEqual(44);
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
