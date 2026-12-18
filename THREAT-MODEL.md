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
| XSS por relato/apelido | UI sem `innerHTML` (lint reprova); `createElement` + `textContent`; CSP restritiva | `eslint.config.mjs`, guarda de elevação |
| Dado pessoal indevido (LGPD) | Cliente só apelido; documento/e-mail/telefone recusados; senha/biometria/Pix descartados; exportação/exclusão/retenção | testes + fuzz 2000 |
| Adulteração da trilha | Hash encadeado; importação com trilha quebrada recusada | testes |
| DoS por corpo gigante / JSON inválido | Limite de 64 KiB com drenagem e 413 limpo; parse protegido (400) | teste HTTP |
| Segredo versionado | Nenhum; senha demo efêmera gerada; Gitleaks `[extend]` + TruffleHog + secret scanning | CI |
| Supply chain | Actions por SHA + `actions.lock`, lockfile, Dependabot cooldown, Trivy, CodeQL, Semgrep, Scorecard, SBOM, zizmor, dependency-review | CI |
| Framing/clickjacking | Frame-buster (Pages sem header) + `X-Frame-Options: DENY` no servidor | `public/frame-buster.js` |
| TOCTOU em servidor local de medição | `openSync`/`fstatSync`/`readFileSync(fd)` em `scripts/serve.mjs` e no QA visual | código + CodeQL |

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
