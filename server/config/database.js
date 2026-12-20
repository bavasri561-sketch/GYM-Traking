import mysql from 'mysql2/promise';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbConnection = null;
let isSQLite = false;

class SQLiteWrapper {
  constructor(dbPath) {
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec('PRAGMA journal_mode = WAL');
  }

  async execute(sql, params = []) {
    const statement = this.db.prepare(sql);
    const result = statement.run(...params);
    return [{
      insertId: Number(result.lastInsertRowid || 0),
      affectedRows: Number(result.changes || 0)
    }];
  }

  async query(sql, params = []) {
    const statement = this.db.prepare(sql);
    return [statement.all(...params)];
  }
}

export async function connectDatabase() {
  const dbType = process.env.DB_TYPE || 'sqlite';

  if (dbType === 'mysql') {
    try {
      console.log('🔄 Attempting connection to MySQL...');
      const pool = mysql.createPool({
        host: process.env.MYSQL_HOST || 'localhost',
        user: process.env.MYSQL_USER || 'root',
        password: process.env.MYSQL_PASSWORD || '',
        database: process.env.MYSQL_DATABASE || 'gym_system',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
      });
      const connection = await pool.getConnection();
      connection.release();
      dbConnection = pool;
      isSQLite = false;
      console.log('✅ Connected to MySQL successfully!');
      return;
    } catch (error) {
      console.warn('⚠️ MySQL connection failed. Falling back to local SQLite.');
      console.warn(error.message);
    }
  }

  const dataDir = path.join(__dirname, '../data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'gym_system.db');
  dbConnection = new SQLiteWrapper(dbPath);
  isSQLite = true;
  console.log(`✅ SQLite database ready: ${dbPath}`);
}

export async function dbQuery(sql, params = []) {
  if (!dbConnection) await connectDatabase();

  let adjustedSql = sql;
  if (isSQLite) {
    adjustedSql = adjustedSql
      .replace(/AUTO_INCREMENT/gi, 'AUTOINCREMENT')
      .replace(/NOW\(\)/gi, "datetime('now')")
      .replace(/ON UPDATE CURRENT_TIMESTAMP/gi, '')
      .replace(/int\(\d+\)/gi, 'INTEGER')
      .replace(/DECIMAL\(\d+,\s*\d+\)/gi, 'REAL')
      .replace(/TIMESTAMP DEFAULT CURRENT_TIMESTAMP/gi, "TEXT DEFAULT (datetime('now'))")
      .replace(/VARCHAR\(\d+\)/gi, 'TEXT')
      .replace(/ENUM\([^)]+\)/gi, 'TEXT')
      .replace(/LIKE BINARY/gi, 'LIKE');
  }

  try {
    const operation = adjustedSql.trim().replace(/^--.*$/gm, '').trim().split(/\s+/)[0]?.toUpperCase();
    if (isSQLite) {
      if (['SELECT', 'SHOW', 'PRAGMA', 'WITH'].includes(operation)) {
        const [rows] = await dbConnection.query(adjustedSql, params);
        return rows;
      }
      const [result] = await dbConnection.execute(adjustedSql, params);
      return result;
    }
    const [results] = await dbConnection.query(adjustedSql, params);
    return results;
  } catch (error) {
    console.error(`❌ Database query failed: ${adjustedSql}`);
    console.error(error.message);
    throw error;
  }
}

export function isDbSQLite() {
  return isSQLite;
}
