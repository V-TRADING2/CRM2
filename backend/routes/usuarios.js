const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db/database');

function auth(req, res, next) {
  if (!req.session?.usuario) return res.status(401).json({ error: 'No autenticado' });
  next();
}
function adminOnly(req, res, next) {
  if (req.session?.usuario?.rol !== 'admin') return res.status(403).json({ error: 'Solo administradores' });
  next();
}

// GET /api/usuarios
router.get('/', auth, (req, res) => {
  const rows = db.prepare(`SELECT id, nombre, email, rol, activo, created_at FROM usuarios ORDER BY nombre`).all();
  res.json(rows);
});

// POST /api/usuarios
router.post('/', auth, adminOnly, (req, res) => {
  const { nombre, email, password, rol } = req.body;
  if (!nombre || !email || !password) return res.status(400).json({ error: 'Datos requeridos' });
  const hash = bcrypt.hashSync(password, 10);
  try {
    const result = db.prepare(`
      INSERT INTO usuarios (nombre, email, password, rol) VALUES (?, ?, ?, ?)
    `).run(nombre, email.toLowerCase(), hash, rol || 'agente');
    res.json({ id: result.lastInsertRowid });
  } catch (e) {
    if (e.message.includes('UNIQUE')) return res.status(400).json({ error: 'Email ya registrado' });
    res.status(500).json({ error: e.message });
  }
});

// PUT /api/usuarios/:id
router.put('/:id', auth, adminOnly, (req, res) => {
  const { nombre, email, rol, activo, password } = req.body;
  if (password) {
    const hash = bcrypt.hashSync(password, 10);
    db.prepare(`UPDATE usuarios SET nombre=?, email=?, rol=?, activo=?, password=?, updated_at=datetime('now','localtime') WHERE id=?`)
      .run(nombre, email.toLowerCase(), rol, activo ? 1 : 0, hash, req.params.id);
  } else {
    db.prepare(`UPDATE usuarios SET nombre=?, email=?, rol=?, activo=?, updated_at=datetime('now','localtime') WHERE id=?`)
      .run(nombre, email.toLowerCase(), rol, activo ? 1 : 0, req.params.id);
  }
  res.json({ ok: true });
});

// PATCH /api/usuarios/me/password
router.patch('/me/password', auth, (req, res) => {
  const { actual, nueva } = req.body;
  const u = db.prepare('SELECT * FROM usuarios WHERE id = ?').get(req.session.usuario.id);
  if (!bcrypt.compareSync(actual, u.password)) return res.status(400).json({ error: 'Contraseña actual incorrecta' });
  const hash = bcrypt.hashSync(nueva, 10);
  db.prepare('UPDATE usuarios SET password=? WHERE id=?').run(hash, u.id);
  res.json({ ok: true });
});

module.exports = router;
