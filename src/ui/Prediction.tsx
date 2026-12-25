import { t } from '../i18n';
import type { Prediction } from '../levels/levels';

/** Freiwillige Frage vor dem Bauen. Ob die Antwort stimmt, zeigt sich erst nach dem Lösen. */
export function PredictionQuestion({
  prediction,
  choice,
  onChoose,
}: {
  prediction: Prediction;
  choice?: number;
  onChoose: (choice: number) => void;
}) {
  return (
    <div className="prediction" role="group" aria-label={t('Vorhersage', 'Prediction')}>
      <span className="badge">{t('Was vermutest du? (freiwillig)', 'What do you think? (optional)')}</span>
      <p>{prediction.question}</p>
      <div className="row-buttons">
        {prediction.choices.map((c, i) => (
          <button
            key={c}
            className={choice === i ? 'chosen' : ''}
            aria-pressed={choice === i}
            onClick={() => onChoose(i)}
          >
            {c}
          </button>
        ))}
      </div>
      {choice !== undefined && (
        <p className="muted small">
          {t('Gemerkt. Die Auflösung kommt nach dem Lösen.', 'Noted. The answer comes after solving.')}
        </p>
      )}
    </div>
  );
}

export function PredictionResult({ prediction, choice }: { prediction: Prediction; choice?: number }) {
  if (choice === undefined || !prediction.choices[choice]) return null;
  const right = choice === prediction.correct;
  return (
    <div className="prediction">
      <span className="badge">{t('Deine Vermutung', 'Your guess')}</span>
      <p>{prediction.question}</p>
      <p>
        <b>{right ? t('Richtig vermutet', 'Good guess') : t('Es ist anders gekommen', 'It turned out differently')}:</b>{' '}
        {t('Du hast', 'You chose')} {t(`„${prediction.choices[choice]}“ gewählt`, `“${prediction.choices[choice]}”`)}
        {right
          ? '.'
          : t(
              `, richtig ist „${prediction.choices[prediction.correct]}“.`,
              `, the right answer is “${prediction.choices[prediction.correct]}”.`,
            )}{' '}
        {prediction.explain}
      </p>
    </div>
  );
}
