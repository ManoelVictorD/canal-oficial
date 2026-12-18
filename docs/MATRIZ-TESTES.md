# MATRIZ DE TESTES — Canal Oficial

Ferramenta real com comando em cada camada aplicável; N/A só por
superfície inexistente com motivo. Nascimento 18/12/2026.

| Camada | Ferramenta / comando | Resultado no nascimento |
|---|---|---|
| Unidade (núcleo puro) | Vitest `tests/canal.test.js` | 23 testes |
| Integração HTTP + isolamento adversarial + autorização | Vitest `tests/servidor.test.js` (servidor real, porta efêmera) | 7 testes |
| Antecipatórios (metamórfico/fronteira/concorrência/extremos) | `tests/antecipatorios.test.js` | 5 testes |
| Guardas de elevação/design | `tests/elevacao-guard.test.js` | 5 testes |
| Coverage com threshold (ratchet) | `npm run test:coverage` | linhas 100 / funções 97,95 / branches 81,74 / statements 95,03; thresholds 98/95/78/92 |
| Mutação com break | `npm run mutation` (dirigida, semanal no CI) | 4/4 mortos, break 100% |
| Fuzz de entrada | `npm run fuzz` (2000, seed fixo) | OK |
| Lint + innerHTML proibido | `npm run lint` (ESLint 9) | OK |
| Typecheck | `npm run typecheck` (tsc checkJs) | OK |
| Build | `npm run build` (Vite) | OK |
| Console silencioso (A39) | `scripts/console-check.mjs` no CI | 0 mensagens |
| Axe acessibilidade | `scripts/a11y-visual-check.mjs` + `qa-visual.mjs` | 0 serious/critical nos 3 viewports |
| Regressão visual | baselines versionadas `tests/visual-baselines/` + `tests/visual/` | 1440×900 / 768×1024 / 390×844 olhados |
| Estados carregando/vazio/erro | `qa-visual.mjs` (navegador real) | conferidos |
| Performance budget | `npm run perf-budget` | 62.805 bytes medidos, budget 72.256 (+15% ratchet) |
| Frescor de dados | `npm run check:frescor` + workflow semanal | fonte DPU 16/12/2026, validade 180d |
| SAST | Semgrep + CodeQL security-extended (CI) | no CI |
| Segredos | Gitleaks `[extend]` + TruffleHog (CI) | no CI |
| Dependências | `npm audit` + Trivy + dependency-review + SBOM (CI) | no CI |
| Workflows | zizmor + actions.lock (CI) | no CI |
| DAST | OWASP ZAP semanal contra o Pages (`zap.yml`) | agendado |
| Uptime | `uptime.yml` horário | agendado |
| Scorecard | OSSF Scorecard (CI) | no CI |
| Canário A49 | `canary-trava.yml` (presença, sem acessar URL) | plantado 18/12/2026 |
| E2E navegador | console-check + qa-visual (fluxo verificar/denunciar/painel/método) | OK |
| Carga/performance de API | N/A parcial: servidor local de demonstração; budget de bytes + limites de corpo/tentativas cobrem a superfície atual — k6 entra se houver deploy público do servidor | motivo registrado |
| Mobile nativo / desktop / IoT / firmware | N/A — superfície inexistente (PWA responsiva cobre o uso) | motivo registrado |
| ML/IA | N/A — sem modelo próprio | motivo registrado |

Meta de subida do ratchet: branches ≥85 na próxima elevação; ampliar
mutantes dirigidos para `registrarDenuncia` e trilha.
