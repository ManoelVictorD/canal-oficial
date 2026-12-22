# Runbook de operação: Canal Oficial

Superfície: aplicativo web estático em Vite e JavaScript publicado no GitHub Pages, com regra de canais em `src/lib/canal.js`, cofre local cifrado em `src/lib/cofre.js` e servidor auxiliar em `src/server.mjs` para desenvolvimento. O produto prova o canal oficial do escritório contra o falso advogado: veredito errado aqui vira golpe bem-sucedido.

Este runbook é o procedimento de incidente deste projeto (ESP-20,
observabilidade e incidente). O objetivo de disponibilidade e o
orçamento de erro estão em `docs/SLO.md`; a resposta a incidente de
segurança, quando existir, está em `docs/INCIDENT-RESPONSE.md`.

## Sintomas e primeiros sinais

- Site publicado fora do ar, tela branca ou código de confirmação que não gira no ciclo de 30 minutos.
- Número oficial julgado como suspeito, ou número de impostor julgado como oficial: o sintoma mais grave deste projeto.
- Lista de canais oficiais desatualizada, vazia ou diferente da publicada pelo escritório.
- Cofre local não abre ou denúncia registrada some ao recarregar; erro no console na abertura.

## Onde olhar: logs, métricas e health

- Actions: `uptime.yml` (horário), `pages.yml`, `ci.yml`, `frescor-dados.yml` e `mutacao.yml`.
- Regra e veredito: `src/lib/canal.js` e `tests/canal.test.js`; cofre: `src/lib/cofre.js`.
- Console e aba de rede do navegador na página publicada, em janela anônima para não mascarar cache.
- Local: `npm run test:coverage`, `npm run build` e `node scripts/console-check.mjs`.
- Alerta nunca fecha por silêncio: só fecha com a recuperação
  verificada ao vivo, do mesmo jeito que um usuário veria.

## Diagnóstico passo a passo

1. Reproduza o veredito com o número relatado e com um número oficial conhecido, lado a lado, antes de qualquer correção.
2. Confira se o defeito está na regra, no dado da lista de canais ou no relógio do aparelho que gira o código de confirmação.
3. Se a lista está velha, confira o frescor dos dados e a última publicação; lista velha com site no ar é falha silenciosa.
4. Se o cofre falha, reproduza em perfil limpo e com dado legado, sem apagar o dado de quem relatou.
5. Registre HEAD publicado, horário, número consultado sem expor dado pessoal e veredito exibido.

## Mitigação

- Publicação quebrada: rollback para a última versão boa e investigação com o site de pé.
- Veredito errado no ar: corrija e republica na mesma passada, registre no CHANGELOG o período afetado e trate como incidente de segurança se um impostor foi validado.
- Lista desatualizada: atualize a fonte com data e responsável; nunca edite veredito na mão para compensar lista velha.
- Contenha antes de corrigir a causa: serviço de pé com a última
  versão boa vale mais que diagnóstico rápido com o serviço fora.

## Rollback

O procedimento completo está em `docs/ROLLBACK.md`. Resumo de
incidente: identifique a última versão boa pelo histórico de
publicações e Releases, volte para ela sem apagar dado local de
usuário, confirme ao vivo como espectador e só então investigue a
versão quebrada fora do ar. Rollback não é correção: a causa volta
como item rastreado com teste de regressão antes de republicar.

## Alerta por taxa de queima do orçamento de erro

SLO vigente em `docs/SLO.md`: 99% em janela móvel de 30 dias, ou
seja, orçamento de erro de 1% das verificações. A taxa de queima é
a taxa de erro observada dividida por 1%: queima de 1x consome o
orçamento exatamente no ritmo do mês; acima disso, o orçamento
acaba antes do fim da janela.

SLI medido: verificações horárias do workflow `.github/workflows/uptime.yml` sobre https://manoelvictord.github.io/canal-oficial/.

| Severidade | Queima | Janela longa | Janela curta | Orçamento consumido | Ação |
|---|---|---|---|---|---|
| Página imediata | 14,4x | 1 h | 5 min | 2% em 1 h | acordar o dono e mitigar agora |
| Página | 6x | 6 h | 30 min | 5% em 6 h | mitigar no mesmo turno |
| Ticket | 3x | 24 h | 2 h | 10% em 24 h | corrigir com prazo no dia seguinte |
| Ticket | 1x | 3 dias | 6 h | 10% em 3 dias | planejar a correção na semana |

A janela curta confirma que a queima continua agora e evita alerta
por um pico já resolvido: as duas janelas precisam estar acima do
limiar ao mesmo tempo. Com SLO de 99%, queima de 14,4x significa
taxa de erro de 14,4% sustentada; 6x significa 6%; 3x significa 3%.

Tradução para a medição real deste projeto: com probe horário são cerca de 720 verificações no mês e o orçamento de 1% tolera cerca de 7 falhas. Veredito errado sobre um número, para qualquer lado, não espera taxa de queima: é incidente imediato.

Orçamento estourado no mês congela publicação de funcionalidade
nova até a confiabilidade voltar: só entra correção de incidente,
segurança e dado errado, registrada no CHANGELOG.

## Escalação

- Dono do projeto: Manoel Victor Duarte. Incidente de página
  imediata, veredito ou dado errado no ar e suspeita de segurança
  sobem para ele na hora, com sintoma, horário da primeira falha,
  HEAD publicado e o que já foi tentado.
- Quem detectar abre issue no repositório com esses quatro dados e
  mantém a issue como registro único do incidente até o fechamento.
- Suspeita de segurança segue também `SECURITY.md` e, quando
  existir, `docs/INCIDENT-RESPONSE.md`, sem esperar o fim do
  diagnóstico de disponibilidade.

## Pós-incidente

Sem culpa e na mesma passada do fechamento: causa, impacto com
horário de início e fim, orçamento de erro consumido, correção
aplicada, teste de regressão que reprova o defeito antigo e trava
nova no checklist ou no CI quando o defeito puder voltar. O resumo
vai para a issue do incidente e para o CHANGELOG quando o usuário
foi afetado. Se o runbook não cobriu o caso, ele é atualizado no
mesmo commit da correção.
