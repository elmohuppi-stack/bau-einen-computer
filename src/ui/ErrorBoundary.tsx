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
    if (!window.confirm('Den gesamten Fortschritt löschen? Das kann nicht rückgängig gemacht werden.')) return;
    await writeSave(emptySave());
    window.location.reload();
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="error-screen" role="alert">
        <h1>Da ist etwas schiefgelaufen</h1>
        <p>
          Die Werkstatt konnte diese Ansicht nicht anzeigen. Dein Spielstand ist davon normalerweise nicht betroffen. Du
          kannst ihn exportieren, die Ansicht erneut versuchen oder den Fortschritt zurücksetzen.
        </p>
        <pre className="error-detail">{error.message || String(error)}</pre>
        <div className="row-buttons">
          <button className="primary" onClick={this.retry}>
            Erneut versuchen
          </button>
          <button onClick={() => void this.download()}>Spielstand exportieren</button>
          <button onClick={() => window.location.reload()}>Seite neu laden</button>
          <button className="ghost" onClick={() => void this.reset()}>
            Fortschritt zurücksetzen
          </button>
        </div>
        <p className="muted small">
          Wenn der Fehler wieder auftritt, exportiere bitte den Spielstand und beschreibe, was du zuletzt getan hast.
        </p>
      </div>
    );
  }
}
