import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Guardas de nascimento (piso dos 694 + design A92–A97): identidade
// própria sem paleta Armadaine, tokens versionados, UI sem monolito,
// innerHTML proibido e fonte datada presente.
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('guardas de elevação', () => {
  it('identidade própria: bordô/dourado/marfim, nunca paleta Armadaine', () => {
    const css = ler('src/styles.css').toLowerCase();
    expect(css).toContain('--bordo: #4a0e18');
    expect(css).toContain('--dourado: #b08a3c');
    expect(css).toContain('--marfim: #faf5ea');
    for (const proibida of ['#0a1628', '#00d4b8', '#ffb020']) {
      expect(css).not.toContain(proibida);
      expect(ler('index.html').toLowerCase()).not.toContain(proibida);
    }
  });
  it('UI sem monolito (≤800, ideal ≤500) e sem innerHTML', () => {
    const main = ler('src/main.js');
    expect(main.split('\n').length).toBeLessThanOrEqual(500);
    expect(main).not.toMatch(/\.innerHTML\s*=/);
    expect(main).not.toMatch(/insertAdjacentHTML/);
    expect(ler('eslint.config.mjs')).toContain('innerHTML proibido');
  });
  it('estados carregando/vazio/erro presentes na UI', () => {
    expect(ler('index.html')).toContain('data-estado="carregando"');
    expect(ler('src/main.js')).toContain('Nenhuma denúncia ainda');
    expect(ler('src/main.js')).toContain('Dados recusados');
  });
  it('fonte datada e frescor amarrados', () => {
    expect(ler('src/lib/canal.js')).toContain("fonteData: '2026-12-16'");
    expect(ler('scripts/frescor-dados.json')).toContain('2026-12-16');
  });
  it('servidor impõe autorização e isolamento (não é só cliente)', () => {
    const servidor = ler('src/server.mjs');
    expect(servidor).toContain('sessao.tenantId !== tenantId');
    expect(servidor).toContain('pode(sessao.papel, acao)');
    expect(servidor).toContain('timingSafeEqual');
  });
});
