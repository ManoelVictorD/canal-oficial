# Privacidade — Canal Oficial

- **Telemetria de terceiros: nenhuma.** Sem analytics, pixel ou fonte
  externa rastreável na demonstração.
- **Dado local fica local.** O que a interface guarda no navegador
  (localStorage/IndexedDB, quando usa) serve só ao funcionamento no
  próprio dispositivo, com expiração e caminho de apagar/exportar na
  própria interface quando há dado do usuário.
- **Cifra local (ESP-13, 21/12/2026):** o estado guardado no
  navegador vai cifrado com AES-GCM 256 (WebCrypto), com chave não
  extraível no IndexedDB do próprio aparelho; o localStorage guarda só
  o texto cifrado. Dado antigo em claro migra na primeira gravação.
  Sem WebCrypto ou IndexedDB, nada é gravado em claro. Exportar e
  apagar os dados deste aparelho estão na própria interface; apagar
  remove o texto cifrado e a chave.
- **Minimização:** só o campo necessário à tarefa; nada de CPF, senha
  ou dado sensível em log, URL ou armazenamento em claro.
- **Base legal e finalidade:** execução da tarefa pedida pelo usuário;
  nenhum compartilhamento com terceiros além do serviço que o próprio
  usuário configurar explicitamente.
- **Direitos:** apagar os dados locais do navegador encerra o
  tratamento local; dúvidas pelo canal do SECURITY.md.

## Direitos do titular sem custo (ESP-13, 2026-12-25)

Referencia: LGPD, Lei 13.709/2018, artigo 18. Neste projeto: canais, clientes e denuncias do tenant guardados no servidor local e estado cifrado no navegador da demonstracao.

- **Canal nomeado:** victorduarterabelo@gmail.com, com o nome do projeto
  no assunto, ou o reporte privado do GitHub indicado no `SECURITY.md`.
- **Sem custo:** confirmacao, acesso, correcao, anonimizacao, bloqueio,
  eliminacao, informacao sobre compartilhamento e revogacao de
  consentimento sao atendidos sem custo para a pessoa titular.
- **Como exercer aqui:** dado que fica so no aparelho e apagado e
  exportado na propria interface, quando ela guarda estado; o canal
  acima cobre qualquer duvida e o que nao der para resolver na tela.
- **Registro:** cada pedido recebido pelo canal e registrado com data,
  direito exercido e resposta dada, sem guardar dado alem do necessario
  para provar o atendimento.
