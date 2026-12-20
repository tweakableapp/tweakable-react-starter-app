//==============================================================================
// NotesBoard.tsx - the bottom pane: every note as a card on a board. Drag a
// card to move it, drag its bottom-right grip to resize it (double-click the
// grip: height fits the text again) - position + size are saved in the app
// database. Click a card to highlight its note (in the list too), click the
// empty board to clear that. Double-click a card - or click the pencil that
// shows on it under the pointer or the keyboard focus - to edit its note.
//
// The pane is zoomable (CSS zoom on a parent), so a drag converts the pointer's
// screen movement into board pixels by dividing by `zoom`.
//==============================================================================

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useLang } from '../lang';
import { NOTE_CARD, noteColorVars, type Note } from '../common/notes';
import { cssVars } from './cssVars';
import './NotesBoard.css';

interface Props {
  notes: Note[];
  selectedId: number | null;
  /**
   * The pane's current zoom factor (1 = 100%).
   */
  zoom: number;
  onSelect: (id: number | null) => void;
  /**
   * Open this note in the editor (a double-click on its card, or its pencil).
   */
  onOpen: (id: number) => void;
  onMove: (id: number, x: number, y: number) => void;
  /**
   * A null height means "fits its text".
   */
  onResize: (id: number, w: number, h: number | null) => void;
  /**
   * Right-click on a card: HomePage opens its context menu there.
   */
  onMenu: (e: MouseEvent, id: number) => void;
}

/**
 * A drag moves the card past this many board pixels before it counts as a move,
 * not a click.
 */
const DRAG_THRESHOLD = 4;

/**
 * The card being moved or resized, with its live geometry (the saved one only
 * changes on drop).
 */
type Live = { id: number; x: number; y: number; w: number; h: number | null; moved: boolean };

const clampSize = (v: number, min: number) =>
  Math.min(NOTE_CARD.maxSize, Math.max(min, Math.round(v)));

export default function NotesBoard({
  notes,
  selectedId,
  zoom,
  onSelect,
  onOpen,
  onMove,
  onResize,
  onMenu,
}: Props) {
  const { t } = useLang();
  const [live, setLive] = useState<Live | null>(null);

  // The highlighted note's card comes into view (a note picked in the list may
  // be on a part of the board that is scrolled away).
  const boardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selectedId === null) return;
    boardRef.current
      ?.querySelector(`[data-note-id="${selectedId}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedId]);

  if (notes.length === 0) {
    return (
      <p className="nb-empty">
        {t(
          'Your notes will appear here as cards you can move around.',
          'Vos notes apparaîtront ici sous forme de cartes que vous pourrez déplacer.',
        )}
      </p>
    );
  }

  const geo = (n: Note) =>
    live && live.id === n.id ? live : { x: n.board_x, y: n.board_y, w: n.board_w, h: n.board_h };

  // Draw the most recently changed card last, so a card you just moved or
  // edited sits on top.
  const stacked = [...notes].sort((a, b) => a.updated_at - b.updated_at || a.id - b.id);

  // The board grows to hold the farthest card (plus a margin), and at least
  // fills the pane.
  const width = Math.max(0, ...notes.map((n) => geo(n).x + geo(n).w)) + NOTE_CARD.gap * 2;
  const height =
    Math.max(0, ...notes.map((n) => geo(n).y + (geo(n).h ?? NOTE_CARD.height))) + NOTE_CARD.gap * 2;

  // Follow one pointer drag (captured on `el`) until release: `onDelta` gets
  // the movement in board pixels and returns the new live state, `onEnd` gets
  // the last one.
  const track = (
    e: ReactPointerEvent<HTMLElement>,
    first: Live,
    onDelta: (dx: number, dy: number, prev: Live) => Live,
    onEnd: (last: Live) => void,
  ) => {
    const el = e.currentTarget;
    const start = { x: e.clientX, y: e.clientY };
    // The latest state, read by the handlers below (they outlive this render).
    let current = first;
    setLive(current);
    el.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      current = onDelta((ev.clientX - start.x) / zoom, (ev.clientY - start.y) / zoom, current);
      setLive(current);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      setLive(null);
      onEnd(current);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  const startMove = (e: ReactPointerEvent<HTMLDivElement>, note: Note) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const base = {
      id: note.id,
      x: note.board_x,
      y: note.board_y,
      w: note.board_w,
      h: note.board_h,
    };
    track(
      e,
      { ...base, moved: false },
      (dx, dy, prev) => ({
        ...base,
        x: Math.max(0, Math.round(base.x + dx)),
        y: Math.max(0, Math.round(base.y + dy)),
        moved: prev.moved || Math.hypot(dx, dy) > DRAG_THRESHOLD,
      }),
      (last) => (last.moved ? onMove(note.id, last.x, last.y) : onSelect(note.id)),
    );
  };

  const startResize = (e: ReactPointerEvent<HTMLSpanElement>, note: Note) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation(); // the grip sits on the card: don't also start a move
    // A "fits its text" card has no saved height: start from the height it is
    // drawn at.
    const drawnH =
      (e.currentTarget.parentElement?.getBoundingClientRect().height ?? NOTE_CARD.height) / zoom;
    const base = { w: note.board_w, h: note.board_h ?? Math.round(drawnH) };
    const fixed = { id: note.id, x: note.board_x, y: note.board_y };
    track(
      e,
      { ...fixed, ...base, moved: false },
      (dx, dy) => ({
        ...fixed,
        w: clampSize(base.w + dx, NOTE_CARD.minWidth),
        h: clampSize(base.h + dy, NOTE_CARD.minHeight),
        moved: true,
      }),
      (last) => {
        if (last.w !== note.board_w || last.h !== note.board_h) onResize(note.id, last.w, last.h);
      },
    );
  };

  return (
    // Clicking the empty board (not a card) clears the highlighted note.
    <div
      className="notes-board"
      style={{ width, height }}
      ref={boardRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) onSelect(null);
      }}
    >
      {stacked.map((note) => {
        const g = geo(note);
        const classes = ['nb-card'];
        if (note.id === selectedId) classes.push('selected');
        if (live?.id === note.id && live.moved) classes.push('dragging');
        if (g.h !== null) classes.push('fixed');
        return (
          <div
            key={note.id}
            className={classes.join(' ')}
            role="button"
            tabIndex={0}
            aria-label={note.title}
            aria-pressed={note.id === selectedId}
            data-note-id={note.id}
            style={{
              left: g.x,
              top: g.y,
              width: g.w,
              ...(g.h === null ? { minHeight: NOTE_CARD.height } : { height: g.h }),
              ...cssVars(noteColorVars(note.color)),
            }}
            onPointerDown={(e) => startMove(e, note)}
            onDoubleClick={() => onOpen(note.id)}
            onContextMenu={(e) => onMenu(e, note.id)}
            onKeyDown={(e) => {
              // On a card with the keyboard focus: Space highlights its note,
              // Enter opens it in the editor (like a double-click).
              if (e.target !== e.currentTarget) return; // a key on the card's own buttons
              if (e.key === ' ') {
                e.preventDefault();
                onSelect(note.id);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                onOpen(note.id);
              }
            }}
          >
            {/*
             * The pencil: shown while the pointer is on the card or the
             * keyboard focus in it. Its own press must not start a drag of the
             * card.
             */}
            <button
              className="nb-card-edit"
              type="button"
              aria-label={t('Edit the note', 'Modifier la note')}
              title={t('Edit the note', 'Modifier la note')}
              onPointerDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              onClick={() => onOpen(note.id)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1zM14.5 6.5l3 3" />
              </svg>
            </button>
            <strong className="nb-card-title">{note.title}</strong>
            {note.body && <p className="nb-card-body">{note.body}</p>}
            <span
              className="nb-grip"
              title={t(
                'Drag to resize - double-click to fit the text',
                'Faites glisser pour redimensionner - double-cliquez pour ajuster au texte',
              )}
              onPointerDown={(e) => startResize(e, note)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onResize(note.id, note.board_w, null);
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
