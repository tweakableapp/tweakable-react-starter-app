//==============================================================================
// ShortcutsSettings.tsx - the list of the app's GLOBAL shortcuts in Settings >
// Shortcuts: each one's key (click to change), "Default", and what became of
// it. The shortcuts themselves are defined in the main process
// (electron/global-shortcuts.cjs, globalShortcuts.define in main.cjs); this
// only shows and edits them, through window.tweakable.shortcuts.
//
// AppSettings.tsx shows the section when the app has a shortcut, and puts this
// inside its own card (so the heading and the card follow its styles).
//
// On Linux in a Wayland session the DESKTOP can hold the keys (see
// global-shortcuts.cjs): `system` is set in what it reports then. The desktop
// asks the user in a dialog of its own, so it is only asked from here: the
// "Confirm with the system" button, or a changed key once it holds keys for
// the app. When the desktop cannot hold them (`waylandFallback`), a note says
// the keys may not work while another program is in front.
//==============================================================================

import { useEffect, useRef, useState } from 'react';
import { accelFor, formatAccel, needsModifier } from '../common/shortcutKeys';
import { useLang } from '../lang';
import { tw } from '../tweakable';
import './ShortcutsSettings.css';

/**
 * The app's own main-process bridge (absent in a plain browser).
 */
const bridge = () => tw()?.shortcuts;

export default function ShortcutsSettings() {
  const { t } = useLang();

  // { shortcuts: [{ id, label, key, defaultKey, status, systemKey }], system,
  // waylandFallback } - see electron/global-shortcuts.cjs. null until it is
  // read.
  const [shortcuts, setShortcuts] = useState<any>(null);
  // The id of the shortcut whose new key is being typed, or null. The ref holds
  // the same value for the key listener and the unmount, which are registered
  // once.
  const [capturing, setCapturingState] = useState<string | null>(null);
  const capturingRef = useRef<string | null>(null);
  const [error, setError] = useState('');

  const setCapturing = (id: string | null) => {
    capturingRef.current = id;
    setCapturingState(id);
  };

  // How an accelerator reads on screen ('Ctrl+Alt+Num 0'); "None" when there is
  // no key.
  const showAccel = (accel: string) => formatAccel(accel) || t('None', 'Aucun');

  // The key shown for a shortcut: the one the desktop really uses when it holds
  // it and names it (the user may have changed it there), else ours.
  const showKey = (s: any) => (s.key && s.systemKey) || showAccel(s.key);

  const startCapture = async (id: string) => {
    setError('');
    setCapturing(id);
    // Release the keys meanwhile, or the combination being typed would never
    // reach us.
    const next = await bridge()?.suspend?.(true);
    if (next) setShortcuts(next);
  };

  const endCapture = async (id?: string, accel?: string) => {
    setCapturing(null);
    setError(''); // a refused key's message goes with the capture

    // The key button keeps no focus, so the keyup of a typed Space/Enter cannot
    // click it again.
    (document.activeElement as HTMLElement | null)?.blur?.();
    const b = bridge();
    if (!b) return;
    setShortcuts(id != null ? await b.set(id, accel) : await b.suspend(false));
  };

  const confirmWithSystem = async () => {
    const next = await bridge()?.confirm?.();
    if (next) setShortcuts(next);
  };

  // While capturing, every key press is the new combination (caught before the
  // Settings dialog's own Escape).
  const onCaptureKey = (e: KeyboardEvent) => {
    const id = capturingRef.current;
    if (!id) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const plain = !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey;
    if (plain && e.key === 'Escape') return void endCapture();
    if (plain && (e.key === 'Backspace' || e.key === 'Delete')) {
      return void endCapture(id, '');
    }
    const accel = accelFor(e);
    if (!accel) return; // only modifiers so far

    // A plain key would be taken from every app: ask for a modifier, except
    // F-keys and media keys.
    if (needsModifier(accel)) {
      setError(
        t(
          'Add Ctrl, Alt, Shift or Meta to the key (Escape cancels).',
          'Ajoutez Ctrl, Alt, Maj ou Méta à la touche (Échap annule).',
        ),
      );
      return;
    }
    const other = shortcuts?.shortcuts?.find((s: any) => s.id !== id && s.key === accel);
    if (other) {
      setError(
        t(
          `${showAccel(accel)} is already used by "${other.label}".`,
          `${showAccel(accel)} est déjà utilisé par « ${other.label} ».`,
        ),
      );
      return;
    }
    void endCapture(id, accel);
  };

  // The key listener below is registered once; it calls the LATEST onCaptureKey
  // (which reads the current shortcuts and language) through this ref.
  const onCaptureKeyRef = useRef(onCaptureKey);
  useEffect(() => {
    onCaptureKeyRef.current = onCaptureKey;
  });

  useEffect(() => {
    const b = bridge();
    void b?.get?.().then((s: any) => setShortcuts(s));
    // The desktop's answer about the keys comes later (it may ask the user).
    const off = b?.onChange?.((s: any) => setShortcuts(s));
    const onKey = (e: KeyboardEvent) => onCaptureKeyRef.current(e);
    window.addEventListener('keydown', onKey, true);
    return () => {
      off?.();
      window.removeEventListener('keydown', onKey, true);
      // Settings closed in the middle of a capture: take the keys back.
      if (capturingRef.current) void b?.suspend?.(false);
    };
  }, []);

  if (!shortcuts) return null;

  return (
    <div className="shortcuts-settings">
      {shortcuts.shortcuts.map((s: any) => {
        const status = capturing == null ? s.status : '';
        return (
          <div className="sc-row" key={s.id}>
            <span className="sc-name">{s.label}</span>
            <button
              className={capturing === s.id ? 'sc-key capturing' : 'sc-key'}
              type="button"
              onClick={() => void (capturing === s.id ? endCapture() : startCapture(s.id))}
            >
              {capturing === s.id ? t('Press the keys…', 'Tapez les touches…') : showKey(s)}
            </button>
            <button
              className="sc-btn"
              type="button"
              disabled={capturing != null || s.key === s.defaultKey}
              onClick={() => void endCapture(s.id, s.defaultKey)}
            >
              {t('Default', 'Par défaut')}
            </button>
            {status === 'taken' && (
              <span className="sc-note bad">
                {t(
                  'Not available: another app or the system already uses this combination.',
                  'Indisponible : une autre application ou le système utilise déjà cette combinaison.',
                )}
              </span>
            )}
            {status === 'pending' && (
              <span className="sc-note">
                {t(
                  'Waiting for the system to confirm this key…',
                  'En attente de la confirmation de cette touche par le système…',
                )}
              </span>
            )}
            {status === 'unset' && (
              <span className="sc-note bad">
                {t(
                  "No key is set for it in the system's keyboard settings.",
                  'Aucune touche ne lui est attribuée dans les réglages de clavier du système.',
                )}
              </span>
            )}
            {status === 'shared' && (
              <span className="sc-note">
                {t('Not confirmed by the system.', 'Non confirmée par le système.')}
              </span>
            )}
          </div>
        );
      })}
      {error && <p className="sc-note bad">{error}</p>}
      {shortcuts.system && (
        <>
          <p className="sc-note">
            {shortcuts.system.toConfirm > 0
              ? t(
                  'On this desktop the system can hold these keys, so that nothing else reacts to them. Until it has confirmed a key, that key may also act in the app in front, or not come through at all. The system will show its own window to confirm them.',
                  "Sur ce bureau, le système peut détenir ces touches, pour que rien d'autre n'y réagisse. Tant qu'il n'a pas confirmé une touche, celle-ci peut aussi agir dans l'application au premier plan, ou ne pas passer du tout. Le système affichera sa propre fenêtre pour les confirmer.",
                )
              : t(
                  'On this desktop the system holds these keys: it asks you to confirm a new one, and they can also be changed in its own keyboard settings.',
                  "Sur ce bureau, c'est le système qui détient ces touches : il vous demande de confirmer une nouvelle touche, et elles peuvent aussi être changées dans ses propres réglages de clavier.",
                )}
          </p>
          <div className="sc-actions">
            {shortcuts.system.toConfirm > 0 && (
              <button
                className="sc-btn"
                type="button"
                disabled={capturing != null}
                onClick={() => void confirmWithSystem()}
              >
                {t('Confirm with the system', 'Confirmer avec le système')}
              </button>
            )}
            {shortcuts.system.canConfigure && (
              <button className="sc-btn" type="button" onClick={() => void bridge()?.configure?.()}>
                {t(
                  "Open the system's keyboard settings",
                  'Ouvrir les réglages de clavier du système',
                )}
              </button>
            )}
          </div>
        </>
      )}
      {shortcuts.waylandFallback && (
        <p className="sc-note">
          {t(
            'On this desktop, these keys may not work while another program is in front.',
            "Sur ce bureau, ces touches peuvent ne pas fonctionner lorsqu'un autre programme est au premier plan.",
          )}
        </p>
      )}
    </div>
  );
}
