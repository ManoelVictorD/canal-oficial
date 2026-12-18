import { describe, expect, it } from 'vitest';
import {
  FONTE, codigoRotativo, estadoDemo, excluirTenant, exportarTenant,
  formatarTelefone, iguaisSeguro, normalizarCanal, normalizarCliente,
  normalizarTelefone, normalizarTenant, pode, purgarDenunciasAntigas,
  registrarAuditoria, registrarDenuncia, resumo, sha256Hex, validarCodigo,
  validarImportacao, verificarNumero, verificarTrilha,
} from '../src/lib/canal.js';

const AGORA = Date.parse('2026-12-18T12:00:00-03:00');

describe('telefone brasileiro', () => {
  it('normaliza formatos equivalentes para os mesmos dígitos', () => {
    expect(normalizarTelefone('(31) 90000-1000')).toBe('31900001000');
    expect(normalizarTelefone('+55 31 90000-1000')).toBe('31900001000');
    expect(normalizarTelefone('31900001000')).toBe('31900001000');
    expect(normalizarTelefone('(31) 3000-1000')).toBe('3130001000');
  });
  it('recusa número inválido, repetido e celular sem 9', () => {
    expect(normalizarTelefone('123')).toBeNull();
    expect(normalizarTelefone('(31) 11111-1111')).toBeNull();
    expect(normalizarTelefone('(31) 80000-1000')).toBeNull();
    expect(normalizarTelefone(null)).toBeNull();
    expect(normalizarTelefone({})).toBeNull();
  });
  it('formata para exibição', () => {
    expect(formatarTelefone('31900001000')).toBe('(31) 90000-1000');
    expect(formatarTelefone('3130001000')).toBe('(31) 3000-1000');
  });
});

describe('tenant e minimização LGPD', () => {
  it('normaliza tenant e descarta campo sensível', () => {
    const t = normalizarTenant({
      nome: 'Escritório Teste', tipo: 'advocacia', cidade: 'BH/MG',
      senha: 'x', biometria: 'y', pix: 'z', cpf: '123.456.789-09',
      canais: [{ tipo: 'whatsapp', valor: '(31) 90000-9999', rotulo: 'WhatsApp' }],
    });
    expect(t.id).toBe('escritorio-teste');
    expect(JSON.stringify(t)).not.toMatch(/senha|biometria|pix|cpf/);
  });
  it('recusa tenant sem canal oficial e nome com documento', () => {
    expect(normalizarTenant({ nome: 'Sem Canal', canais: [] })).toBeNull();
    expect(normalizarTenant({ nome: '123.456.789-09', canais: [{ tipo: 'whatsapp', valor: '31900009999' }] })).toBeNull();
    expect(normalizarTenant(null)).toBeNull();
  });
  it('canal: e-mail e site validados, duplicado removido', () => {
    expect(normalizarCanal({ tipo: 'email', valor: 'Contato@Exemplo.invalid' }).valor).toBe('contato@exemplo.invalid');
    expect(normalizarCanal({ tipo: 'email', valor: 'sem-arroba' })).toBeNull();
    expect(normalizarCanal({ tipo: 'site', valor: 'http://inseguro.example' })).toBeNull();
    expect(normalizarCanal({ tipo: 'site', valor: 'https://exemplo.invalid/canal' })).not.toBeNull();
    const t = normalizarTenant({
      nome: 'Dup', canais: [
        { tipo: 'whatsapp', valor: '31900009999' },
        { tipo: 'whatsapp', valor: '(31) 90000-9999' },
      ],
    });
    expect(t.canais).toHaveLength(1);
  });
  it('cliente é só apelido: documento, e-mail e telefone recusados', () => {
    expect(normalizarCliente({ apelido: 'Cliente X' })).toEqual({ apelido: 'Cliente X', canalPreferido: 'whatsapp' });
    expect(normalizarCliente({ apelido: 'a@b.com' })).toBeNull();
    expect(normalizarCliente({ apelido: '(31) 90000-1000' })).toBeNull();
    expect(normalizarCliente({ apelido: '123.456.789-09' })).toBeNull();
  });
});

describe('sha256 e comparação segura', () => {
  it('vetores conhecidos do SHA-256', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('iguaisSeguro', () => {
    expect(iguaisSeguro('123456', '123456')).toBe(true);
    expect(iguaisSeguro('123456', '123457')).toBe(false);
    expect(iguaisSeguro('12345', '123456')).toBe(false);
  });
});

describe('código rotativo', () => {
  const segredo = 'segredo-de-teste';
  it('gera código de 6 dígitos com janela de 30 minutos', () => {
    const c = codigoRotativo(segredo, 'tenant-a', AGORA);
    expect(c.codigo).toMatch(/^\d{6}$/);
    expect(c.codigoFormatado).toBe(`${c.codigo.slice(0, 3)} ${c.codigo.slice(3)}`);
    expect(c.validoAte - c.validoDe).toBe(30 * 60_000);
    expect(AGORA).toBeGreaterThanOrEqual(c.validoDe);
    expect(AGORA).toBeLessThan(c.validoAte);
  });
  it('muda por tenant, por segredo e por janela', () => {
    const base = codigoRotativo(segredo, 'tenant-a', AGORA).codigo;
    expect(codigoRotativo(segredo, 'tenant-b', AGORA).codigo).not.toBe(base);
    expect(codigoRotativo('outro', 'tenant-a', AGORA).codigo).not.toBe(base);
    expect(codigoRotativo(segredo, 'tenant-a', AGORA + 30 * 60_000).codigo).not.toBe(base);
  });
  it('valida uma única vez: replay recusado', () => {
    const usados = new Set();
    const { codigo } = codigoRotativo(segredo, 'tenant-a', AGORA);
    expect(validarCodigo(segredo, 'tenant-a', codigo, AGORA, usados).ok).toBe(true);
    const replay = validarCodigo(segredo, 'tenant-a', codigo, AGORA, usados);
    expect(replay).toMatchObject({ ok: false, motivo: 'replay' });
  });
  it('aceita janela anterior, recusa expirado e errado com motivo', () => {
    const anterior = codigoRotativo(segredo, 'tenant-a', AGORA - 30 * 60_000).codigo;
    expect(validarCodigo(segredo, 'tenant-a', anterior, AGORA, new Set()))
      .toMatchObject({ ok: true, janelaAnterior: true });
    const duasJanelas = codigoRotativo(segredo, 'tenant-a', AGORA - 2 * 30 * 60_000).codigo;
    expect(validarCodigo(segredo, 'tenant-a', duasJanelas, AGORA, new Set()))
      .toMatchObject({ ok: false, motivo: 'expirado' });
    const velho = codigoRotativo(segredo, 'tenant-a', AGORA - 3 * 30 * 60_000).codigo;
    expect(validarCodigo(segredo, 'tenant-a', velho, AGORA, new Set()))
      .toMatchObject({ ok: false, motivo: 'expirado' });
    expect(validarCodigo(segredo, 'tenant-a', '000000', AGORA, new Set()).ok).toBe(false);
    expect(validarCodigo(segredo, 'tenant-a', '123', AGORA, new Set()))
      .toMatchObject({ ok: false, motivo: 'formato' });
  });
});

describe('veredito sobre número', () => {
  const estado = estadoDemo(AGORA);
  const tenant = estado.tenants[0];
  it('oficial, impostor conhecido, desconhecido e inválido', () => {
    expect(verificarNumero(tenant, '(31) 90000-1000', estado.denuncias).veredito).toBe('oficial');
    expect(verificarNumero(tenant, '+55 31 98888-7777', estado.denuncias).veredito).toBe('impostor-conhecido');
    expect(verificarNumero(tenant, '(31) 97777-6666', estado.denuncias).veredito).toBe('desconhecido');
    expect(verificarNumero(tenant, 'abc', estado.denuncias).veredito).toBe('invalido');
  });
  it('roteiro do impostor manda não clicar, não biometria, não Pix', () => {
    const r = verificarNumero(tenant, '31988887777', estado.denuncias);
    expect(r.roteiro.join(' ')).toMatch(/Não clique/);
    expect(r.roteiro.join(' ')).toMatch(/Pix/);
  });
  it('denúncia de outro tenant não contamina o veredito', () => {
    const outro = estado.tenants[1];
    expect(verificarNumero(outro, '31988887777', estado.denuncias).veredito).toBe('desconhecido');
  });
});

describe('denúncia e alerta local', () => {
  it('registra, gera alerta por cliente e deduplica ocorrência', () => {
    const estado = estadoDemo(AGORA);
    const antes = estado.alertas.length;
    const r = registrarDenuncia(estado, 'defensoria-exemplo', '(31) 96666-5555', 'Pediu Pix.', AGORA);
    expect(r.ok).toBe(true);
    expect(r.alertas).toHaveLength(2);
    expect(estado.alertas.length).toBe(antes + 2);
    expect(r.alertas[0].mensagem).toMatch(/impostor/);
    expect(r.alertas[0].estado).toBe('pendente-local');
    const dup = registrarDenuncia(estado, 'defensoria-exemplo', '31966665555', 'De novo.', AGORA + 1000);
    expect(dup.duplicada).toBe(true);
    expect(dup.denuncia.ocorrencias).toBe(2);
    expect(dup.alertas).toHaveLength(0);
  });
  it('recusa denunciar número oficial, inválido e tenant inexistente', () => {
    const estado = estadoDemo(AGORA);
    expect(registrarDenuncia(estado, 'defensoria-exemplo', '31900001000', '', AGORA).motivo).toBe('numero-oficial');
    expect(registrarDenuncia(estado, 'defensoria-exemplo', '123', '', AGORA).motivo).toBe('numero-invalido');
    expect(registrarDenuncia(estado, 'nao-existe', '31966665555', '', AGORA).motivo).toBe('tenant-inexistente');
  });
});

describe('papéis, auditoria, LGPD e importação', () => {
  it('matriz de autorização', () => {
    expect(pode('publico', 'numero:verificar')).toBe(true);
    expect(pode('publico', 'denuncia:listar')).toBe(false);
    expect(pode('publico', 'codigo:ler')).toBe(false);
    expect(pode('operador', 'codigo:ler')).toBe(true);
    expect(pode('operador', 'denuncia:listar')).toBe(true);
    expect(pode('operador', 'lgpd:excluir')).toBe(false);
    expect(pode('admin', 'lgpd:excluir')).toBe(true);
    expect(pode('admin', 'acao-inexistente')).toBe(false);
  });
  it('trilha encadeada verifica e adulteração quebra o elo', () => {
    const trilha = [];
    registrarAuditoria(trilha, { ator: 'admin', acao: 'login', tenantId: 'a', detalhe: 'ok' }, AGORA);
    registrarAuditoria(trilha, { ator: 'admin', acao: 'exportar', tenantId: 'a', detalhe: 'ok' }, AGORA + 1);
    expect(verificarTrilha(trilha)).toEqual({ ok: true, registros: 2 });
    const adulterada = JSON.parse(JSON.stringify(trilha));
    adulterada[0].detalhe = 'mudado';
    expect(verificarTrilha(adulterada).ok).toBe(false);
  });
  it('exportar, excluir e purgar por retenção', () => {
    const estado = estadoDemo(AGORA);
    const exp = exportarTenant(estado, 'defensoria-exemplo');
    expect(exp.tenant.id).toBe('defensoria-exemplo');
    expect(exp.denuncias).toHaveLength(1);
    expect(exportarTenant(estado, 'nao-existe')).toBeNull();
    expect(purgarDenunciasAntigas(estado, AGORA + 400 * 86_400_000)).toBe(1);
    expect(excluirTenant(estado, 'defensoria-exemplo')).toBe(true);
    expect(excluirTenant(estado, 'defensoria-exemplo')).toBe(false);
    expect(estado.tenants).toHaveLength(1);
  });
  it('purga com escopo de tenant NÃO apaga denúncia antiga de outro tenant', () => {
    const estado = estadoDemo(AGORA);
    registrarDenuncia(estado, 'advocacia-exemplo', '11977776666', 'Falso advogado.', AGORA);
    const removidas = purgarDenunciasAntigas(estado, AGORA + 400 * 86_400_000,
      { tenantId: 'defensoria-exemplo' });
    expect(removidas).toBe(1);
    expect(estado.denuncias).toHaveLength(1);
    expect(estado.denuncias[0].tenantId).toBe('advocacia-exemplo');
  });
  it('teto de denúncias por tenant recusa nova, mas duplicada continua contando', () => {
    const estado = estadoDemo(AGORA);
    for (let i = estado.denuncias.length; i < 500; i += 1) {
      estado.denuncias.push({
        id: `den-x${i}`, tenantId: 'defensoria-exemplo', numero: `319${String(10000000 + i)}`,
        relato: '', ocorrencias: 1, criadaEm: AGORA, ultimaEm: AGORA,
      });
    }
    const nova = registrarDenuncia(estado, 'defensoria-exemplo', '31911112222', 'Novo impostor.', AGORA);
    expect(nova.ok).toBe(false);
    expect(nova.motivo).toBe('limite-denuncias');
    const dup = registrarDenuncia(estado, 'defensoria-exemplo', '31988887777', 'De novo.', AGORA + 1);
    expect(dup.ok).toBe(true);
    expect(dup.duplicada).toBe(true);
    // Outro tenant não é afetado pelo teto do primeiro.
    expect(registrarDenuncia(estado, 'advocacia-exemplo', '11911112222', 'Falso.', AGORA).ok).toBe(true);
  });
  it('importação válida entra; trilha adulterada e id duplicado recusados', () => {
    const estado = estadoDemo(AGORA);
    const ok = validarImportacao(JSON.stringify(estado));
    expect(ok.tenants).toHaveLength(2);
    const adulterado = JSON.parse(JSON.stringify(estado));
    adulterado.auditoria[0].detalhe = 'x';
    expect(validarImportacao(adulterado)).toBeNull();
    const duplicado = JSON.parse(JSON.stringify(estado));
    duplicado.tenants.push(duplicado.tenants[0]);
    expect(validarImportacao(duplicado)).toBeNull();
    expect(validarImportacao('não é json')).toBeNull();
  });
  it('resumo e fonte datada', () => {
    const r = resumo(estadoDemo(AGORA));
    expect(r.tenants).toBe(2);
    expect(r.denuncias).toBe(1);
    expect(FONTE.fonteData).toBe('2026-12-16');
    expect(FONTE.fato).toMatch(/137 tentativas/);
  });
});
