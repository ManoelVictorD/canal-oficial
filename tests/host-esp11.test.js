// ESP-11 (2026-12-25): injecao no cabecalho Host (OWASP WSTG-INPV-17).
// Host forjado nao pode ser refletido no corpo nem nos cabecalhos da
// rota publica de saude, nem mudar o status.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { request } from "node:http";
import { criarServidor } from "../src/server.mjs";

let servidor; let porta;
beforeAll(async () => {
  ({ servidor } = criarServidor({
    senhas: {
      "admin-defensoria": "senha-admin-teste-host",
      "operador-defensoria": "senha-operador-teste-host",
      "admin-advocacia": "senha-advocacia-teste-host",
    },
    segredoCodigo: "segredo-http-teste-host",
  }));
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  porta = servidor.address().port;
});
afterAll(async () => { await new Promise((r) => servidor.close(r)); });

function saude(host) {
  return new Promise((resolve, reject) => {
    const req = request(
      { host: "127.0.0.1", port: porta, path: "/api/saude",
        headers: host ? { host } : {} },
      (res) => {
        let corpo = "";
        res.on("data", (c) => { corpo += c; });
        res.on("end", () => resolve({ status: res.statusCode, corpo, headers: res.headers }));
      });
    req.on("error", reject);
    req.end();
  });
}

describe("ESP-11: Host forjado", () => {
  it("nao e refletido e nao muda a resposta de /api/saude", async () => {
    const normal = await saude(null);
    const forjado = await saude("host-forjado.example");
    expect(forjado.status).toBe(normal.status);
    expect(forjado.corpo).not.toContain("host-forjado.example");
    expect(JSON.stringify(forjado.headers)).not.toContain("host-forjado.example");
  });
});
