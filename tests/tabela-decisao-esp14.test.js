// ESP-14 (2026-12-25): tabela de decisao de permissao por papel e
// acao. Condicoes: papel admin, operador, publico ou desconhecido, e
// acao publica, operacional, administrativa ou desconhecida. Colunas
// viaveis exercidas abaixo, incluindo a regra critica: o codigo
// rotativo vigente nunca e publico. Cobertura: colunas declaradas.
import { describe, expect, it } from "vitest";
import { pode } from "../src/lib/canal.js";

describe("tabela de decisao: pode", () => {
  const colunas = [
    ["publico", "numero:verificar", true],
    ["publico", "codigo:ler", false],
    ["operador", "codigo:ler", true],
    ["admin", "codigo:ler", true],
    ["publico", "canal:editar", false],
    ["operador", "canal:editar", false],
    ["admin", "canal:editar", true],
    ["publico", "lgpd:exportar", false],
    ["admin", "lgpd:exportar", true],
    ["desconhecido", "numero:verificar", false],
    ["admin", "acao-que-nao-existe", false],
  ];
  for (const [papel, acao, esperado] of colunas) {
    it(`${papel} em ${acao} da ${esperado}`, () => {
      expect(pode(papel, acao)).toBe(esperado);
    });
  }
});
