/**
 * One focus-managed About window. Own file so AboutDesktop stays presentational.
 *
 * `memo`-wrapped (owner review): every prop is a primitive or a reference from
 * AboutDesktop's module-level WINDOWS constant, so opening/closing another
 * window no longer re-renders the untouched ones. The cascade offset is a
 * single `--p5-window-index` custom property; the pixel math lives in the
 * `.p5-window` rule (p5.css), not in an inline style.
 */
import { memo, type CSSProperties } from 'react';
import { Button } from '@mantine/core';
import { useFocusTrap } from '../lib/a11y';
import { usePortfolioStore } from '../state/store';
import { AboutWindowId } from '../types/enums';
import { AboutWindowBody } from './AboutWindowBody';

/** The two id templates for an About window and its desktop icon. */
export const aboutIconId = (id: AboutWindowId): string => `about-icon-${id}`;
export const aboutWindowId = (id: AboutWindowId): string =>
  `about-window-${id}`;

export interface WindowSpec {
  id: AboutWindowId;
  label: string;
  glyph: string;
}

/**
 * Focus the dialog still on top after a close; only go back to the icon when
 * no dialog remains. Reads the store after the close so the stack is current.
 */
export function focusAfterClose(closedId: AboutWindowId): void {
  const remaining = usePortfolioStore.getState().openWindows;
  if (remaining.length > 0) {
    const top = remaining[remaining.length - 1]!;
    document.getElementById(aboutWindowId(top))?.focus();
  } else {
    document.getElementById(aboutIconId(closedId))?.focus();
  }
}

/** Typed inline style: only the cascade index; `.p5-window` owns the math. */
interface WindowCascadeStyle extends CSSProperties {
  '--p5-window-index': number;
}

export const AboutWindow = memo(function AboutWindow({
  spec,
  index,
  isTop,
  isOnlyWindow,
}: {
  spec: WindowSpec;
  index: number;
  isTop: boolean;
  isOnlyWindow: boolean;
}) {
  const closeWindow = usePortfolioStore((s) => s.closeWindow);
  // Only the last remaining window restores focus itself; when another dialog
  // stays open, focusAfterClose() moves focus to that dialog instead.
  const trapRef = useFocusTrap<HTMLDivElement>(isTop, isOnlyWindow);

  const close = () => {
    closeWindow(spec.id);
    focusAfterClose(spec.id);
  };

  const cascadeStyle: WindowCascadeStyle = { '--p5-window-index': index };

  return (
    <div
      ref={trapRef}
      id={aboutWindowId(spec.id)}
      role="dialog"
      aria-label={`${spec.label} window`}
      tabIndex={-1}
      className="p5-panel p5-panel--slashed p5-window absolute z-10 w-[min(92%,34rem)] p5-cut-in"
      style={cascadeStyle}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="p5-display text-base">
          {spec.glyph} {spec.label}
        </p>
        <Button
          type="button"
          onClick={close}
          aria-label={`Close ${spec.label} window`}
          radius={0}
          className="p5-btn p5-btn--red px-3 text-sm"
        >
          ✕
        </Button>
      </div>
      <AboutWindowBody id={spec.id} />
    </div>
  );
});
