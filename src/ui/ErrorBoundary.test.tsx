import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

describe('ErrorBoundary', () => {
  it('zeigt ohne Fehler die Kinder an', () => {
    const html = renderToStaticMarkup(
      <ErrorBoundary>
        <p>Alles gut</p>
      </ErrorBoundary>,
    );
    expect(html).toContain('Alles gut');
  });

  it('bietet im Fehlerfall Export, Neuladen und Zurücksetzen an', () => {
    const boundary = new ErrorBoundary({ children: null });
    boundary.state = { error: new Error('Testfehler') };
    const html = renderToStaticMarkup(boundary.render() as ReactElement);
    expect(html).toContain('Testfehler');
    expect(html).toContain('Spielstand exportieren');
    expect(html).toContain('Fortschritt zurücksetzen');
    expect(html).toContain('Erneut versuchen');
  });
});
