// canal.js — núcleo puro do Canal Oficial (sem DOM, sem rede, sem relógio
// implícito: todo instante entra por parâmetro, o que torna cada regra
// testável e o código rotativo reproduzível em teste).
//
// Dor real (análise de mercado de 16/12/2026): a Defensoria Pública da
// União alertou em dezembro de 2026 que houve pelo menos 137 tentativas
// em 2026 usando nomes de defensores públicos federais, com link de
// videochamada que simula audiência e pede biometria, senhas e Pix.
// Os serviços da DPU são gratuitos e a confirmação é só pelo canal
// oficial. Este produto é a infraestrutura do escritório/defensoria para
// PROVAR qual é o seu canal oficial — não é um guia para a vítima.
//
// LGPD por desenho: nenhum dado pessoal real é aceito. Cliente cadastrado
// é só um apelido; CPF/CNPJ/e-mail/telefone pessoal são recusados na
// normalização, e campos de senha/biometria são descartados sempre.

export const FONTE = {
  nome: 'Alerta da Defensoria Pública da União (DPU) sobre falso defensor',
  fonteData: '2026-12-16',
  fato: 'Pelo menos 137 tentativas em 2026 usando nomes de defensores públicos federais, com link de videochamada que simula audiência e pede biometria, senhas e Pix; serviços da DPU são gratuitos e a confirmação é só pelo canal oficial.',
  validadeDias: 180,
};

export const PAPEIS = ['admin', 'operador', 'publico'];

// Matriz de autorização (a MESMA é aplicada no servidor — nunca só no
// cliente; o cliente apenas esconde o que o servidor recusaria).
const PERMISSOES = {
  'tenant:ler-publico': ['admin', 'operador', 'publico'],
  'numero:verificar': ['admin', 'operador', 'publico'],
  'denuncia:criar': ['admin', 'operador', 'publico'],
  'denuncia:listar': ['admin', 'operador'],
  // O código vigente NUNCA é público: se a página pública o exibisse,
  // o impostor leria o mesmo código e a prova se anularia (auditoria
  // cética 18/12). Só quem atende (admin/operador) lê; o público confere.
  'codigo:ler': ['admin', 'operador'],
  'alerta:listar': ['admin', 'operador'],
  'cliente:cadastrar': ['admin', 'operador'],
  'canal:editar': ['admin'],
  'tenant:editar': ['admin'],
  'auditoria:ler': ['admin'],
  'lgpd:exportar': ['admin'],
  'lgpd:excluir': ['admin'],
};

export function pode(papel, acao) {
  const lista = PERMISSOES[acao];
  return Array.isArray(lista) && lista.includes(papel);
}

const soDigitos = (v) => String(v ?? '').replace(/\D/g, '');

// Telefone brasileiro: aceita +55, parênteses, espaços e hífen.
// Retorna só dígitos nacionais (DDD + 8 ou 9 dígitos) ou null.
export function normalizarTelefone(valor) {
  let d = soDigitos(valor);
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return null;
  const ddd = Number(d.slice(0, 2));
  if (ddd < 11 || ddd > 99) return null;
  if (d.length === 11 && d[2] !== '9') return null; // celular tem 9 inicial
  if (/^(\d)\1+$/.test(d)) return null; // 11111111111 e afins
  return d;
}

export function formatarTelefone(digitos) {
  const d = normalizarTelefone(digitos);
  if (!d) return String(digitos ?? '');
  const numeroLocal = d.length === 11 ? `${d.slice(2, 7)}-${d.slice(7)}` : `${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${numeroLocal}`;
}

const RE_CPF = /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/;
const RE_CNPJ = /\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/;
const RE_EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;

function textoLimpo(valor, max) {
  if (typeof valor !== 'string') return null;
  const t = [...valor].map((c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c)).join('').replace(/\s+/g, ' ').trim();
  if (!t || t.length > max) return null;
  if (RE_CPF.test(t) || RE_CNPJ.test(t)) return null; // documento nunca é nome
  return t;
}

export const TIPOS_CANAL = ['whatsapp', 'telefone', 'email', 'site'];

// Um canal oficial: whatsapp/telefone são normalizados para dígitos;
// e-mail e site são validados de forma estrita (sem espaço, com domínio).
export function normalizarCanal(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  const tipo = TIPOS_CANAL.includes(bruto.tipo) ? bruto.tipo : null;
  if (!tipo) return null;
  const rotulo = textoLimpo(bruto.rotulo ?? '', 60) ?? tipo;
  let valor = null;
  if (tipo === 'whatsapp' || tipo === 'telefone') valor = normalizarTelefone(bruto.valor);
  else if (tipo === 'email') {
    const v = String(bruto.valor ?? '').trim().toLowerCase();
    valor = v.length <= 120 && RE_EMAIL.test(v) && !/\s/.test(v) ? v : null;
  } else {
    const v = String(bruto.valor ?? '').trim().toLowerCase();
    valor = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/[a-z0-9._~/-]*)?$/.test(v) && v.length <= 160 ? v : null;
  }
  if (!valor) return null;
  return { tipo, valor, rotulo };
}

const slug = (v) => String(v ?? '').toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);

// Tenant = um escritório/defensoria. Campos sensíveis (senha, biometria,
// pix) nunca entram: a normalização constrói um objeto novo, campo a campo.
export function normalizarTenant(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  const nome = textoLimpo(bruto.nome, 90);
  const id = slug(bruto.id ?? bruto.nome);
  if (!nome || !id) return null;
  const tipo = ['defensoria', 'advocacia', 'escritorio'].includes(bruto.tipo) ? bruto.tipo : 'escritorio';
  const cidade = textoLimpo(bruto.cidade ?? '', 60) ?? '';
  const canaisBrutos = Array.isArray(bruto.canais) ? bruto.canais.slice(0, 12) : [];
  const canais = [];
  const vistos = new Set();
  for (const c of canaisBrutos) {
    const canal = normalizarCanal(c);
    if (!canal) continue;
    const chave = `${canal.tipo}:${canal.valor}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    canais.push(canal);
  }
  if (canais.length === 0) return null; // sem canal oficial não há o que provar
  return {
    id, nome, tipo, cidade, canais,
    gratuito: bruto.gratuito === true,
    aviso: textoLimpo(bruto.aviso ?? '', 220) ?? '',
    demonstracao: bruto.demonstracao === true,
  };
}

// Cliente cadastrado para receber alerta: SÓ apelido (minimização LGPD).
// Qualquer tentativa de guardar documento/contato pessoal é recusada.
export function normalizarCliente(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  const apelido = textoLimpo(bruto.apelido, 40);
  if (!apelido || apelido.includes('@')) return null;
  if (normalizarTelefone(apelido)) return null; // apelido não é telefone
  const canalPreferido = TIPOS_CANAL.includes(bruto.canalPreferido) ? bruto.canalPreferido : 'whatsapp';
  return { apelido, canalPreferido };
}

// --- SHA-256 puro (mesmo resultado no navegador e no Node) -------------
const K256 = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function sha256Bytes(bytes) {
  const bitLen = bytes.length * 8;
  const total = Math.ceil((bytes.length + 9) / 64) * 64;
  const msg = new Uint8Array(total);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(total - 4, bitLen >>> 0);
  view.setUint32(total - 8, Math.floor(bitLen / 2 ** 32));
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;
  for (let bloco = 0; bloco < total; bloco += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(bloco + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + K256[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h = h.map((v, i) => (v + [a, b, c, d, e, f, g, hh][i]) >>> 0);
  }
  const saida = new Uint8Array(32);
  const vistaSaida = new DataView(saida.buffer);
  h.forEach((v, i) => vistaSaida.setUint32(i * 4, v));
  return saida;
}

const paraHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export function sha256Hex(texto) {
  return paraHex(sha256Bytes(new TextEncoder().encode(String(texto))));
}

// HMAC-SHA256 (RFC 2104) sobre o SHA-256 puro acima: o código rotativo é
// derivado com chave própria, não com hash de segredo concatenado —
// concatenação expõe o desenho a extensão de comprimento e mistura
// domínio; HMAC separa chave e mensagem por construção.
export function hmacSha256Hex(chave, mensagem) {
  const codificador = new TextEncoder();
  let chaveBytes = codificador.encode(String(chave));
  if (chaveBytes.length > 64) chaveBytes = sha256Bytes(chaveBytes);
  const bloco = new Uint8Array(64);
  bloco.set(chaveBytes);
  const interno = new Uint8Array(64 + codificador.encode(String(mensagem)).length);
  interno.set(bloco.map((b) => b ^ 0x36));
  interno.set(codificador.encode(String(mensagem)), 64);
  const externo = new Uint8Array(64 + 32);
  externo.set(bloco.map((b) => b ^ 0x5c));
  externo.set(sha256Bytes(interno), 64);
  return paraHex(sha256Bytes(externo));
}

// Comparação em tempo constante para códigos (não vaza prefixo por timing).
export function iguaisSeguro(a, b) {
  const x = String(a ?? ''); const y = String(b ?? '');
  let diff = x.length ^ y.length;
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i += 1) diff |= (x.charCodeAt(i % (x.length || 1)) || 0) ^ (y.charCodeAt(i % (y.length || 1)) || 0);
  return diff === 0 && x.length === y.length;
}

// --- Código de confirmação rotativo -------------------------------------
// Janela fixa (padrão 30 min): o código é derivado de segredo do tenant +
// janela. Quem atende pelo canal oficial lê o código vigente na página;
// o impostor não tem o segredo e não consegue gerar o código da janela.
// Validação aceita a janela atual e a imediatamente anterior (relógio do
// cliente atrasado), nunca janela futura nem antiga — e cada código só
// valida UMA vez (anti-replay via conjunto de usados do chamador).
export const JANELA_MINUTOS = 30;

function codigoDaJanela(segredo, tenantId, janela) {
  const hex = hmacSha256Hex(segredo, `canal-oficial:v2:${tenantId}:${janela}`);
  const numero = parseInt(hex.slice(0, 8), 16) % 1_000_000;
  return String(numero).padStart(6, '0');
}

export function codigoRotativo(segredo, tenantId, agoraMs, janelaMinutos = JANELA_MINUTOS) {
  const janelaMs = janelaMinutos * 60_000;
  const janela = Math.floor(agoraMs / janelaMs);
  const codigo = codigoDaJanela(segredo, tenantId, janela);
  return {
    codigo,
    codigoFormatado: `${codigo.slice(0, 3)} ${codigo.slice(3)}`,
    janela,
    validoDe: janela * janelaMs,
    validoAte: (janela + 1) * janelaMs,
    janelaMinutos,
  };
}

export function validarCodigo(segredo, tenantId, codigoInformado, agoraMs, usados, janelaMinutos = JANELA_MINUTOS) {
  const informado = soDigitos(codigoInformado);
  if (informado.length !== 6) return { ok: false, motivo: 'formato' };
  const janelaMs = janelaMinutos * 60_000;
  const janelaAtual = Math.floor(agoraMs / janelaMs);
  for (const janela of [janelaAtual, janelaAtual - 1]) {
    if (iguaisSeguro(informado, codigoDaJanela(segredo, tenantId, janela))) {
      const chave = `${tenantId}:${janela}:${informado}`;
      if (usados && usados.has(chave)) return { ok: false, motivo: 'replay', janela };
      if (usados) usados.add(chave);
      return { ok: true, motivo: 'valido', janela, janelaAnterior: janela !== janelaAtual };
    }
  }
  // Distingue expirado (já foi válido) de simplesmente errado, sem aceitar.
  for (let janela = janelaAtual - 2; janela >= janelaAtual - 48; janela -= 1) {
    if (iguaisSeguro(informado, codigoDaJanela(segredo, tenantId, janela))) {
      return { ok: false, motivo: 'expirado', janela };
    }
  }
  return { ok: false, motivo: 'invalido' };
}

// --- Verificação "este número é oficial?" -------------------------------
export function verificarNumero(tenant, numeroInformado, denuncias = []) {
  const numero = normalizarTelefone(numeroInformado);
  if (!tenant || !numero) {
    return { veredito: 'invalido', numero: null, roteiro: ['Confira o número digitado: use DDD + número, como aparece na tela da ligação ou da mensagem.'] };
  }
  const oficial = tenant.canais.some(
    (c) => (c.tipo === 'whatsapp' || c.tipo === 'telefone') && c.valor === numero,
  );
  if (oficial) {
    return {
      veredito: 'oficial', numero,
      roteiro: [
        `Este número é um canal oficial de ${tenant.nome}.`,
        'Mesmo assim, peça o código de confirmação a quem atende e confira aqui: o código vigente não é publicado nesta página, só quem atende pelo canal oficial sabe lê-lo.',
        tenant.gratuito
          ? 'O atendimento é gratuito: se pedirem Pix, senha ou biometria, desligue — não é o canal oficial falando.'
          : 'Se pedirem senha, biometria ou pagamento fora do contrato, desligue e ligue de volta para o número oficial.',
      ],
    };
  }
  const denunciado = denuncias.some((d) => d.tenantId === tenant.id && d.numero === numero);
  if (denunciado) {
    return {
      veredito: 'impostor-conhecido', numero,
      roteiro: [
        `Este número já foi denunciado como impostor se passando por ${tenant.nome}.`,
        'Não clique em link de videochamada, não faça biometria, não informe senha e não faça Pix.',
        'Bloqueie o número, guarde prints com data e hora e registre a denúncia nesta página.',
        'Precisa falar com o escritório? Use somente os canais oficiais listados aqui.',
      ],
    };
  }
  return {
    veredito: 'desconhecido', numero,
    roteiro: [
      `Este número NÃO está na lista de canais oficiais de ${tenant.nome}.`,
      'Trate como suspeito: não clique em link de audiência, não faça biometria, não informe senha e não faça Pix.',
      'Desligue e ligue você mesmo para o número oficial listado nesta página.',
      'Se a pessoa insistiu se passando pelo escritório, registre a denúncia aqui para alertar os demais clientes.',
    ],
  };
}

// --- Denúncia de impostor + alerta local aos clientes -------------------
// O alerta é um mecanismo LOCAL e testável (fila de alertas por apelido);
// nenhum envio real acontece sem credencial/configuração do escritório.
// Tetos por tenant (mesma ordem de grandeza da importação): a rota pública
// não pode encher a memória com denúncias/alertas sem limite (ESP-05).
export const LIMITE_DENUNCIAS_POR_TENANT = 500;
export const LIMITE_ALERTAS_POR_TENANT = 5000;
export const LIMITE_CLIENTES_POR_TENANT = 500;

export function registrarDenuncia(estado, tenantId, numeroInformado, relato, agoraMs) {
  const numero = normalizarTelefone(numeroInformado);
  if (!numero) return { ok: false, motivo: 'numero-invalido' };
  const tenant = estado.tenants.find((t) => t.id === tenantId);
  if (!tenant) return { ok: false, motivo: 'tenant-inexistente' };
  if (tenant.canais.some((c) => c.valor === numero)) return { ok: false, motivo: 'numero-oficial' };
  const relatoLimpo = textoLimpo(relato ?? '', 280) ?? '';
  const existente = estado.denuncias.find((d) => d.tenantId === tenantId && d.numero === numero);
  if (existente) {
    existente.ocorrencias += 1;
    existente.ultimaEm = agoraMs;
    return { ok: true, denuncia: existente, duplicada: true, alertas: [] };
  }
  const doTenant = estado.denuncias.filter((d) => d.tenantId === tenantId).length;
  if (doTenant >= LIMITE_DENUNCIAS_POR_TENANT) return { ok: false, motivo: 'limite-denuncias' };
  const denuncia = {
    id: `den-${sha256Hex(`${tenantId}:${numero}`).slice(0, 10)}`,
    tenantId, numero, relato: relatoLimpo, ocorrencias: 1,
    criadaEm: agoraMs, ultimaEm: agoraMs,
  };
  estado.denuncias.push(denuncia);
  const vagasAlerta = Math.max(0, LIMITE_ALERTAS_POR_TENANT
    - estado.alertas.filter((a) => a.tenantId === tenantId).length);
  const alertas = (estado.clientes[tenantId] ?? []).slice(0, vagasAlerta).map((cliente) => ({
    id: `al-${sha256Hex(`${denuncia.id}:${cliente.apelido}`).slice(0, 10)}`,
    tenantId, denunciaId: denuncia.id, apelido: cliente.apelido,
    canalPreferido: cliente.canalPreferido, criadaEm: agoraMs, estado: 'pendente-local',
    mensagem: `Alerta ${tenant.nome}: o número ${formatarTelefone(numero)} foi denunciado como impostor. Não clique em link de audiência, não faça biometria, não informe senha e não faça Pix. Confirme sempre pelo canal oficial.`,
  }));
  estado.alertas.push(...alertas);
  return { ok: true, denuncia, duplicada: false, alertas };
}

// --- Trilha de auditoria encadeada por hash -----------------------------
export function registrarAuditoria(trilha, evento, agoraMs) {
  const anterior = trilha.length ? trilha[trilha.length - 1].hash : 'GENESIS';
  const registro = {
    seq: trilha.length + 1,
    em: agoraMs,
    ator: textoLimpo(evento?.ator ?? '', 60) ?? 'sistema',
    acao: textoLimpo(evento?.acao ?? '', 60) ?? 'evento',
    tenantId: slug(evento?.tenantId ?? '') || null,
    detalhe: textoLimpo(evento?.detalhe ?? '', 200) ?? '',
    anterior,
  };
  registro.hash = sha256Hex(JSON.stringify({ ...registro }));
  trilha.push(registro);
  return registro;
}

export function verificarTrilha(trilha) {
  if (!Array.isArray(trilha)) return { ok: false, motivo: 'formato' };
  let anterior = 'GENESIS';
  for (let i = 0; i < trilha.length; i += 1) {
    const r = trilha[i];
    if (!r || r.seq !== i + 1 || r.anterior !== anterior) return { ok: false, motivo: 'elo-quebrado', seq: i + 1 };
    const { hash, ...resto } = r;
    if (!iguaisSeguro(hash, sha256Hex(JSON.stringify(resto)))) return { ok: false, motivo: 'hash-divergente', seq: r.seq };
    anterior = hash;
  }
  return { ok: true, registros: trilha.length };
}

// --- LGPD: exportação, exclusão e retenção ------------------------------
export function exportarTenant(estado, tenantId) {
  const tenant = estado.tenants.find((t) => t.id === tenantId);
  if (!tenant) return null;
  return {
    exportadoDe: 'canal-oficial',
    tenant,
    clientes: estado.clientes[tenantId] ?? [],
    denuncias: estado.denuncias.filter((d) => d.tenantId === tenantId),
    alertas: estado.alertas.filter((a) => a.tenantId === tenantId),
    auditoria: estado.auditoria.filter((r) => r.tenantId === tenantId),
  };
}

export function excluirTenant(estado, tenantId) {
  const antes = estado.tenants.length;
  estado.tenants = estado.tenants.filter((t) => t.id !== tenantId);
  if (estado.tenants.length === antes) return false;
  delete estado.clientes[tenantId];
  estado.denuncias = estado.denuncias.filter((d) => d.tenantId !== tenantId);
  estado.alertas = estado.alertas.filter((a) => a.tenantId !== tenantId);
  return true;
}

// Retenção: denúncia sem nova ocorrência há mais de N dias sai da base
// ativa (minimização); o registro de auditoria da purga fica na trilha.
// Com tenantId, a purga é SÓ daquele tenant — admin de um escritório
// nunca apaga denúncia de outro (isolamento multi-tenant, ESP-05).
// Sem tenantId, é a varredura global de retenção (uso interno/teste).
export function purgarDenunciasAntigas(estado, agoraMs, opcoes = {}) {
  const { tenantId = null, retencaoDias = 365 } = typeof opcoes === 'number'
    ? { retencaoDias: opcoes } : opcoes;
  const limite = agoraMs - retencaoDias * 86_400_000;
  const antes = estado.denuncias.length;
  estado.denuncias = estado.denuncias.filter(
    (d) => d.ultimaEm >= limite || (tenantId && d.tenantId !== tenantId),
  );
  return antes - estado.denuncias.length;
}

export function validarImportacao(bruto) {
  let dados = bruto;
  if (typeof bruto === 'string') {
    if (bruto.length > 200_000) return null;
    try { dados = JSON.parse(bruto); } catch { return null; }
  }
  if (!dados || typeof dados !== 'object' || !Array.isArray(dados.tenants)) return null;
  const tenants = dados.tenants.slice(0, 50).map(normalizarTenant).filter(Boolean);
  if (tenants.length === 0) return null;
  const ids = new Set(tenants.map((t) => t.id));
  if (ids.size !== tenants.length) return null; // id duplicado = importação recusada
  const denuncias = (Array.isArray(dados.denuncias) ? dados.denuncias : [])
    .filter((d) => d && ids.has(d.tenantId) && normalizarTelefone(d.numero))
    .slice(0, 500)
    .map((d) => ({
      id: `den-${sha256Hex(`${d.tenantId}:${normalizarTelefone(d.numero)}`).slice(0, 10)}`,
      tenantId: d.tenantId, numero: normalizarTelefone(d.numero),
      relato: textoLimpo(d.relato ?? '', 280) ?? '',
      ocorrencias: Math.max(1, Math.min(9999, Math.floor(Number(d.ocorrencias) || 1))),
      criadaEm: Number(d.criadaEm) || 0, ultimaEm: Number(d.ultimaEm) || 0,
    }));
  const clientes = {};
  if (dados.clientes && typeof dados.clientes === 'object') {
    for (const id of ids) {
      const lista = Array.isArray(dados.clientes[id]) ? dados.clientes[id] : [];
      clientes[id] = lista.slice(0, 500).map(normalizarCliente).filter(Boolean);
    }
  }
  const auditoria = Array.isArray(dados.auditoria) ? dados.auditoria : [];
  if (auditoria.length && !verificarTrilha(auditoria).ok) return null; // trilha adulterada não importa
  return { tenants, denuncias, clientes, alertas: [], auditoria };
}

export function resumo(estado) {
  return {
    tenants: estado.tenants.length,
    canaisOficiais: estado.tenants.reduce((s, t) => s + t.canais.length, 0),
    denuncias: estado.denuncias.length,
    ocorrencias: estado.denuncias.reduce((s, d) => s + d.ocorrencias, 0),
    alertasPendentes: estado.alertas.filter((a) => a.estado === 'pendente-local').length,
    clientes: Object.values(estado.clientes).reduce((s, l) => s + l.length, 0),
  };
}

// Demonstração: dados FICTÍCIOS e marcados como demonstração. Nenhum
// número real de escritório, defensor ou cliente entra aqui.
export function estadoDemo(agoraMs) {
  const estado = {
    tenants: [
      normalizarTenant({
        id: 'defensoria-exemplo', nome: 'Defensoria Exemplo (demonstração)', tipo: 'defensoria',
        cidade: 'Belo Horizonte/MG', gratuito: true, demonstracao: true,
        aviso: 'Atendimento gratuito. Nunca pedimos Pix, senha ou biometria por mensagem ou videochamada.',
        canais: [
          { tipo: 'whatsapp', valor: '(31) 90000-1000', rotulo: 'WhatsApp oficial (fictício)' },
          { tipo: 'telefone', valor: '(31) 3000-1000', rotulo: 'Telefone oficial (fictício)' },
          { tipo: 'site', valor: 'https://defensoria-exemplo.invalid', rotulo: 'Site oficial (fictício)' },
        ],
      }),
      normalizarTenant({
        id: 'advocacia-exemplo', nome: 'Advocacia Exemplo (demonstração)', tipo: 'advocacia',
        cidade: 'São Paulo/SP', gratuito: false, demonstracao: true,
        aviso: 'Honorários só por contrato assinado. Nunca pedimos senha ou biometria.',
        canais: [
          { tipo: 'whatsapp', valor: '(11) 90000-2000', rotulo: 'WhatsApp oficial (fictício)' },
          { tipo: 'email', valor: 'contato@advocacia-exemplo.invalid', rotulo: 'E-mail oficial (fictício)' },
        ],
      }),
    ],
    clientes: {
      'defensoria-exemplo': [
        { apelido: 'Cliente A (fictício)', canalPreferido: 'whatsapp' },
        { apelido: 'Cliente B (fictício)', canalPreferido: 'telefone' },
      ],
      'advocacia-exemplo': [{ apelido: 'Cliente C (fictício)', canalPreferido: 'email' }],
    },
    denuncias: [], alertas: [], auditoria: [],
  };
  registrarDenuncia(estado, 'defensoria-exemplo', '(31) 98888-7777',
    'Ligou se passando por defensor e mandou link de audiência pedindo Pix (relato fictício de demonstração).', agoraMs);
  registrarAuditoria(estado.auditoria, { ator: 'sistema', acao: 'demo-semeada', tenantId: null, detalhe: 'Dados fictícios de demonstração carregados.' }, agoraMs);
  return estado;
}
