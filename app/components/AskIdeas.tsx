//==============================================================================
// AskIdeas.tsx - a few example requests for the Assistant, to show what
// reshaping this app looks like. Clicking one opens the Assistant with the
// request already in its message box
// (window.tweakable.assistant.summon(text)) - the user can adjust it, then
// presses Send. The ideas stay listed after a click, so the user can come back
// to any of them. They are listed in ideas.ts.
//==============================================================================

import { useLang } from '../lang';
import { tw } from '../tweakable';
import { IDEAS, type Idea } from './ideas';
import './AskIdeas.css';

export default function AskIdeas() {
  const { t } = useLang();

  const ask = (idea: Idea) => {
    void tw()?.assistant?.summon(t(idea.en, idea.fr));
  };

  return (
    <div className="ask-ideas">
      <p className="ai-hint">
        {t(
          'Click an idea to open the Assistant with it, ready to send.',
          "Cliquez sur une idée pour l'ouvrir dans l'Assistant, prête à envoyer.",
        )}
      </p>
      <ul>
        {IDEAS.map((idea) => (
          <li key={idea.id}>
            <button className="ai-idea" type="button" onClick={() => ask(idea)}>
              {t(idea.en, idea.fr)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
