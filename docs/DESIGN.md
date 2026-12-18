# DESIGN — Canal Oficial

## Identidade (A92)

Selo de cartório contemporâneo: a prova visual é o **selo circular de
veredito** (oficial / impostor conhecido / não é oficial), girado -6°,
com borda dupla como carimbo. Paleta própria, nunca Armadaine
(`#0A1628`/`#00D4B8`/`#FFB020` proibidos e conferidos por teste):

| Token | Valor | Uso |
|---|---|---|
| `--bordo` | `#4a0e18` | topo, títulos, botão primário |
| `--bordo-claro` | `#6d1626` | hover, subtítulos |
| `--dourado` | `#b08a3c` | filetes, bordas, selo |
| `--dourado-texto` | `#75551a` | rótulos pequenos (contraste AA medido pelo axe) |
| `--dourado-claro` | `#e7cf9b` | texto sobre bordô |
| `--marfim` | `#faf5ea` | fundo |
| `--marfim-2` | `#f3ead7` | código, avisos |
| `--tinta` / `--tinta-suave` | `#2b1a12` / `#5c4636` | texto |
| `--ok` / `--alerta` / `--perigo` | `#1e6b3a` / `#9a3412` / `#8f1d1d` | selos de veredito (cor + texto, nunca só cor) |

Tipografia: DejaVu Serif/Georgia (títulos e código, ar de documento
oficial) + DejaVu Sans/system (corpo) — pilha determinística entre
ambiente local e runner do CI para a regressão visual. Tokens em `:root` de `src/styles.css`,
consumidos por todos os componentes; espaçamento `--esp-1..4`, raio
`--raio`, sombra `--sombra`, largura `--largura`.

## Componentes e estados (A93–A95)

- Cartões de canal oficial, conferência de código (o código vigente só
  aparece no painel de quem atende, nunca na página pública), verificação e denúncia em
  grade responsiva (`auto-fit minmax(min(320px,100%),1fr)` — sem
  overflow em 390px).
- Estados: carregando (skeleton + `aria-busy`), vazio (mensagem +
  próxima ação), erro (`Dados recusados: …` com motivo), sucesso,
  desabilitado, hover/focus-visible com contorno dourado, toast.
- Toque ≥44px, `prefers-reduced-motion` respeitado, zoom sem perda
  (layout fluido), português conferido nos screenshots.
- Dados extremos: relato gigante cortado em 280, número gigante
  recusado, lista longa com rolagem própria (`.rolagem`).

## Referência → decisão → evidência (AUD-08)

| Referência | Decisão | Evidência |
|---|---|---|
| Selo/carimbo cartorial (domínio jurídico) | Veredito como selo circular girado, borda dupla | `src/styles.css` `.selo`, screenshots 3 viewports |
| TOTP (RFC 6238, janela temporal) | Código rotativo por janela de 30 min + anti-replay (TOTP puro não tem) | `validarCodigo`, mutantes dirigidos |
| OWASP ASVS (authz no servidor, anti-IDOR) | Matriz `pode()` no servidor, outro tenant = 404 | `tests/servidor.test.js` adversarial |
| LGPD minimização | Cliente só apelido; documento/contato recusados | testes + fuzz |
| Baseline A92–A97 / piso 694 | Tokens, axe, regressão visual, console-zero, budget | CI `qa-visual` + `console-check` |
