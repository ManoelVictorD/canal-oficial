# Produto — Canal Oficial

Canal Oficial: infraestrutura SaaS multi-tenant para escritório e defensoria provarem seu canal oficial contra falso advogado/defensor — página pública de verificação, código de confirmação rotativo anti-replay, veredito sobre número suspeito, denúncia de impostor com alerta local aos clientes, papéis com autorização no servidor e trilha de auditoria encadeada.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## Árvore de oportunidade e solução (OST)

Método de Teresa Torres (Product Talk), registrado em 2026-12-21 na
passada ESP-01. A North Star já declarada neste documento é a tarefa
principal concluir sem erro e sem vazamento; aqui ela se mede, como
definição registrada e sem telemetria sobre clientes, por verificações
completas em teste de ponta a ponta e pela suíte verde no CI. Cliente
cadastrado é só apelido, e nenhuma medição pode virar coleta de dado
pessoal.

Resultado mensurável buscado: diante de um número que diz ser do
escritório ou da defensoria, a pessoa obtém veredito imediato e
roteiro de resposta antes de entregar biometria, senha ou Pix ao
impostor.

Oportunidades do cliente, derivadas da dor documentada no README:

1. O impostor usa foto, nome e até videochamada que simula audiência;
   pedir cuidado à vítima não prova qual canal é o oficial.
2. A lista de canais oficiais, quando existe, fica espalhada e
   desatualizada, e o número novo do golpe não está em lista nenhuma.
3. Denunciar não protege os outros clientes se o alerta não chega a
   quem já está cadastrado no escritório.

Soluções comparadas para a oportunidade principal (a primeira):

| Solução | Como atacaria | Decisão e motivo |
|---|---|---|
| Página pública de verificação com lista fechada, código rotativo e veredito por número (adotada) | O escritório publica a prova do canal, o código gira a cada 30 minutos sem ser publicado e qualquer número recebe veredito com roteiro | Adotada: desloca a prova para quem tem o canal, funciona para número desconhecido e a denúncia alimenta a lista de impostores conhecidos |
| Campanha de conscientização para clientes | Avisos periódicos ensinando a desconfiar de pedido de Pix e biometria | Descartada como solução única: depende de memória sob pressão e não responde se aquele número específico é oficial |
| Selo de conta verificada na rede social e no mensageiro | Confiar na verificação da plataforma | Descartada: o impostor troca de número e de conta; o selo não cobre telefone, e-mail nem o roteiro de resposta |

Teste de suposição antes da próxima evolução: a suposição mais arriscada
é que a pessoa consulta a página antes de obedecer ao impostor, mesmo
sob urgência simulada. Antes de construir envio real de alerta,
observar sessões com o roteiro do golpe descrito pela DPU e a página
de verificação aberta. Limiar declarado como hipótese, antes do
teste: pelo menos 8 de 10 participantes consultam o número ou pedem o
código de confirmação antes de qualquer passo irreversível no roteiro.
Abaixo disso, simplifica-se o caminho até o veredito antes de ampliar
o produto.

## Classificação de Kano das funcionalidades

Método de Kano e outros (1984), baseline A158. Origem: hipótese
registrada com evidência do README e do servidor real, sem amostra de
clientes; coeficientes só com amostra futura. Regra de decisão:
obrigatória incompleta reprova o lançamento; indiferente e reversa não
entram sem justificativa registrada.

| Funcionalidade | Classe | Justificativa |
|---|---|---|
| Lista fechada de canais oficiais por tenant na página pública | Obrigatória | Sem a lista, não há prova para conferir |
| Código rotativo de 30 minutos nunca publicado, com anti-replay | Obrigatória | Código publicado ou reutilizável seria lido e repetido pelo impostor |
| Autorização e isolamento por tenant impostos no servidor | Obrigatória | Escritório enxergando dado de outro quebra a confiança inteira do SaaS |
| Veredito oficial, impostor-conhecido, desconhecido ou inválido, com roteiro passo a passo | Desempenho | Quanto mais claro o próximo passo, menos a vítima improvisa sob pressão |
| Denúncia que deduplica e gera alerta local testável aos clientes cadastrados | Desempenho | Cada denúncia protege o próximo cliente, não só quem denunciou |
| Trilha de auditoria encadeada por hash, com importação adulterada recusada | Atrativa | Quem esperava registro comum ganha prova de adulteração |
| Recusa de documento, e-mail e telefone pessoal no cadastro, guardando só apelido | Atrativa | A minimização surpreende positivamente num produto que lida com vítima de golpe |
| Pedir biometria ou senha do cliente para confirmar identidade na página | Reversa | Repetiria exatamente o gesto do impostor e ensinaria a vítima a obedecer; fora |
| Vitrine comercial do escritório na página de verificação | Indiferente | Não ajuda a decidir se o número é oficial; fora da página de prova |
