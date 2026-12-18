# Changelog — Canal Oficial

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
