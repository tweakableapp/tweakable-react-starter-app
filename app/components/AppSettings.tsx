//==============================================================================
// AppSettings.tsx - the APP's OWN Settings modal.
//
// Opens when you click the gear in the app's titlebar. Everything here lives IN
// the app, so it is fully malleable: rename the title, add a domain-specific
// section, reorder things, drop a section.
//   - App-only settings read/write the app's own database over HTTP (Language,
//     /api/settings/lang).
//   - Native settings (About / Appearance theme + title-bar + tray) talk to the
//     app's OWN main process through the preload bridge (window.tweakable.info
//     / .theme / .win / .tray).
// The look mirrors the assistant's own Settings modal so the two feel like one
// product.
//==============================================================================

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useLang } from '../lang';
import { tw } from '../tweakable';
import AssistantMark from './AssistantMark';
import ShortcutsSettings from './ShortcutsSettings';
import { ASK_FOR_FILE_TYPE, openWithSteps } from './openWith';
import { TWEAKABLE_URL, openInBrowser } from './tweakableSite';
import './AppSettings.css';
import {
  APP_VERSION_SHOWN_EVENT,
  TWEAKABLE_VERSIONS_SHOWN_EVENT,
  ZOOM_CONTROL_EVENT,
} from './appearancePrefs';

const NAV_DEFAULT = 180;
const NAV_MIN = 120;
const NAV_MAX = 420;
const PANE_MIN = 320;

export default function AppSettings() {
  const { t, lang, setLang } = useLang();

  const [open, setOpen] = useState(false);
  const [section, setSection] = useState('general');
  const [info, setInfo] = useState<any>(null);
  const [theme, setThemeState] = useState('system');
  const [zoomControl, setZoomControl] = useState(true);
  const [appVersionShown, setAppVersionShown] = useState(true);
  const [tweakableVersionsShown, setTweakableVersionsShown] = useState(false);
  const [trayIcon, setTrayIcon] = useState(true);
  // Whether the app has global shortcuts (defined in electron/main.cjs): the
  // Shortcuts section only shows then.
  const [hasShortcuts, setHasShortcuts] = useState(false);
  // Live window zoom (webFrame). Fed to the modal as --set-zoom so the Mac
  // close dot holds a constant real size at any zoom, like the native window
  // buttons (see AppSettings.css).
  const [zoom, setZoom] = useState(1);
  // Width of the section list, driven by dragging the divider at its right edge
  // (or the arrow keys on it). Loaded from the app's saved layout
  // (/api/settings/layout) when the modal opens, saved there on drag end; null
  // = the default. The drag also keeps the content pane at least PANE_MIN wide.
  const [navW, setNavW] = useState<number | null>(null);
  const bodyEl = useRef<HTMLDivElement>(null);

  const SECTIONS = [
    { id: 'general', label: t('General', 'Général') },
    { id: 'appearance', label: t('Appearance', 'Apparence') },
    { id: 'shortcuts', label: t('Shortcuts', 'Raccourcis') },
    { id: 'open-with', label: t('Open with', 'Ouvrir avec') },
    { id: 'about', label: t('About', 'À propos') },
  ].filter((s) => s.id !== 'shortcuts' || hasShortcuts);
  const THEME_OPTIONS = [
    { id: 'system', label: t('System', 'Système') },
    { id: 'light', label: t('Light', 'Clair') },
    { id: 'dark', label: t('Dark', 'Sombre') },
  ];
  const dash = (v: any) => (v == null || v === '' ? '-' : v);

  // macOS puts window/close controls on the left, so on Mac the modal's close
  // control becomes a red traffic-light dot in the top-left (mirrors the native
  // window buttons + the Titlebar).
  const isMac = tw()?.platform === 'darwin';

  const clampNavW = (w: number) => {
    const body = bodyEl.current?.getBoundingClientRect().width ?? Infinity;
    const max = Math.max(NAV_MIN, Math.min(NAV_MAX, body - PANE_MIN));
    return Math.round(Math.max(NAV_MIN, Math.min(max, w)));
  };
  const saveNavW = (w: number) => {
    const next = clampNavW(w);
    setNavW(next);
    void fetch(`/api/settings/layout?lang=${lang}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ settingsNavW: next }),
    }).catch(() => {
      /* backend unreachable - the next change retries */
    });
  };
  const onResizeNav = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const handle = e.currentTarget;
    const nav = handle.previousElementSibling as HTMLElement;
    const startX = e.clientX;
    const startW = nav.getBoundingClientRect().width;
    let last = startW;
    handle.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      last = clampNavW(startW + (ev.clientX - startX));
      setNavW(last);
    };
    const up = () => {
      handle.releasePointerCapture(e.pointerId);
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      saveNavW(last);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  };
  const onNavKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0;
    if (!step) return;
    e.preventDefault();
    saveNavW((navW ?? NAV_DEFAULT) + step);
  };
  const loadNavW = async () => {
    try {
      const layout = await (await fetch(`/api/settings/layout?lang=${lang}`)).json();
      if (Number.isFinite(layout?.settingsNavW)) setNavW(clampNavW(layout.settingsNavW));
    } catch {
      /* backend unreachable - keep the default width */
    }
  };

  const openModal = async () => {
    setOpen(true);
    void loadNavW();
    const t0 = tw();
    if (t0) {
      setInfo((await t0.info?.()) ?? null);
      setThemeState((await t0.theme?.get?.()) ?? 'system');
      setZoomControl((await t0.win?.getZoomControl?.()) ?? true);
      setAppVersionShown((await t0.win?.getAppVersionShown?.()) ?? true);
      setTweakableVersionsShown((await t0.win?.getTweakableVersionsShown?.()) ?? false);
      setTrayIcon((await t0.tray?.get?.()) ?? true);
      setHasShortcuts(((await t0.shortcuts?.get?.())?.shortcuts?.length ?? 0) > 0);
    }
  };
  const closeModal = () => setOpen(false);

  // Settings > Open with: the file types the app declares (its manifest,
  // through the main process) and the OS's own wording for opening any file
  // with it / making it the default (openWith.ts).
  const fileTypes: string[] = Array.isArray(info?.fileExtensions) ? info.fileExtensions : [];
  const openWithHow = openWithSteps(tw()?.platform);

  // Pre-fill a request in the Assistant (the user finishes it and presses Send)
  // and get out of its way.
  const askForFileType = () => {
    closeModal();
    void tw()?.assistant?.summon(t(ASK_FOR_FILE_TYPE.en, ASK_FOR_FILE_TYPE.fr));
  };

  const setTheme = async (next: string) => {
    setThemeState(next);
    await tw()?.theme?.set(next);
  };
  const onSetZoomControl = async (next: boolean) => {
    setZoomControl(next);
    await tw()?.win?.setZoomControl?.(next);
    // Every zoom cluster (the titlebar's, the board's - appearancePrefs.ts)
    // listens for this to show/hide live.
    window.dispatchEvent(new CustomEvent(ZOOM_CONTROL_EVENT, { detail: next }));
  };
  const onSetAppVersionShown = async (next: boolean) => {
    setAppVersionShown(next);
    await tw()?.win?.setAppVersionShown?.(next);
    // The titlebar (appearancePrefs.ts) listens for this to show/hide the app's
    // version live.
    window.dispatchEvent(new CustomEvent(APP_VERSION_SHOWN_EVENT, { detail: next }));
  };
  const onSetTweakableVersionsShown = async (next: boolean) => {
    setTweakableVersionsShown(next);
    await tw()?.win?.setTweakableVersionsShown?.(next);
    // The titlebar (appearancePrefs.ts) listens for this to show/hide the
    // Tweakable versions live.
    window.dispatchEvent(new CustomEvent(TWEAKABLE_VERSIONS_SHOWN_EVENT, { detail: next }));
  };
  const onSetTrayIcon = async (next: boolean) => {
    setTrayIcon(next);
    await tw()?.tray?.set?.(next);
  };
  const onSetLang = async (next: string) => {
    // Update the shared context live, then persist in the app's own database.
    setLang(next);
    await fetch('/api/settings/lang', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lang: next }),
    }).catch(() => {
      /*
       * backend unreachable - the DB keeps its previous value; UI already
       * switched
       */
    });
  };

  // The open listener below is registered once; it calls the LATEST openModal
  // (which reads the current language) through this ref.
  const openModalRef = useRef(openModal);
  useEffect(() => {
    openModalRef.current = openModal;
  });

  useEffect(() => {
    const onOpen = () => void openModalRef.current();
    window.addEventListener('tweakable:open-settings', onOpen);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    // Track the live window zoom (initial + Ctrl/Cmd+wheel) so the Mac close
    // dot stays a constant real size, mirroring Titlebar.tsx.
    const w = tw()?.win;
    if (w?.getZoom) {
      void w.getZoom().then((z: any) => setZoom(Number(z) || 1));
      w.onZoom?.((z: any) => setZoom(Number(z) || 1));
    }
    return () => {
      window.removeEventListener('tweakable:open-settings', onOpen);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!open) return null;

  return (
    <div
      className="a-set-scrim"
      style={{ ['--set-zoom']: zoom } as CSSProperties}
      onClick={closeModal}
    >
      <div
        className="a-settings"
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-label={t('Settings', 'Paramètres')}
        onClick={(e) => e.stopPropagation()}
      >
        <header className={isMac ? 'a-set-top is-mac' : 'a-set-top'}>
          <h2 className="a-set-title">{t('Settings', 'Paramètres')}</h2>
          <button
            className="a-set-x"
            type="button"
            aria-label={t('Close settings', 'Fermer les paramètres')}
            onClick={closeModal}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </header>

        <div className="a-set-body" ref={bodyEl}>
          <nav
            className="a-set-nav"
            style={navW != null ? { flexBasis: `${navW}px` } : undefined}
            aria-label={t('Settings sections', 'Sections des paramètres')}
          >
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                className={`a-set-nav-item${section === s.id ? ' active' : ''}`}
                type="button"
                aria-current={section === s.id ? 'true' : undefined}
                onClick={() => setSection(s.id)}
              >
                {s.label}
              </button>
            ))}
          </nav>
          {/* Drag to resize the section list (double-click resets it; arrow keys when focused). The
              width is remembered in the app's database, with the rest of its layout. */}
          <div
            className="a-set-nav-resize"
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-valuemin={NAV_MIN}
            aria-valuemax={NAV_MAX}
            aria-valuenow={navW ?? NAV_DEFAULT}
            aria-label={t(
              'Resize the section list (double-click to reset)',
              'Redimensionner la liste des sections (double-clic pour réinitialiser)',
            )}
            onPointerDown={onResizeNav}
            onDoubleClick={() => saveNavW(NAV_DEFAULT)}
            onKeyDown={onNavKey}
          />

          <div className="a-set-pane">
            <div className="a-set-col">
              <h1 className="a-set-page-title">{SECTIONS.find((s) => s.id === section)?.label}</h1>
              <p className="a-set-note">
                {t(
                  "These are this app's own settings - edit them by asking the Assistant. The Assistant has its own settings, separate from these: click the gear in the Assistant's window. That is where a lot of the magic happens - the AI, how changes are applied, the history of every change, and more.",
                  "Ce sont les réglages de cette application - modifiez-les en le demandant à l'Assistant. L'Assistant a ses propres réglages, distincts de ceux-ci : cliquez sur l'engrenage de la fenêtre de l'Assistant. C'est là que se passe une bonne partie de la magie : l'IA, la façon dont les changements sont appliqués, l'historique de chaque changement, et plus encore.",
                )}
              </p>

              {section === 'about' && (
                <>
                  <div className="a-field">
                    <dl className="a-info">
                      <div>
                        <dt>{t('Name', 'Nom')}</dt>
                        <dd>{dash(info?.name)}</dd>
                      </div>
                      <div>
                        <dt>{t('Version', 'Version')}</dt>
                        <dd>{dash(info?.version)}</dd>
                      </div>
                      {info?.officialVersion && (
                        <div>
                          <dt>{t('Base app', 'App de base')}</dt>
                          <dd>
                            {info.officialName
                              ? `${info.officialName}, version ${info.officialVersion}`
                              : `Version ${info.officialVersion}`}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt>{t('Made with', 'Créée avec')}</dt>
                        <dd>
                          <a
                            className="a-link"
                            href={TWEAKABLE_URL}
                            onClick={(e) => openInBrowser(e, TWEAKABLE_URL)}
                          >
                            tweakable.app
                          </a>
                        </dd>
                      </div>
                      <div>
                        <dt>{t('Target kit', 'Kit cible')}</dt>
                        <dd>{dash(info?.targetKitSlug)}</dd>
                      </div>
                      <div>
                        <dt>{t('Compatible core major', 'Version majeure de core compatible')}</dt>
                        <dd>{dash(info?.targetKitMajor)}</dd>
                      </div>
                      <div>
                        <dt>{t('Tweakable version', 'Version de Tweakable')}</dt>
                        <dd>{dash(info?.coreVersion)}</dd>
                      </div>
                      <div>
                        <dt>{t('Electron', 'Electron')}</dt>
                        <dd>{dash(info?.electron)}</dd>
                      </div>
                      <div>
                        <dt>{t('Node', 'Node')}</dt>
                        <dd>{dash(info?.node)}</dd>
                      </div>
                      <div>
                        <dt>{t('App folder', "Dossier de l'application")}</dt>
                        <dd className="a-mono">{dash(info?.appDir)}</dd>
                      </div>
                      {info?.dataDir && info.dataDir !== info.appDir && (
                        <div>
                          <dt>{t('Data folder', 'Dossier des données')}</dt>
                          <dd className="a-mono">{info.dataDir}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </>
              )}

              {section === 'appearance' && (
                <>
                  <h2>{t('Theme', 'Thème')}</h2>
                  <p className="a-help">
                    {t(
                      'Choose how the app looks. System follows your OS setting.',
                      "Choisissez l'apparence de l'application. Système suit le réglage de votre OS.",
                    )}
                  </p>
                  <div className="a-field">
                    {THEME_OPTIONS.map((opt) => (
                      <label className="a-radio" key={opt.id}>
                        <input
                          type="radio"
                          name="theme"
                          checked={theme === opt.id}
                          onChange={() => setTheme(opt.id)}
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>

                  <h2>{t('Title bar', 'Barre de titre')}</h2>
                  <div className="a-field">
                    <div className="a-toggle-row">
                      <div className="a-toggle-text">
                        <span className="a-toggle-label">
                          {t('Show app version', "Afficher la version de l'application")}
                        </span>
                        <span className="a-help">
                          {t(
                            "Show this app's version next to its name in the title bar. It goes up each time you apply changes.",
                            'Afficher la version de cette application à côté de son nom dans la barre de titre. Elle augmente chaque fois que vous appliquez des changements.',
                          )}
                        </span>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={appVersionShown}
                          onChange={(e) => onSetAppVersionShown(e.target.checked)}
                        />
                        <span className="switch-track" />
                      </label>
                    </div>
                  </div>
                  <div className="a-field">
                    <div className="a-toggle-row">
                      <div className="a-toggle-text">
                        <span className="a-toggle-label">
                          {t('Show Tweakable versions', 'Afficher les versions Tweakable')}
                        </span>
                        <span className="a-help">
                          {t(
                            'Also show the Tweakable version and the version of the base app this app comes from (its full name is in About).',
                            "Afficher aussi la version de Tweakable et celle de l'app de base dont vient cette application (son nom complet est dans À propos).",
                          )}
                        </span>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={tweakableVersionsShown}
                          onChange={(e) => onSetTweakableVersionsShown(e.target.checked)}
                        />
                        <span className="switch-track" />
                      </label>
                    </div>
                  </div>

                  <h2>{t('Zoom', 'Zoom')}</h2>
                  <div className="a-field">
                    <div className="a-toggle-row">
                      <div className="a-toggle-text">
                        <span className="a-toggle-label">
                          {t('Show zoom control', 'Afficher le contrôle de zoom')}
                        </span>
                        <span className="a-help">
                          {t(
                            'Show the zoom buttons (- / % / +) in the title bar and on the board. When hidden, you can still zoom with Ctrl/Cmd + mouse wheel.',
                            'Afficher les boutons de zoom (- / % / +) dans la barre de titre et sur le tableau. Une fois masqués, vous pouvez toujours zoomer avec Ctrl/Cmd + molette.',
                          )}
                        </span>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={zoomControl}
                          onChange={(e) => onSetZoomControl(e.target.checked)}
                        />
                        <span className="switch-track" />
                      </label>
                    </div>
                  </div>

                  {/*
                   * macOS shows the tray icon in the menu bar: name it the way
                   * the user sees it.
                   */}
                  <h2>
                    {isMac
                      ? t('Menu bar', 'Barre des menus')
                      : t('System tray', 'Zone de notification')}
                  </h2>
                  <div className="a-field">
                    <div className="a-toggle-row">
                      <div className="a-toggle-text">
                        <span className="a-toggle-label">
                          {isMac
                            ? t('Show menu bar icon', "Afficher l'icône dans la barre des menus")
                            : t('Show tray icon', "Afficher l'icône dans la zone de notification")}
                        </span>
                        <span className="a-help">
                          {isMac
                            ? t(
                                'Show the app icon in the menu bar, with a menu to show the app, open the assistant, or quit. Turn it off to hide the icon.',
                                "Afficher l'icône de l'application dans la barre des menus, avec un menu pour afficher l'application, ouvrir l'assistant ou quitter. Désactivez pour masquer l'icône.",
                              )
                            : t(
                                'Show the app icon in the system tray, with a menu to show the app, open the assistant, or quit. Turn it off to hide the icon.',
                                "Afficher l'icône de l'application dans la zone de notification système, avec un menu pour afficher l'application, ouvrir l'assistant ou quitter. Désactivez pour masquer l'icône.",
                              )}
                        </span>
                      </div>
                      <label className="switch">
                        <input
                          type="checkbox"
                          checked={trayIcon}
                          onChange={(e) => onSetTrayIcon(e.target.checked)}
                        />
                        <span className="switch-track" />
                      </label>
                    </div>
                  </div>
                </>
              )}

              {section === 'general' && (
                <>
                  <h2>{t('Interface language', "Langue de l'interface")}</h2>
                  <p className="a-help">
                    {t(
                      "This app's language. Separate from the assistant panel's language.",
                      "La langue de cette application. Distincte de la langue du panneau de l'assistant.",
                    )}
                  </p>
                  <div className="a-field">
                    <label className="a-radio">
                      <input
                        type="radio"
                        name="lang"
                        checked={lang === 'en'}
                        onChange={() => onSetLang('en')}
                      />
                      <span>English</span>
                    </label>
                    <label className="a-radio">
                      <input
                        type="radio"
                        name="lang"
                        checked={lang === 'fr'}
                        onChange={() => onSetLang('fr')}
                      />
                      <span>Français</span>
                    </label>
                  </div>
                </>
              )}

              {section === 'shortcuts' && (
                <>
                  <h2>{t('Global shortcuts', 'Raccourcis globaux')}</h2>
                  <p className="a-help">
                    {t(
                      'Keys that work from anywhere, even while another app is in front. Click a key to change it, then press the new combination: Escape cancels, Backspace removes it.',
                      'Des touches qui fonctionnent de partout, même quand une autre application est au premier plan. Cliquez sur une touche pour la changer, puis tapez la nouvelle combinaison : Échap annule, Retour arrière la retire.',
                    )}
                  </p>
                  <div className="a-field">
                    <ShortcutsSettings />
                  </div>
                </>
              )}

              {section === 'open-with' && (
                <>
                  <h2>{t('Suggested for these files', 'Proposée pour ces fichiers')}</h2>
                  <p className="a-help">
                    {t(
                      'Your file manager lists this app right in the “Open with” menu of these files.',
                      'Votre gestionnaire de fichiers propose cette application directement dans le menu « Ouvrir avec » de ces fichiers.',
                    )}
                  </p>
                  <div className="a-field">
                    {fileTypes.length ? (
                      <ul className="a-chips">
                        {fileTypes.map((ext) => (
                          <li key={ext} className="a-chip">
                            .{ext}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="a-empty">
                        {t('No file types yet.', 'Aucun type de fichier pour l’instant.')}
                      </p>
                    )}
                    <p className="a-help">
                      {t(
                        'Any other file still opens with it:',
                        'Tout autre fichier s’ouvre quand même avec elle :',
                      )}{' '}
                      {t(openWithHow.other.en, openWithHow.other.fr)}
                    </p>
                  </div>
                  <div className="a-field">
                    <div>
                      <button className="ui-btn assistant" type="button" onClick={askForFileType}>
                        <span className="a-btn-mark" aria-hidden="true">
                          <AssistantMark />
                        </span>
                        {t(
                          'Ask the Assistant for a new file type',
                          'Demander un nouveau type de fichier à l’Assistant',
                        )}
                      </button>
                    </div>
                    <p className="a-help">
                      {t(
                        'A new file type is added once you apply the change.',
                        'Un nouveau type de fichier est ajouté une fois la modification appliquée.',
                      )}
                    </p>
                  </div>
                  <h2>{t('Make it the default', 'En faire l’application par défaut')}</h2>
                  <p className="a-help">
                    {t(
                      'Only you can do this, in your file manager:',
                      'Vous seul pouvez le faire, dans votre gestionnaire de fichiers :',
                    )}
                  </p>
                  <div className="a-field">
                    <p className="a-steps">
                      {t(openWithHow.makeDefault.en, openWithHow.makeDefault.fr)}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
