# Resposta a incidente — Canal Oficial

1. **Canal oficial comprometido** (número clonado/roubado): remover o
   canal da lista do tenant imediatamente (admin), rotacionar o segredo
   do código rotativo, registrar na trilha e alertar os clientes pela
   fila de alertas com o novo canal.
2. **Segredo do código vazado**: rotacionar `CANAL_SEGREDO_CODIGO` (ou o
   segredo do tenant em produção); códigos da janela antiga morrem em
   no máximo 30 minutos; auditar validações aceitas no período.
3. **Sessão roubada**: revogar a sessão (`POST /api/logout` com o token,
   ou reiniciar o servidor — estado em memória), trocar a senha daquele
   usuário na variável própria dele (`CANAL_SENHA_*`), revisar a trilha
   por ator.
4. **Canário A49 disparou**: alguém acessou a URL plantada — tratar como
   sinal de leitura indevida do repositório; revisar acessos e segredos
   (não há segredo versionado, por desenho).
5. **Site fora do ar**: o workflow de uptime abre issue; verificar Pages
   e o último deploy; o servidor local não depende do Pages.

## Comando de incidente (ESP-10, 2026-12-25)

Referencia: Google SRE Workbook, gestao de incidente com papeis nomeados.
Cenario deste projeto: canal oficial de escritorio clonado, segredo do codigo rotativo vazado ou sessao de operador roubada.

- **Comandante do incidente:** Manoel Victor Duarte, mantenedor. Decide
  conter, reverter ou despublicar, e declara o fim do incidente. Se ele
  estiver indisponivel, ninguem publica correcao em nome do projeto: o
  estado seguro e conter e aguardar, nunca improvisar publicacao.
- **Operacoes:** quem executa a contencao e a correcao, hoje o proprio
  mantenedor com apoio da Poti. Registra cada acao com horario e HEAD.
- **Comunicacao:** quem avisa quem reportou e, se houver dado de terceiro
  envolvido, prepara a comunicacao devida. Hoje o mantenedor, pelo canal
  do `SECURITY.md`, sem prometer prazo que nao possa cumprir.
- **Documento vivo do estado:** uma unica nota do incidente com sintoma,
  alcance, decisoes, horarios e HEAD afetado e corrigido, atualizada a
  cada mudanca de estado ate o encerramento. Sem documento vivo, o
  incidente nao esta sob comando.
