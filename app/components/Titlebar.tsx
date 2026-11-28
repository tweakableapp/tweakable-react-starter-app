//==============================================================================
// Titlebar.tsx - THIS APP's custom titlebar (template code, malleable).
//
// The app owns its whole window (electron/main.cjs, frameless), so this bar is
// ordinary app UI: restyle it, recolor it, move things - it is yours. It
// carries the drag region, the app name, the Assistant button, the Settings
// gear, and the window controls, wired to the app's own main process through
// the preload bridge (window.tweakable.win / .assistant / .review).
//
// ONE RULE: the ASSISTANT BUTTON MUST NEVER BE REMOVED. Reaching the assistant
// is how this app stays reshapeable; the button may be restyled or
// repositioned, but a build of this app without an assistant affordance is
// broken by contract. (The core's global shortcut remains a backstop
// regardless.)
//==============================================================================

import { useEffect, useState, type CSSProperties } from 'react';
import { useLang } from '../lang';
import { tw } from '../tweakable';
import AssistantMark from './AssistantMark';
import { toVersions, versionLine, type Versions } from './versionLine';
import {
  useAppVersionShown,
  useTweakableVersionsShown,
  useZoomControlVisible,
} from './appearancePrefs';
import './Titlebar.css';

const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.1;

export default function Titlebar() {
  const { t } = useLang();

  // macOS shows the real native traffic-light buttons (main.cjs titleBarStyle
  // 'hidden'): the titlebar hides its own minimize/maximize/close and insets
  // its content to clear them.
  const isMac = tw()?.platform === 'darwin';

  const [maximized, setMaximized] = useState(false);
  // The window edge (html.window-edge in app.css) while the window is not
  // maximized - not on macOS (its own frame draws one), and only once the real
  // state is known (no flash on a maximized start).
  const [maximizedKnown, setMaximizedKnown] = useState(false);
  const [appName, setAppName] = useState('');
  const [appIcon, setAppIcon] = useState('');
  // The icon's inner shape alone (assets/titlebar-glyph.png via the preload),
  // painted in the titlebar's text color. When present it replaces the full
  // icon before the name.
  const [appGlyph, setAppGlyph] = useState('');
  const [versions, setVersions] = useState<Versions>(toVersions(null));
  const [zoom, setZoom] = useState(1);
  const zoomControlVisible = useZoomControlVisible();
  const appVersionShown = useAppVersionShown();
  const tweakableVersionsShown = useTweakableVersionsShown();
  // The version line (versionLine.ts): the app's own version, then Tweakable's
  // (the core's) and the base app's (its full name is in Settings > About).
  const verStr = versionLine(
    versions,
    appVersionShown,
    tweakableVersionsShown,
    t('Base app', 'App de base'),
  );
  const [pendingReview, setPendingReview] = useState(0);
  const [agentBusy, setAgentBusy] = useState(false);
  // The licensing badge from the core: `trial:<days>` while this paid app is on
  // trial, '' when free or registered. Shown as a small pill; clicking it opens
  // the assistant on its License settings, where a serial is entered.
  const [license, setLicense] = useState('');
  const trialDays = license.startsWith('trial:') ? parseInt(license.slice(6), 10) || 0 : null;

  useEffect(() => {
    const t0 = tw();
    setAppName(t0?.appName || document.title || '');
    setAppIcon(t0?.appIcon || '');
    setAppGlyph(t0?.appGlyph || '');
    // A dev-runtime HMR apply changes the version without reloading the page,
    // and the official version may arrive after the page loaded; the main
    // process pushes the fresh values so the line stays current.
    t0?.onVersions?.((v: any) => setVersions(toVersions(v)));
    setVersions(toVersions(t0?.readVersions?.() ?? { app: t0?.appVersion, core: t0?.coreVersion }));
    // Licensing badge: initial value + live updates (a serial entered in the
    // assistant clears the pill).
    setLicense(t0?.license || '');
    t0?.onLicense?.((v: string) => setLicense(v || ''));

    if (t0?.win) {
      void t0.win.isMaximized().then((m: any) => {
        setMaximized(Boolean(m));
        setMaximizedKnown(true);
      });
      t0.win.onMaximized((m: any) => setMaximized(Boolean(m)));
      if (t0.win.getZoom) {
        void t0.win.getZoom().then((z: any) => setZoom(Number(z) || 1));
        t0.win.onZoom?.((z: any) => setZoom(Number(z) || 1));
      }
    }
    if (t0?.review) {
      void t0.review.getPending().then((n: any) => setPendingReview(Number(n) || 0));
      t0.review.onPending((n: any) => setPendingReview(Number(n) || 0));
      if (t0.review.getBusy) void t0.review.getBusy().then((b: any) => setAgentBusy(!!b));
      t0.review.onBusy?.((b: any) => setAgentBusy(!!b));
    }
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle(
      'window-edge',
      !isMac && maximizedKnown && !maximized,
    );
  }, [isMac, maximizedKnown, maximized]);

  const summonAssistant = () => tw()?.assistant?.summon();
  const openReview = () => {
    const r = tw()?.review;
    if (r?.open) void r.open();
    else summonAssistant();
  };
  // The trial pill: open the assistant AND its Settings > License section
  // directly (so registering a serial is one click away, not two). Falls back
  // to a plain summon when the bridge has no summonLicense.
  const openLicense = () => {
    const a = tw()?.assistant;
    if (a?.summonLicense) void a.summonLicense();
    else summonAssistant();
  };
  // AppSettings listens for this app-internal event.
  const openSettings = () => window.dispatchEvent(new CustomEvent('tweakable:open-settings'));

  return (
    <header className={isMac ? 'tb is-mac' : 'tb'} style={{ ['--tb-zoom']: zoom } as CSSProperties}>
      <div className="tb-left">
        {appGlyph ? (
          <span
            className="tb-app-glyph"
            style={{ ['--tb-glyph']: `url("${appGlyph}")` } as CSSProperties}
            aria-hidden="true"
          />
        ) : (
          appIcon && <img className="tb-app-icon" src={appIcon} alt="" />
        )}
        <span className="tb-name">{appName}</span>
        {verStr && <span className="tb-ver">{verStr}</span>}
        {/*
         * Trial badge: shown only while this paid app is on trial (the core
         * sends the tag). Clicking it opens the assistant on its Settings >
         * License section, where a serial is entered.
         */}
        {trialDays !== null && (
          <button
            className="tb-trial"
            type="button"
            title={t(
              'This is a paid app on trial. Click to open the assistant and enter your serial.',
              "Ceci est une application payante en essai. Cliquez pour ouvrir l'assistant et saisir votre numéro de série.",
            )}
            onClick={openLicense}
          >
            {trialDays > 0
              ? t(`Trial - ${trialDays}d`, `Essai - ${trialDays}j`)
              : t('Trial ended', 'Essai terminé')}
          </button>
        )}
      </div>
      <div className="tb-actions">
        {pendingReview > 0 && (
          <button
            className={`tb-pending${agentBusy ? ' is-busy' : ''}`}
            type="button"
            disabled={agentBusy}
            aria-label={t('Review pending changes', 'Examiner les changements en attente')}
            title={
              agentBusy
                ? t(
                    'The assistant is still working - you can review the changes once it finishes.',
                    "L'assistant travaille encore - vous pourrez examiner les changements une fois terminé.",
                  )
                : t(
                    'The app has changes that are not applied yet - click to review and approve them.',
                    "L'application a des changements non encore appliqués - cliquez pour les examiner et les approuver.",
                  )
            }
            onClick={openReview}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z" />
            </svg>
            <span>
              {t('Changes to review', 'Changements à examiner')}
              {pendingReview >= 1 ? ` (${pendingReview})` : ''}
            </span>
          </button>
        )}
        {/* The assistant: the heart of a Tweakable app. NEVER remove this button. The glyph is the
            Tweakable assistant mark (AssistantMark.tsx). */}
        <button
          className="tb-icon tb-assistant"
          type="button"
          aria-label={t('Assistant', 'Assistant')}
          title={t('Assistant', 'Assistant')}
          onClick={summonAssistant}
        >
          <AssistantMark />
        </button>
        <button
          className="tb-icon"
          type="button"
          aria-label={t('Settings', 'Paramètres')}
          title={t('App Settings', "Paramètres de l'application")}
          onClick={openSettings}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
        {zoomControlVisible && (
          <div className="tb-zoom">
            <button
              className="tb-zoom-btn"
              type="button"
              aria-label={t('Zoom out', 'Zoom arrière')}
              title={t('Zoom out', 'Zoom arrière')}
              disabled={zoom <= ZOOM_MIN + 0.001}
              onClick={() => void tw()?.win?.zoomBy(-ZOOM_STEP)}
            >
              &minus;
            </button>
            <button
              className="tb-zoom-pct"
              type="button"
              aria-label={t('Reset zoom', 'Réinitialiser le zoom')}
              title={t('Reset zoom to 100%', 'Réinitialiser le zoom à 100%')}
              onClick={() => void tw()?.win?.resetZoom()}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              className="tb-zoom-btn"
              type="button"
              aria-label={t('Zoom in', 'Zoom avant')}
              title={t('Zoom in', 'Zoom avant')}
              disabled={zoom >= ZOOM_MAX - 0.001}
              onClick={() => void tw()?.win?.zoomBy(ZOOM_STEP)}
            >
              +
            </button>
          </div>
        )}
        {/* Window controls: hidden on macOS, where the native traffic-light buttons (top-left)
            provide minimize/zoom/close instead. */}
        {!isMac && (
          <div className="tb-winctrls">
            <button
              className="tb-win"
              type="button"
              aria-label={t('Minimize', 'Réduire')}
              onClick={() => tw()?.win?.minimize()}
            >
              <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            <button
              className="tb-win"
              type="button"
              aria-label={maximized ? t('Restore', 'Restaurer') : t('Maximize', 'Agrandir')}
              onClick={() => tw()?.win?.toggleMaximize()}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect x="5" y="5" width="14" height="14" rx="1.5" />
              </svg>
            </button>
            <button
              className="tb-win tb-win-close"
              type="button"
              aria-label={t('Close', 'Fermer')}
              onClick={() => tw()?.win?.close()}
            >
              <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
