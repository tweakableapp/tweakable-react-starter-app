//==============================================================================
// ContextMenu.tsx - a right-click menu, drawn by the app itself (plain HTML, so
// it is reshaped like any other UI: add an entry to the `items` a caller passes
// and it shows up). HomePage opens it for a note in the left list or on the
// board (see openNoteMenu there).
//
// It opens at the pointer (`x`, `y` in window pixels), moved back inside the
// window if it would overflow, and closes on a pick, a click elsewhere, Escape,
// scrolling or resizing. Keyboard:
// Up/Down move between entries, Enter picks, Escape closes.
//==============================================================================

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import './ContextMenu.css';

/**
 * One entry of a context menu: an action, or a separator line.
 */
export type MenuItem =
  { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean } | 'separator';

interface Props {
  x: number;
  y: number;
  items: MenuItem[];
  /**
   * An accessible name for the menu (e.g. the note's title).
   */
  label: string;
  onClose: () => void;
}

export default function ContextMenu({ x, y, items, label, onClose }: Props) {
  const menuEl = useRef<HTMLDivElement>(null);
  // Where it is drawn: the pointer, until measured; then nudged inside the
  // window.
  const [pos, setPos] = useState({ left: x, top: y });

  const buttons = () => [
    ...(menuEl.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []),
  ];

  useLayoutEffect(() => {
    const el = menuEl.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const margin = 4;
    setPos({
      left: Math.max(margin, Math.min(x, window.innerWidth - r.width - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - r.height - margin)),
    });
    buttons()[0]?.focus();
  }, [x, y]);

  useEffect(() => {
    // Close on any press outside the menu, and when the view moves under it.
    const onDown = (e: PointerEvent) => {
      if (!menuEl.current?.contains(e.target as Node)) onClose();
    };
    const close = () => onClose();
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', close);
    window.addEventListener('blur', close);
    document.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('blur', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [onClose]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = buttons();
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[next]?.focus();
  };

  return (
    <div
      className="context-menu"
      role="menu"
      tabIndex={-1}
      aria-label={label}
      style={{ left: pos.left, top: pos.top }}
      ref={menuEl}
      onKeyDown={onKey}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((item, i) =>
        item === 'separator' ? (
          <div key={i} className="cm-sep" role="separator" />
        ) : (
          <button
            key={i}
            className={`cm-item${item.danger ? ' danger' : ''}`}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            {item.label}
          </button>
        ),
      )}
    </div>
  );
}
