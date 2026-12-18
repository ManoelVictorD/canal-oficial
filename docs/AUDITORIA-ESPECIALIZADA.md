# Auditoria especializada — nascimento 2026-12-18 (AUD-01–09)

Vereditos do construtor único na passada de nascimento; reprovação
corrige na mesma passada (o axe reprovou contraste do dourado em texto
pequeno e o token `--dourado-texto` corrigiu antes do fechamento).

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Selo de cartório contemporâneo (bordô/dourado/marfim, selo circular de veredito); guarda anti-paleta Armadaine em teste; screenshots 1440×900/768×1024/390×844 olhados |
| AUD-02 Layout visual | PASSA | Overflow 0 nos 3 viewports, sem sobreposição/corte nos screenshots olhados; baselines versionadas |
| AUD-03 UX/responsivo | PASSA | Tarefa principal (verificar número) na primeira tela; fluxo verificar→denunciar→painel→método exercitado no console-check; estados nomeados |
| AUD-04 Acessibilidade/performance | PASSA | Axe 0 serious/critical nos 3 viewports após correção de contraste; budget de bytes com ratchet |
| AUD-05 Front-end | PASSA | Sem innerHTML (lint reprova), UI ≤500 linhas, console silencioso 0 mensagens |
| AUD-06 Back-end | PASSA | Autorização e isolamento no servidor provados por HTTP adversarial (404 cross-tenant, 403 papel); scrypt, sessão com expiração, rate limit de login, limite de corpo |
| AUD-07 Full-stack | PASSA | Mesmo núcleo puro na UI e no servidor; contrato HTTP testado de ponta a ponta (público, login, tenant, LGPD) |
| AUD-08 Arsenal/referências | PASSA | docs/DESIGN.md referência→decisão→evidência (selo cartorial, TOTP, OWASP ASVS, LGPD) |
| AUD-09 Cético | PASSA | Mutantes dirigidos 4/4; fuzz 2000; limites honestos no README/THREAT-MODEL; canário plantado sem acessar a URL |
