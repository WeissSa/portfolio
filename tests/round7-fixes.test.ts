/**
 * Round-7 owner fixes — unit-level guards for the pure contracts that a
 * screenshot alone cannot fail on. The real-browser evidence (picks, framing,
 * lamp shade, carpet, bottom-left HOME, absence of removed controls) lives in
 * scripts/qa/round7.spec.ts and /tmp/opencode/ux-round7-evidence/.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { UI_COPY } from '../src/content/ui-copy';
import { POSTS, postId } from '../src/content/posts';
import {
  createBookshelf,
  createLamp,
  createLibraryBooks,
  createRugGeometry,
} from '../src/scene/art/geometry';
import { createRoomMaterials } from '../src/scene/art/materials';
import { RUG_POSITION, SHELF_POSITION } from '../src/scene/placement';
import { getZoneViewpoint } from '../src/scene/viewpoints';

const FOV = 50;
const DESKTOP = { width: 1440, height: 900 };

describe('round 7: all starred books framed in the clear left band', () => {
  it('projects every ★ volume on screen, left of the DOM column', () => {
    const shelf = createBookshelf('the-room');
    const books = createLibraryBooks(
      shelf.cells,
      POSTS.map((post) => ({ id: postId(post), featured: post.featured })),
    );
    const starred = books.filter((book) => book.featured);
    expect(starred).toHaveLength(6);

    const view = getZoneViewpoint('/experience');
    const camera = new THREE.PerspectiveCamera(
      FOV,
      DESKTOP.width / DESKTOP.height,
      0.1,
      60,
    );
    camera.position.set(...view.position);
    camera.lookAt(new THREE.Vector3(...view.target));
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();

    // Shelf-local [x,y,z] → world via rotation +90° about Y and translation.
    const seen: string[] = [];
    for (const book of starred) {
      const [localX, localY, localZ] = book.position;
      const point = new THREE.Vector3(
        localZ + SHELF_POSITION[0],
        localY,
        -localX + SHELF_POSITION[2],
      ).project(camera);
      const x = ((point.x + 1) / 2) * DESKTOP.width;
      const y = ((1 - point.y) / 2) * DESKTOP.height;
      expect(x, `${book.id} left edge`).toBeGreaterThanOrEqual(40);
      expect(x, `${book.id} clear of DOM column`).toBeLessThanOrEqual(
        DESKTOP.width / 2 - 40,
      );
      expect(y, `${book.id} top`).toBeGreaterThanOrEqual(60);
      expect(y, `${book.id} bottom`).toBeLessThanOrEqual(DESKTOP.height - 60);
      seen.push(book.id);
    }
    expect(new Set(seen).size).toBe(6);
  });
});

describe('round 7: lamp shade orientation', () => {
  it('tapers upward — wide mouth low, narrow crown high', () => {
    const shade = createLamp('the-room').find(
      (part) => part.id === 'lamp-shade',
    );
    const geometry = shade?.geometry;
    expect(geometry).toBeInstanceOf(THREE.LatheGeometry);
    if (!(geometry instanceof THREE.LatheGeometry)) {
      throw new Error('lamp shade must be a lathe geometry');
    }
    const points = geometry.parameters.points;
    expect(points).toHaveLength(2);
    expect(points[0]!.y).toBeLessThan(points[1]!.y);
    expect(points[0]!.x).toBeGreaterThan(points[1]!.x);
  });
});

describe('round 7: rug no longer z-fights the floor', () => {
  it('sits above the floor as a thin slab with a depth bias', () => {
    expect(RUG_POSITION[1]).toBeGreaterThan(0.015);
    const geometry = createRugGeometry();
    geometry.computeBoundingBox();
    expect(geometry.boundingBox?.max.y ?? 1).toBeLessThanOrEqual(0.011);
    const materials = createRoomMaterials({});
    const rug = materials.rug;
    if (!(rug instanceof THREE.MeshStandardMaterial)) {
      throw new Error('rug must be a standard material');
    }
    expect(rug.polygonOffset).toBe(true);
    expect(rug.polygonOffsetFactor).toBeLessThan(0);
    expect(rug.polygonOffsetUnits).toBeLessThan(0);
  });
});

describe('round 7: removed controls and copy', () => {
  it('keeps a human-facing HOME label and no redundant climate trigger copy', () => {
    expect(UI_COPY.homeControl).toBe('Home');
    expect(
      Object.prototype.hasOwnProperty.call(UI_COPY, 'viewClimateDetails'),
    ).toBe(false);
  });
});
