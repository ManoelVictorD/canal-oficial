# Especialistas por disciplina — canal-oficial (A110)

Camada adicional aos 9 auditores AUD-01–09: nenhum substitui o outro.
Vereditos do nascimento em 18/12/2026 sobre o HEAD do primeiro push
(registrado no log do lote). Referência → decisão → evidência em cada
linha; sem superfície é N/A justificado.

| ID | Departamento | Veredito | Referência → decisão → evidência |
|---|---|---|---|
| ESP-01 | Produto/requisitos | PASSA | Alerta DPU 16/12/2026 → infraestrutura do escritório (não guia da vítima): lista oficial + código rotativo + veredito + denúncia/alerta |
| ESP-02 | Arquitetura de software | PASSA | Núcleo puro `src/lib/canal.js` compartilhado UI/servidor; servidor Node sem dependência de runtime |
| ESP-03 | UX/UI/design system | PASSA | Selo de cartório, tokens versionados, estados completos, docs/DESIGN.md |
| ESP-04 | Front-end | PASSA | JS + checkJs, sem innerHTML (lint), console zero, UI ≤500 linhas |
| ESP-05 | Back-end/API | PASSA | Multi-tenant com isolamento e RBAC no servidor, teste HTTP adversarial |
| ESP-06 | Dados/BI | PASSA | Fonte datada com frescor agendado; trilha encadeada; importação valida integridade |
| ESP-07 | Mobile | PASSA | PWA responsiva 390×844, SW shell network-first |
| ESP-08 | Desktop | N/A | Sem app desktop: superfície inexistente |
| ESP-09 | IoT/embarcado | N/A | Sem firmware/hardware: superfície inexistente |
| ESP-10 | Cloud/DevOps/SRE | PASSA | Pages + CI completo + uptime/ZAP agendados; custo zero; desenho cloud em docs/architecture.md |
| ESP-11 | Segurança ofensiva | PASSA | IDOR cross-tenant, replay, código expirado, força bruta e corpo gigante testados |
| ESP-12 | Segurança defensiva/AppSec | PASSA | CSP, frame-buster, headers no servidor, canário A49, SAST/segredos no CI |
| ESP-13 | Privacidade/LGPD | PASSA | Minimização (só apelido), exportação/exclusão/retenção, recusa de documento/contato; cofre WebCrypto AES-GCM do estado local com migração do claro, exportar e apagar provados em tests/cofre-esp13.test.js (21/12/2026) |
| ESP-14 | QA/testes todas camadas | PASSA | Unidade, HTTP, fuzz, mutação break 100%, coverage ratchet, visual/axe/console, antecipatórios |
| ESP-15 | Performance | PASSA | Budget de bytes medido + ratchet; sem dependência de runtime |
| ESP-16 | Acessibilidade | PASSA | Axe 0 serious/critical nos 3 viewports; foco visível; contraste AA |
| ESP-17 | Código limpo/higiene | PASSA | Lint + typecheck reais; sem monolito; zero resíduo do modelo (grep) |
| ESP-18 | Documentação/DX | PASSA | README com como rodar, THREAT-MODEL, DESIGN, MATRIZ, AUDITORIA, ESPECIALISTAS, architecture |
| ESP-19 | Release/supply chain | PASSA | Lockfile, SBOM, actions por SHA + actions.lock, Dependabot cooldown |
| ESP-20 | Observabilidade/incidente | PASSA | Trilha de auditoria + docs/INCIDENT-RESPONSE.md + uptime com issue |
| ESP-21 | Dados/ML/IA | N/A | Sem modelo/ML/IA própria: superfície inexistente |

## Varredura semanal 21/12/2026: correção de CLS (ESP-04/ESP-15)

Vereditos amarrados ao HEAD novo desta correção (o commit que introduz
esta seção, sobre `e5fe620cb909`); o histórico acima fica intacto.
Achado da captura 05:30 no Pages: CLS celular 390px de 0,181 e tablet
768px de 0,105 (teto 0,1), desktop 1440px 0,092. Causa raiz: o
skeleton de carregamento de 180px deixava o rodapé visível na
primeira pintura e a renderização o empurrava para fora da tela.
Correção na raiz, sem esconder conteúdo: o estado carregando reserva
a altura da viewport (`main[aria-busy="true"] { min-height: 100svh }`
em `src/styles.css`), o rodapé nasce abaixo da dobra e não se move;
renderizado, o main volta à altura natural. Regressão nomeada em
`tests/regressao-cls-mobile-2026-12-21.test.js`. Medição local
servindo a interface real com atraso de JS reproduzindo o Pages
(playwright-core, 1440/768/390): antes 0,0917/0,1053/0,1811, depois
0,0000/0,0000/0,0000, console zero, overflow horizontal zero,
screenshot celular olhado, suíte verde.

| ID | Departamento | Veredito semanal | Evidência |
|---|---|---|---|
| ESP-04 | Front-end | PASSA após correção | reserva de espaço do estado inicial em `src/styles.css`, regressão `tests/regressao-cls-mobile-2026-12-21.test.js`, CLS 0,0000 nas três larguras |
| ESP-15 | Performance | PASSA após correção | CLS celular 0,181 e tablet 0,105 para 0,0000 medido, budget de bytes segue dentro do teto em `scripts/perf-budget.mjs` |

Registro: este repositório também está no cluster de semelhança de
arquétipo 0,73 da varredura semanal. Nesta passada só o CLS foi
corrigido, sem redesenho; o arquétipo segue na fila de design nomeada
da varredura, não foi mexido aqui.

## Re-verificação ESP-15 em 2026-12-21 16:30 (frente A)

Veredito ESP-15 (Performance): PASSA, re-medido sobre o HEAD
`6aadaa021f3033f4effb52346df311c3a1aa7750` (o commit desta seção o sucede sem mudar interface).
A correção de CLS registrada acima já estava no remoto; nesta passada
ela foi conferida de novo, sem nova mudança de código. Achado
original: CLS de 0,181 no celular 390px, 0,105 no tablet 768px e 0,092 no desktop 1440px na captura das 05:30, teto de 0,1. Medição nova servindo os
arquivos desse HEAD em Chromium headless (playwright-core), com
atraso de 600 ms em JavaScript e fonte para reproduzir a chegada
assíncrona, somando as entradas de layout-shift sem entrada recente
da pessoa: 0,0000 em 1440px, 0,0000 em 768px e 0,0000 em 390px. Regressão nomeada em
`tests/regressao-cls-mobile-2026-12-21.test.js`, que trava a reserva
de altura do conteúdo assíncrono.

## ESP-20: runbook e taxa de queima (2026-12-22)

Procedimento de incidente deste projeto em [`docs/RUNBOOK.md`](RUNBOOK.md): sintomas reais da stack, onde olhar logs, métricas e health, diagnóstico passo a passo, mitigação, rollback, alerta por taxa de queima do orçamento de erro do SLO de 99% (14,4x em 1 h/5 min e 6x em 6 h/30 min, com a tradução para a medição real do projeto), escalação e pós-incidente. Gate executável no CI em `tests/runbook-esp20.test.js` cobra as seções obrigatórias e os limiares numéricos.
