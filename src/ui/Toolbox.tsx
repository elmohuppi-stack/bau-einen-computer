import { t } from '../i18n';
import { useEffect } from 'react';
import { methods, type Method } from '../levels/methods';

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
      <div
        className="modal"
        role="dialog"
        aria-label={t('Werkzeugkasten', 'Toolbox')}
        onClick={(e) => e.stopPropagation()}
      >
        <h2>{t('Werkzeugkasten', 'Toolbox')}</h2>
        <p className="muted">{t('So gehst du an Aufgaben heran.', 'How to approach tasks.')}</p>
        {methods().map((m) => (
          <MethodCard key={m.id} method={m} />
        ))}
        <div className="row">
          <button className="primary" onClick={onClose}>
            {t('Schließen', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
}
