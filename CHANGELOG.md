# Changelog — Canal Oficial

## 1.0.4 — 21/12/2026 (CLS da varredura semanal, ESP-04/ESP-15)

- Estado carregando reserva a altura da viewport: o rodapé nasce
  abaixo da dobra e não é empurrado na renderização (CLS celular
  0,181 e tablet 0,105 para 0,0000 medido), com regressão nomeada em
  `tests/regressao-cls-mobile-2026-12-21.test.js`.

## 1.0.3 — 18/12/2026 (especialista segurança ofensiva, ESP-11)

- Correção explorável: a **mesma senha** abria `admin-defensoria`,
  `operador-defensoria` e `admin-advocacia` — quem recebia a senha do
  papel menor escalava para admin e cruzava o tenant. Agora cada
  usuário tem senha própria e distinta (variáveis
  `CANAL_SENHA_ADMIN_DEFENSORIA`, `CANAL_SENHA_OPERADOR_DEFENSORIA`,
  `CANAL_SENHA_ADMIN_ADVOCACIA`); demo local gera três efêmeras
  distintas; produção/homologação é fail-closed sem as três (≥12,
  distintas) e sem `CANAL_SEGREDO_CODIGO` ≥32, com allowlist de
  ambientes/apelidos; a antiga `CANAL_ADMIN_SENHA` compartilhada é
  recusada. Regressão adversarial: senha de um usuário não autentica
  outro papel nem outro tenant.
- Residuais do mesmo parecer: `/api/saude` pública mínima (sem
  contagens cross-tenant); login com custo uniforme (usuário
  inexistente paga o mesmo scrypt e recebe a mesma resposta);
  `POST /api/logout` revoga a sessão na hora; auditoria do tenant não
  devolve registros globais (`tenantId: null`); mapa de rate limit
  público não cresce com tenant arbitrário; código rotativo derivado
  por HMAC-SHA256 (vetor conhecido em teste); aviso explícito na
  subida de que o estado é em memória e some no restart. Orçamento de
  bytes recalibrado pelo medido (76359 B, margem de 5% — menor que os
  15% originais) pelo crescimento nomeado desta correção de segurança.

## 1.0.2 — 18/12/2026 (especialista back-end/API, ESP-05)

- Correção de isolamento: a purga de retenção (`POST /api/tenant/:id/purgar`)
  apagava denúncia antiga de TODOS os tenants; agora tem escopo do tenant
  da sessão, provado por teste adversarial cruzado (unitário + HTTP).
- Rotas públicas com rate limit por IP+tenant (verificar 60/min, denunciar
  20/min, validar-código 30/min; excesso responde 429 com `Retry-After`) e
  bloqueio progressivo no validar-código (5 erros → 1 min, dobrando até
  30 min; acerto zera), fechando a força bruta no código de 6 dígitos.
- Tetos de coleção por tenant (500 denúncias, 5000 alertas, 500 clientes) e
  poda de sessões expiradas/códigos anti-replay de janela antiga.

## 1.0.1 — 18/12/2026 (auditoria cética especializada)

- Correção AUD-06/AUD-09: o código de confirmação vigente era exibido na
  página pública e devolvido pelo endpoint público — o impostor leria o
  mesmo código e a prova se anularia. Agora o código só é lido por quem
  atende, autenticado (`GET /api/tenant/:id/codigo`, papel `codigo:ler`
  admin/operador, leitura auditada; sem token 401, outro tenant 404), e a
  página pública apenas confere o código informado. Testes adversários
  novos cobrem a ausência do código na resposta pública.

## 1.0.0 — 18/12/2026

- Nascimento completo (lote GitHub de 18/12/2026, tipo Nuvem/SaaS):
  página pública de verificação por tenant, código de confirmação
  rotativo de 30 minutos com anti-replay e motivo de recusa, veredito
  sobre número com roteiro, denúncia de impostor com alerta local aos
  clientes (só apelido), servidor multi-tenant com papéis e isolamento
  impostos no servidor, trilha de auditoria encadeada, LGPD por desenho
  (exportação/exclusão/retenção), identidade selo de cartório
  contemporâneo (bordô/dourado/marfim), testes unitários + integração
  HTTP adversarial + fuzz + mutação dirigida, axe/visual/console-zero
  em 3 viewports e CI completo de segurança.
