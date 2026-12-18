import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarServidor } from '../src/server.mjs';
import { codigoRotativo } from '../src/lib/canal.js';

// Integração HTTP real contra o servidor SaaS (porta efêmera em loopback):
// isolamento multi-tenant adversarial e autorização no servidor.
const SENHAS = {
  'admin-defensoria': 'senha-admin-defensoria-teste',
  'operador-defensoria': 'senha-operador-defensoria-teste',
  'admin-advocacia': 'senha-admin-advocacia-teste',
};
let base;
let servidor;

beforeAll(async () => {
  ({ servidor } = criarServidor({ senhas: SENHAS, segredoCodigo: 'segredo-http-teste' }));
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
  return { status: resposta.status, dados: await resposta.json(), cabecalhos: resposta.headers };
}
async function login(usuario) {
  const r = await chamar('POST', '/api/login', { corpo: { usuario, senha: SENHAS[usuario] } });
  expect(r.status).toBe(200);
  return r.dados.token;
}

describe('servidor SaaS — público', () => {
  it('saúde e página pública SEM o código vigente (publicado, o impostor leria)', async () => {
    const saude = await chamar('GET', '/api/saude');
    expect(saude.status).toBe(200);
    expect(saude.dados).toEqual({ ok: true, servico: 'canal-oficial' }); // sem contagens cross-tenant
    const pub = await chamar('GET', '/api/publico/defensoria-exemplo');
    expect(pub.status).toBe(200);
    expect(pub.dados.codigoConfirmacao).toBeUndefined();
    expect(JSON.stringify(pub.dados)).not.toMatch(/codigo/i);
    expect(pub.cabecalhos.get('x-frame-options')).toBe('DENY');
    expect((await chamar('GET', '/api/publico/nao-existe')).status).toBe(404);
  });
  it('verificar e denunciar sem autenticação; código valida uma vez', async () => {
    const v = await chamar('POST', '/api/publico/verificar',
      { corpo: { tenantId: 'defensoria-exemplo', numero: '31988887777' } });
    expect(v.dados.veredito).toBe('impostor-conhecido');
    const d = await chamar('POST', '/api/publico/denunciar',
      { corpo: { tenantId: 'defensoria-exemplo', numero: '31955554444', relato: 'Pediu biometria.' } });
    expect(d.status).toBe(201);
    expect(d.dados.alertasGerados).toBe(2);
    // Quem lê o código é quem atende, autenticado; sem token, 401;
    // admin de outro tenant, 404 (não confirma existência).
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/codigo')).status).toBe(401);
    const tokenAdvocacia = await login('admin-advocacia');
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/codigo',
      { token: tokenAdvocacia })).status).toBe(404);
    const token = await login('operador-defensoria');
    const lido = await chamar('GET', '/api/tenant/defensoria-exemplo/codigo', { token });
    expect(lido.status).toBe(200);
    expect(lido.dados.codigoConfirmacao).toMatch(/^\d{3} \d{3}$/);
    const codigo = lido.dados.codigoConfirmacao.replace(' ', '');
    const ok = await chamar('POST', '/api/publico/validar-codigo',
      { corpo: { tenantId: 'defensoria-exemplo', codigo } });
    expect(ok.status).toBe(200);
    const replay = await chamar('POST', '/api/publico/validar-codigo',
      { corpo: { tenantId: 'defensoria-exemplo', codigo } });
    expect(replay.status).toBe(422);
    expect(replay.dados.motivo).toBe('replay');
  });
});

describe('servidor SaaS — autenticação e isolamento adversarial', () => {
  it('login errado recusa; rota autenticada sem token responde 401', async () => {
    const errado = await chamar('POST', '/api/login', { corpo: { usuario: 'admin-defensoria', senha: 'errada' } });
    expect(errado.status).toBe(401);
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/denuncias')).status).toBe(401);
  });
  it('admin de um tenant NÃO lê nem escreve no outro tenant (404)', async () => {
    const token = await login('admin-defensoria');
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/denuncias', { token })).status).toBe(200);
    expect((await chamar('GET', '/api/tenant/advocacia-exemplo/denuncias', { token })).status).toBe(404);
    expect((await chamar('GET', '/api/tenant/advocacia-exemplo/exportar', { token })).status).toBe(404);
    expect((await chamar('DELETE', '/api/tenant/advocacia-exemplo/excluir', { token })).status).toBe(404);
    expect((await chamar('POST', '/api/tenant/advocacia-exemplo/clientes',
      { token, corpo: { apelido: 'Invasor' } })).status).toBe(404);
  });
  it('operador lista, mas não exporta, não audita e não exclui (403)', async () => {
    const token = await login('operador-defensoria');
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/alertas', { token })).status).toBe(200);
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/exportar', { token })).status).toBe(403);
    expect((await chamar('GET', '/api/tenant/defensoria-exemplo/auditoria', { token })).status).toBe(403);
    expect((await chamar('DELETE', '/api/tenant/defensoria-exemplo/excluir', { token })).status).toBe(403);
  });
  it('admin exporta, audita com trilha íntegra e cadastra cliente só-apelido', async () => {
    const token = await login('admin-defensoria');
    const exp = await chamar('GET', '/api/tenant/defensoria-exemplo/exportar', { token });
    expect(exp.status).toBe(200);
    expect(exp.dados.tenant.id).toBe('defensoria-exemplo');
    const aud = await chamar('GET', '/api/tenant/defensoria-exemplo/auditoria', { token });
    expect(aud.dados.integridade.ok).toBe(true);
    const cliente = await chamar('POST', '/api/tenant/defensoria-exemplo/clientes',
      { token, corpo: { apelido: 'Cliente Novo (fictício)' } });
    expect(cliente.status).toBe(201);
    const recusado = await chamar('POST', '/api/tenant/defensoria-exemplo/clientes',
      { token, corpo: { apelido: 'pessoa@exemplo.com' } });
    expect(recusado.status).toBe(422);
  });
  it('corpo gigante e JSON inválido são recusados sem derrubar o servidor', async () => {
    const grande = await fetch(`${base}/api/publico/verificar`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tenantId: 'x', numero: '9'.repeat(70_000) }),
    });
    expect([400, 413]).toContain(grande.status);
    const invalido = await fetch(`${base}/api/publico/verificar`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{quebrado',
    });
    expect(invalido.status).toBe(400);
    expect((await chamar('GET', '/api/saude')).status).toBe(200);
  });
});

describe('servidor SaaS — purga isolada e rate limit público (ESP-05)', () => {
  // Instância própria com relógio controlável: os limites por IP+tenant
  // não contaminam os demais testes e o bloqueio progressivo é provado
  // avançando o relógio, sem espera real.
  let relogio = Math.floor(Date.now() / 1_800_000) * 1_800_000 + 60_000;
  let base2;
  let servidor2;
  let estado2;
  beforeAll(async () => {
    ({ servidor: servidor2, estado: estado2 } = criarServidor({
      senhas: SENHAS, segredoCodigo: 'segredo-rate-limit', agora: () => relogio,
    }));
    await new Promise((resolve) => servidor2.listen(0, '127.0.0.1', resolve));
    base2 = `http://127.0.0.1:${servidor2.address().port}`;
  });
  afterAll(() => new Promise((resolve) => servidor2.close(resolve)));
  async function chamar2(metodo, rota, { token, corpo } = {}) {
    const resposta = await fetch(`${base2}${rota}`, {
      method: metodo,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    return { status: resposta.status, dados: await resposta.json(), cabecalhos: resposta.headers };
  }
  async function login2(usuario) {
    const r = await chamar2('POST', '/api/login', { corpo: { usuario, senha: SENHAS[usuario] } });
    expect(r.status).toBe(200);
    return r.dados.token;
  }

  it('admin purgando o próprio tenant NÃO apaga denúncia antiga do outro', async () => {
    const antiga = relogio - 400 * 86_400_000;
    for (const tenantId of ['defensoria-exemplo', 'advocacia-exemplo']) {
      estado2.denuncias.push({
        id: `den-antiga-${tenantId}`, tenantId, numero: '31922223333', relato: '',
        ocorrencias: 1, criadaEm: antiga, ultimaEm: antiga,
      });
    }
    const token = await login2('admin-defensoria');
    const purga = await chamar2('POST', '/api/tenant/defensoria-exemplo/purgar', { token });
    expect(purga.status).toBe(200);
    expect(purga.dados.removidas).toBe(1);
    const tokenAdvocacia = await login2('admin-advocacia');
    const restantes = await chamar2('GET', '/api/tenant/advocacia-exemplo/denuncias',
      { token: tokenAdvocacia });
    expect(restantes.dados.denuncias.map((d) => d.id)).toContain('den-antiga-advocacia-exemplo');
  });

  it('denunciar tem teto por IP+tenant: excesso responde 429 com Retry-After', async () => {
    let ultimo;
    for (let i = 0; i < 21; i += 1) {
      ultimo = await chamar2('POST', '/api/publico/denunciar', {
        corpo: { tenantId: 'advocacia-exemplo', numero: `119${String(20000000 + i)}`, relato: 'Golpe.' },
      });
      if (i < 20) expect(ultimo.status).toBe(201);
    }
    expect(ultimo.status).toBe(429);
    expect(ultimo.dados.erro).toBe('muitas-tentativas');
    expect(Number(ultimo.cabecalhos.get('retry-after'))).toBeGreaterThan(0);
    // Outro tenant, mesmo IP: limite é por IP+tenant, não global.
    const outro = await chamar2('POST', '/api/publico/denunciar', {
      corpo: { tenantId: 'defensoria-exemplo', numero: '31933334444', relato: 'Golpe.' },
    });
    expect(outro.status).toBe(201);
  });

  it('verificar tem teto por IP+tenant', async () => {
    let ultimo;
    for (let i = 0; i < 61; i += 1) {
      ultimo = await chamar2('POST', '/api/publico/verificar', {
        corpo: { tenantId: 'advocacia-exemplo', numero: '11988887777' },
      });
      if (i < 60) expect(ultimo.status).toBe(200);
    }
    expect(ultimo.status).toBe(429);
    expect(Number(ultimo.cabecalhos.get('retry-after'))).toBeGreaterThan(0);
  });

  it('validar-codigo: 5 erros bloqueiam progressivamente, nem o código certo passa', async () => {
    const certo = codigoRotativo('segredo-rate-limit', 'defensoria-exemplo', relogio).codigo;
    const errado = certo === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) {
      const r = await chamar2('POST', '/api/publico/validar-codigo', {
        corpo: { tenantId: 'defensoria-exemplo', codigo: errado },
      });
      expect(r.status).toBe(422);
    }
    const bloqueado = await chamar2('POST', '/api/publico/validar-codigo', {
      corpo: { tenantId: 'defensoria-exemplo', codigo: certo },
    });
    expect(bloqueado.status).toBe(429);
    expect(Number(bloqueado.cabecalhos.get('retry-after'))).toBeGreaterThan(0);
    // Passado o bloqueio, o uso legítimo volta (código da janela ainda vale).
    relogio += 61_000;
    const depois = await chamar2('POST', '/api/publico/validar-codigo', {
      corpo: { tenantId: 'defensoria-exemplo', codigo: certo },
    });
    expect(depois.status).toBe(200);
  });
});
