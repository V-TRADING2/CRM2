const router = require('express').Router();
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const db = require('../db/database');

function auth(req, res, next) {
  if (!req.session?.usuario) return res.status(401).json({ error: 'No autenticado' });
  next();
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ts = Date.now();
    cb(null, `${ts}-${file.originalname}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

// POST /api/importar/preview  — devuelve las primeras 5 filas y columnas detectadas
router.post('/preview', auth, upload.single('archivo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Archivo requerido' });
  try {
    const wb = XLSX.readFile(req.file.path);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(ws, { defval: '' });
    const columnas = data.length > 0 ? Object.keys(data[0]) : [];
    fs.unlinkSync(req.file.path);
    res.json({ columnas, preview: data.slice(0, 5), total: data.length });
  } catch (e) {
    fs.unlinkSync(req.file.path);
    res.status(500).json({ error: 'Error al leer el archivo: ' + e.message });
  }
});

// POST /api/importar/ejecutar
router.post('/ejecutar', auth, upload.single('archivo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Archivo requerido' });

  let mapeo = {};
  try { mapeo = JSON.parse(req.body.mapeo || '{}'); } catch {}

  const importacion = db.prepare(`
    INSERT INTO importaciones (nombre_archivo, estado, usuario_id) VALUES (?, 'procesando', ?)
  `).run(req.file.originalname, req.session.usuario.id);
  const importId = importacion.lastInsertRowid;

  try {
    const wb = XLSX.readFile(req.file.path);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

    let ok = 0, errores = [], errCount = 0;

    const insertProspecto = db.prepare(`
      INSERT INTO prospectos (nombre, apellido, empresa, telefono, telefono2, email,
        ciudad, estado, cp, direccion, rfc, etapa, prioridad, asignado_a, fuente, importacion_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nuevo', 'media', ?, 'excel_import', ?)
    `);

    const insertMany = db.transaction((rows) => {
      rows.forEach((row, idx) => {
        const get = (campo) => {
          const col = mapeo[campo];
          return col ? String(row[col] || '').trim() : '';
        };
        const nombre = get('nombre');
        if (!nombre) { errores.push({ fila: idx + 2, error: 'Sin nombre' }); errCount++; return; }
        try {
          insertProspecto.run(
            nombre, get('apellido'), get('empresa'), get('telefono'), get('telefono2'),
            get('email'), get('ciudad'), get('estado'), get('cp'), get('direccion'), get('rfc'),
            req.session.usuario.id, importId
          );
          ok++;
        } catch (e) {
          errores.push({ fila: idx + 2, error: e.message });
          errCount++;
        }
      });
    });

    insertMany(rows);
    fs.unlinkSync(req.file.path);

    db.prepare(`
      UPDATE importaciones SET estado='completado', total_filas=?, filas_ok=?, filas_error=?, errores=?
      WHERE id=?
    `).run(rows.length, ok, errCount, JSON.stringify(errores.slice(0, 50)), importId);

    res.json({ ok, errores: errCount, total: rows.length, importacion_id: importId });
  } catch (e) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    db.prepare(`UPDATE importaciones SET estado='error', errores=? WHERE id=?`)
      .run(JSON.stringify([e.message]), importId);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/importar — historial
router.get('/', auth, (req, res) => {
  const rows = db.prepare(`
    SELECT i.*, u.nombre as usuario_nombre FROM importaciones i
    LEFT JOIN usuarios u ON i.usuario_id = u.id
    ORDER BY i.created_at DESC LIMIT 30
  `).all();
  res.json(rows);
});

module.exports = router;
