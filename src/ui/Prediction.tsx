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
    <div className="prediction" role="group" aria-label="Vorhersage">
      <span className="badge">Was vermutest du? (freiwillig)</span>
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
      {choice !== undefined && <p className="muted small">Gemerkt. Die Auflösung kommt nach dem Lösen.</p>}
    </div>
  );
}

export function PredictionResult({ prediction, choice }: { prediction: Prediction; choice?: number }) {
  if (choice === undefined || !prediction.choices[choice]) return null;
  const right = choice === prediction.correct;
  return (
    <div className="prediction">
      <span className="badge">Deine Vermutung</span>
      <p>{prediction.question}</p>
      <p>
        <b>{right ? 'Richtig vermutet' : 'Es ist anders gekommen'}:</b> Du hast „{prediction.choices[choice]}“ gewählt
        {right ? '.' : `, richtig ist „${prediction.choices[prediction.correct]}“.`} {prediction.explain}
      </p>
    </div>
  );
}
