// Regressao 19/12/2026: alerta CodeQL 7 js/file-system-race no
// format-check (statSync por caminho seguido de readFileSync por caminho).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('regressao race de sistema de arquivos no format-check', () => {
  it('le pelo descritor com O_NOFOLLOW e fstatSync, sem checagem por caminho', () => {
    const codigo = readFileSync(new URL('../scripts/format-check.mjs', import.meta.url), 'utf8');
    expect(codigo).toContain('withFileTypes: true');
    expect(codigo).toContain('constants.O_RDONLY | constants.O_NOFOLLOW');
    expect(codigo).toContain('fstatSync(fd).isFile()');
    expect(codigo).toContain("readFileSync(fd, 'utf8')");
    expect(codigo).not.toContain('statSync(p)');
    expect(codigo).not.toContain("readFileSync(p,");
  });
});
