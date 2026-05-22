const router = require('express').Router();
const db = require('../db/database');

function auth(req, res, next) {
  if (!req.session?.usuario) return res.status(401).json({ error: 'No autenticado' });
  next();
}

// GET /api/llamadas
router.get('/', auth, (req, res) => {
  const { prospecto_id, agente_id, resultado, fecha_desde, fecha_hasta, page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;
  let where = ['1=1'];
  let params = [];

  if (prospecto_id) { where.push('l.prospecto_id = ?'); params.push(prospecto_id); }
  if (resultado) { where.push('l.resultado = ?'); params.push(resultado); }
  if (agente_id) { where.push('l.agente_id = ?'); params.push(agente_id); }
  if (req.session.usuario.rol === 'agente') {
    where.push('l.agente_id = ?'); params.push(req.session.usuario.id);
  }
  if (fecha_desde) { where.push("date(l.created_at) >= ?"); params.push(fecha_desde); }
  if (fecha_hasta) { where.push("date(l.created_at) <= ?"); params.push(fecha_hasta); }

  const total = db.prepare(`SELECT COUNT(*) as c FROM llamadas l WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`
    SELECT l.*, p.nombre as prospecto_nombre, p.telefono as prospecto_telefono,
           u.nombre as agente_nombre
    FROM llamadas l
    LEFT JOIN prospectos p ON l.prospecto_id = p.id
    LEFT JOIN usuarios u ON l.agente_id = u.id
    WHERE ${where.join(' AND ')}
    ORDER BY l.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit), parseInt(offset));

  res.json({ total, page: parseInt(page), limit: parseInt(limit), data: rows });
});

// POST /api/llamadas
router.post('/', auth, (req, res) => {
  const { prospecto_id, tipo, resultado, duracion_seg, notas } = req.body;
  if (!prospecto_id) return res.status(400).json({ error: 'prospecto_id requerido' });

  const result = db.prepare(`
    INSERT INTO llamadas (prospecto_id, agente_id, tipo, resultado, duracion_seg, notas)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(prospecto_id, req.session.usuario.id, tipo || 'saliente',
    resultado || 'sin_respuesta', duracion_seg || 0, notas || null);

  // Actualizar fecha de contacto del prospecto
  db.prepare(`UPDATE prospectos SET updated_at=datetime('now','localtime') WHERE id=?`).run(prospecto_id);

  res.json({ id: result.lastInsertRowid });
});

// DELETE /api/llamadas/:id
router.delete('/:id', auth, (req, res) => {
  if (req.session.usuario.rol === 'agente') return res.status(403).json({ error: 'Sin permiso' });
  db.prepare('DELETE FROM llamadas WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
