// server.mjs — servidor SaaS local do Canal Oficial (Node puro, sem
// dependência de runtime). Multi-tenant com isolamento no servidor:
// cada usuário autenticado pertence a UM tenant e um papel
// (admin/operador); o público só lê a página de verificação, verifica
// número e denuncia. Autorização é decidida AQUI, nunca só no cliente.
//
// Uso: npm run server   (http://127.0.0.1:4174)
// Credencial POR USUÁRIO (papel + tenant): admin-defensoria,
// operador-defensoria e admin-advocacia têm senhas DISTINTAS — a senha
// do operador nunca abre o admin nem o outro tenant (ESP-11). Na demo
// local (CANAL_AMBIENTE ausente/desenvolvimento) três senhas efêmeras
// distintas são geradas na subida e impressas uma única vez no terminal
// local. Em produção/homologação a subida é fail-closed: exige
// CANAL_SENHA_ADMIN_DEFENSORIA, CANAL_SENHA_OPERADOR_DEFENSORIA,
// CANAL_SENHA_ADMIN_ADVOCACIA (distintas, ≥12) e CANAL_SEGREDO_CODIGO
// (≥32) por variável de ambiente, atrás de HTTPS (docs/architecture.md).
// A antiga CANAL_ADMIN_SENHA compartilhada é recusada de propósito.
import { createServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  LIMITE_CLIENTES_POR_TENANT, codigoRotativo, estadoDemo, excluirTenant,
  exportarTenant, normalizarCliente, normalizarTenant, pode,
  purgarDenunciasAntigas, registrarAuditoria, registrarDenuncia,
  validarCodigo, verificarNumero, verificarTrilha,
} from './lib/canal.js';

// Rate limit das rotas públicas por IP+tenant (ESP-05): verificar é
// leitura barata, denunciar é escrita, validar-código protege um código
// de 6 dígitos — cada um com teto próprio por minuto, generoso para o
// uso legítimo (pessoa conferindo/denunciando) e fatal para força bruta.
const LIMITES_PUBLICOS = {
  verificar: { max: 60, janelaMs: 60_000 },
  denunciar: { max: 20, janelaMs: 60_000 },
  'validar-codigo': { max: 30, janelaMs: 60_000 },
};
// Bloqueio progressivo do validar-codigo: a cada 5 códigos errados do
// mesmo IP+tenant, bloqueia 1 min, depois 2, 4, ... até 30 min. Acerto
// zera a contagem. Sem isso, 10^6 códigos caberiam na janela de 30 min.
const FALHAS_PARA_BLOQUEIO = 5;
const BLOQUEIO_BASE_MS = 60_000;
const BLOQUEIO_MAX_MS = 30 * 60_000;

const PORTA = Number(process.env.CANAL_PORTA ?? 4174);
const SESSAO_MS = 8 * 60 * 60 * 1000;
const LIMITE_CORPO = 64 * 1024;
const SENHA_MINIMA = 12;
const SEGREDO_MINIMO = 32;

// Um usuário por papel/tenant, cada um com a SUA variável de ambiente.
// Compartilhar senha entre papéis anula o isolamento por sessão: quem
// recebe a senha menor (operador) escalaria para admin e cruzaria o
// tenant. Por isso duplicidade é erro de configuração, não opção.
export const USUARIOS = [
  { usuario: 'admin-defensoria', papel: 'admin', tenantId: 'defensoria-exemplo', variavel: 'CANAL_SENHA_ADMIN_DEFENSORIA' },
  { usuario: 'operador-defensoria', papel: 'operador', tenantId: 'defensoria-exemplo', variavel: 'CANAL_SENHA_OPERADOR_DEFENSORIA' },
  { usuario: 'admin-advocacia', papel: 'admin', tenantId: 'advocacia-exemplo', variavel: 'CANAL_SENHA_ADMIN_ADVOCACIA' },
];

// Allowlist de ambientes com apelidos mapeados: grafia de produção
// nunca cai no caminho de demo (fail-open por apelido), e ambiente
// desconhecido recusa a subida em vez de adivinhar.
/** @type {Map<string, string>} */
const AMBIENTES = new Map();
for (const apelido of ['producao', 'produção', 'production', 'prod', 'prd']) AMBIENTES.set(apelido, 'producao');
for (const apelido of ['homologacao', 'homologação', 'staging', 'qa', 'hml']) AMBIENTES.set(apelido, 'homologacao');
for (const apelido of ['desenvolvimento', 'development', 'dev', 'local', 'demo', 'teste', 'test']) AMBIENTES.set(apelido, 'desenvolvimento');

function validarSenhas(senhas) {
  for (const { usuario, variavel } of USUARIOS) {
    const senha = senhas?.[usuario];
    if (typeof senha !== 'string' || senha.length < SENHA_MINIMA) {
      throw new Error(`Senha de ${usuario} ausente ou curta: defina ${variavel} com ao menos ${SENHA_MINIMA} caracteres.`);
    }
  }
  if (new Set(USUARIOS.map(({ usuario }) => senhas[usuario])).size !== USUARIOS.length) {
    throw new Error('As senhas dos usuários devem ser distintas entre papéis e tenants.');
  }
  return Object.fromEntries(USUARIOS.map(({ usuario }) => [usuario, senhas[usuario]]));
}

/**
 * Resolve a configuração de credenciais do ambiente, fail-closed:
 * produção/homologação exige as três senhas próprias e o segredo do
 * código; demo local gera efêmeras distintas. Configuração parcial
 * (algumas variáveis sim, outras não) é recusada em qualquer ambiente.
 * @param {Record<string, string | undefined>} [env]
 */
export function resolverConfiguracao(env = process.env) {
  if (env.CANAL_ADMIN_SENHA) {
    throw new Error('CANAL_ADMIN_SENHA (senha compartilhada) não é mais aceita: '
      + `defina ${USUARIOS.map((u) => u.variavel).join(', ')} com senhas distintas.`);
  }
  const bruto = String(env.CANAL_AMBIENTE ?? env.NODE_ENV ?? 'desenvolvimento').trim().toLowerCase();
  const ambiente = AMBIENTES.get(bruto);
  if (!ambiente) {
    throw new Error(`CANAL_AMBIENTE desconhecido ("${bruto}"): use desenvolvimento, homologacao ou producao.`);
  }
  const doAmbiente = Object.fromEntries(
    USUARIOS.map(({ usuario, variavel }) => [usuario, env[variavel]]),
  );
  const definidas = USUARIOS.filter(({ usuario }) => doAmbiente[usuario]).length;
  const exigeDoAmbiente = ambiente !== 'desenvolvimento';
  let senhas;
  let senhasGeradas = false;
  if (definidas === USUARIOS.length) {
    senhas = validarSenhas(doAmbiente);
  } else if (definidas > 0 || exigeDoAmbiente) {
    // Parcial ou produção sem tudo: validarSenhas nomeia a que falta.
    senhas = validarSenhas(doAmbiente);
  } else {
    senhas = validarSenhas(Object.fromEntries(
      USUARIOS.map(({ usuario }) => [usuario, randomBytes(18).toString('base64url')]),
    ));
    senhasGeradas = true;
  }
  let segredoCodigo = env.CANAL_SEGREDO_CODIGO;
  let segredoGerado = false;
  if (segredoCodigo) {
    if (segredoCodigo.length < SEGREDO_MINIMO) {
      throw new Error(`CANAL_SEGREDO_CODIGO curto: use ao menos ${SEGREDO_MINIMO} caracteres (ex.: openssl rand -hex 32).`);
    }
  } else if (exigeDoAmbiente) {
    throw new Error(`CANAL_SEGREDO_CODIGO ausente: obrigatório em ${ambiente} (ex.: openssl rand -hex 32).`);
  } else {
    segredoCodigo = randomBytes(32).toString('hex');
    segredoGerado = true;
  }
  return { ambiente, senhas, senhasGeradas, segredoCodigo, segredoGerado };
}

function hashSenha(senha, sal) {
  return scryptSync(String(senha), sal, 32).toString('hex');
}

// Usuários de demonstração (um admin e um operador por tenant demo),
// cada um com a própria senha — nunca do repositório, nunca repetida.
export function criarUsuarios(senhas) {
  const validadas = validarSenhas(senhas);
  const usuarios = new Map();
  for (const { usuario, papel, tenantId } of USUARIOS) {
    const sal = randomBytes(12).toString('hex');
    usuarios.set(usuario, {
      usuario, papel, tenantId, sal, hash: hashSenha(validadas[usuario], sal),
    });
  }
  return usuarios;
}

/** @param {{ senhas?: Record<string, string>, segredoCodigo?: string, agora?: () => number }} [opcoes] */
export function criarServidor({ senhas, segredoCodigo, agora = () => Date.now() } = {}) {
  const estado = estadoDemo(agora());
  // Sem senhas explícitas (uso embutido/teste), gera três efêmeras
  // distintas — o caminho de subida real passa por resolverConfiguracao.
  const usuarios = criarUsuarios(senhas ?? Object.fromEntries(
    USUARIOS.map(({ usuario }) => [usuario, randomBytes(18).toString('base64url')]),
  ));
  const segredo = segredoCodigo ?? randomBytes(32).toString('hex');
  // Usuário fictício para o login pagar o mesmo scrypt quando o usuário
  // não existe — sem isso, o tempo de resposta enumera contas válidas.
  const salFicticio = randomBytes(12).toString('hex');
  const hashFicticio = hashSenha(randomBytes(18).toString('base64url'), salFicticio);
  const sessoes = new Map(); // token -> { usuario, papel, tenantId, expiraEm }
  const codigosUsados = new Set();
  const tentativasLogin = new Map(); // ip -> { n, ate }
  const usoPublico = new Map(); // rota:ip:tenant -> { n, janelaInicio }
  const falhasCodigo = new Map(); // ip:tenant -> { falhas, bloqueios, bloqueadoAte }

  const auditar = (ator, acao, tenantId, detalhe) =>
    registrarAuditoria(estado.auditoria, { ator, acao, tenantId, detalhe }, agora());

  function responder(res, status, corpo, extras = {}) {
    const texto = JSON.stringify(corpo);
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      ...extras,
    });
    res.end(texto);
  }

  function responder429(res, retryAfterMs) {
    const segundos = Math.max(1, Math.ceil(retryAfterMs / 1000));
    return responder(res, 429, { erro: 'muitas-tentativas', tenteEmSegundos: segundos },
      { 'retry-after': String(segundos) });
  }

  // Janela fixa por rota+IP+tenant. Devolve ms até liberar, ou 0 se pode.
  // Entradas vencidas são podadas para o mapa não crescer sem limite.
  function limitarPublico(req, rotaPublica, tenantId) {
    const { max, janelaMs } = LIMITES_PUBLICOS[rotaPublica];
    const ip = req.socket.remoteAddress ?? 'local';
    // Tenant inexistente cai num balde único: texto arbitrário do
    // cliente na chave faria o mapa crescer sem limite dentro da
    // janela (DoS de memória lento). Tenant real mantém teto próprio.
    const tenantChave = estado.tenants.some((t) => t.id === tenantId) ? tenantId : 'inexistente';
    const chave = `${rotaPublica}:${ip}:${tenantChave}`;
    const instante = agora();
    if (usoPublico.size > 1_000) {
      for (const [k, v] of usoPublico) {
        if (instante - v.janelaInicio >= janelaMs) usoPublico.delete(k);
      }
    }
    let uso = usoPublico.get(chave);
    if (!uso || instante - uso.janelaInicio >= janelaMs) {
      uso = { n: 0, janelaInicio: instante };
      usoPublico.set(chave, uso);
    }
    uso.n += 1;
    return uso.n > max ? uso.janelaInicio + janelaMs - instante : 0;
  }

  function chaveCodigo(req, tenantId) {
    return `${req.socket.remoteAddress ?? 'local'}:${tenantId}`;
  }

  function lerCorpo(req) {
    return new Promise((resolve, reject) => {
      const partes = [];
      let total = 0;
      req.on('data', (parte) => {
        total += parte.length;
        // Acima do limite, drena sem guardar (não destrói o socket: o
        // cliente recebe o 413 limpo em vez de conexão cortada).
        if (total <= LIMITE_CORPO) partes.push(parte);
      });
      req.on('end', () => {
        if (total > LIMITE_CORPO) { reject(Object.assign(new Error('corpo-grande'), { status: 413 })); return; }
        if (total === 0) { resolve({}); return; }
        try { resolve(JSON.parse(Buffer.concat(partes).toString('utf8'))); }
        catch { reject(Object.assign(new Error('json-invalido'), { status: 400 })); }
      });
      req.on('error', reject);
    });
  }

  function sessaoDe(req) {
    const cabecalho = req.headers.authorization ?? '';
    const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : '';
    const sessao = sessoes.get(token);
    if (!sessao) return null;
    if (sessao.expiraEm < agora()) { sessoes.delete(token); return null; }
    return sessao;
  }

  // Portão de autorização: papel + isolamento de tenant. Acesso a outro
  // tenant responde 404 (não confirma existência) — isolamento provado
  // por teste adversarial em tests/servidor.test.js.
  function autorizar(req, res, acao, tenantId) {
    const sessao = sessaoDe(req);
    if (!sessao) { responder(res, 401, { erro: 'nao-autenticado' }); return null; }
    if (tenantId && sessao.tenantId !== tenantId) { responder(res, 404, { erro: 'nao-encontrado' }); return null; }
    if (!pode(sessao.papel, acao)) { responder(res, 403, { erro: 'sem-permissao', acao }); return null; }
    return sessao;
  }

  async function tratar(req, res) {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const rota = url.pathname;
    const metodo = req.method ?? 'GET';
    try {
      if (metodo === 'GET' && rota === '/api/saude') {
        // Saúde pública mínima: contagens globais cross-tenant aqui
        // vazariam volume de denúncias/alertas/clientes de todos os
        // tenants para qualquer visitante (ESP-11). Número é dado do
        // tenant, lido autenticado nas rotas dele.
        return responder(res, 200, { ok: true, servico: 'canal-oficial' });
      }
      // Página pública de verificação (sem autenticação, só leitura).
      const publico = rota.match(/^\/api\/publico\/([a-z0-9-]+)$/);
      if (metodo === 'GET' && publico) {
        const tenant = estado.tenants.find((t) => t.id === publico[1]);
        if (!tenant) return responder(res, 404, { erro: 'nao-encontrado' });
        // O código vigente NÃO vai na resposta pública: publicado, o
        // impostor leria o mesmo código e a prova se anularia. O público
        // só confere (POST /api/publico/validar-codigo); quem lê é quem
        // atende, autenticado (GET /api/tenant/:id/codigo).
        return responder(res, 200, { tenant });
      }
      if (metodo === 'POST' && rota === '/api/publico/verificar') {
        const corpo = await lerCorpo(req);
        const espera = limitarPublico(req, 'verificar', corpo.tenantId);
        if (espera) return responder429(res, espera);
        const tenant = estado.tenants.find((t) => t.id === corpo.tenantId);
        if (!tenant) return responder(res, 404, { erro: 'nao-encontrado' });
        return responder(res, 200, verificarNumero(tenant, corpo.numero, estado.denuncias));
      }
      if (metodo === 'POST' && rota === '/api/publico/denunciar') {
        const corpo = await lerCorpo(req);
        const espera = limitarPublico(req, 'denunciar', corpo.tenantId);
        if (espera) return responder429(res, espera);
        const resultado = registrarDenuncia(estado, corpo.tenantId, corpo.numero, corpo.relato, agora());
        if (!resultado.ok) return responder(res, 422, { erro: resultado.motivo });
        auditar('publico', 'denuncia:criar', corpo.tenantId, `Denúncia ${resultado.denuncia.id} (${resultado.alertas.length} alertas locais).`);
        return responder(res, 201, { denuncia: resultado.denuncia, alertasGerados: resultado.alertas.length, duplicada: resultado.duplicada });
      }
      if (metodo === 'POST' && rota === '/api/publico/validar-codigo') {
        const corpo = await lerCorpo(req);
        const espera = limitarPublico(req, 'validar-codigo', corpo.tenantId);
        if (espera) return responder429(res, espera);
        const tenant = estado.tenants.find((t) => t.id === corpo.tenantId);
        if (!tenant) return responder(res, 404, { erro: 'nao-encontrado' });
        const chave = chaveCodigo(req, tenant.id);
        const registro = falhasCodigo.get(chave) ?? { falhas: 0, bloqueios: 0, bloqueadoAte: 0 };
        if (registro.bloqueadoAte > agora()) {
          return responder429(res, registro.bloqueadoAte - agora());
        }
        // Poda anti-replay: código de janela antiga nunca volta a valer.
        const janelaAtual = Math.floor(agora() / (30 * 60_000));
        for (const usado of codigosUsados) {
          if (Number(usado.split(':')[1]) < janelaAtual - 1) codigosUsados.delete(usado);
        }
        const resultado = validarCodigo(segredo, tenant.id, corpo.codigo, agora(), codigosUsados);
        if (resultado.ok) {
          falhasCodigo.delete(chave);
        } else {
          registro.falhas += 1;
          if (registro.falhas >= FALHAS_PARA_BLOQUEIO) {
            registro.bloqueadoAte = agora()
              + Math.min(BLOQUEIO_MAX_MS, BLOQUEIO_BASE_MS * 2 ** registro.bloqueios);
            registro.bloqueios += 1;
            registro.falhas = 0;
            auditar('publico', 'codigo:bloqueado', tenant.id,
              'Validação de código bloqueada temporariamente por excesso de erros.');
          }
          falhasCodigo.set(chave, registro);
        }
        return responder(res, resultado.ok ? 200 : 422, resultado);
      }
      if (metodo === 'POST' && rota === '/api/login') {
        const ip = req.socket.remoteAddress ?? 'local';
        const registro = tentativasLogin.get(ip) ?? { n: 0, ate: 0 };
        if (registro.ate > agora()) return responder429(res, registro.ate - agora());
        const corpo = await lerCorpo(req);
        const usuario = usuarios.get(String(corpo.usuario ?? ''));
        // Custo uniforme: usuário inexistente paga o mesmo scrypt
        // contra sal/hash fictícios e recebe a mesma resposta — nem o
        // tempo nem o corpo enumeram quais contas existem.
        const sal = usuario?.sal ?? salFicticio;
        const hashEsperado = usuario?.hash ?? hashFicticio;
        const hashCalculado = hashSenha(corpo.senha ?? '', sal);
        const confere = Boolean(usuario)
          && timingSafeEqual(Buffer.from(hashCalculado), Buffer.from(hashEsperado));
        if (!confere) {
          registro.n += 1;
          if (registro.n >= 5) { registro.ate = agora() + 60_000; registro.n = 0; }
          tentativasLogin.set(ip, registro);
          auditar('anonimo', 'login:recusado', null, 'Tentativa de login recusada.');
          return responder(res, 401, { erro: 'credencial-invalida' });
        }
        tentativasLogin.delete(ip);
        for (const [t, s] of sessoes) if (s.expiraEm < agora()) sessoes.delete(t);
        const token = randomBytes(24).toString('base64url');
        sessoes.set(token, {
          usuario: usuario.usuario, papel: usuario.papel, tenantId: usuario.tenantId,
          expiraEm: agora() + SESSAO_MS,
        });
        auditar(usuario.usuario, 'login', usuario.tenantId, 'Login aceito.');
        return responder(res, 200, { token, papel: usuario.papel, tenantId: usuario.tenantId });
      }
      if (metodo === 'POST' && rota === '/api/logout') {
        // Revogação imediata da sessão apresentada (token vazado não
        // espera as 8 h de expiração). Sem sessão, 401 uniforme.
        const sessao = sessaoDe(req);
        if (!sessao) return responder(res, 401, { erro: 'nao-autenticado' });
        sessoes.delete((req.headers.authorization ?? '').slice(7));
        auditar(sessao.usuario, 'logout', sessao.tenantId, 'Sessão revogada.');
        return responder(res, 200, { ok: true });
      }
      // Rotas autenticadas do tenant da sessão.
      const doTenant = rota.match(/^\/api\/tenant\/([a-z0-9-]+)\/(denuncias|alertas|clientes|auditoria|exportar|excluir|purgar|codigo)$/);
      if (doTenant) {
        const [, tenantId, recurso] = doTenant;
        if (metodo === 'GET' && recurso === 'codigo') {
          const sessao = autorizar(req, res, 'codigo:ler', tenantId);
          if (!sessao) return;
          const codigo = codigoRotativo(segredo, tenantId, agora());
          auditar(sessao.usuario, 'codigo:ler', tenantId, 'Código vigente lido por quem atende.');
          return responder(res, 200, {
            codigoConfirmacao: codigo.codigoFormatado, codigoValidoAte: codigo.validoAte,
          });
        }
        if (metodo === 'GET' && recurso === 'denuncias') {
          if (!autorizar(req, res, 'denuncia:listar', tenantId)) return;
          return responder(res, 200, { denuncias: estado.denuncias.filter((d) => d.tenantId === tenantId) });
        }
        if (metodo === 'GET' && recurso === 'alertas') {
          if (!autorizar(req, res, 'alerta:listar', tenantId)) return;
          return responder(res, 200, { alertas: estado.alertas.filter((a) => a.tenantId === tenantId) });
        }
        if (metodo === 'POST' && recurso === 'clientes') {
          const sessao = autorizar(req, res, 'cliente:cadastrar', tenantId);
          if (!sessao) return;
          const cliente = normalizarCliente(await lerCorpo(req));
          if (!cliente) return responder(res, 422, { erro: 'cliente-recusado' });
          const lista = (estado.clientes[tenantId] ??= []);
          if (lista.length >= LIMITE_CLIENTES_POR_TENANT) {
            return responder(res, 422, { erro: 'limite-clientes' });
          }
          lista.push(cliente);
          auditar(sessao.usuario, 'cliente:cadastrar', tenantId, `Cliente ${cliente.apelido} cadastrado (só apelido).`);
          return responder(res, 201, { cliente });
        }
        if (metodo === 'GET' && recurso === 'auditoria') {
          if (!autorizar(req, res, 'auditoria:ler', tenantId)) return;
          return responder(res, 200, {
            // Só registros do próprio tenant: registros globais
            // (tenantId null, ex.: login recusado) não vazam para
            // admin de tenant nenhum; a integridade é da trilha toda.
            trilha: estado.auditoria.filter((r) => r.tenantId === tenantId),
            integridade: verificarTrilha(estado.auditoria),
          });
        }
        if (metodo === 'GET' && recurso === 'exportar') {
          const sessao = autorizar(req, res, 'lgpd:exportar', tenantId);
          if (!sessao) return;
          auditar(sessao.usuario, 'lgpd:exportar', tenantId, 'Exportação LGPD gerada.');
          return responder(res, 200, exportarTenant(estado, tenantId));
        }
        if (metodo === 'POST' && recurso === 'purgar') {
          const sessao = autorizar(req, res, 'lgpd:excluir', tenantId);
          if (!sessao) return;
          const removidas = purgarDenunciasAntigas(estado, agora(), { tenantId });
          auditar(sessao.usuario, 'lgpd:purgar', tenantId, `${removidas} denúncia(s) fora da retenção removidas.`);
          return responder(res, 200, { removidas });
        }
        if (metodo === 'DELETE' && recurso === 'excluir') {
          const sessao = autorizar(req, res, 'lgpd:excluir', tenantId);
          if (!sessao) return;
          const ok = excluirTenant(estado, tenantId);
          auditar(sessao.usuario, 'lgpd:excluir', tenantId, ok ? 'Tenant excluído.' : 'Exclusão sem efeito.');
          return responder(res, ok ? 200 : 404, { excluido: ok });
        }
      }
      if (metodo === 'PUT' && rota.match(/^\/api\/tenant\/([a-z0-9-]+)$/)) {
        const tenantId = rota.split('/')[3];
        const sessao = autorizar(req, res, 'tenant:editar', tenantId);
        if (!sessao) return;
        const atualizado = normalizarTenant({ ...(await lerCorpo(req)), id: tenantId });
        if (!atualizado) return responder(res, 422, { erro: 'tenant-recusado' });
        const indice = estado.tenants.findIndex((t) => t.id === tenantId);
        if (indice < 0) return responder(res, 404, { erro: 'nao-encontrado' });
        estado.tenants[indice] = atualizado;
        auditar(sessao.usuario, 'tenant:editar', tenantId, 'Canais oficiais atualizados.');
        return responder(res, 200, { tenant: atualizado });
      }
      return responder(res, 404, { erro: 'rota-inexistente' });
    } catch (erro) {
      return responder(res, erro.status ?? 500, { erro: erro.status ? erro.message : 'erro-interno' });
    }
  }

  return { servidor: createServer(tratar), estado, usuarios };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  // Fail-closed: configuração inválida/incompleta derruba a subida com
  // o nome da variável que falta — nunca sobe com credencial fraca,
  // compartilhada ou gerada em produção.
  const config = resolverConfiguracao(process.env);
  const { servidor } = criarServidor({ senhas: config.senhas, segredoCodigo: config.segredoCodigo });
  servidor.listen(PORTA, '127.0.0.1', () => {
    console.log(`Canal Oficial (ambiente: ${config.ambiente}) em http://127.0.0.1:${PORTA}/api/saude`);
    // Estado 100% em memória nesta versão: sessões, denúncias e trilha
    // somem no restart. Aviso explícito na subida para ninguém operar
    // achando que há persistência (desenho em docs/architecture.md).
    console.warn('AVISO: estado em memória — sessões, denúncias e auditoria somem ao reiniciar. '
      + 'Produção pede banco com isolamento por tenant (docs/architecture.md).');
    if (config.senhasGeradas) {
      console.log('Senhas efêmeras desta execução demo (distintas por usuário, não versionadas):');
      for (const { usuario } of USUARIOS) console.log(`  ${usuario}: ${config.senhas[usuario]}`);
    } else {
      console.log(`Usuários: ${USUARIOS.map((u) => u.usuario).join(', ')} (senhas do ambiente)`);
    }
  });
}
