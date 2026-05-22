const router = require('express').Router();
const db = require('../db/database');

function auth(req, res, next) {
  if (!req.session?.usuario) return res.status(401).json({ error: 'No autenticado' });
  next();
}

// GET /api/seguimientos
router.get('/', auth, (req, res) => {
  const { fecha_desde, fecha_hasta, agente_id, completado } = req.query;
  let where = ['1=1'];
  let params = [];

  if (req.session.usuario.rol === 'agente') {
    where.push('s.agente_id = ?'); params.push(req.session.usuario.id);
  } else if (agente_id) {
    where.push('s.agente_id = ?'); params.push(agente_id);
  }
  if (fecha_desde) { where.push("date(s.fecha_hora) >= ?"); params.push(fecha_desde); }
  if (fecha_hasta) { where.push("date(s.fecha_hora) <= ?"); params.push(fecha_hasta); }
  if (completado !== undefined) { where.push('s.completado = ?'); params.push(parseInt(completado)); }

  const rows = db.prepare(`
    SELECT s.*, p.nombre as prospecto_nombre, p.telefono as prospecto_telefono,
           u.nombre as agente_nombre
    FROM seguimientos s
    LEFT JOIN prospectos p ON s.prospecto_id = p.id
    LEFT JOIN usuarios u ON s.agente_id = u.id
    WHERE ${where.join(' AND ')}
    ORDER BY s.fecha_hora ASC
  `).all(...params);

  res.json(rows);
});

// GET /api/seguimientos/pendientes-hoy
router.get('/pendientes-hoy', auth, (req, res) => {
  let where = ["date(s.fecha_hora) = date('now','localtime')", 's.completado = 0'];
  let params = [];
  if (req.session.usuario.rol === 'agente') {
    where.push('s.agente_id = ?'); params.push(req.session.usuario.id);
  }
  const rows = db.prepare(`
    SELECT s.*, p.nombre as prospecto_nombre, p.telefono
    FROM seguimientos s
    LEFT JOIN prospectos p ON s.prospecto_id = p.id
    WHERE ${where.join(' AND ')}
    ORDER BY s.fecha_hora ASC
  `).all(...params);
  res.json(rows);
});

// POST /api/seguimientos
router.post('/', auth, (req, res) => {
  const { prospecto_id, fecha_hora, tipo, descripcion } = req.body;
  if (!prospecto_id || !fecha_hora) return res.status(400).json({ error: 'Datos requeridos' });

  const result = db.prepare(`
    INSERT INTO seguimientos (prospecto_id, agente_id, fecha_hora, tipo, descripcion)
    VALUES (?, ?, ?, ?, ?)
  `).run(prospecto_id, req.session.usuario.id, fecha_hora, tipo || 'llamada', descripcion || null);

  res.json({ id: result.lastInsertRowid });
});

// PATCH /api/seguimientos/:id/completar
router.patch('/:id/completar', auth, (req, res) => {
  db.prepare('UPDATE seguimientos SET completado = 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// DELETE /api/seguimientos/:id
router.delete('/:id', auth, (req, res) => {
  db.prepare('DELETE FROM seguimientos WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
