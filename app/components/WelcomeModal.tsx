//==============================================================================
// WelcomeModal.tsx - shown once, on the app's first launch: what this app is
// and what to do next (mainly: open the Assistant), with links to the Quick
// Start + documentation on tweakable.app. HomePage shows it while the
// `welcomeSeen` setting is unset and calls onClose when it is dismissed (which
// saves the setting). Reword it freely as the app grows into something
// specific.
//==============================================================================

import { useEffect, useRef } from 'react';
import { useLang } from '../lang';
import { tw } from '../tweakable';
import AssistantMark from './AssistantMark';
import { DOCS_PATH, QUICK_START_PATH, openInBrowser, tweakableSiteUrl } from './tweakableSite';
import './WelcomeModal.css';

export default function WelcomeModal({ onClose }: { onClose: () => void }) {
  const { lang, t } = useLang();
  const quickStartUrl = tweakableSiteUrl(QUICK_START_PATH, lang);
  const docsUrl = tweakableSiteUrl(DOCS_PATH, lang);
  const primary = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const openAssistant = () => {
    void tw()?.assistant?.summon();
    onClose();
  };

  return (
    <div className="welcome-scrim">
      <div
        className="wm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        tabIndex={-1}
      >
        <h2 id="welcome-title">
          {t('Welcome to your new app', 'Bienvenue dans votre nouvelle application')}
        </h2>
        <p className="wm-lead">
          {t(
            'This app is a starting point, and it is yours to reshape. No settings to hunt for: just say what you want.',
            "Cette application est un point de départ, et c'est à vous de la façonner. Pas de réglages à chercher : dites simplement ce que vous voulez.",
          )}
        </p>

        <ol className="wm-steps">
          <li>
            <span className="wm-mark" aria-hidden="true">
              <AssistantMark />
            </span>
            <span>
              {t(
                'Click the Assistant button at the top of the window.',
                'Cliquez sur le bouton Assistant en haut de la fenêtre.',
              )}
            </span>
          </li>
          <li>
            <span className="wm-num" aria-hidden="true">
              2
            </span>
            <span>
              {t(
                'Connect an AI: the first time, the Assistant asks you to pick an AI provider and add its key, or to sign in with your subscription.',
                "Connectez une IA : la première fois, l'Assistant vous demande de choisir un fournisseur d'IA et d'ajouter sa clé, ou de vous connecter avec votre abonnement.",
              )}
            </span>
          </li>
          <li>
            <span className="wm-num" aria-hidden="true">
              3
            </span>
            <span>
              {t(
                'Describe to the Assistant the change you want in your own words: a new feature, a new look, or a whole new purpose.',
                "Décrivez à l'Assistant le changement que vous voulez, dans vos mots : une nouvelle fonction, une nouvelle apparence, ou un tout autre usage.",
              )}
            </span>
          </li>
          <li>
            <span className="wm-num" aria-hidden="true">
              4
            </span>
            <span>
              {t(
                'Every change is kept in the history, so you can always go back to an earlier version.',
                "Chaque changement est conservé dans l'historique : vous pouvez toujours revenir à une version précédente.",
              )}
            </span>
          </li>
        </ol>

        <p className="wm-more">
          {t('Need a hand? Read the', "Besoin d'aide ? Lisez le")}{' '}
          <a
            className="ui-link"
            href={quickStartUrl}
            onClick={(e) => openInBrowser(e, quickStartUrl)}
          >
            {t('Quick Start', 'Démarrage rapide')}
          </a>{' '}
          {t('or the', 'ou la')}{' '}
          <a className="ui-link" href={docsUrl} onClick={(e) => openInBrowser(e, docsUrl)}>
            {t('documentation', 'documentation')}
          </a>{' '}
          {t('on tweakable.app.', 'sur tweakable.app.')}
        </p>

        <div className="wm-actions">
          <button className="ui-btn" type="button" onClick={onClose}>
            {t('Explore first', "Explorer d'abord")}
          </button>
          <button className="ui-btn assistant" type="button" ref={primary} onClick={openAssistant}>
            <span className="wm-btn-mark" aria-hidden="true">
              <AssistantMark />
            </span>
            {t('Open the Assistant', "Ouvrir l'Assistant")}
          </button>
        </div>
      </div>
    </div>
  );
}
