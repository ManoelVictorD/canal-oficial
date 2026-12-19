# Canal Oficial

**Infraestrutura para o escritório provar o seu canal oficial — contra o falso advogado e o falso defensor.**

O impostor usa foto, nome e até link de videochamada que simula audiência para pedir biometria, senha e Pix. A resposta não é pedir para a vítima "ter cuidado": é o escritório/defensoria publicar a prova do canal dele — lista fechada de canais oficiais, código de confirmação que gira a cada 30 minutos, veredito imediato sobre qualquer número e denúncia que alerta os clientes cadastrados.

## Captura de tela

![Captura de tela da interface do projeto](tests/visual-baselines/desktop.png)

## A dor real (fonte e data)

A Defensoria Pública da União (DPU) alertou em dezembro de 2026: pelo menos **137 tentativas em 2026** usando nomes de defensores públicos federais, com link de videochamada que simula audiência e pede biometria, senhas e Pix. Os serviços da DPU são gratuitos e a confirmação é só pelo canal oficial. (Levantamento de 16/12/2026; fonte e validade de revisão registradas em `src/lib/canal.js` e conferidas pelo workflow de frescor.)

## O que o produto faz

- **Página pública de verificação do tenant** — números e canais oficiais (WhatsApp, telefone, e-mail, site), aviso do escritório e selo de veredito.
- **Código de confirmação rotativo** — janela de 30 minutos derivada de segredo do tenant; quem atende pelo canal oficial lê o código vigente no painel autenticado (`codigo:ler`, admin/operador) e o cliente só confere na página pública — o código nunca é publicado, porque publicado o impostor leria o mesmo código (correção da auditoria cética de 18/12/2026). Validação aceita a janela atual e a anterior, recusa expirado com motivo nomeado e **nunca aceita o mesmo código duas vezes** (anti-replay).
- **"Este número é oficial?"** — veredito `oficial`, `impostor-conhecido`, `desconhecido` ou `inválido`, sempre com roteiro de resposta passo a passo.
- **Denúncia de impostor** — entra na lista de conhecidos, deduplica ocorrência e gera **alerta local testável** para cada cliente cadastrado (sem envio real sem credencial/configuração do escritório).
- **SaaS multi-tenant executável localmente** — servidor Node puro (`src/server.mjs`), cada usuário pertence a um tenant e a um papel (`admin`/`operador`; `público` só lê, verifica e denuncia). **Autorização e isolamento são impostos no servidor**, nunca só no cliente: acesso a outro tenant responde 404, papel sem permissão responde 403 — provado por teste adversarial HTTP.
- **Trilha de auditoria encadeada por hash** — adulterar um registro quebra o elo seguinte; importação com trilha adulterada é recusada.
- **LGPD por desenho** — cliente cadastrado é só apelido; documento, e-mail e telefone pessoal são recusados na normalização; campos de senha/biometria/Pix são descartados; há exportação, exclusão do tenant e retenção com purga de denúncias antigas.

A demonstração publicada no GitHub Pages roda 100% no navegador com **dados fictícios marcados como demonstração** — nenhum dado pessoal real, nenhum canal real. O produto executável é o servidor.

## Como rodar

Pré-requisito: Node.js ≥ 24.24.0.

```bash
npm ci
npm run server        # servidor SaaS local em http://127.0.0.1:4174
npm run dev           # interface (demonstração) em desenvolvimento
npm run build         # build da interface para o Pages
```

No servidor, cada usuário tem a **própria senha** — `admin-defensoria`, `operador-defensoria` e `admin-advocacia` nunca compartilham credencial (a senha do operador não abre o admin nem o outro tenant). Na demo local, **três senhas efêmeras distintas são geradas na subida e impressas uma única vez** no terminal local — nenhum valor real é versionado. Em produção/homologação (`CANAL_AMBIENTE=producao`), a subida é fail-closed: exige `CANAL_SENHA_ADMIN_DEFENSORIA`, `CANAL_SENHA_OPERADOR_DEFENSORIA` e `CANAL_SENHA_ADMIN_ADVOCACIA` distintas (≥12 caracteres) e `CANAL_SEGREDO_CODIGO` (≥32), atrás de HTTPS; a antiga senha compartilhada `CANAL_ADMIN_SENHA` é recusada (ver [docs/architecture.md](docs/architecture.md)). O estado é em memória nesta versão e a subida avisa isso no terminal: sessões, denúncias e auditoria somem ao reiniciar.

Exemplo rápido:

```bash
curl http://127.0.0.1:4174/api/publico/defensoria-exemplo
curl -X POST http://127.0.0.1:4174/api/publico/verificar \
  -H 'content-type: application/json' \
  -d '{"tenantId":"defensoria-exemplo","numero":"(31) 98888-7777"}'
```

## Testes e gates

```bash
npm run lint          # ESLint (innerHTML proibido) + node --check
npm run typecheck     # tsc checkJs
npm run test:coverage # Vitest com thresholds medidos (ratchet)
npm run fuzz          # 2000 iterações de entrada hostil, seed fixo
npm run mutation      # mutantes dirigidos, break 100%
npm run perf-budget   # orçamento de bytes (ratchet)
npm run check:frescor # validade da fonte datada
npm run qa:visual     # axe + 3 viewports + console-zero + regressão visual + estados
```

Cobertura no nascimento: linhas 100%, funções 97,95%, branches 81,74%, statements 95,03% (thresholds 98/95/78/92). Mutação dirigida: 4/4 mutantes mortos (break 100%). Detalhes por camada em [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Segurança

CSP restritiva, frame-buster, console silencioso, axe + visual em 3 viewports (1440×900, 768×1024, 390×844), SAST (Semgrep/CodeQL), Trivy, Gitleaks com `[extend]`, TruffleHog, SBOM, actions pinadas por SHA com `actions.lock`, Dependabot com cooldown, branch protection. No servidor: senha por usuário/papel/tenant com scrypt + comparação em tempo constante e custo uniforme no login (usuário inexistente paga o mesmo scrypt), sessão com expiração e logout que revoga na hora, `/api/saude` pública sem contagens cross-tenant, código rotativo derivado por HMAC-SHA256, limite de tentativas de login, rate limit por IP+tenant nas rotas públicas com bloqueio progressivo na validação do código, purga de retenção isolada por tenant, tetos de coleção por tenant, limite de corpo, headers de segurança e autorização por papel/tenant. Detalhes em [THREAT-MODEL.md](THREAT-MODEL.md), [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md) e [SECURITY.md](SECURITY.md).

- **Canary token (A49) plantado em 18/12/2026:** https://9e52ffl0e0sypwavwozbwnh54.canarytokens.com/ — tripwire de detecção (web bug, memo conforme o repositório); se alguém acessar, o alerta chega ao e-mail do mantenedor. Nunca acessada por nós; a trava `canary-trava` confere a presença aqui e no THREAT-MODEL sem acessar a URL.

## Limites honestos

- O alerta ao cliente é uma fila local testável; envio real (WhatsApp/e-mail) exige credencial e configuração do escritório e não acontece nesta versão.
- O estado do servidor é em memória (demonstração executável); produção pede banco com isolamento por tenant — desenho em [docs/architecture.md](docs/architecture.md).
- O código rotativo prova posse do segredo do tenant, não identidade de quem atende; ele complementa, não substitui, a lista oficial.

## Licença

MIT — ver [LICENSE](LICENSE).

## Como usar

```bash
npm ci --ignore-scripts
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
