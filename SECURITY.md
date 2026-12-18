# Segurança — Canal Oficial

## Reportar vulnerabilidade

Use o Private Vulnerability Reporting deste repositório (aba Security →
"Report a vulnerability") ou o contato em `public/.well-known/security.txt`.
Não abra issue pública com detalhe explorável antes da correção.

## Escopo

- Servidor SaaS local (`src/server.mjs`): autenticação, autorização por
  papel/tenant, código rotativo, limites de corpo e de tentativas.
- Demonstração estática (Pages): dados fictícios, sem segredo real.
- Cadeia de suprimentos: workflows pinados por SHA, lockfile, Dependabot.

## Práticas

Nenhum segredo é versionado; credencial de demonstração é gerada/efêmera
ou vem de variável de ambiente. Correções de segurança entram com teste
de regressão e re-verificação do CI no novo HEAD.
