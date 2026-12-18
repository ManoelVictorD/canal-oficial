import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarServidor, criarUsuarios, resolverConfiguracao } from '../src/server.mjs';
import { hmacSha256Hex } from '../src/lib/canal.js';

// Regressão ESP-11 (18/12/2026): a MESMA senha abria admin-defensoria,
// operador-defensoria e admin-advocacia — quem recebia a senha do papel
// menor escalava para admin e cruzava o tenant. Cada usuário tem senha
// própria; produção sem as três variáveis (e sem segredo forte) não sobe.
const SENHAS = {
  'admin-defensoria': 'senha-admin-defensoria-teste',
  'operador-defensoria': 'senha-operador-defensoria-teste',
  'admin-advocacia': 'senha-admin-advocacia-teste',
};
const SEGREDO_FORTE = 'a'.repeat(64);

let base;
let servidor;
beforeAll(async () => {
  ({ servidor } = criarServidor({ senhas: SENHAS, segredoCodigo: 'segredo-credenciais-teste' }));
  await new Promise((resolve) => servidor.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
afterAll(() => new Promise((resolve) => servidor.close(resolve)));

async function chamar(metodo, rota, { token, corpo } = {}) {
  const resposta = await fetch(`${base}${rota}`, {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: resposta.status, dados: await resposta.json() };
}
const login = (usuario, senha) => chamar('POST', '/api/login', { corpo: { usuario, senha } });

describe('credenciais por usuário/papel/tenant (ESP-11)', () => {
  it('a senha de um usuário NÃO autentica outro papel nem outro tenant', async () => {
    for (const [usuario, senha] of Object.entries(SENHAS)) {
      expect((await login(usuario, senha)).status).toBe(200);
      for (const outro of Object.keys(SENHAS)) {
        if (outro === usuario) continue;
        const cruzado = await login(outro, senha);
        expect(cruzado.status).toBe(401);
        expect(cruzado.dados).toEqual({ erro: 'credencial-invalida' });
      }
    }
  });

  it('usuário inexistente e senha errada respondem igual (sem enumeração)', async () => {
    const inexistente = await login('nao-existe', SENHAS['admin-defensoria']);
    const errada = await login('admin-defensoria', 'senha-errada-qualquer');
    expect(inexistente.status).toBe(401);
    expect(inexistente.dados).toEqual(errada.dados);
  });

  it('criarUsuarios recusa senha repetida entre papéis, curta ou ausente', () => {
    expect(() => criarUsuarios({ ...SENHAS, 'operador-defensoria': SENHAS['admin-defensoria'] }))
      .toThrow(/distintas/);
    expect(() => criarUsuarios({ ...SENHAS, 'admin-advocacia': 'curta' })).toThrow(/12/);
    const semUma = { ...SENHAS };
    delete semUma['admin-advocacia'];
    expect(() => criarUsuarios(semUma)).toThrow(/admin-advocacia/);
  });

  it('/api/saude sem autenticação não expõe contagens cross-tenant', async () => {
    const saude = await chamar('GET', '/api/saude');
    expect(saude.status).toBe(200);
    expect(saude.dados).toEqual({ ok: true, servico: 'canal-oficial' });
  });

  it('logout revoga a sessão na hora', async () => {
    const { dados } = await login('admin-defensoria', SENHAS['admin-defensoria']);
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/denuncias',
      { token: dados.token })).status).toBe(200);
    expect((await chamar('POST', '/api/logout', { token: dados.token })).status).toBe(200);
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/denuncias',
      { token: dados.token })).status).toBe(401);
  });

  it('auditoria do tenant não devolve registros globais (tenantId null)', async () => {
    await login('nao-existe', 'qualquer-senha-longa'); // gera login:recusado global
    const { dados } = await login('admin-defensoria', SENHAS['admin-defensoria']);
    const aud = await chamar('GET', '/api/tenant/defensoria-exemplo/auditoria',
      { token: dados.token });
    expect(aud.status).toBe(200);
    expect(aud.dados.trilha.every((r) => r.tenantId === 'defensoria-exemplo')).toBe(true);
    expect(aud.dados.integridade.ok).toBe(true);
  });
});

describe('resolverConfiguracao — fail-closed por ambiente', () => {
  const envCompleto = {
    CANAL_SENHA_ADMIN_DEFENSORIA: SENHAS['admin-defensoria'],
    CANAL_SENHA_OPERADOR_DEFENSORIA: SENHAS['operador-defensoria'],
    CANAL_SENHA_ADMIN_ADVOCACIA: SENHAS['admin-advocacia'],
    CANAL_SEGREDO_CODIGO: SEGREDO_FORTE,
  };

  it('produção (e apelidos) sem senhas próprias NÃO sobe', () => {
    for (const apelido of ['producao', 'produção', 'production', 'prod', 'prd', 'homologacao', 'staging']) {
      expect(() => resolverConfiguracao({ CANAL_AMBIENTE: apelido }), apelido)
        .toThrow(/CANAL_SENHA_ADMIN_DEFENSORIA/);
    }
    expect(() => resolverConfiguracao({ NODE_ENV: 'production' })).toThrow(/CANAL_SENHA/);
  });

  it('produção com as três senhas distintas e segredo forte sobe sem gerar nada', () => {
    const cfg = resolverConfiguracao({ CANAL_AMBIENTE: 'production', ...envCompleto });
    expect(cfg.ambiente).toBe('producao');
    expect(cfg.senhasGeradas).toBe(false);
    expect(cfg.segredoGerado).toBe(false);
    expect(cfg.senhas).toEqual(SENHAS);
  });

  it('produção recusa senha repetida, segredo curto e configuração parcial', () => {
    expect(() => resolverConfiguracao({
      CANAL_AMBIENTE: 'prod', ...envCompleto,
      CANAL_SENHA_OPERADOR_DEFENSORIA: SENHAS['admin-defensoria'],
    })).toThrow(/distintas/);
    expect(() => resolverConfiguracao({
      CANAL_AMBIENTE: 'prod', ...envCompleto, CANAL_SEGREDO_CODIGO: 'curto',
    })).toThrow(/CANAL_SEGREDO_CODIGO/);
    const parcial = { ...envCompleto };
    delete parcial.CANAL_SENHA_ADMIN_ADVOCACIA;
    expect(() => resolverConfiguracao({ CANAL_AMBIENTE: 'prod', ...parcial }))
      .toThrow(/CANAL_SENHA_ADMIN_ADVOCACIA/);
  });

  it('demo local gera três senhas efêmeras DISTINTAS e segredo próprio', () => {
    const cfg = resolverConfiguracao({});
    expect(cfg.ambiente).toBe('desenvolvimento');
    expect(cfg.senhasGeradas).toBe(true);
    expect(new Set(Object.values(cfg.senhas)).size).toBe(3);
    expect(cfg.segredoCodigo.length).toBeGreaterThanOrEqual(32);
  });

  it('ambiente desconhecido recusa a subida; variável legada compartilhada também', () => {
    expect(() => resolverConfiguracao({ CANAL_AMBIENTE: 'qualquer-coisa' }))
      .toThrow(/CANAL_AMBIENTE/);
    expect(() => resolverConfiguracao({ CANAL_ADMIN_SENHA: 'senha-compartilhada-antiga' }))
      .toThrow(/CANAL_ADMIN_SENHA/);
  });
});

describe('código rotativo com HMAC-SHA256', () => {
  it('vetor conhecido de HMAC-SHA256', () => {
    expect(hmacSha256Hex('key', 'The quick brown fox jumps over the lazy dog'))
      .toBe('f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8');
  });
});
