//==============================================================================
// NotesList.tsx - the left panel: a stack of small note cards, each in its
// note's color. Add a note (the dashed card on top: type a title, Enter),
// search the notes (the box the header's magnifier opens), click one to
// highlight it (on the board too), double-click it - or click the pencil that
// shows on it - to edit it, drag one to a new place in the list (not while
// searching: the hidden notes would have no clear place).
//
// It only DISPLAYS the notes it is given and reports what the user does (onAdd
// / onSelect / onOpen / onRemove / onReorder); HomePage owns the data and talks
// to the backend.
//==============================================================================

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { useLang } from '../lang';
import { noteColorVars, type Note } from '../common/notes';
import { cssVars } from './cssVars';
import './NotesList.css';

interface Props {
  notes: Note[];
  selectedId: number | null;
  /**
   * Create a note with this title; resolves true when it was saved.
   */
  onAdd: (title: string) => Promise<boolean>;
  onSelect: (id: number) => void;
  /**
   * Open this note in the editor (a double-click on it, or its pencil).
   */
  onOpen: (id: number) => void;
  onRemove: (id: number) => void;
  /**
   * A note was dragged to a new place: every note id, in the new order (top
   * first).
   */
  onReorder: (ids: number[]) => void;
  /**
   * Right-click on a note: HomePage opens its context menu there.
   */
  onMenu: (e: MouseEvent, id: number) => void;
  /**
   * Whether the search box shows (the magnifier in the panel's header, in
   * HomePage, toggles it). Closing it clears the search.
   */
  searchOpen: boolean;
  /**
   * The search box asks to be closed: Escape in it, or no note is left.
   */
  onSearchClose: () => void;
}

// --- Drag and drop to reorder ---
/**
 * A press on a note becomes a drag once the pointer moves past DRAG_THRESHOLD
 * pixels (less is a click: it highlights the note). While dragging, a line
 * shows where the note will land, and holding the pointer near the top or
 * bottom edge of the scrolling panel scrolls it. Escape cancels.
 */
const DRAG_THRESHOLD = 4;
/**
 * px from the panel's edge where a drag scrolls it
 */
const EDGE = 28;
/**
 * px per frame
 */
const SCROLL_STEP = 8;

/**
 * The note being dragged (`from` = its index) and the gap it would drop into (0
 * = above the first row, notes.length = below the last one).
 */
type Drag = { id: number; from: number; slot: number };

/**
 * The gap a drag would drop into, or null when the drop would leave the note
 * where it is.
 */
const dropSlotOf = (d: Drag) => (d.slot !== d.from && d.slot !== d.from + 1 ? d.slot : null);

/**
 * The line shown under a card's title: the first line of the note's text that
 * is not empty.
 */
const snippet = (body: string) =>
  body
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '') ?? '';

function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const overflow = getComputedStyle(p).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return p;
  }
  return null;
}

export default function NotesList({
  notes,
  selectedId,
  onAdd,
  onSelect,
  onOpen,
  onRemove,
  onReorder,
  onMenu,
  searchOpen,
  onSearchClose,
}: Props) {
  const { t } = useLang();
  const [newTitle, setNewTitle] = useState('');
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  // Opening the search box puts the cursor in it; closing it (or deleting the
  // last note, which hides it) brings the full list back.
  const noNotes = notes.length === 0;
  useEffect(() => {
    if (!searchOpen) setQuery('');
    else if (noNotes) onSearchClose();
    else searchRef.current?.focus();
  }, [searchOpen, noNotes, onSearchClose]);

  // Case-insensitive search in the title and the text.
  const q = query.trim().toLowerCase();
  const visible = q
    ? notes.filter((n) => `${n.title}\n${n.body}`.toLowerCase().includes(q))
    : notes;

  const rowsRef = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  // Where the line is drawn.
  const dropSlot = drag ? dropSlotOf(drag) : null;
  // A drag ends with a click on the note it started on - that click must not
  // open the note.
  const justDragged = useRef(false);

  // The gap under the pointer: how many rows have their middle above it.
  const slotAt = (y: number) =>
    [...(rowsRef.current?.children ?? [])].filter((r) => {
      const box = r.getBoundingClientRect();
      return box.top + box.height / 2 < y;
    }).length;

  const startDrag = (e: PointerEvent<HTMLElement>, note: Note) => {
    const rows = rowsRef.current;
    if (e.button !== 0 || q || !rows) return;
    const el = e.currentTarget;
    const pointerId = e.pointerId;
    const from = notes.findIndex((n) => n.id === note.id);
    const ids = notes.map((n) => n.id);
    const scroller = scrollParent(rows);
    const startY = e.clientY;
    let y = startY;
    let frame = 0;
    // The live drag (mirrored into state for the rendering).
    let current: Drag | null = null;
    const set = (d: Drag | null) => {
      current = d;
      setDrag(d);
    };
    el.setPointerCapture(pointerId);

    const autoScroll = () => {
      if (scroller && current) {
        const box = scroller.getBoundingClientRect();
        const step = y < box.top + EDGE ? -SCROLL_STEP : y > box.bottom - EDGE ? SCROLL_STEP : 0;
        if (step) {
          scroller.scrollTop += step;
          set({ ...current, slot: slotAt(y) });
        }
      }
      frame = requestAnimationFrame(autoScroll);
    };
    const move = (ev: globalThis.PointerEvent) => {
      y = ev.clientY;
      if (!current && Math.abs(y - startY) > DRAG_THRESHOLD) {
        set({ id: note.id, from, slot: from });
        frame = requestAnimationFrame(autoScroll);
      }
      if (current) set({ ...current, slot: slotAt(y) });
    };
    const end = (drop: boolean) => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', onKey, true);
      cancelAnimationFrame(frame);
      if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
      const done = current;
      set(null);
      if (!done) return;
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false));
      if (!drop || dropSlotOf(done) === null) return;
      ids.splice(done.from, 1);
      ids.splice(done.slot > done.from ? done.slot - 1 : done.slot, 0, done.id);
      onReorder(ids);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || !current) return;
      ev.preventDefault();
      ev.stopPropagation();
      end(false);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', onKey, true);
  };

  const add = async () => {
    const title = newTitle.trim();
    if (!title) return;
    if (await onAdd(title)) {
      setNewTitle('');
      setQuery('');
    }
  };

  return (
    <div className="notes-list">
      <form
        className={`nl-new${newTitle.trim() !== '' ? ' filled' : ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <input
          placeholder={t('New note title…', 'Titre de la nouvelle note…')}
          aria-label={t('New note title', 'Titre de la nouvelle note')}
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        {newTitle.trim() !== '' && (
          <button className="ui-btn primary" type="submit">
            {t('Add', 'Ajouter')}
          </button>
        )}
      </form>

      {searchOpen && notes.length > 0 && (
        <div className="ui-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="16.5" y1="16.5" x2="21" y2="21" />
          </svg>
          <input
            className="ui-input"
            type="search"
            placeholder={t('Search notes…', 'Rechercher des notes…')}
            aria-label={t('Search notes', 'Rechercher des notes')}
            value={query}
            ref={searchRef}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && onSearchClose()}
          />
        </div>
      )}

      {notes.length === 0 ? (
        <p className="nl-empty">
          {t(
            'No notes yet. Add your first one above.',
            "Aucune note pour l'instant. Ajoutez la première ci-dessus.",
          )}
        </p>
      ) : visible.length === 0 ? (
        <p className="nl-empty">{t('No note matches.', 'Aucune note ne correspond.')}</p>
      ) : (
        <ul
          className={`nl-rows${drag ? ' reordering' : ''}`}
          aria-label={t('Notes list', 'Liste des notes')}
          ref={rowsRef}
        >
          {visible.map((note, i) => {
            const preview = snippet(note.body);
            return (
              <li
                key={note.id}
                className={[
                  'nl-row',
                  note.id === selectedId && 'selected',
                  drag?.id === note.id && 'dragging',
                  dropSlot === i && 'drop-before',
                  dropSlot === visible.length && i === visible.length - 1 && 'drop-after',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={cssVars(noteColorVars(note.color))}
                onContextMenu={(e) => onMenu(e, note.id)}
              >
                <button
                  className="nl-pick"
                  type="button"
                  aria-current={note.id === selectedId ? 'true' : undefined}
                  onPointerDown={(e) => startDrag(e, note)}
                  onClick={() => justDragged.current || onSelect(note.id)}
                  onDoubleClick={() => onOpen(note.id)}
                >
                  <span className="nl-title">{note.title}</span>
                  {preview && <span className="nl-snippet">{preview}</span>}
                </button>
                <button
                  className="ui-icon-btn nl-over nl-edit"
                  type="button"
                  aria-label={t('Edit the note', 'Modifier la note')}
                  title={t('Edit the note', 'Modifier la note')}
                  onClick={() => onOpen(note.id)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1zM14.5 6.5l3 3" />
                  </svg>
                </button>
                <button
                  className="ui-icon-btn nl-over nl-remove"
                  type="button"
                  aria-label={t('Delete', 'Supprimer')}
                  title={t('Delete', 'Supprimer')}
                  onClick={() => onRemove(note.id)}
                >
                  &times;
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
