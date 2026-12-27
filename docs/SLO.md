# SLO e recuperação — Canal Oficial

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Quando chamar uma pessoa (2026-12-27)

O monitoramento horario chama uma pessoa quando a verificacao de canal
nao responde ou passa a aceitar como oficial um numero que nao esta
cadastrado, existe acao imediata (tirar a casca do ar, republicar a
anterior ou corrigir a lista) e clientes podem cair no golpe do falso
advogado confiando no resultado. Queda breve sem veredito errado espera
a verificacao seguinte.
