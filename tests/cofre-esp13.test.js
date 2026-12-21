// ESP-13/LGPD (21/12/2026): estado persistido cifrado com AES-GCM,
// migração do legado em claro, exportação e apagamento provados.
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apagarCofre, cifrarComChave, cifrarTexto, decifrarComChave,
  decifrarTexto, ehCifrado, lerCifrado, removerCifrado, salvarCifrado,
} from '../src/lib/cofre.js';
import { estadoDemo, exportarTenant } from '../src/lib/canal.js';

function fakeIDB(opcoes = {}) {
  const bancos = new Map();
  return {
    open(nome) {
      const req = {};
      queueMicrotask(() => {
        if (opcoes.erroAbrir) { req.error = opcoes.erroAbrir === true ? null : new Error('abrir'); req.onerror(); return; }
        const novo = !bancos.has(nome);
        if (novo) bancos.set(nome, new Map());
        const mapa = bancos.get(nome);
        req.result = {
          createObjectStore() {},
          transaction() {
            const tx = {};
            tx.objectStore = () => ({
              get(k) {
                const get = {};
                queueMicrotask(() => {
                  if (opcoes.erroGet) { get.error = opcoes.erroGet === true ? null : new Error('get'); get.onerror(); return; }
                  get.result = mapa.get(k); get.onsuccess();
                });
                return get;
              },
              put(v, k) {
                queueMicrotask(() => {
                  if (opcoes.erroPut) { tx.error = opcoes.erroPut === true ? null : new Error('put'); tx.onerror(); return; }
                  mapa.set(k, v); tx.oncomplete();
                });
              },
            });
            return tx;
          },
        };
        if (novo) req.onupgradeneeded();
        req.onsuccess();
      });
      return req;
    },
    deleteDatabase(nome) {
      const req = {};
      queueMicrotask(() => {
        if (opcoes.erroApagar) { req.onerror(); return; }
        if (opcoes.bloqueado) { req.onblocked(); return; }
        bancos.delete(nome); req.onsuccess();
      });
      return req;
    },
  };
}
function fakeStorage(inicial = {}) {
  const mapa = new Map(Object.entries(inicial));
  return {
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
  };
}
const DB = 'cofre-teste-esp13';
afterEach(() => { vi.unstubAllGlobals(); });

describe('cofre local ESP-13', () => {
  it('ehCifrado reconhece só o envelope válido', () => {
    expect(ehCifrado('{"__cofre":1,"iv":"a","ct":"b"}')).toBe(true);
    expect(ehCifrado('{"__cofre":2,"iv":"a","ct":"b"}')).toBe(false);
    expect(ehCifrado('{"__cofre":1,"iv":1,"ct":"b"}')).toBe(false);
    expect(ehCifrado('{"__cofre":1,"iv":"a"}')).toBe(false);
    expect(ehCifrado('null')).toBe(false);
    expect(ehCifrado('texto em claro')).toBe(false);
  });

  it('cifra e decifra com AES-GCM; claro não vaza no salvo', async () => {
    const chave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    const cifrado = await cifrarComChave(chave, 'segredo de teste Defensoria Exemplo');
    expect(ehCifrado(cifrado)).toBe(true);
    expect(cifrado).not.toContain('Defensoria Exemplo');
    expect(await decifrarComChave(chave, cifrado)).toBe('segredo de teste Defensoria Exemplo');
  });

  it('salvar, ler (exportável) e apagar de verdade, com chave do aparelho', async () => {
    vi.stubGlobal('indexedDB', fakeIDB());
    const storage = fakeStorage();
    const texto = JSON.stringify(exportarTenant(estadoDemo(Date.parse('2026-12-21T12:00:00-03:00')), 'defensoria-exemplo'));
    expect(texto).toContain('Defensoria Exemplo');
    expect(await salvarCifrado(storage, 'estado', texto, DB)).toBe(true);
    const bruto = storage.getItem('estado');
    expect(ehCifrado(bruto)).toBe(true);
    expect(bruto).not.toContain('Defensoria Exemplo');
    // Exportação: o que a interface baixa é o texto decifrado integral.
    expect(await lerCifrado(storage, 'estado', DB)).toBe(texto);
    // Segunda gravação reusa a chave já guardada no IndexedDB.
    expect(await salvarCifrado(storage, 'estado', texto, DB)).toBe(true);
    expect(await lerCifrado(storage, 'estado', DB)).toBe(texto);
    // Apagar remove o cifrado e a chave: nada resta para ler.
    expect(await removerCifrado(storage, 'estado', DB)).toBe(true);
    expect(storage.getItem('estado')).toBeNull();
    expect(await lerCifrado(storage, 'estado', DB)).toBeNull();
  });

  it('migra o legado em claro: lê como está e regrava cifrado', async () => {
    vi.stubGlobal('indexedDB', fakeIDB());
    const legado = JSON.stringify({ nome: 'Defensoria Exemplo', valor: 1 });
    const storage = fakeStorage({ estado: legado });
    expect(await lerCifrado(storage, 'estado', DB)).toBe(legado);
    expect(await salvarCifrado(storage, 'estado', legado, DB)).toBe(true);
    expect(storage.getItem('estado')).not.toContain('Defensoria Exemplo');
    expect(ehCifrado(storage.getItem('estado'))).toBe(true);
    expect(await lerCifrado(storage, 'estado', DB)).toBe(legado);
  });

  it('sem IndexedDB ou sem WebCrypto, nada é gravado em claro', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const storage = fakeStorage();
    expect(await cifrarTexto('Defensoria Exemplo', DB)).toBeNull();
    expect(await salvarCifrado(storage, 'estado', 'Defensoria Exemplo', DB)).toBe(false);
    expect(storage.getItem('estado')).toBeNull();
    expect(await apagarCofre(DB)).toBe(false);
    const cifrado = JSON.stringify({ __cofre: 1, iv: 'AAAAAAAAAAAAAAAA', ct: 'AAAA' });
    expect(await decifrarTexto(cifrado, DB)).toBeNull();
    expect(await decifrarTexto('em claro', DB)).toBeNull();
    vi.stubGlobal('indexedDB', fakeIDB());
    vi.stubGlobal('crypto', {});
    expect(await cifrarTexto('Defensoria Exemplo', DB)).toBeNull();
  });

  it('erros do IndexedDB não vazam claro nem quebram a leitura', async () => {
    for (const opcoes of [{ erroAbrir: true }, { erroAbrir: 'x' }, { erroGet: true }, { erroGet: 'x' }, { erroPut: true }, { erroPut: 'x' }]) {
      vi.stubGlobal('indexedDB', fakeIDB(opcoes));
      const storage = fakeStorage();
      expect(await salvarCifrado(storage, 'estado', 'Defensoria Exemplo', DB)).toBe(false);
      expect(storage.getItem('estado')).toBeNull();
    }
    vi.stubGlobal('indexedDB', fakeIDB({ erroApagar: true }));
    expect(await apagarCofre(DB)).toBe(false);
    vi.stubGlobal('indexedDB', fakeIDB({ bloqueado: true }));
    expect(await apagarCofre(DB)).toBe(false);
  });

  it('storage que recusa e leitura vazia retornam sem gravar claro', async () => {
    vi.stubGlobal('indexedDB', fakeIDB());
    const recusa = {
      getItem() { throw new Error('bloqueado'); },
      setItem() { throw new Error('cheio'); },
      removeItem() { throw new Error('bloqueado'); },
    };
    expect(await salvarCifrado(recusa, 'estado', 'Defensoria Exemplo', DB)).toBe(false);
    expect(await lerCifrado(recusa, 'estado', DB)).toBeNull();
    expect(await removerCifrado(recusa, 'estado', DB)).toBe(true);
    expect(await lerCifrado(fakeStorage(), 'estado', DB)).toBeNull();
  });
});
