# Contrato da API/MCP — Canal Oficial

Rotas/ferramentas detectadas no código: `/api/login`, `/api/logout`, `/api/publico/defensoria-exemplo`, `/api/publico/denunciar`, `/api/publico/nao-existe`, `/api/publico/validar-codigo`, `/api/publico/verificar`, `/api/saude`, `/api/tenant/advocacia-exemplo/clientes`, `/api/tenant/advocacia-exemplo/denuncias`, `/api/tenant/advocacia-exemplo/excluir`, `/api/tenant/advocacia-exemplo/exportar`, `/api/tenant/defensoria-exemplo/alertas`, `/api/tenant/defensoria-exemplo/auditoria`, `/api/tenant/defensoria-exemplo/clientes`, `/api/tenant/defensoria-exemplo/codigo`, `/api/tenant/defensoria-exemplo/denuncias`, `/api/tenant/defensoria-exemplo/excluir`, `/api/tenant/defensoria-exemplo/exportar`, `/api/tenant/defensoria-exemplo/purgar`, `/coverage`, `/dist`, `/usr/bin/chromium`, `/usr/bin/chromium-browser`, `/usr/bin/google-chrome`.

Regras do contrato (ESP-05): validação na borda, erro genérico sem
vazar interno, autenticação/autorização fail-closed onde há escrita,
rate limit e timeout em chamada externa, idempotência em escrita
repetível, request-id e log JSON sem PII, `/health` para liveness.
Mudança incompatível sobe a versão maior (SemVer) e entra no CHANGELOG.
Carga: `tests/carga.k6.js` (p95 < 500ms) quando há serviço HTTP.
