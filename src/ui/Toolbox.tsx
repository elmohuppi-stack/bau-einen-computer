import { useEffect } from 'react';
import { METHODS, type Method } from '../levels/methods';

export function MethodCard({ method, open }: { method: Method; open?: boolean }) {
  return (
    <details className="method" open={open}>
      <summary>
        <b>{method.title}</b> <span className="muted small">{method.question}</span>
      </summary>
      {method.how.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </details>
  );
}

/** Werkzeugkasten: alle Methoden zum Nachschlagen. */
export function Toolbox({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-label="Werkzeugkasten" onClick={(e) => e.stopPropagation()}>
        <h2>Werkzeugkasten</h2>
        <p className="muted">So gehst du an Aufgaben heran.</p>
        {METHODS.map((m) => (
          <MethodCard key={m.id} method={m} />
        ))}
        <div className="row">
          <button className="primary" onClick={onClose}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}
