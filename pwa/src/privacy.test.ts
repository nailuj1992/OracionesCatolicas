import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync(new URL('../public/privacy.html', import.meta.url), 'utf8');

describe('privacy page', () => {
  it('has the Spanish and English policies with anchors', () => {
    expect(html).toContain('<article id="es" lang="es">');
    expect(html).toContain('<article id="en" lang="en">');
  });

  it('gives a public contact and a way back to the app', () => {
    expect(html).toContain('https://github.com/nailuj1992/OracionesCatolicas/issues');
    expect(html).toContain('href="./"');
  });

  it('lists every value the app stores on the device', () => {
    // Keys in src/app: settings.tsx (language), reminder.ts (reminder), install.ts (install hint).
    for (const phrase of ['idioma', 'recordatorio diario', 'Instala la app', 'language', 'daily reminder', 'Install the app']) {
      expect(html).toContain(phrase);
    }
  });
});
