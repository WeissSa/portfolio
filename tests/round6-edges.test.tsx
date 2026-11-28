/**
 * Round 6 root-cause guard for the cartridge/book mis-picks: the decorative
 * dashed highlight is a LineSegments object, whose THREE default raycast
 * threshold is one WORLD UNIT. Without an explicit no-op it steals picks from
 * the actual case/book bodies and opens the wrong project.
 */
import * as THREE from 'three';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import { PickableEdges } from '../src/scene/affordance';

describe('round 6: decorative pick edges', () => {
  it('are drawn but never raycast', async () => {
    const geometry = new THREE.BoxGeometry(0.15, 0.028, 0.2);
    const renderer = await ReactThreeTestRenderer.create(
      <PickableEdges
        geometry={geometry}
        position={[0, 0, 0]}
        state="zone"
        name="round6-probe"
      />,
      { frameloop: 'never' },
    );
    const lines = renderer.scene.findAll((node) =>
      Boolean(
        (node.instance as THREE.LineSegments | undefined)?.isLineSegments,
      ),
    );
    expect(lines).toHaveLength(1);
    const raycast = lines[0]?.props.raycast;
    expect(typeof raycast).toBe('function');
    expect(raycast()).toBeNull();
    await renderer.unmount();
    geometry.dispose();
  });
});
