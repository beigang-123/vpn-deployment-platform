import { mkdirSync } from 'fs';
import { dirname } from 'path';

export function resolveSqliteFile(configured?: string): string {
  const value = configured?.trim();
  return value ? value : 'vpn_deploy.sqlite';
}

export function ensureSqliteParent(databasePath: string): void {
  const dir = dirname(databasePath);
  if (dir === '.' || dir === '') {
    return;
  }

  try {
    mkdirSync(dir, { recursive: true });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`无法创建 SQLite 目录 ${dir}（数据库文件 ${databasePath}）：${reason}`);
  }
}
