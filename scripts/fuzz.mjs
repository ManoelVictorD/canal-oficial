// Fuzzing (A46): entrada hostil nunca quebra, nunca fura a minimização
// LGPD e nunca faz um número não oficial virar "oficial".
import {
  codigoRotativo, estadoDemo, exportarTenant, normalizarCliente,
  normalizarTelefone, normalizarTenant, registrarAuditoria,
  registrarDenuncia, validarCodigo, validarImportacao, verificarNumero,
  verificarTrilha,
} from '../src/lib/canal.js';
let seed = 20261218;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ALF = 'abc019 .-/()@<>"\'\u0000áéç=+-';
const lixo = (m = 80) => Array.from({ length: Math.floor(rand() * m) }, () => ALF[Math.floor(rand() * ALF.length)]).join('');
const valor = () => {
  const r = rand();
  return r < 0.5 ? lixo() : r < 0.65 ? Math.floor(rand() * 1e9) - 5e8 : r < 0.75 ? null : r < 0.85 ? { nome: lixo(8) } : [lixo(8)];
};
let falhas = 0;
for (let i = 0; i < 2000; i += 1) {
  try {
    const estado = estadoDemo(1_765_000_000_000);
    const tenant = normalizarTenant({
      id: lixo(20), nome: rand() < 0.3 ? '123.456.789-09' : lixo(30),
      tipo: lixo(10), cidade: lixo(20), gratuito: valor(), aviso: lixo(60),
      senha: lixo(12), biometria: lixo(20), pix: lixo(20),
      canais: [
        { tipo: 'whatsapp', valor: lixo(16), rotulo: lixo(10) },
        { tipo: lixo(8), valor: lixo(30) },
        { tipo: 'site', valor: lixo(40) },
      ],
    });
    if (tenant && JSON.stringify(tenant).match(/senha|biometria|"pix"/)) throw new Error('campo proibido no tenant');
    const cliente = normalizarCliente({ apelido: rand() < 0.3 ? 'a@b.com' : lixo(30), canalPreferido: lixo(8) });
    if (cliente && cliente.apelido.includes('@')) throw new Error('e-mail aceito como apelido');
    const alvo = estado.tenants[0];
    const numero = lixo(18);
    const veredito = verificarNumero(alvo, numero, estado.denuncias);
    if (veredito.veredito === 'oficial'
      && !alvo.canais.some((c) => c.valor === normalizarTelefone(numero))) {
      throw new Error('número não oficial marcado como oficial');
    }
    registrarDenuncia(estado, alvo.id, numero, lixo(120), 1_765_000_000_000 + i);
    registrarDenuncia(estado, lixo(12), numero, lixo(40), 1_765_000_000_000);
    const codigo = codigoRotativo(lixo(16), alvo.id, 1_765_000_000_000 + i * 1000);
    const usados = new Set();
    validarCodigo('segredo-fuzz', alvo.id, codigo.codigo, 1_765_000_000_000, usados);
    validarCodigo('segredo-fuzz', alvo.id, lixo(8), 1_765_000_000_000, usados);
    registrarAuditoria(estado.auditoria, { ator: lixo(20), acao: lixo(20), tenantId: alvo.id, detalhe: lixo(80) }, 1_765_000_000_000 + i);
    if (!verificarTrilha(estado.auditoria).ok) throw new Error('trilha quebrou no fuzz');
    const exp = JSON.stringify(exportarTenant(estado, alvo.id));
    if (exp.includes('"senha"') || exp.includes('"biometria"') || exp.includes('"pix"')) throw new Error('exportou campo proibido');
    validarImportacao(valor());
    validarImportacao(lixo(300));
  } catch (e) { falhas += 1; console.error('FUZZ FALHOU:', e.message); }
}
if (falhas) { console.error(`FUZZ: ${falhas} falha(s)`); process.exit(1); }
console.log('FUZZ OK: 2000 iterações sem crash, sem furo na minimização LGPD e sem veredito oficial indevido.');
