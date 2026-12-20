const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const db = require('../../src/database');

const DATABASE_MODULE_PATH = path.resolve(__dirname, '../../src/database.js');

describe('Database DB_PATH isolation', () => {
  it('uses in-memory SQLite without WAL when DB_PATH=:memory:', () => {
    expect(process.env.DB_PATH).toBe(':memory:');
    expect(db.memory).toBe(true);
    expect(db.pragma('journal_mode', { simple: true })).toBe('memory');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);

    const admin = db
      .prepare('SELECT email, role FROM users WHERE role = ?')
      .get('admin');
    expect(admin).toBeDefined();

    const productCount = db.prepare('SELECT COUNT(*) as count FROM products').get();
    expect(productCount.count).toBe(8);
  });

  it('uses file-based SQLite with WAL mode when DB_PATH points to a file', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'flower-shop-db-'));
    const tmpDbPath = path.join(tmpDir, 'custom.sqlite');

    try {
      const output = execFileSync(
        process.execPath,
        [
          '-e',
          `
            const db = require(${JSON.stringify(DATABASE_MODULE_PATH)});
            console.log(JSON.stringify({
              memory: db.memory,
              name: db.name,
              journalMode: db.pragma('journal_mode', { simple: true }),
              foreignKeys: db.pragma('foreign_keys', { simple: true }),
              productCount: db.prepare('SELECT COUNT(*) as count FROM products').get().count,
            }));
            db.close();
          `,
        ],
        {
          env: {
            ...process.env,
            DB_PATH: tmpDbPath,
            NODE_ENV: 'test',
          },
          encoding: 'utf8',
        }
      );

      const info = JSON.parse(output.trim());
      expect(info.memory).toBe(false);
      expect(info.name).toBe(tmpDbPath);
      expect(info.journalMode).toBe('wal');
      expect(info.foreignKeys).toBe(1);
      expect(info.productCount).toBe(8);
      expect(fs.existsSync(tmpDbPath)).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
    // 子程序需冷啟動 Node 與 better-sqlite3／bcrypt 原生模組，CI 首次執行可能超過預設 5 秒
  }, 20_000);
});
