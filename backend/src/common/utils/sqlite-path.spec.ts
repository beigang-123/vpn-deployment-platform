import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { ensureSqliteParent, resolveSqliteFile } from './sqlite-path';

describe('sqlite path', () => {
  it('uses vpn_deploy.sqlite when the path is unset', () => {
    expect(resolveSqliteFile(undefined)).toBe('vpn_deploy.sqlite');
    expect(resolveSqliteFile('   ')).toBe('vpn_deploy.sqlite');
  });

  it('keeps a configured path', () => {
    expect(resolveSqliteFile(' /data/vpn_deploy.sqlite ')).toBe('/data/vpn_deploy.sqlite');
  });

  it('creates a missing parent directory and does not overwrite an existing file', () => {
    const root = mkdtempSync(join(tmpdir(), 'sqlite-path-'));
    const database = join(root, 'nested', 'vpn_deploy.sqlite');

    ensureSqliteParent(database);
    expect(existsSync(join(root, 'nested'))).toBe(true);

    writeFileSync(database, 'keep');
    ensureSqliteParent(database);
    expect(readFileSync(database, 'utf8')).toBe('keep');

    rmSync(root, { recursive: true, force: true });
  });

  it('throws the database path when the parent directory cannot be created', () => {
    const root = mkdtempSync(join(tmpdir(), 'sqlite-path-'));
    const blocker = join(root, 'not-a-dir');
    writeFileSync(blocker, 'file');

    expect(() => ensureSqliteParent(join(blocker, 'vpn_deploy.sqlite'))).toThrow(blocker);

    rmSync(root, { recursive: true, force: true });
  });
});
