const router = require('express').Router();
const db = require('../db/database');

function auth(req, res, next) {
  if (!req.session?.usuario) return res.status(401).json({ error: 'No autenticado' });
  next();
}

// GET /api/prospectos
router.get('/', auth, (req, res) => {
  const { buscar, etapa, asignado_a, prioridad, page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;
  let where = ['1=1'];
  let params = [];

  if (buscar) {
    where.push('(p.nombre LIKE ? OR p.apellido LIKE ? OR p.telefono LIKE ? OR p.empresa LIKE ? OR p.email LIKE ?)');
    const q = `%${buscar}%`;
    params.push(q, q, q, q, q);
  }
  if (etapa) { where.push('p.etapa = ?'); params.push(etapa); }
  if (prioridad) { where.push('p.prioridad = ?'); params.push(prioridad); }
  if (asignado_a) { where.push('p.asignado_a = ?'); params.push(asignado_a); }
  if (req.session.usuario.rol === 'agente') {
    where.push('p.asignado_a = ?'); params.push(req.session.usuario.id);
  }

  const total = db.prepare(`SELECT COUNT(*) as c FROM prospectos p WHERE ${where.join(' AND ')}`).get(...params).c;
  const rows = db.prepare(`
    SELECT p.*, u.nombre as agente_nombre
    FROM prospectos p
    LEFT JOIN usuarios u ON p.asignado_a = u.id
    WHERE ${where.join(' AND ')}
    ORDER BY p.updated_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(limit), parseInt(offset));

  res.json({ total, page: parseInt(page), limit: parseInt(limit), data: rows });
});

// GET /api/prospectos/kanban
router.get('/kanban', auth, (req, res) => {
  const etapas = ['nuevo', 'contactado', 'interesado', 'propuesta', 'cerrado', 'perdido'];
  let where = '1=1';
  let params = [];
  if (req.session.usuario.rol === 'agente') {
    where += ' AND p.asignado_a = ?';
    params.push(req.session.usuario.id);
  }
  const result = {};
  etapas.forEach(etapa => {
    result[etapa] = db.prepare(`
      SELECT p.*, u.nombre as agente_nombre FROM prospectos p
      LEFT JOIN usuarios u ON p.asignado_a = u.id
      WHERE ${where} AND p.etapa = ?
      ORDER BY p.prioridad DESC, p.updated_at DESC LIMIT 30
    `).all(...params, etapa);
  });
  res.json(result);
});

// GET /api/prospectos/:id
router.get('/:id', auth, (req, res) => {
  const p = db.prepare(`
    SELECT p.*, u.nombre as agente_nombre FROM prospectos p
    LEFT JOIN usuarios u ON p.asignado_a = u.id
    WHERE p.id = ?
  `).get(req.params.id);
  if (!p) return res.status(404).json({ error: 'No encontrado' });

  const llamadas = db.prepare(`
    SELECT l.*, u.nombre as agente_nombre FROM llamadas l
    LEFT JOIN usuarios u ON l.agente_id = u.id
    WHERE l.prospecto_id = ? ORDER BY l.created_at DESC LIMIT 20
  `).all(p.id);

  const seguimientos = db.prepare(`
    SELECT s.*, u.nombre as agente_nombre FROM seguimientos s
    LEFT JOIN usuarios u ON s.agente_id = u.id
    WHERE s.prospecto_id = ? ORDER BY s.fecha_hora ASC
  `).all(p.id);

  res.json({ ...p, llamadas, seguimientos });
});

// POST /api/prospectos
router.post('/', auth, (req, res) => {
  const { nombre, apellido, empresa, telefono, telefono2, email, ciudad, estado, cp, direccion, rfc,
          etapa, prioridad, asignado_a, notas, tags, fuente } = req.body;
  if (!nombre) return res.status(400).json({ error: 'Nombre requerido' });

  const result = db.prepare(`
    INSERT INTO prospectos (nombre, apellido, empresa, telefono, telefono2, email, ciudad, estado,
      cp, direccion, rfc, etapa, prioridad, asignado_a, notas, tags, fuente)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(nombre, apellido || null, empresa || null, telefono || null, telefono2 || null,
    email || null, ciudad || null, estado || null, cp || null, direccion || null,
    rfc || null, etapa || 'nuevo', prioridad || 'media',
    asignado_a || req.session.usuario.id, notas || null,
    tags ? JSON.stringify(tags) : null, fuente || 'manual');

  res.json({ id: result.lastInsertRowid });
});

// PUT /api/prospectos/:id
router.put('/:id', auth, (req, res) => {
  const { nombre, apellido, empresa, telefono, telefono2, email, ciudad, estado, cp, direccion, rfc,
          etapa, prioridad, asignado_a, notas, tags } = req.body;

  db.prepare(`
    UPDATE prospectos SET nombre=?, apellido=?, empresa=?, telefono=?, telefono2=?, email=?,
      ciudad=?, estado=?, cp=?, direccion=?, rfc=?, etapa=?, prioridad=?, asignado_a=?,
      notas=?, tags=?, updated_at=datetime('now','localtime')
    WHERE id=?
  `).run(nombre, apellido || null, empresa || null, telefono || null, telefono2 || null,
    email || null, ciudad || null, estado || null, cp || null, direccion || null,
    rfc || null, etapa, prioridad, asignado_a || null, notas || null,
    tags ? JSON.stringify(tags) : null, req.params.id);

  res.json({ ok: true });
});

// PATCH /api/prospectos/:id/etapa
router.patch('/:id/etapa', auth, (req, res) => {
  const { etapa } = req.body;
  db.prepare(`UPDATE prospectos SET etapa=?, updated_at=datetime('now','localtime') WHERE id=?`)
    .run(etapa, req.params.id);
  res.json({ ok: true });
});

// DELETE /api/prospectos/:id
router.delete('/:id', auth, (req, res) => {
  if (req.session.usuario.rol === 'agente') return res.status(403).json({ error: 'Sin permiso' });
  db.prepare('DELETE FROM prospectos WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
