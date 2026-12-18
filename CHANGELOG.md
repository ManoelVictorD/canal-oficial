# Changelog — Canal Oficial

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
