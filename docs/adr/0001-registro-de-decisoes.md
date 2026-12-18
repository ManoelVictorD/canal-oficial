# ADR 0001 — Registro de decisões de arquitetura

Status: aceito (2026-12-18, elevação ESP-02).

## Contexto
Canal Oficial: infraestrutura SaaS multi-tenant para escritório e defensoria provarem seu canal oficial contra falso advogado/defensor — página pública de verificação, código de confirmação rotativo anti-replay, veredito sobre número suspeito, denúncia de impostor com alerta local aos clientes, papéis com autorização no servidor e trilha de auditoria encadeada. evolui com auditorias recorrentes de especialistas
(ESP-01–21). Decisão relevante sem registro vira retrabalho e regressão.

## Decisão
Toda decisão estrutural (fronteira de módulo, dependência, formato de
dado, controle de segurança, superfície pública) ganha um ADR numerado
nesta pasta, com contexto, decisão, alternativas e consequência.
Núcleo de regra de negócio fica puro e testável; borda (UI, rede, disco)
depende do núcleo, nunca o contrário (fitness conferida nos testes).

## Consequência
Histórico auditável; revisão de arquitetura compara código × ADR.
