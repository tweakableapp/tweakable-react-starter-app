//==============================================================================
// NotesOverview.tsx - the "Notes overview" tab of the top pane: the notes at a
// glance (how many, how many this week, how many of each color - counted by the
// database, see getStats in app/database/notes/notesService.ts) and the most
// recently edited notes (click one to open it), as two compact cards side by
// side (they wrap on a narrow pane).
//==============================================================================

import { useEffect, useState } from 'react';
import { useLang } from '../lang';
import { NOTE_COLORS, noteColorVars, type Note, type NoteStats } from '../common/notes';
import { cssVars } from './cssVars';
import './NotesOverview.css';

const RECENT_COUNT = 4;

interface Props {
  stats: NoteStats;
  notes: Note[];
  onSelect: (id: number) => void;
}

export default function NotesOverview({ stats, notes, onSelect }: Props) {
  const { t, lang } = useLang();
  const recent = [...notes].sort((a, b) => b.updated_at - a.updated_at).slice(0, RECENT_COUNT);

  // "2 min ago" labels: re-evaluated every 30 s so they don't go stale while
  // the pane stays open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const ago = (ms: number) => {
    const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
    const s = Math.round((ms - now) / 1000);
    if (s > -45) return t('just now', "à l'instant");
    const m = Math.round(s / 60);
    if (m > -60) return rtf.format(m, 'minute');
    const h = Math.round(m / 60);
    if (h > -24) return rtf.format(h, 'hour');
    return rtf.format(Math.round(h / 24), 'day');
  };

  const colorName = (id: string) => {
    const c = NOTE_COLORS.find((x) => x.id === id);
    return c ? t(c.en, c.fr) : id;
  };

  return (
    <div className="notes-overview">
      <section
        className="no-glance"
        aria-label={t('Your notes at a glance', 'Vos notes en un coup d’œil')}
      >
        <h3 className="no-label">{t('Your notes', 'Vos notes')}</h3>
        <div className="no-headline">
          <span className="no-count">{stats.total}</span>
          <span className="no-count-label">
            {stats.total === 1 ? t('note', 'note') : t('notes', 'notes')}
          </span>
          {stats.lastWeek > 0 && (
            <span className="no-week">
              {t(`+${stats.lastWeek} this week`, `+${stats.lastWeek} cette semaine`)}
            </span>
          )}
        </div>

        {stats.perColor.length > 0 && (
          <ul className="no-chips">
            {stats.perColor.map((c) => (
              <li key={c.color} className="no-chip" style={cssVars(noteColorVars(c.color))}>
                <span className="no-dot" aria-hidden="true" />
                {colorName(c.color)}
                <strong>{c.count}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="no-glance no-recent-card">
        {recent.length > 0 ? (
          <>
            <h3 className="no-label">{t('Recently edited', 'Modifiées récemment')}</h3>
            <ul className="no-recent">
              {recent.map((note) => (
                <li key={note.id}>
                  <button className="no-recent-row" type="button" onClick={() => onSelect(note.id)}>
                    <span
                      className="no-dot"
                      style={cssVars(noteColorVars(note.color))}
                      aria-hidden="true"
                    />
                    <span className="no-recent-title">{note.title}</span>
                    <span className="no-recent-when">{ago(note.updated_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="no-empty">
            {t(
              'Add a note on the left to get started.',
              'Ajoutez une note à gauche pour commencer.',
            )}
          </p>
        )}
      </section>
    </div>
  );
}
