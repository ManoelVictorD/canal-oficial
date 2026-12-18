# THREAT-MODEL — Canal Oficial

Produto: SaaS multi-tenant (servidor Node puro) + demonstração estática
no GitHub Pages com dados fictícios. Baseline de segurança do programa
(v2.33, A1–A110; trilhas SaaS/auth e site estático/PWA conforme
superfície). N/A só por superfície inexistente, com motivo escrito.

## Ativos

- Lista de canais oficiais de cada tenant (integridade é o produto).
- Segredo do código rotativo por tenant (ambiente/gerado; nunca versionado).
- Denúncias e alertas (apelidos apenas; nenhum dado pessoal real).
- Trilha de auditoria encadeada por hash.
- Sessões autenticadas (token aleatório, expiração de 8h).

## Ameaças e controles

| Ameaça | Controle | Evidência |
|---|---|---|
| Impostor se passa pelo escritório (dor do produto) | Lista fechada de canais + código rotativo anti-replay + veredito com roteiro | `tests/canal.test.js`, `tests/servidor.test.js` |
| Replay do código de confirmação | Conjunto de usados por tenant/janela; segunda validação recusada (`replay`) | teste unitário + HTTP |
| Código expirado aceito | Só janela atual e anterior; antiga recusada como `expirado` (mutante dirigido mata o afrouxamento) | `npm run mutation` 4/4 |
| Vazamento entre tenants (IDOR) | Usuário preso ao tenant da sessão; outro tenant responde 404 | teste adversarial HTTP |
| Escalonamento de papel | Matriz única `pode()` imposta no servidor; operador não exporta/audita/exclui (403) | teste HTTP |
| Força bruta de login | scrypt + `timingSafeEqual`, 5 tentativas → bloqueio de 60s por IP, auditoria da recusa | `src/server.mjs` |
| Força bruta no código de 6 dígitos / escrita pública em massa | Rate limit por IP+tenant nas rotas públicas (verificar 60/min, denunciar 20/min, validar-código 30/min, 429 com `Retry-After`); 5 códigos errados → bloqueio progressivo 1→30 min; tetos por tenant (500 denúncias, 5000 alertas, 500 clientes) | teste HTTP adversarial (ESP-05) |
| Purga de retenção cruzando tenants | `purgarDenunciasAntigas` com escopo obrigatório do tenant da sessão na rota; outro tenant intacto | teste unitário + HTTP adversarial (ESP-05) |
| XSS por relato/apelido | UI sem `innerHTML` (lint reprova); `createElement` + `textContent`; CSP restritiva | `eslint.config.mjs`, guarda de elevação |
| Dado pessoal indevido (LGPD) | Cliente só apelido; documento/e-mail/telefone recusados; senha/biometria/Pix descartados; exportação/exclusão/retenção | testes + fuzz 2000 |
| Adulteração da trilha | Hash encadeado; importação com trilha quebrada recusada | testes |
| DoS por corpo gigante / JSON inválido | Limite de 64 KiB com drenagem e 413 limpo; parse protegido (400) | teste HTTP |
| Segredo versionado | Nenhum; senha demo efêmera gerada; Gitleaks `[extend]` + TruffleHog + secret scanning | CI |
| Supply chain | Actions por SHA + `actions.lock`, lockfile, Dependabot cooldown, Trivy, CodeQL, Semgrep, Scorecard, SBOM, zizmor, dependency-review | CI |
| Framing/clickjacking | Frame-buster (Pages sem header) + `X-Frame-Options: DENY` no servidor | `public/frame-buster.js` |
| TOCTOU em servidor local de medição | `openSync`/`fstatSync`/`readFileSync(fd)` em `scripts/serve.mjs` e no QA visual | código + CodeQL |

## Cobertura por catálogo (A57–A64)

- **A57 catálogo de ameaças:** superfície = SaaS multi-tenant com
  autenticação/sessão/papéis + demonstração estática no Pages com dados
  fictícios. Linhas aplicáveis na tabela acima (impostor, replay, IDOR
  entre tenants, escalonamento de papel, força bruta, XSS, LGPD,
  adulteração da trilha, DoS, supply chain, framing, TOCTOU); pagamento,
  mensageria real, banco persistente, upload e app nativo = N/A por
  superfície inexistente (seção seguinte). Cobertura absoluta não é
  declarada; gap nomeado vira correção na mesma passada.
- **A58 ASVS:** L1 aplicável integralmente (autenticação, sessão com
  expiração, autorização por papel no servidor, validação e CSP); itens
  L2 de conta/sessão aplicáveis à superfície de login estão cobertos
  (scrypt + `timingSafeEqual`, bloqueio por tentativas, token aleatório);
  L3 = N/A sem dado financeiro nem operação crítica irreversível.
- **A59 LLM/agente/MCP:** N/A — sem IA, agente ou MCP; o veredito sobre
  canal suspeito é regra determinística sobre a lista fechada do tenant.
- **A60 KEV ∩ inventário:** lockfile + Dependabot, Trivy, CodeQL, Semgrep
  e dependency-review no CI cobrem o inventário; cruzamento diário com o
  feed KEV é rotina da conta, e alerta aberto reprova a auditoria.
- **A61 SLSA/proveniência:** sem release binária pública (servidor roda do
  código-fonte; demo via Pages a partir do commit); SBOM gerado no CI.
  Proveniência de release = N/A enquanto não houver release.
- **A62 cloud/K8s/IoT/mobile/desktop:** N/A — só web (servidor Node +
  página estática); sem orquestrador, dispositivo ou superfície nativa.
- **A63 humano:** cliente sob pressão de golpe do falso advogado —
  linguagem simples, código rotativo conferível sem senha/documento,
  denúncia sem dado pessoal; engenharia social contra o escritório e o
  mantenedor entra no plano de incidentes.
- **A64 detecção/resposta exercitada:** trilha de auditoria encadeada por
  hash, canário A49 plantado com trava de leitura, uptime e correção de
  veredito errado como cenário exercitado número 1 (testes de replay,
  expiração e isolamento entre tenants).

## Superfícies inexistentes (N/A justificado)

- Pagamento/Pix real: o produto nunca move dinheiro nem pede Pix — é
  justamente o golpe que ele combate. N/A por superfície inexistente.
- Envio real de alerta (WhatsApp/e-mail): fila local testável; sem
  credencial de mensageria nesta versão. N/A por superfície inexistente.
- Banco de dados persistente: estado em memória na demonstração
  executável; desenho de produção em `docs/architecture.md`.
- Upload de arquivo, WebSocket, app nativo: inexistentes.

## Canário A49

- **Canary token plantado em 18/12/2026:** https://9e52ffl0e0sypwavwozbwnh54.canarytokens.com/ — tripwire de
  detecção (web bug); acesso gera alerta ao mantenedor. Nunca acessada
  por nós; a trava `canary-trava` confere a presença aqui e no README
  sem acessar a URL.
