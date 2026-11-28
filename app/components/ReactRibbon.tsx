//==============================================================================
// ReactRibbon.tsx - the "React version" corner ribbon (bottom right of the
// window content), so this starter is told apart at a glance from the Kit's own
// starter app, the same notes app written in Svelte. It is purely visual:
// clicks go through it to whatever is under it. To remove it, delete
// <ReactRibbon /> from root.tsx, then this file and ReactRibbon.css.
//==============================================================================

import { useLang } from '../lang';
import './ReactRibbon.css';

export default function ReactRibbon() {
  const { t } = useLang();
  return (
    <div className="react-ribbon-corner">
      <div className="react-ribbon">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.6">
            <ellipse cx="12" cy="12" rx="10" ry="4" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
            <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
          </g>
          <circle cx="12" cy="12" r="1.9" fill="currentColor" />
        </svg>
        <span>{t('React version', 'Version React')}</span>
      </div>
    </div>
  );
}
