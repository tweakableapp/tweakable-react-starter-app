//==============================================================================
// NoteEditor.tsx - the top pane while a note is selected: edit its title, text
// and color, on a "paper" in the note's own color (like its card on the board),
// with Close + Delete below.
//
// Changes save on their own: typing waits for a short pause, then calls onSave
// with what changed (a color click saves at once). HomePage keys this component
// on the note id, so picking another note mounts a fresh editor; a save still
// waiting is flushed when it unmounts.
//==============================================================================

import { useEffect, useRef, useState } from 'react';
import { useLang } from '../lang';
import { NOTE_COLORS, noteColorVars, type Note, type NoteInput } from '../common/notes';
import { cssVars } from './cssVars';
import './NoteEditor.css';

interface Props {
  note: Note;
  /**
   * Persist these fields; rejects with a (localized) Error when the backend
   * refuses them.
   */
  onSave: (patch: NoteInput) => Promise<void>;
  onRemove: () => void;
  /**
   * Close the editor (back to the tab shown before); a save still waiting is
   * flushed.
   */
  onClose: () => void;
}

type Status = 'idle' | 'pending' | 'saving' | 'saved' | 'error';
const SAVE_DELAY_MS = 600;

export default function NoteEditor({ note, onSave, onRemove, onClose }: Props) {
  const { t, lang } = useLang();
  // The fields being edited, seeded once from the note (this editor is
  // re-created per note).
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const titleMissing = title.trim() === '';

  // The latest values for the debounced save + the unmount flush (which outlive
  // this render).
  const latest = useRef({ title, body, status, onSave });
  latest.current = { title, body, status, onSave };
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const save = async (patch: NoteInput) => {
    setStatus('saving');
    latest.current.status = 'saving';
    try {
      await latest.current.onSave(patch);
      setStatus('saved');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : String(e));
      setStatus('error');
    }
  };

  const flush = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const { title: tt, body: bb, status: st } = latest.current;
    // A note always needs a title: while it is empty, keep the last saved one.
    if (st === 'pending' && tt.trim() !== '') void save({ title: tt, body: bb });
  };

  const onInput = () => {
    setStatus('pending');
    latest.current.status = 'pending';
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY_MS);
  };

  // A color click saves at once, taking any text still waiting along with it.
  const pickColor = (color: string) => {
    clearTimeout(timer.current);
    timer.current = undefined;
    void save(titleMissing ? { color } : { title, body, color });
  };

  // Flush a waiting save when the editor goes away (another note picked, or
  // closed).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => flush, []);

  const created = new Date(note.created_at).toLocaleString(lang, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const statusText = titleMissing
    ? t('A title is required.', 'Un titre est requis.')
    : status === 'pending' || status === 'saving'
      ? t('Saving…', 'Enregistrement…')
      : status === 'saved'
        ? t('Saved', 'Enregistré')
        : status === 'error'
          ? errorMsg
          : '';

  return (
    <div className="note-editor" style={cssVars(noteColorVars(note.color))}>
      <div className="ne-paper">
        <input
          className={`ne-title${titleMissing ? ' invalid' : ''}`}
          aria-label={t('Title', 'Titre')}
          placeholder={t('Title', 'Titre')}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            onInput();
          }}
        />
        <textarea
          className="ne-body"
          aria-label={t('Text', 'Texte')}
          placeholder={t('Write something…', 'Écrivez quelque chose…')}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            onInput();
          }}
        />
      </div>

      <div className="ne-bar">
        <div className="ne-colors" role="radiogroup" aria-label={t('Color', 'Couleur')}>
          {NOTE_COLORS.map((c) => (
            <button
              key={c.id}
              className="ne-swatch"
              type="button"
              role="radio"
              aria-checked={note.color === c.id}
              aria-label={t(c.en, c.fr)}
              title={t(c.en, c.fr)}
              style={cssVars(noteColorVars(c.id))}
              onClick={() => pickColor(c.id)}
            />
          ))}
        </div>
        <span className="ne-meta">
          {t('Created', 'Créée le')} {created}
          <span
            className={`ne-status${status === 'error' || titleMissing ? ' err' : ''}${statusText ? ' shown' : ''}`}
            aria-live="polite"
          >
            {statusText}
          </span>
        </span>
        <div className="ne-actions">
          <button className="ui-btn danger" type="button" onClick={onRemove}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
            </svg>
            {t('Delete', 'Supprimer')}
          </button>
          <button
            className="ui-btn"
            type="button"
            aria-label={t('Close the note', 'Fermer la note')}
            onClick={onClose}
          >
            {t('Close', 'Fermer')}
          </button>
        </div>
      </div>
    </div>
  );
}
