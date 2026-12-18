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
