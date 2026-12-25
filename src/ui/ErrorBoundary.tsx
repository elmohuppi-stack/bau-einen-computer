import { t } from '../i18n';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { emptySave, exportSave, loadSave, writeSave } from '../storage/db';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Letzte Schutzschicht: Ein unerwarteter Renderfehler darf nicht zu einer weißen Seite führen.
 * Der Spielstand bleibt erreichbar (Export) und kann zurückgesetzt werden.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Logic Factory: unerwarteter Fehler', error, info.componentStack);
  }

  private retry = (): void => {
    this.setState({ error: null });
  };

  private download = async (): Promise<void> => {
    const { state } = await loadSave();
    exportSave(state);
  };

  private reset = async (): Promise<void> => {
    if (
      !window.confirm(
        t(
          'Den gesamten Fortschritt löschen? Das kann nicht rückgängig gemacht werden.',
          'Delete all progress? This cannot be undone.',
        ),
      )
    )
      return;
    await writeSave(emptySave());
    window.location.reload();
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="error-screen" role="alert">
        <h1>{t('Da ist etwas schiefgelaufen', 'Something went wrong')}</h1>
        <p>
          {t(
            'Die Werkstatt konnte diese Ansicht nicht anzeigen. Dein Spielstand ist davon normalerweise nicht betroffen. Du kannst ihn exportieren, die Ansicht erneut versuchen oder den Fortschritt zurücksetzen.',
            'The workshop could not show this view. Your saved game is normally not affected. You can export it, try the view again or reset your progress.',
          )}
        </p>
        <pre className="error-detail">{error.message || String(error)}</pre>
        <div className="row-buttons">
          <button className="primary" onClick={this.retry}>
            {t('Erneut versuchen', 'Try again')}
          </button>
          <button onClick={() => void this.download()}>{t('Spielstand exportieren', 'Export saved game')}</button>
          <button onClick={() => window.location.reload()}>{t('Seite neu laden', 'Reload page')}</button>
          <button className="ghost" onClick={() => void this.reset()}>
            {t('Fortschritt zurücksetzen', 'Reset progress')}
          </button>
        </div>
        <p className="muted small">
          {t(
            'Wenn der Fehler wieder auftritt, exportiere bitte den Spielstand und beschreibe, was du zuletzt getan hast.',
            'If the error comes back, please export your saved game and describe what you did last.',
          )}
        </p>
      </div>
    );
  }
}
