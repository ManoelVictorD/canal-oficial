// Regressão 2026-12-19: register-sw.js 404 ao vivo, com erro de console.
// O arquivo estava na raiz do repo e o build do Vite publica dist/, que
// só recebe da raiz o que está em public/.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('regressão register-sw 404 de 2026-12-19', () => {
  it('register-sw.js mora em public e entra no dist', () => {
    expect(existsSync(new URL('../public/register-sw.js', import.meta.url))).toBe(true);
    expect(existsSync(new URL('../register-sw.js', import.meta.url))).toBe(false);
    const conteudo = readFileSync(new URL('../public/register-sw.js', import.meta.url), 'utf8');
    expect(conteudo).toContain("serviceWorker.register('sw.js')");
  });
});
