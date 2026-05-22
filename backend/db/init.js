const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'crm.db');

let db;

function getDB() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initDB() {
  const db = getDB();

  db.exec(`
    -- ─── Usuarios / Agentes ───────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS usuarios (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre      TEXT NOT NULL,
      email       TEXT UNIQUE NOT NULL,
      password    TEXT NOT NULL,
      rol         TEXT NOT NULL DEFAULT 'agente',  -- admin | supervisor | agente
      activo      INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- ─── Prospectos / Clientes ────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS prospectos (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre          TEXT NOT NULL,
      apellido        TEXT,
      empresa         TEXT,
      telefono        TEXT,
      telefono2       TEXT,
      email           TEXT,
      ciudad          TEXT,
      estado          TEXT,
      cp              TEXT,
      direccion       TEXT,
      rfc             TEXT,
      fuente          TEXT,        -- excel_import | manual | microsip
      etapa           TEXT NOT NULL DEFAULT 'nuevo',  -- nuevo | contactado | interesado | propuesta | cerrado | perdido
      prioridad       TEXT NOT NULL DEFAULT 'media',  -- alta | media | baja
      asignado_a      INTEGER REFERENCES usuarios(id),
      notas           TEXT,
      tags            TEXT,        -- JSON array de tags
      microsip_id     TEXT,        -- ID en Microsip si aplica
      importacion_id  INTEGER REFERENCES importaciones(id),
      created_at      TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at      TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- ─── Llamadas ─────────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS llamadas (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      prospecto_id  INTEGER NOT NULL REFERENCES prospectos(id) ON DELETE CASCADE,
      agente_id     INTEGER NOT NULL REFERENCES usuarios(id),
      tipo          TEXT NOT NULL DEFAULT 'saliente',  -- saliente | entrante | whatsapp
      resultado     TEXT NOT NULL DEFAULT 'sin_respuesta',
                    -- sin_respuesta | no_interesado | interesado | promesa_pago | venta | cita | buzon
      duracion_seg  INTEGER DEFAULT 0,
      notas         TEXT,
      grabacion_url TEXT,
      created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- ─── Seguimientos ─────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS seguimientos (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      prospecto_id  INTEGER NOT NULL REFERENCES prospectos(id) ON DELETE CASCADE,
      agente_id     INTEGER NOT NULL REFERENCES usuarios(id),
      fecha_hora    TEXT NOT NULL,
      tipo          TEXT NOT NULL DEFAULT 'llamada',  -- llamada | email | visita | whatsapp
      descripcion   TEXT,
      completado    INTEGER NOT NULL DEFAULT 0,
      notificado    INTEGER NOT NULL DEFAULT 0,
      created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- ─── Importaciones de Excel ───────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS importaciones (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre_archivo TEXT NOT NULL,
      total_filas   INTEGER DEFAULT 0,
      filas_ok      INTEGER DEFAULT 0,
      filas_error   INTEGER DEFAULT 0,
      usuario_id    INTEGER REFERENCES usuarios(id),
      estado        TEXT NOT NULL DEFAULT 'procesando',  -- procesando | completado | error
      errores       TEXT,  -- JSON array
      created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- ─── Configuración ────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS configuracion (
      clave   TEXT PRIMARY KEY,
      valor   TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    -- ─── Índices ──────────────────────────────────────────────────────────────
    CREATE INDEX IF NOT EXISTS idx_prospectos_asignado ON prospectos(asignado_a);
    CREATE INDEX IF NOT EXISTS idx_prospectos_etapa    ON prospectos(etapa);
    CREATE INDEX IF NOT EXISTS idx_llamadas_prospecto  ON llamadas(prospecto_id);
    CREATE INDEX IF NOT EXISTS idx_llamadas_agente     ON llamadas(agente_id);
    CREATE INDEX IF NOT EXISTS idx_llamadas_fecha      ON llamadas(created_at);
    CREATE INDEX IF NOT EXISTS idx_seguimientos_fecha  ON seguimientos(fecha_hora);
    CREATE INDEX IF NOT EXISTS idx_seguimientos_agente ON seguimientos(agente_id);
  `);

  // ─── Crear usuario admin por defecto si no existe ────────────────────────────
  const adminExiste = db.prepare("SELECT id FROM usuarios WHERE email = 'admin@vtrading.com'").get();
  if (!adminExiste) {
    const hash = bcrypt.hashSync('Admin2024!', 10);
    db.prepare(`
      INSERT INTO usuarios (nombre, email, password, rol)
      VALUES ('Administrador', 'admin@vtrading.com', ?, 'admin')
    `).run(hash);
    console.log('✅ Usuario admin creado: admin@vtrading.com / Admin2024!');
  }

  // ─── Config por defecto ───────────────────────────────────────────────────────
  const configs = [
    ['nombre_empresa', 'VTRADING'],
    ['microsip_habilitado', '0'],
    ['microsip_host', 'localhost'],
    ['microsip_puerto', '3050'],
    ['microsip_db_path', ''],
    ['microsip_usuario', 'SYSDBA'],
    ['microsip_password', 'masterkey'],
  ];
  const insertConfig = db.prepare(`
    INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)
  `);
  configs.forEach(([k, v]) => insertConfig.run(k, v));

  console.log('✅ Base de datos inicializada correctamente');
}

module.exports = { getDB, initDB };
