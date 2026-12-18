//==============================================================================
// HomePage.tsx - the malleable app's root page: a small notes app the user
// reshapes by talking to the assistant. Three sections:
//   - LEFT (resizable): the notes list - add, search, pick a note, drag to
//     reorder (NotesList).
//   - TOP (resizable): tabs - Notes overview (NotesOverview), App help
//     (AppHelp), Try asking the Assistant (AskIdeas), Tweakable help
//     (TweakableHelp), + the open note's own tab with its editor (NoteEditor).
//   - BOTTOM (zoomable): the notes as cards on a board you can drag around
//     (NotesBoard).
// This page owns the data: it talks to the app's own backend (/api/notes,
// through notesApi) and hands the notes to the components, which only display
// them and report what the user did. The notes, their stats, the sizes + board
// zoom and the welcome flag are all SSR'd by the home route's loader
// (routes/home.tsx), so the first render already has everything. A welcome
// dialog (WelcomeModal) greets the first launch.
//==============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { useLoaderData } from 'react-router';
import { useLang } from '../lang';
import {
  noteColorVars,
  type Note,
  type NoteInput,
  type NoteStats,
  type SkippedFile,
} from '../common/notes';
import type { Layout } from '../database/settings/settingsService';
import { notesApi } from './notesApi';
import { tw } from '../tweakable';
import NotesList from './NotesList';
import NoteEditor from './NoteEditor';
import { useZoomControlVisible } from './appearancePrefs';
import NotesOverview from './NotesOverview';
import AskIdeas from './AskIdeas';
import AppHelp from './AppHelp';
import TweakableHelp from './TweakableHelp';
import { cssVars } from './cssVars';
import NotesBoard from './NotesBoard';
import WelcomeModal from './WelcomeModal';
import ContextMenu, { type MenuItem } from './ContextMenu';
import './HomePage.css';

const LIMITS = { leftW: [160, 640], topH: [120, 900], boardZoom: [0.5, 3] };
const clamp = (v: number, [min, max]: number[]) => Math.min(max, Math.max(min, v));

interface LoaderData {
  notes: Note[];
  stats: NoteStats;
  layout: Layout | null;
  welcomeSeen: boolean;
}

export default function HomePage() {
  const { t, lang } = useLang();
  const data = useLoaderData() as LoaderData;

  // --- The notes, in the app's OWN full-stack backend + SQLite database
  //     (data.db, in the folder Tweakable keeps for the data)
  // Seeded from the loader, then kept in sync with each change the backend
  // confirms.
  const [notes, setNotes] = useState<Note[]>(() => data.notes);
  const [stats, setStats] = useState<NoteStats>(() => data.stats);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showWelcome, setShowWelcome] = useState(() => !data.welcomeSeen);
  const [errorMsg, setErrorMsg] = useState('');
  const selected = notes.find((n) => n.id === selectedId) ?? null;

  // The API localizes server-side messages: always send the app's CURRENT
  // language.
  const langRef = useRef(lang);
  langRef.current = lang;

  const fail = (e: unknown) => setErrorMsg(e instanceof Error ? e.message : String(e));
  const replaceNote = (note: Note) =>
    setNotes((all) => all.map((n) => (n.id === note.id ? note : n)));

  // The overview numbers change when a note is added, removed or recolored -
  // ask the database again.
  const refreshStats = async () => {
    try {
      setStats(await notesApi.stats(langRef.current));
    } catch (e) {
      fail(e);
    }
  };

  const addNote = async (title: string) => {
    try {
      const note = await notesApi.create(langRef.current, { title });
      setNotes((all) => [note, ...all]);
      setSelectedId(note.id);
      setErrorMsg('');
      void refreshStats();
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  };

  // Used by the editor, which shows its own saving status - so failures are
  // re-thrown to it.
  const saveNote = async (id: number, patch: NoteInput) => {
    replaceNote(await notesApi.update(langRef.current, id, patch));
    // The overview counts notes per color.
    if (patch.color !== undefined) void refreshStats();
  };

  // A card moved or resized on the board changes at once; if the backend
  // refuses, it goes back.
  const changeCard = async (
    id: number,
    patch: Pick<NoteInput, 'board_x' | 'board_y' | 'board_w' | 'board_h'>,
  ) => {
    const before = notes.find((n) => n.id === id);
    if (!before) return;
    replaceNote({ ...before, ...patch } as Note);
    try {
      replaceNote(await notesApi.update(langRef.current, id, patch));
    } catch (e) {
      replaceNote(before);
      fail(e);
    }
  };

  // The copy goes right under the original in the list.
  const duplicateNote = async (note: Note) => {
    try {
      const copy = await notesApi.create(langRef.current, {
        title: t(`${note.title} (copy)`, `${note.title} (copie)`),
        body: note.body,
        color: note.color,
        after: note.id,
      });
      setNotes((all) => {
        const at = all.findIndex((n) => n.id === note.id) + 1;
        return [...all.slice(0, at), copy, ...all.slice(at)];
      });
      setSelectedId(copy.id);
      void refreshStats();
    } catch (e) {
      fail(e);
    }
  };

  // A note dragged to a new place in the list: the list changes at once, then
  // the order is saved (every note id, top first); if the backend refuses, the
  // list goes back.
  const reorderNotes = async (ids: number[]) => {
    const before = notes;
    const byId = new Map(notes.map((n) => [n.id, n]));
    setNotes(ids.map((id) => byId.get(id)).filter((n): n is Note => !!n));
    try {
      await notesApi.reorder(langRef.current, ids);
    } catch (e) {
      setNotes(before);
      fail(e);
    }
  };

  // --- Files opened WITH this app (the file manager's "Open with") ---
  // The backend turns each `.txt` / `.md` file into a note
  // (database/notes/noteFiles.ts); the first one opens. Any other file is named
  // in the message pill with the reason.
  const skippedMessage = (skipped: SkippedFile[]): string => {
    const names = (reason: SkippedFile['reason']) =>
      skipped
        .filter((f) => f.reason === reason)
        .map((f) => f.name)
        .join(', ');
    const parts: string[] = [];
    if (names('type')) {
      parts.push(
        t(
          `Only .txt and .md files become notes: ${names('type')}.`,
          `Seuls les fichiers .txt et .md deviennent des notes : ${names('type')}.`,
        ),
      );
    }
    if (names('size')) {
      parts.push(
        t(
          `Too large to become a note: ${names('size')}.`,
          `Trop volumineux pour devenir une note : ${names('size')}.`,
        ),
      );
    }
    if (names('unreadable')) {
      parts.push(
        t(
          `Could not be read: ${names('unreadable')}.`,
          `Lecture impossible : ${names('unreadable')}.`,
        ),
      );
    }
    return parts.join(' ');
  };

  const importFiles = async (paths: string[]) => {
    if (paths.length === 0) return;
    try {
      const result = await notesApi.importFiles(langRef.current, paths);
      if (result.notes.length) {
        setNotes((all) => [...result.notes, ...all]);
        setSelectedId(result.notes[0].id);
        void refreshStats();
      }
      setErrorMsg(skippedMessage(result.skipped));
    } catch (e) {
      fail(e);
    }
  };

  // The files the app was launched with, then any opened while it runs
  // (preload.cjs onOpenFiles).
  // Subscribed once; the ref always calls the latest importFiles (the current
  // language).
  const importFilesRef = useRef(importFiles);
  importFilesRef.current = importFiles;
  useEffect(
    () =>
      tw()?.onOpenFiles?.((paths: unknown[]) => {
        void importFilesRef.current(paths.filter((p): p is string => typeof p === 'string'));
      }),
    [],
  );

  // --- The right-click menu of a note (in the left list or on the board) ---
  // One ContextMenu, opened where the user right-clicked. Its entries are built
  // here: add one to give the user a new action on a note.
  const [menu, setMenu] = useState<{ x: number; y: number; id: number; onBoard: boolean } | null>(
    null,
  );
  const closeMenu = useCallback(() => setMenu(null), []);
  const openNoteMenu = (e: MouseEvent, id: number, onBoard: boolean) => {
    e.preventDefault(); // replaces the browser's own menu
    setMenu({ x: e.clientX, y: e.clientY, id, onBoard });
  };
  const noteMenuItems = (note: Note, onBoard: boolean): MenuItem[] => [
    { label: t('Open', 'Ouvrir'), onSelect: () => setSelectedId(note.id) },
    { label: t('Duplicate', 'Dupliquer'), onSelect: () => void duplicateNote(note) },
    ...(onBoard
      ? [
          {
            label: t('Fit the card to its text', 'Ajuster la carte au texte'),
            disabled: note.board_h === null,
            onSelect: () => void changeCard(note.id, { board_h: null }),
          },
        ]
      : []),
    'separator',
    {
      label: t('Delete note', 'Supprimer la note'),
      danger: true,
      onSelect: () => void removeNote(note.id),
    },
  ];
  const menuNote = menu ? (notes.find((n) => n.id === menu.id) ?? null) : null;

  const removeNote = async (id: number) => {
    try {
      await notesApi.remove(langRef.current, id);
      setNotes((all) => all.filter((n) => n.id !== id));
      setSelectedId((sel) => (sel === id ? null : sel));
      void refreshStats();
    } catch (e) {
      fail(e);
    }
  };

  // --- The top pane's tabs: four fixed views + the open note's own tab ---
  // Opening a note (from the list, the board or the overview) shows its tab;
  // clicking a fixed tab closes the note.
  type TopTab = 'overview' | 'ideas' | 'app-help' | 'tweakable-help';
  const [tab, setTab] = useState<TopTab>('overview');
  const topTabs: { id: TopTab; label: string }[] = [
    { id: 'overview', label: t('Notes overview', 'Aperçu des notes') },
    { id: 'app-help', label: t('App help', "Aide de l'application") },
    { id: 'ideas', label: t('Try asking the Assistant', "Essayez de demander à l'Assistant") },
    { id: 'tweakable-help', label: t('Tweakable help', 'Aide Tweakable') },
  ];
  // The tab shown when no note is open (back to the overview if the chosen one
  // went away).
  const activeTab: TopTab = topTabs.some((tb) => tb.id === tab) ? tab : 'overview';

  const showTab = (id: TopTab) => {
    setTab(id);
    setSelectedId(null);
  };

  // Left/Right arrows move between the tabs (the usual tab-list keyboard
  // pattern).
  const onTabsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const list = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    const next = list[(i + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
    next.focus();
    next.click();
  };

  const closeWelcome = useCallback(() => {
    setShowWelcome(false);
    void fetch('/api/settings/welcome', { method: 'PUT' }).catch(() => {
      /* backend unreachable - the dialog simply shows again next launch */
    });
  }, []);

  // Seed sizes/zoom from the server-loaded saved layout (clamped), falling back
  // to defaults.
  const [leftW, setLeftW] = useState(() => clamp(data.layout?.leftW ?? 280, LIMITS.leftW));
  const [topH, setTopH] = useState(() => clamp(data.layout?.topH ?? 260, LIMITS.topH));
  const zoomControlVisible = useZoomControlVisible();
  const [boardZoom, setBoardZoomState] = useState(() =>
    clamp(data.layout?.boardZoom ?? 1, LIMITS.boardZoom),
  );

  const leftEl = useRef<HTMLElement>(null);
  const topEl = useRef<HTMLDivElement>(null);
  const bottomBody = useRef<HTMLDivElement>(null);

  const setBoardZoom = (v: number) =>
    setBoardZoomState(clamp(Math.round(v * 10) / 10, LIMITS.boardZoom));

  // Wire the bottom-pane Ctrl/Cmd+wheel zoom (capture phase + stopPropagation
  // so the frame's whole-window zoom handler in root.tsx doesn't also fire).
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      const box = bottomBody.current;
      if (!box) return;
      const r = box.getBoundingClientRect();
      const inside =
        e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) return;
      e.preventDefault();
      e.stopPropagation();
      setBoardZoomState((z) =>
        clamp(Math.round((z + (e.deltaY < 0 ? 0.1 : -0.1)) * 10) / 10, LIMITS.boardZoom),
      );
    };
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => window.removeEventListener('wheel', onWheel, { capture: true });
  }, []);

  // Debounced persist to the backend whenever a size/zoom changes. The first
  // run (mount, seeding the already-saved values) is skipped so it isn't
  // written straight back.
  const firstPersist = useRef(true);
  useEffect(() => {
    if (firstPersist.current) {
      firstPersist.current = false;
      return;
    }
    const snapshot = { leftW, topH, boardZoom };
    const timer = setTimeout(() => {
      void fetch(`/api/settings/layout?lang=${langRef.current}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(snapshot),
      }).catch(() => {
        /* backend unreachable - the next change retries */
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [leftW, topH, boardZoom]);

  // One pointer-drag resizer for both splitters. axis 'x' drives leftW, 'y'
  // drives topH. startVal is measured from the element's real box so the drag
  // starts exactly where the divider is.
  const makeResizer =
    (axis: 'x' | 'y', getEl: () => HTMLElement | null, set: (v: number) => void) =>
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const el = e.currentTarget;
      const start = axis === 'x' ? e.clientX : e.clientY;
      const rect = getEl()?.getBoundingClientRect();
      const startVal = rect ? (axis === 'x' ? rect.width : rect.height) : 0;
      const range = axis === 'x' ? LIMITS.leftW : LIMITS.topH;
      el.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent) =>
        set(clamp(startVal + ((axis === 'x' ? ev.clientX : ev.clientY) - start), range));
      const up = () => {
        el.releasePointerCapture(e.pointerId);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
    };
  const onResizeX = makeResizer('x', () => leftEl.current, setLeftW);
  const onResizeY = makeResizer('y', () => topEl.current, setTopH);

  return (
    <main className="layout">
      <section className="left" style={{ width: `${leftW}px` }} ref={leftEl}>
        <header className="section-head">
          <h2 className="section-title">{t('My notes', 'Mes notes')}</h2>
        </header>
        <div className="section-body">
          <NotesList
            notes={notes}
            selectedId={selectedId}
            onAdd={addNote}
            onSelect={setSelectedId}
            onRemove={(id) => void removeNote(id)}
            onReorder={(ids) => void reorderNotes(ids)}
            onMenu={(e, id) => openNoteMenu(e, id, false)}
          />
        </div>
        <div
          className="resize-x"
          onPointerDown={onResizeX}
          role="separator"
          aria-orientation="vertical"
          aria-label={t('Resize left panel', 'Redimensionner le panneau de gauche')}
        />
      </section>

      <section className="right">
        <div className="pane-top" style={{ height: `${topH}px` }} ref={topEl}>
          {/*
           * Tabs: the four fixed views, plus the open note's own tab (with its
           * close button).
           */}
          <header className="section-head tabs-head">
            <div
              className="tabs"
              role="tablist"
              tabIndex={-1}
              aria-label={t('Top panel', 'Panneau du haut')}
              onKeyDown={onTabsKey}
            >
              {topTabs.map((tb) => {
                const active = !selected && activeTab === tb.id;
                return (
                  <button
                    key={tb.id}
                    className="tab"
                    type="button"
                    role="tab"
                    id={`tab-${tb.id}`}
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => showTab(tb.id)}
                  >
                    {tb.label}
                  </button>
                );
              })}
              {selected && (
                // The note's tab carries its close button, so both sit in one
                // tab shape.
                <div className="tab note-tab active" role="presentation">
                  <button
                    className="note-tab-btn"
                    type="button"
                    role="tab"
                    id="tab-note"
                    aria-selected="true"
                    tabIndex={0}
                    title={selected.title}
                  >
                    <span
                      className="tab-dot"
                      style={cssVars(noteColorVars(selected.color))}
                      aria-hidden="true"
                    />
                    <span className="tab-text">{selected.title}</span>
                  </button>
                  <button
                    className="ui-icon-btn tab-close"
                    type="button"
                    aria-label={t('Close the note', 'Fermer la note')}
                    title={t('Close the note', 'Fermer la note')}
                    onClick={() => setSelectedId(null)}
                  >
                    &times;
                  </button>
                </div>
              )}
            </div>
          </header>
          <div
            className="section-body"
            role="tabpanel"
            aria-labelledby={selected ? 'tab-note' : `tab-${activeTab}`}
          >
            {selected ? (
              <NoteEditor
                key={selected.id}
                note={selected}
                onSave={(patch) => saveNote(selected.id, patch)}
                onRemove={() => void removeNote(selected.id)}
                onClose={() => setSelectedId(null)}
              />
            ) : activeTab === 'ideas' ? (
              <AskIdeas />
            ) : activeTab === 'app-help' ? (
              <AppHelp />
            ) : activeTab === 'tweakable-help' ? (
              <TweakableHelp onShowWelcome={() => setShowWelcome(true)} />
            ) : (
              <NotesOverview stats={stats} notes={notes} onSelect={setSelectedId} />
            )}
          </div>
          <div
            className="resize-y"
            onPointerDown={onResizeY}
            role="separator"
            aria-orientation="horizontal"
            aria-label={t('Resize top pane', 'Redimensionner le volet supérieur')}
          />
        </div>

        <div className="pane-bottom">
          <header className="section-head">
            <h2 className="section-title">{t('Board', 'Tableau')}</h2>
            {/* Hidden with the title bar's when Settings > Appearance turns the zoom control off
                (Ctrl/Cmd + wheel over the board still zooms it). */}
            {zoomControlVisible && (
              <div className="zoom-cluster">
                <button
                  className="zoom-btn"
                  onClick={() => setBoardZoom(boardZoom - 0.1)}
                  disabled={boardZoom <= LIMITS.boardZoom[0]}
                  aria-label={t('Zoom out', 'Zoom arrière')}
                >
                  &minus;
                </button>
                <button
                  className="zoom-btn pct"
                  onClick={() => setBoardZoom(1)}
                  aria-label={t('Reset zoom', 'Réinitialiser le zoom')}
                >
                  {Math.round(boardZoom * 100)}%
                </button>
                <button
                  className="zoom-btn"
                  onClick={() => setBoardZoom(boardZoom + 0.1)}
                  disabled={boardZoom >= LIMITS.boardZoom[1]}
                  aria-label={t('Zoom in', 'Zoom avant')}
                >
                  +
                </button>
              </div>
            )}
          </header>
          <div className="section-body" ref={bottomBody}>
            <div className="zoom-layer" style={{ '--z': boardZoom } as CSSProperties}>
              <NotesBoard
                notes={notes}
                selectedId={selectedId}
                zoom={boardZoom}
                onSelect={setSelectedId}
                onMove={(id, x, y) => void changeCard(id, { board_x: x, board_y: y })}
                onResize={(id, w, h) => void changeCard(id, { board_w: w, board_h: h })}
                onMenu={(e, id) => openNoteMenu(e, id, true)}
              />
            </div>
          </div>
        </div>
      </section>

      {errorMsg && (
        // Keyed on the message: each new one slides in again.
        <div key={errorMsg} className="error-pill" role="alert">
          <span>{errorMsg}</span>
          <button
            className="ui-icon-btn"
            type="button"
            aria-label={t('Dismiss', 'Fermer')}
            onClick={() => setErrorMsg('')}
          >
            &times;
          </button>
        </div>
      )}

      {menu && menuNote && (
        <ContextMenu
          key={`${menu.x},${menu.y},${menu.id}`}
          x={menu.x}
          y={menu.y}
          items={noteMenuItems(menuNote, menu.onBoard)}
          label={menuNote.title}
          onClose={closeMenu}
        />
      )}

      {showWelcome && <WelcomeModal onClose={closeWelcome} />}
    </main>
  );
}
