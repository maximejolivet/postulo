import { describe, expect, it } from 'vitest';
import { sanitizeRichText } from './rich-text';

describe('sanitizeRichText', () => {
  it('garde la mise en forme autorisée', () => {
    expect(sanitizeRichText('<h2>Poste</h2><p>Bonjour <strong>équipe</strong></p><ul><li>Python</li></ul>')).toBe(
      '<h2>Poste</h2><p>Bonjour <strong>équipe</strong></p><ul><li>Python</li></ul>',
    );
  });

  it('retire les scripts, les gestionnaires d’événements et les liens dangereux', () => {
    const out = sanitizeRichText('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:alert(1)">piège</a><img src=x onerror=alert(1)>');
    expect(out).not.toContain('script');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('onerror');
    expect(out).not.toContain('javascript:');
    expect(out).toContain('piège');
  });

  it('garde les liens https avec rel et target sûrs', () => {
    const out = sanitizeRichText('<a href="https://www.example.test/offre" style="color:red">offre</a>');
    expect(out).toContain('href="https://www.example.test/offre"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).not.toContain('style=');
  });
});
