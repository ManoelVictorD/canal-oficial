import { describe, expect, it } from 'vitest';
import {
  codigoRotativo, estadoDemo, normalizarTelefone, registrarDenuncia,
  validarCodigo, verificarNumero,
} from '../src/lib/canal.js';

// Testes antecipatórios (A109): metamórfico, fronteira de janela,
// concorrência lógica (denúncias simultâneas) e dados extremos.
const AGORA = Date.parse('2026-12-18T12:00:00-03:00');

describe('antecipatórios', () => {
  it('metamórfico: formatar o número não muda o veredito', () => {
    const estado = estadoDemo(AGORA);
    const tenant = estado.tenants[0];
    for (const forma of ['31988887777', '(31) 98888-7777', '+55 31 98888-7777', '55 31 9 8888 7777']) {
      expect(verificarNumero(tenant, forma, estado.denuncias).veredito).toBe('impostor-conhecido');
    }
  });
  it('fronteira exata da janela: último ms vale, virada troca o código', () => {
    const c = codigoRotativo('s', 't', AGORA);
    expect(codigoRotativo('s', 't', c.validoAte - 1).codigo).toBe(c.codigo);
    expect(codigoRotativo('s', 't', c.validoAte).codigo).not.toBe(c.codigo);
    const usados = new Set();
    expect(validarCodigo('s', 't', c.codigo, c.validoAte + 29 * 60_000, usados).ok).toBe(true);
  });
  it('denúncias simultâneas do mesmo número geram um alerta por cliente, uma vez', () => {
    const estado = estadoDemo(AGORA);
    const resultados = Array.from({ length: 10 }, (_, i) =>
      registrarDenuncia(estado, 'defensoria-exemplo', '31944443333', `relato ${i}`, AGORA + i));
    expect(resultados.filter((r) => !r.duplicada)).toHaveLength(1);
    expect(estado.denuncias.filter((d) => d.numero === '31944443333')[0].ocorrencias).toBe(10);
    expect(estado.alertas.filter((a) => a.mensagem.includes('94444-3333'))).toHaveLength(2);
  });
  it('dados extremos: relato gigante é cortado, número gigante recusado', () => {
    const estado = estadoDemo(AGORA);
    const r = registrarDenuncia(estado, 'defensoria-exemplo', '31933332222', 'x'.repeat(5000), AGORA);
    expect(r.ok).toBe(true);
    expect(r.denuncia.relato.length).toBeLessThanOrEqual(280);
    expect(normalizarTelefone('9'.repeat(500))).toBeNull();
  });
  it('código de um tenant nunca valida em outro (isolamento do segredo)', () => {
    const codigoA = codigoRotativo('segredo', 'tenant-a', AGORA).codigo;
    expect(validarCodigo('segredo', 'tenant-b', codigoA, AGORA, new Set()).ok).toBe(false);
  });
});
