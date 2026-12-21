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

## Passada cética independente — 18/12/2026 05:30 (frente C, auditor ≠ construtor)

Método: HEAD remoto relido via API e conferido com o clone (limpo);
demo ao vivo baixada byte a byte e servida localmente (hashes dos assets
iguais aos do build do HEAD), screenshots frescos 1440/768/390 + página
inteira olhados com rubrica (sobreposição, fora de card, corte, overflow,
colisão, contraste, identidade); console e axe medidos na captura;
fluxos exercitados (código certo/errado, número oficial/suspeito/
impostor conhecido/inválido, denúncia com payload XSS, rotas painel e
método); suíte completa local (40/40), lint, typecheck, build,
qa-visual (axe/console/overflow/estados) e perf-budget.

**Refutação que prosperou (AUD-06/AUD-09, bloqueante, corrigida na
mesma passada):** o código de confirmação vigente era exibido na página
pública e devolvido por `GET /api/publico/:tenant` — o impostor leria o
mesmo código e a prova se anularia; a afirmação "o impostor não consegue
gerá-lo" não se sustentava como publicado. Correção 1.0.1: código só é
lido por quem atende, autenticado (`GET /api/tenant/:id/codigo`, papel
`codigo:ler` admin/operador, leitura na trilha de auditoria; sem token
401, outro tenant 404); página pública apenas confere o código
informado; painel mostra o código a quem atende com aviso de nunca
publicar. Testes adversários novos: resposta pública sem nenhum campo
de código, 401 sem token, 404 cross-tenant, operador lê e valida uma
única vez (replay 422). Baseline visual desktop atualizada após olhar
os screenshots novos; qa-visual verde de novo.

| Auditor | Veredito | Evidência da passada cética |
|---|---|---|
| AUD-01 | PASSA | Selo cartorial bordô/dourado/marfim com serifada; sem gêmeo com caixa-que-avisa (litoral/boia, corte físico) nem padrão genérico nos screenshots olhados |
| AUD-02 | PASSA | 3 viewports + página inteira olhados: zero sobreposição/corte/fora de card; overflow horizontal 0 medido |
| AUD-03 | PASSA | Fluxos exercitados de verdade com vereditos corretos (oficial/não oficial/impostor conhecido/inválido); painel e método navegáveis |
| AUD-04 | PASSA | Axe 0 violações nos 3 viewports na captura fresca; perf-budget dentro do teto |
| AUD-05 | PASSA | Console 0 mensagens na captura e na interação; XSS na denúncia não executou nem injetou nó; zero innerHTML com dado |
| AUD-06 | PASSA após correção | Refutação do código público prosperou e foi corrigida (acima); scrypt, sessão com expiração, 404 cross-tenant, 403 papel, limite de corpo relidos no código |
| AUD-07 | PASSA | Contrato HTTP testado de ponta a ponta incluindo o novo endpoint autenticado do código e anti-replay |
| AUD-08 | PASSA | docs/ARSENAL-2026-12-18.md e DESIGN.md: referência→decisão→evidência conferidos (DPU, TOTP/RFC 6238, OWASP ASVS, LGPD) |
| AUD-09 | PASSA após correção | Tentativas de refutação registradas acima; a que prosperou virou correção + teste adversarial permanente nesta passada |

## Correção 2026-12-19 (AUD-05)

- HEAD base auditado: `b0b3c0bab332cc9047f80b25b4269d8512a62651`.
- Erro: `register-sw.js` respondia 404 ao vivo nos 3 tamanhos, com erro de console. O arquivo estava na raiz do repo e o Pages publica o `dist/` do Vite, que só leva para a raiz do artefato o conteúdo de `public/`.
- Correção: o arquivo foi movido para `public/register-sw.js`, ao lado do `sw.js` que ele registra. O HTML continua referenciando `register-sw.js`, sem mudança de CSP.
- Evidência depois: build local gera `dist/register-sw.js` e, servindo `dist/` nos 3 tamanhos, o console fica com zero erros e sem requisição 404. O `sw.js` ao vivo já respondia 200 antes da correção.
- Regressão nomeada pelo erro: `tests/regressao-register-sw-404-2026-12-19.test.js`.

## AUD-04 na varredura semanal de 21/12/2026

AUD-04 acessibilidade e performance: PASSA após correção no HEAD novo
desta passada. A captura 05:30 mediu CLS celular 0,181 e tablet
0,105 (teto 0,1) no Pages: o skeleton de 180px deixava o rodapé
visível e a renderização o empurrava. Correção com reserva de espaço
do estado carregando (`min-height: 100svh` em
`main[aria-busy="true"]`, `src/styles.css`), regressão em
`tests/regressao-cls-mobile-2026-12-21.test.js` e remedição local com
atraso de JS: CLS 0,0000 em 1440/768/390, console zero e overflow
zero. Sem redesenho nesta passada: o cluster de arquétipo 0,73 segue
na fila de design nomeada.
