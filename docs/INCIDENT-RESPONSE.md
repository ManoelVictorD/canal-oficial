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

Aqui, incidente é o impostor passar pelo canal verdadeiro. O produto
publica a lista fechada de canais oficiais de escritório ou defensoria,
gira um código de confirmação a cada 30 minutos, responde se um número é
oficial, impostor conhecido, desconhecido ou inválido, e recebe denúncia
que alerta os clientes cadastrados. Se o código vaza, se um número
impostor recebe veredito de oficial ou se um tenant enxerga o outro, o
estrago é Pix, biometria e senha entregues a golpista. Papéis nomeados
seguem o Google SRE Workbook, com comunicação tratada como parte da
contenção, não como aviso posterior.

Sinais de declaração: código aceito duas vezes ou fora das janelas atual
e anterior, código expirado aceito, veredito oficial para número fora da
lista fechada, denúncia que não gera alerta, sessão de operador usada
fora do padrão, ou relato pelo Private Vulnerability Reporting do
GitHub e pelo contato em `public/.well-known/security.txt`. Qualquer um
desses sinais, confirmado, abre o incidente sem esperar o próximo ciclo
de 30 minutos.

Comandante do incidente: Manoel Victor Duarte, único autorizado a
suspender tenant, revogar segredo do código rotativo, derrubar sessões
ou declarar o encerramento. Operações: o mantenedor com apoio da Pôti,
preservando a trilha de auditoria encadeada antes de mexer em qualquer
registro, congelando a validação de código do tenant afetado e
preparando a correção com teste de replay e de expiração. Comunicação:
o mantenedor, avisando o escritório ou a defensoria por canal fora do
sistema suspeito, para que eles alertem os clientes pelos canais já
conhecidos, com a orientação seca de não enviar Pix, biometria nem senha
até a confirmação voltar a ser confiável. A demonstração estática do
Pages, só com dados fictícios, nunca é usada para esse aviso.

Contenção e reversão: revoga-se o segredo do tenant e giram-se as
sessões de operador, a página pública do tenant sai do ar ou passa a
mostrar indisponibilidade honesta, e número impostor confirmado entra
na lista de conhecidos. Volta-se apenas com código novo recusando o
antigo, replay recusado, veredito conferido número a número contra a
lista fechada e trilha de auditoria íntegra do início ao fim.

Documento vivo do estado: nota única com tenant afetado, janela de
código envolvida, números e vereditos em questão, horários, decisão do
comandante, o que foi avisado aos clientes e as provas de volta,
atualizada a cada mudança até o encerramento.
