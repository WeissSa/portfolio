/**
 * The single semantic dialog container shared by every detail surface.
 *
 * A native <dialog> carries the dialog role and modal semantics on its own, so
 * the container needs no hand-rolled `role="dialog"` or `tabIndex={-1}`
 * programmatic focus target: `DetailMirror` starts focus inside its scrollable
 * body, and the focus trap queries that body's focusable descendants. `open`
 * keeps the panel in normal flow (the room stays visible behind our own scrim)
 * rather than promoting it to the browser's top layer.
 *
 * One component per file: all framing/ARIA/attribute decisions live here; the
 * caller owns only the focus side effects and the content.
 */
import type { FocusEvent, ReactNode, Ref } from 'react';
import { DetailSurface } from '../types/enums';

export interface DetailDialogProps {
  /** Accessible dialog name (the same title the visible dialog carries). */
  label: string;
  /** Which in-world object lights up while the panel is open. */
  surface: DetailSurface;
  /** Framing classes owned by the caller (`detail-mirror p5-panel …`). */
  className: string;
  /** Trap ref: `useModalFrame` installs Tab cycling on this container. */
  frameRef: Ref<HTMLDialogElement>;
  onFocusCapture: () => void;
  onBlurCapture: (event: FocusEvent<HTMLDialogElement>) => void;
  children: ReactNode;
}

export function DetailDialog({
  label,
  surface,
  className,
  frameRef,
  onFocusCapture,
  onBlurCapture,
  children,
}: DetailDialogProps) {
  return (
    <dialog
      ref={frameRef}
      open
      className={className}
      data-detail-surface={surface}
      // Explicit for the existing role-attribute contract; native <dialog>
      // already exposes this role implicitly.
      role="dialog"
      aria-label={label}
      aria-modal="true"
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
    >
      {children}
    </dialog>
  );
}
