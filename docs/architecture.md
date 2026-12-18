# Arquitetura — Canal Oficial

## Hoje (executável localmente, custo zero)

- `src/lib/canal.js` — núcleo puro compartilhado: normalização,
  veredito, código rotativo, denúncia/alerta, trilha, LGPD, papéis.
  Sem DOM, sem rede, relógio por parâmetro (testável).
- `src/server.mjs` — servidor SaaS Node puro (sem dependência de
  runtime): rotas públicas de verificação, login com scrypt (senha
  distinta por usuário/papel/tenant, custo uniforme contra enumeração)
  e sessão com expiração + logout revogável, rotas de tenant com
  autorização e isolamento no servidor, estado em memória semeado com
  demonstração fictícia (a subida avisa que nada persiste no restart).
  Credenciais por ambiente com fail-closed: demo local gera três
  senhas efêmeras distintas; produção/homologação exige
  `CANAL_SENHA_ADMIN_DEFENSORIA`, `CANAL_SENHA_OPERADOR_DEFENSORIA`,
  `CANAL_SENHA_ADMIN_ADVOCACIA` (distintas, ≥12) e
  `CANAL_SEGREDO_CODIGO` (≥32), com allowlist de ambientes/apelidos —
  grafia de produção nunca cai no caminho de demo.
- `src/main.js` + `index.html` — demonstração estática (Pages) com o
  mesmo núcleo e dados fictícios no navegador; PWA offline do shell.

## Produção (desenho, gratuito onde possível)

- Banco relacional com `tenant_id` em toda tabela e row-level security;
  segredo do código rotativo por tenant em cofre de segredos, rotação
  registrada na trilha.
- HTTPS obrigatório, cookie de sessão `HttpOnly; Secure; SameSite` ou
  token curto com refresh; rate limit por IP e por tenant nas rotas
  públicas; fila de alertas com provedor de mensageria do escritório
  (credencial dele, nunca embutida).
- Página pública por tenant em subdomínio próprio com o selo e o código
  vigente; cache curto (janela de 30 min) sem cachear veredito.
- Retenção: denúncias purgadas após o prazo configurado; exportação e
  exclusão por tenant auditadas.
