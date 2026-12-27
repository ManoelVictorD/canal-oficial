// main.js — interface do Canal Oficial (demonstração local).
// A mesma lógica pura de src/lib/canal.js roda aqui e no servidor SaaS
// (src/server.mjs), onde a autorização por papel/tenant é imposta.
// Nesta página (GitHub Pages) os dados são fictícios, ficam só no
// navegador e nenhum envio real acontece. Sem innerHTML com dado:
// toda estrutura nasce de createElement + textContent.
import {
  FONTE, codigoRotativo, estadoDemo, exportarTenant, formatarTelefone,
  normalizarCliente, pode, registrarAuditoria, registrarDenuncia, resumo,
  validarCodigo, verificarNumero, verificarTrilha,
} from './lib/canal.js';
import { ehCifrado, lerCifrado, removerCifrado, salvarCifrado } from './lib/cofre.js';

const CHAVE = 'canal-oficial-v1';
// Segredo apenas da demonstração local (o servidor usa o dele, por
// ambiente/gerado). Não protege nada real nesta página.
const SEGREDO_DEMO = 'demonstracao-local-sem-valor-real';
const app = document.getElementById('app');
const toast = document.getElementById('toast');
const codigosUsados = new Set();
let papelAtual = 'admin';

// ESP-13: estado persistido só cifrado (AES-GCM, src/lib/cofre.js).
// Legado em claro carrega e migra na primeira gravação; envelope
// cifrado decifra de forma assíncrona sem ser sobrescrito antes.
const COFRE_DB = 'cofre-canal-oficial';
let persistenciaPronta = true;
function brutoSalvo() {
  try { return localStorage.getItem(CHAVE); } catch { return null; }
}
function estadoDeTexto(texto) {
  try {
    const dados = JSON.parse(texto);
    if (dados && Array.isArray(dados.tenants) && dados.tenants.length) return dados;
  } catch { /* dado local corrompido: segue com a demonstração */ }
  return null;
}
function carregarClaro() {
  const bruto = brutoSalvo();
  if (bruto && ehCifrado(bruto)) { persistenciaPronta = false; return null; }
  return bruto ? estadoDeTexto(bruto) : null;
}
let estado = carregarClaro() ?? estadoDemo(Date.now());
let tenantAtualId = estado.tenants[0]?.id;

let filaSalvar = Promise.resolve();
function salvar() {
  if (!persistenciaPronta) return;
  const texto = JSON.stringify(estado);
  filaSalvar = filaSalvar.then(async () => {
    if (!await salvarCifrado(localStorage, CHAVE, texto, COFRE_DB)) {
      avisar('Não consegui guardar cifrado neste aparelho. Exporte os dados para não perder o trabalho.');
    }
  });
}
function apagarDados() {
  if (!confirm('Apagar os dados deste aparelho? O texto cifrado e a chave serão removidos.')) return;
  persistenciaPronta = false;
  filaSalvar = filaSalvar.then(async () => {
    await removerCifrado(localStorage, CHAVE, COFRE_DB);
    estado = estadoDemo(Date.now());
    tenantAtualId = estado.tenants[0]?.id;
    persistenciaPronta = true;
    renderizar();
    avisar('Dados deste aparelho apagados.');
  });
}
function avisar(texto) {
  toast.textContent = texto;
  toast.classList.add('visivel');
  setTimeout(() => toast.classList.remove('visivel'), 3600);
}
function el(tag, classe, texto) {
  const no = document.createElement(tag);
  if (classe) no.className = classe;
  if (texto != null) no.textContent = texto;
  return no;
}
function tenantAtual() {
  return estado.tenants.find((t) => t.id === tenantAtualId) ?? estado.tenants[0];
}
function hora(ms) {
  return new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
function dataHora(ms) {
  return new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function seletorTenant() {
  const rotulo = el('label', null, 'Escritório / defensoria');
  rotulo.htmlFor = 'tenant';
  const select = el('select');
  select.id = 'tenant';
  for (const t of estado.tenants) {
    const opcao = el('option', null, t.nome);
    opcao.value = t.id;
    if (t.id === tenantAtualId) opcao.selected = true;
    select.append(opcao);
  }
  select.addEventListener('change', () => { tenantAtualId = select.value; renderizar(); });
  const caixa = el('div');
  caixa.append(rotulo, select);
  return caixa;
}

function cartaoCanais(tenant) {
  const cartao = el('section', 'cartao destaque');
  cartao.append(el('p', 'rotulo', 'Canais oficiais'));
  cartao.append(el('h2', null, tenant.nome));
  if (tenant.cidade) cartao.append(el('p', null, tenant.cidade));
  for (const canal of tenant.canais) {
    const linha = el('div', 'canal');
    linha.append(el('span', null, canal.rotulo));
    const valor = (canal.tipo === 'whatsapp' || canal.tipo === 'telefone')
      ? formatarTelefone(canal.valor) : canal.valor;
    linha.append(el('strong', null, valor));
    cartao.append(linha);
  }
  if (tenant.aviso) cartao.append(el('p', 'aviso', tenant.aviso));
  if (tenant.demonstracao) cartao.append(el('p', 'vazio', 'Dados fictícios de demonstração, nenhum canal real.'));
  return cartao;
}

function cartaoCodigo(tenant) {
  // O código vigente NÃO é exibido aqui: publicado na página pública, o
  // impostor leria o mesmo código e a prova se anularia (auditoria cética
  // 18/12/2026). Quem lê é quem atende, no painel autenticado; nesta
  // página o código informado é apenas conferido.
  const cartao = el('section', 'cartao');
  cartao.append(el('p', 'rotulo', 'Código de confirmação'));
  cartao.append(el('h2', null, 'Peça o código a quem atende'));
  cartao.append(el('p', null,
    'O código gira a cada 30 minutos e não é publicado nesta página, '
    + 'se fosse, o impostor leria o mesmo código. Quem atende pelo canal '
    + 'oficial lê o código vigente no painel do escritório. Peça o código '
    + 'a quem ligou e confira aqui: se não souber ou não conferir, desligue.'));
  const rotulo = el('label', null, 'Conferir um código informado');
  rotulo.htmlFor = 'codigo-informado';
  const entrada = el('input');
  entrada.id = 'codigo-informado';
  entrada.inputMode = 'numeric';
  entrada.autocomplete = 'off';
  entrada.placeholder = 'Ex.: 123 456';
  const botao = el('button', 'secundario', 'Conferir código');
  const resultado = el('div');
  botao.addEventListener('click', () => {
    const r = validarCodigo(SEGREDO_DEMO, tenant.id, entrada.value, Date.now(), codigosUsados);
    resultado.replaceChildren(el('p', r.ok ? 'sucesso' : 'erro',
      r.ok ? 'Código válido e ainda não usado. Boa confirmação.'
        : r.motivo === 'replay' ? 'Este código já foi usado uma vez, código repetido não confirma nada. Peça o código vigente.'
          : r.motivo === 'expirado' ? 'Código expirado: ele já foi válido em janela anterior. Peça o código vigente a quem atende.'
            : 'Código não confere. Não continue a conversa por esse canal.'));
  });
  cartao.append(rotulo, entrada, botao, resultado);
  return cartao;
}

const TEXTO_SELO = {
  oficial: 'CANAL OFICIAL',
  'impostor-conhecido': 'IMPOSTOR CONHECIDO',
  desconhecido: 'NÃO É OFICIAL',
  invalido: 'NÚMERO INVÁLIDO',
};

function cartaoVerificar(tenant) {
  const cartao = el('section', 'cartao destaque');
  cartao.append(el('p', 'rotulo', 'Este número é oficial?'));
  cartao.append(el('h2', null, 'Confira antes de responder'));
  cartao.append(el('p', null,
    'Digite o número que ligou ou mandou mensagem se passando pelo escritório. '
    + 'O veredito compara com a lista oficial e com as denúncias registradas.'));
  const rotulo = el('label', null, 'Número suspeito (com DDD)');
  rotulo.htmlFor = 'numero-suspeito';
  const entrada = el('input');
  entrada.id = 'numero-suspeito';
  entrada.inputMode = 'tel';
  entrada.autocomplete = 'off';
  entrada.placeholder = 'Ex.: (31) 98888-7777';
  const botao = el('button', null, 'Verificar número');
  const saida = el('div');
  botao.addEventListener('click', () => {
    const r = verificarNumero(tenant, entrada.value, estado.denuncias);
    const caixa = el('div', 'veredito');
    caixa.append(el('div', `selo ${r.veredito}`, TEXTO_SELO[r.veredito]));
    const lista = el('ol', 'roteiro');
    for (const passo of r.roteiro) lista.append(el('li', null, passo));
    caixa.append(lista);
    saida.replaceChildren(caixa);
  });
  cartao.append(rotulo, entrada, botao, saida);
  return cartao;
}

function cartaoDenunciar(tenant) {
  const cartao = el('section', 'cartao');
  cartao.append(el('p', 'rotulo', 'Denunciar impostor'));
  cartao.append(el('h2', null, 'Registre e alerte os clientes'));
  cartao.append(el('p', null,
    'A denúncia entra na lista de impostores conhecidos e gera alerta local '
    + 'para cada cliente cadastrado (nesta demonstração, sem envio real).'));
  const rotuloNumero = el('label', null, 'Número do impostor (com DDD)');
  rotuloNumero.htmlFor = 'numero-impostor';
  const numero = el('input');
  numero.id = 'numero-impostor';
  numero.inputMode = 'tel';
  numero.placeholder = 'Ex.: (31) 97777-6666';
  const rotuloRelato = el('label', null, 'O que aconteceu? (sem dados pessoais)');
  rotuloRelato.htmlFor = 'relato';
  const relato = el('textarea');
  relato.id = 'relato';
  relato.placeholder = 'Ex.: mandou link de audiência e pediu Pix.';
  const botao = el('button', null, 'Registrar denúncia');
  const saida = el('div');
  botao.addEventListener('click', () => {
    const r = registrarDenuncia(estado, tenant.id, numero.value, relato.value, Date.now());
    if (!r.ok) {
      saida.replaceChildren(el('p', 'erro',
        r.motivo === 'numero-oficial'
          ? 'Dados recusados: este número é um canal oficial, denúncia não registrada.'
          : 'Dados recusados: confira o número (DDD + número) e tente de novo.'));
      return;
    }
    registrarAuditoria(estado.auditoria,
      { ator: 'publico', acao: 'denuncia:criar', tenantId: tenant.id, detalhe: `Denúncia ${r.denuncia.id}.` }, Date.now());
    salvar();
    saida.replaceChildren(el('p', 'sucesso', r.duplicada
      ? `Número já denunciado: ocorrência somada (agora ${r.denuncia.ocorrencias}).`
      : `Denúncia registrada. ${r.alertas.length} alerta(s) local(is) gerado(s) para os clientes cadastrados.`));
    avisar('Denúncia registrada com selo.');
  });
  cartao.append(rotuloNumero, numero, rotuloRelato, relato, botao, saida);
  return cartao;
}

function paginaVerificar() {
  const tenant = tenantAtual();
  const frag = document.createDocumentFragment();
  frag.append(el('h1', null, 'O canal verdadeiro tem selo. O impostor, não.'));
  frag.append(el('p', 'lede',
    'Falso advogado e falso defensor usam foto, nome e até videochamada de audiência '
    + 'para pedir biometria, senha e Pix. Aqui o escritório prova qual é o canal dele: '
    + 'lista oficial, código de confirmação que gira a cada 30 minutos e veredito na hora.'));
  frag.append(seletorTenant());
  const grade = el('div', 'grade');
  grade.append(cartaoCanais(tenant), cartaoCodigo(tenant), cartaoVerificar(tenant), cartaoDenunciar(tenant));
  frag.append(grade);
  return frag;
}

function tabela(cabecalhos, linhas, textoVazio) {
  if (!linhas.length) return el('p', 'vazio', textoVazio);
  const rolagem = el('div', 'rolagem');
  const tab = el('table');
  const thead = el('thead');
  const tr = el('tr');
  for (const c of cabecalhos) tr.append(el('th', null, c));
  thead.append(tr);
  const tbody = el('tbody');
  for (const linha of linhas) {
    const trLinha = el('tr');
    for (const celula of linha) trLinha.append(el('td', null, String(celula)));
    tbody.append(trLinha);
  }
  tab.append(thead, tbody);
  rolagem.append(tab);
  return rolagem;
}

function paginaPainel() {
  const tenant = tenantAtual();
  const frag = document.createDocumentFragment();
  frag.append(el('h1', null, 'Painel do escritório'));
  frag.append(el('p', 'lede',
    'Visão do tenant: denúncias, alertas locais, clientes (só apelido) e trilha de '
    + 'auditoria encadeada. No servidor SaaS, papel e isolamento entre tenants são '
    + 'impostos no servidor, aqui o seletor de papel só demonstra a matriz.'));
  frag.append(seletorTenant());
  const rotuloPapel = el('label', null, 'Papel (demonstração da matriz de autorização)');
  rotuloPapel.htmlFor = 'papel';
  const selectPapel = el('select');
  selectPapel.id = 'papel';
  for (const papel of ['admin', 'operador', 'publico']) {
    const opcao = el('option', null, papel);
    opcao.value = papel;
    if (papel === papelAtual) opcao.selected = true;
    selectPapel.append(opcao);
  }
  selectPapel.addEventListener('change', () => { papelAtual = selectPapel.value; renderizar(); });
  frag.append(rotuloPapel, selectPapel);

  const r = resumo(estado);
  const metricas = el('div', 'metricas');
  for (const [valor, nome] of [[r.tenants, 'tenants'], [r.canaisOficiais, 'canais oficiais'],
    [r.denuncias, 'números impostores'], [r.alertasPendentes, 'alertas locais pendentes']]) {
    const caixa = el('div', 'metrica');
    caixa.append(el('strong', null, String(valor)), el('span', null, nome));
    metricas.append(caixa);
  }
  frag.append(metricas);

  if (pode(papelAtual, 'codigo:ler')) {
    const codigo = codigoRotativo(SEGREDO_DEMO, tenant.id, Date.now());
    frag.append(el('h2', null, 'Código vigente (só quem atende lê)'));
    const caixa = el('div', 'codigo', codigo.codigoFormatado);
    caixa.setAttribute('aria-label', `Código de confirmação ${codigo.codigo.split('').join(' ')}`);
    frag.append(caixa);
    frag.append(el('p', null,
      `Válido até às ${hora(codigo.validoAte)} (janela de ${codigo.janelaMinutos} minutos). `
      + 'Leia este código para o cliente conferir na página pública. '
      + 'Nunca publique o código: publicado, o impostor lê o mesmo código.'));
  } else {
    frag.append(el('p', 'aviso', 'O papel público não lê o código vigente, no servidor, esta rota responde 401/403.'));
  }

  if (pode(papelAtual, 'denuncia:listar')) {
    frag.append(el('h2', null, 'Denúncias deste tenant'));
    frag.append(tabela(['Número impostor', 'Ocorrências', 'Última', 'Relato'],
      estado.denuncias.filter((d) => d.tenantId === tenant.id)
        .map((d) => [formatarTelefone(d.numero), d.ocorrencias, dataHora(d.ultimaEm), d.relato || '-']),
      'Nenhuma denúncia ainda para este tenant.'));
    frag.append(el('h2', null, 'Alertas locais gerados'));
    frag.append(tabela(['Cliente (apelido)', 'Canal preferido', 'Estado', 'Mensagem'],
      estado.alertas.filter((a) => a.tenantId === tenant.id)
        .map((a) => [a.apelido, a.canalPreferido, a.estado, a.mensagem]),
      'Nenhum alerta gerado ainda.'));
  } else {
    frag.append(el('p', 'aviso', 'O papel público não lista denúncias nem alertas, no servidor, esta rota responde 403.'));
  }

  if (pode(papelAtual, 'cliente:cadastrar')) {
    frag.append(el('h2', null, 'Cadastrar cliente para alerta (só apelido, LGPD)'));
    const rotulo = el('label', null, 'Apelido do cliente');
    rotulo.htmlFor = 'apelido';
    const entrada = el('input');
    entrada.id = 'apelido';
    entrada.placeholder = 'Ex.: Cliente D (fictício)';
    const botao = el('button', 'secundario', 'Cadastrar cliente');
    const saida = el('div');
    botao.addEventListener('click', () => {
      const cliente = normalizarCliente({ apelido: entrada.value });
      if (!cliente) {
        saida.replaceChildren(el('p', 'erro', 'Dados recusados: apelido não pode ser documento, e-mail ou telefone.'));
        return;
      }
      (estado.clientes[tenant.id] ??= []).push(cliente);
      salvar();
      avisar(`Cliente ${cliente.apelido} cadastrado.`);
      renderizar();
    });
    frag.append(rotulo, entrada, botao, saida);
    frag.append(tabela(['Apelido', 'Canal preferido'],
      (estado.clientes[tenant.id] ?? []).map((c) => [c.apelido, c.canalPreferido]),
      'Nenhum cliente cadastrado.'));
  }

  if (pode(papelAtual, 'auditoria:ler')) {
    const integridade = verificarTrilha(estado.auditoria);
    frag.append(el('h2', null, 'Trilha de auditoria'));
    frag.append(el('p', integridade.ok ? 'sucesso' : 'erro',
      integridade.ok ? `Trilha íntegra: ${integridade.registros} registro(s) encadeados por hash.`
        : 'Trilha com elo quebrado, investigar antes de confiar.'));
    frag.append(tabela(['#', 'Quando', 'Ator', 'Ação', 'Detalhe'],
      estado.auditoria.slice(-12).map((x) => [x.seq, dataHora(x.em), x.ator, x.acao, x.detalhe]),
      'Trilha vazia.'));
  }

  if (pode(papelAtual, 'lgpd:exportar')) {
    const botao = el('button', 'secundario', 'Exportar dados do tenant (LGPD)');
    botao.addEventListener('click', () => {
      const dados = exportarTenant(estado, tenant.id);
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
      const link = el('a');
      link.href = URL.createObjectURL(blob);
      link.download = `canal-oficial-${tenant.id}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      avisar('Exportação gerada.');
    });
    frag.append(botao);
  }
  if (pode(papelAtual, 'lgpd:excluir')) {
    const botaoApagar = el('button', 'secundario', 'Apagar dados deste aparelho (LGPD)');
    botaoApagar.addEventListener('click', apagarDados);
    frag.append(botaoApagar);
  }
  return frag;
}

function paginaMetodo() {
  const frag = document.createDocumentFragment();
  frag.append(el('h1', null, 'Método e fontes'));
  frag.append(el('p', 'lede', `${FONTE.nome}, levantamento de ${FONTE.fonteData}. ${FONTE.fato}`));
  const cartao = el('section', 'cartao');
  cartao.append(el('h2', null, 'Como a prova funciona'));
  const lista = el('ol', 'roteiro');
  for (const passo of [
    'O escritório publica a lista fechada de canais oficiais (números, e-mail e site). O que não está na lista não é oficial.',
    'Um código de confirmação gira a cada 30 minutos a partir de um segredo do tenant e nunca é publicado na página pública (publicado, o impostor leria o mesmo código). Quem atende pelo canal oficial lê o código vigente no painel autenticado; o cliente só confere o código informado.',
    'Código vale uma única vez: repetido (replay) ou de janela antiga (expirado) é recusado com motivo nomeado.',
    'Número denunciado entra na lista de impostores conhecidos e gera alerta local para cada cliente cadastrado por apelido.',
    'Toda ação relevante entra numa trilha de auditoria encadeada por hash, adulterar um registro quebra o elo seguinte.',
    'Papéis admin, operador e público têm matriz única de autorização, imposta no servidor SaaS; cada usuário pertence a um tenant e não enxerga outro.',
    'LGPD por desenho: cliente é só apelido, documento/contato pessoal é recusado, há exportação, exclusão e retenção com purga.',
  ]) lista.append(el('li', null, passo));
  cartao.append(lista);
  frag.append(cartao);
  frag.append(el('p', 'aviso',
    'Limite honesto: esta página é demonstração com dados fictícios e código local. '
    + 'O produto executável é o servidor (npm run server), com segredo por ambiente, '
    + 'sessão com expiração, limite de tentativas de login e autorização no servidor.'));
  return frag;
}

function renderizar() {
  const rota = location.hash.replace('#/', '') || '';
  document.title = rota === 'painel'
    ? 'Painel de canais cadastrados | Canal Oficial'
    : rota === 'metodo'
      ? 'Método de prova do canal | Canal Oficial'
      : 'Canal Oficial: prove o canal do escritório contra o falso advogado';
  app.setAttribute('aria-busy', 'false');
  app.replaceChildren(
    rota === 'painel' ? paginaPainel() : rota === 'metodo' ? paginaMetodo() : paginaVerificar(),
  );
}
window.addEventListener('hashchange', renderizar);
if (brutoSalvo() && !ehCifrado(brutoSalvo())) salvar();
if (!persistenciaPronta) {
  lerCifrado(localStorage, CHAVE, COFRE_DB).then((texto) => {
    const dados = texto ? estadoDeTexto(texto) : null;
    if (dados) { estado = dados; tenantAtualId = estado.tenants[0]?.id; }
    persistenciaPronta = true;
    renderizar();
  });
}
renderizar();
