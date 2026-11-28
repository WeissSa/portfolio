/**
 * Always-visible in-world HOME control (owner round-3 review). The wall plaque
 * is only in the establishing shot, so once the camera flies into a zone a
 * pointer user had no diegetic way back without Tab. This small brass plaque is
 * parented to the camera (camera-space, never a floating DOM overlay), clicks
 * navigate to '/', and the accessible DOM menu remains the keyboard/SR path.
 *
 * No new lights, no animation, no per-frame allocations: useFrame only copies
 * the camera pose into one group; the demand loop already invalidates during
 * every camera flight.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useDeferredDispose } from '../lib/deferred-dispose';
import { navigateAndCloseDetail } from '../lib/navigation';
import { DESIGN_TOKENS } from '../styles/design-tokens';
import { usePortfolioStore } from '../state/store';
import { HOME_FOV_DEGREES, homeControlVisible } from './diegetic';
import { PALETTE } from './art/palette';

/**
 * Plate size + camera-space depth used by the frustum fit below. Round 6
 * simplifies the oversized "◀ HOME" billboard to a slim plate: 0.058 world
 * units at 1.1 m / fov 50 still projects to ~48–51 px on desktop and mobile,
 * i.e. the 44 px touch target is preserved without the sloppy billboard.
 */
export const HOME_BADGE_SIZE = { width: 0.18, height: 0.058 } as const;
/**
 * Owner round-6 review: HOME is now vertically centred in the clean left band
 * (NDC y = 0) instead of parked near the bottom edge. The x placement keeps
 * NDC -0.5 (quarter of the viewport) because the DOM column covers the right
 * half in live 3D.
 */
const BAND_CENTER_NDC_X = -0.5;
const BADGE_Y = 0;
const BADGE_Z = -1.1;
/** Air gap (world units) between the plate edge and the frustum edge. */
const EDGE_MARGIN = 0.03;

/**
 * Aspect-aware camera-space placement. Converting NDC -0.5 to camera space at
 * the badge depth keeps the control centred in the reserved left band at
 * every aspect; the clamp is a defensive guard for exotic narrow windows so
 * the ◀ HOME glyphs can never clip off the left edge.
 */
export function homeControlPlacement(aspect: number): [number, number, number] {
  const halfWidth =
    Math.abs(BADGE_Z) * Math.tan((HOME_FOV_DEGREES * Math.PI) / 360) * aspect;
  const centerX = BAND_CENTER_NDC_X * halfWidth;
  const minX = EDGE_MARGIN + HOME_BADGE_SIZE.width / 2 - halfWidth;
  return [Math.max(centerX, minX), BADGE_Y, BADGE_Z];
}

export function HomeControl() {
  const mode = usePortfolioStore((state) => state.mode);
  const activeZone = usePortfolioStore((state) => state.activeZone);
  const pointerFine = usePortfolioStore((state) => state.pointerFine);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const size = useThree((state) => state.size);
  const placement = useMemo(
    () => homeControlPlacement(size.width / size.height),
    [size.width, size.height],
  );
  const [hovered, setHovered] = useState(false);
  const group = useRef<THREE.Group>(null);
  const visible = homeControlVisible(mode, activeZone, pointerFine);

  // R3F does not fire onPointerOut when the badge unmounts (zone change / mode
  // toggle) or slides out from under a stationary cursor. Without this cleanup
  // the body cursor stays 'pointer' and the gold hover tint sticks on re-entry.
  // Cleanup also runs whenever `visible` flips to false, so the non-interactive
  // state can never retain hover. Cursor handling is best-effort: we only reset
  // the exact value WE write ('pointer'); any other cursor value is left to its
  // owner (there is no cross-component cursor registry to claim ownership).
  useEffect(() => {
    const clearHover = () => {
      setHovered(false);
      if (
        typeof document !== 'undefined' &&
        document.body.style.cursor === 'pointer'
      ) {
        document.body.style.cursor = '';
      }
    };
    if (!visible) {
      clearHover(); // became non-interactive while hovered
      return;
    }
    return clearHover; // unmount / next visibility change
  }, [visible]);

  const geometry = useMemo(
    () =>
      new THREE.PlaneGeometry(HOME_BADGE_SIZE.width, HOME_BADGE_SIZE.height),
    [],
  );
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = PALETTE.brassDark;
    ctx.fillRect(0, 0, 256, 80);
    ctx.fillStyle = PALETTE.brassLight;
    ctx.font = 'bold 48px Anton, Arial Narrow, sans-serif';
    ctx.fillText('HOME', 62, 58);
    const built = new THREE.CanvasTexture(canvas);
    built.colorSpace = THREE.SRGBColorSpace;
    return built;
  }, []);
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        ...(texture ? { map: texture } : {}),
        transparent: true,
        toneMapped: false,
        color: hovered ? DESIGN_TOKENS.state.focus : DESIGN_TOKENS.p5.white,
      }),
    [texture, hovered],
  );
  // A hover flip replaces ONLY the colour material. The plate geometry and
  // canvas texture are stable, so they must stay GPU-resident until the badge
  // truly unmounts — disposing them on hover frees buffers still in use.
  useDeferredDispose(() => {
    material.dispose();
  }, [material]);
  useDeferredDispose(() => {
    geometry.dispose();
    texture?.dispose();
  }, [geometry, texture]);

  useFrame(() => {
    if (!group.current) return;
    group.current.position.copy(camera.position);
    group.current.quaternion.copy(camera.quaternion);
  });

  // In headless/jsdom (no 2D canvas) the brass plate still renders untextured.
  if (!visible) return null;

  const onClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    document.body.style.cursor = '';
    navigateAndCloseDetail('/');
  };
  const onOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
    invalidate();
  };
  const onOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(false);
    document.body.style.cursor = '';
    invalidate();
  };

  return (
    <group ref={group}>
      <mesh
        name="diegetic-home-control"
        geometry={geometry}
        material={material}
        position={placement}
        onClick={onClick}
        onPointerOver={onOver}
        onPointerOut={onOut}
      />
    </group>
  );
}
