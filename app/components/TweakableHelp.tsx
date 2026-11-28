//==============================================================================
// TweakableHelp.tsx - the "Tweakable help" tab of the top pane: how to reshape
// this app with the Assistant, as four numbered steps (connect an AI, ask for a
// change, its own settings, the change history). It is about Tweakable, not
// about this app's features (those are AppHelp.tsx), so it stays true whatever
// the app becomes. Beside the steps: the welcome dialog again, and the Quick
// Start + documentation on tweakable.app.
//==============================================================================

import { useLang } from '../lang';
import { tw } from '../tweakable';
import AssistantMark from './AssistantMark';
import { DOCS_PATH, QUICK_START_PATH, openInBrowser, tweakableSiteUrl } from './tweakableSite';
import './TweakableHelp.css';

interface Props {
  /**
   * Show the first-launch welcome dialog again.
   */
  onShowWelcome: () => void;
}

/**
 * Open the Assistant's own Settings (on `section`, e.g. 'ai'; the first section
 * without it).
 */
function openAssistantSettings(section?: string) {
  void tw()?.assistant?.openSettings?.(section);
}

export default function TweakableHelp({ onShowWelcome }: Props) {
  const { lang, t } = useLang();
  const quickStartUrl = tweakableSiteUrl(QUICK_START_PATH, lang);
  const docsUrl = tweakableSiteUrl(DOCS_PATH, lang);
  return (
    <div className="tw-help">
      <ol className="tw-steps">
        <li>
          <span className="tw-num" aria-hidden="true">
            1
          </span>
          <p>
            <strong>{t('Connect an AI.', 'Connectez une IA.')}</strong>{' '}
            {t(
              'The Assistant needs one to work: pick an AI provider and add its key, or sign in with your subscription.',
              'L’Assistant en a besoin pour fonctionner : choisissez un fournisseur d’IA et ajoutez sa clé, ou connectez-vous avec votre abonnement.',
            )}{' '}
            <button
              className="ui-link assistant"
              type="button"
              onClick={() => openAssistantSettings('ai')}
            >
              {t('Open the AI settings ➙', 'Ouvrir les paramètres de l’IA ➙')}
            </button>
          </p>
        </li>
        <li>
          <span className="tw-num" aria-hidden="true">
            2
          </span>
          <p>
            <strong>{t('Ask for a change.', 'Demandez un changement.')}</strong>{' '}
            {t('Click the', 'Cliquez sur le bouton')}{' '}
            <span className="ui-inline-mark" aria-hidden="true">
              <AssistantMark />
            </span>{' '}
            {t(
              'Assistant button at the top, then describe the change you want, in your own words.',
              'Assistant en haut, puis décrivez le changement que vous voulez, dans vos mots.',
            )}
          </p>
        </li>
        <li>
          <span className="tw-num" aria-hidden="true">
            3
          </span>
          <p>
            <strong>
              {t("Explore the Assistant's settings.", 'Explorez les paramètres de l’Assistant.')}
            </strong>{' '}
            {t(
              "The Assistant has its own settings, separate from this app's (the gear in its window). A lot of the magic happens there - the AI it uses, how technical its replies are, how your changes are applied.",
              'L’Assistant a ses propres paramètres, distincts de ceux de cette application (l’engrenage de sa fenêtre). C’est là que se passe une bonne partie de la magie : l’IA utilisée, le niveau technique de ses réponses, la façon dont vos changements sont appliqués.',
            )}{' '}
            <button
              className="ui-link assistant"
              type="button"
              onClick={() => openAssistantSettings()}
            >
              {t("Open the Assistant's settings ➙", 'Ouvrir les paramètres de l’Assistant ➙')}
            </button>
          </p>
        </li>
        <li>
          <span className="tw-num" aria-hidden="true">
            4
          </span>
          <p>
            <strong>{t('Go back anytime.', 'Revenez en arrière à tout moment.')}</strong>{' '}
            {t(
              'Every change is kept in the history, so you can always return to an earlier version.',
              'Chaque changement est conservé dans l’historique : vous pouvez toujours revenir à une version précédente.',
            )}
          </p>
        </li>
      </ol>

      <div className="tw-side">
        <button className="ui-btn" type="button" onClick={onShowWelcome}>
          {t('Show the welcome screen again', 'Revoir l’écran de bienvenue')}
        </button>
        <nav className="tw-site" aria-label={t('On tweakable.app', 'Sur tweakable.app')}>
          <span className="tw-site-label">{t('On tweakable.app', 'Sur tweakable.app')}</span>
          <a
            className="ui-link"
            href={quickStartUrl}
            onClick={(e) => openInBrowser(e, quickStartUrl)}
          >
            {t('Quick Start ➙', 'Démarrage rapide ➙')}
          </a>
          <a className="ui-link" href={docsUrl} onClick={(e) => openInBrowser(e, docsUrl)}>
            {t('Tweakable Desktop docs ➙', 'Docs de Tweakable Desktop ➙')}
          </a>
        </nav>
      </div>
    </div>
  );
}
