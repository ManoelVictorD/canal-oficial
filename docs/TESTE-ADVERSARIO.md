# Teste adversário — Canal Oficial (AUD-09)

Tentativas de quebrar o produto e o resultado esperado/provado:

| Ataque | Resultado |
|---|---|
| Admin do tenant A lê denúncias/exporta/exclui o tenant B | 404 (isolamento) — `tests/servidor.test.js` |
| Operador exporta/audita/exclui | 403 (matriz no servidor) |
| Reusar código de confirmação (replay) | Recusado `replay` (unitário + HTTP) |
| Código de 2+ janelas atrás | Recusado `expirado`; mutante que afrouxa é morto |
| Código do tenant A no tenant B | Recusado (segredo amarrado ao tenant) |
| Denunciar o próprio número oficial | Recusado `numero-oficial` |
| Cadastrar cliente com CPF/e-mail/telefone | Recusado (minimização LGPD) |
| Relato com `<img onerror>` | Vira texto (sem innerHTML; lint reprova) |
| Importar estado com trilha adulterada | Importação recusada inteira |
| Corpo de 70 KB / JSON quebrado | 413/400 limpos, servidor segue de pé |
| Força bruta de login | Bloqueio após 5 tentativas + auditoria |
| Fuzz 2000 entradas hostis | Sem crash, sem veredito oficial indevido |
