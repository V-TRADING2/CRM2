const router = require('express').Router();
const db = require('../db/database');

function auth(req, res, next) {
  if (!req.session?.usuario) return res.status(401).json({ error: 'No autenticado' });
  next();
}

// GET /api/microsip/estado
router.get('/estado', auth, (req, res) => {
  const cfg = db.prepare("SELECT valor FROM configuracion WHERE clave = 'microsip_habilitado'").get();
  const habilitado = cfg?.valor === '1';
  res.json({ habilitado, mensaje: habilitado ? 'Microsip conectado' : 'Integración Microsip no configurada. Active en Configuración.' });
});

// GET /api/microsip/clientes — búsqueda en Microsip
router.get('/clientes', auth, async (req, res) => {
  const cfg = db.prepare("SELECT valor FROM configuracion WHERE clave = 'microsip_habilitado'").get();
  if (cfg?.valor !== '1') return res.status(503).json({ error: 'Microsip no habilitado' });
  // Placeholder: implementar con node-firebird cuando se configure
  res.json({ data: [], mensaje: 'Configure la ruta del archivo .fdb de Microsip en Configuración' });
});

// GET /api/configuracion
router.get('/config', auth, (req, res) => {
  if (req.session.usuario.rol !== 'admin') return res.status(403).json({ error: 'Solo admin' });
  const rows = db.prepare("SELECT clave, valor FROM configuracion").all();
  const cfg = {};
  rows.forEach(r => { cfg[r.clave] = r.valor; });
  // Ocultar password de microsip
  if (cfg.microsip_password) cfg.microsip_password = '***';
  res.json(cfg);
});

// PUT /api/microsip/config
router.put('/config', auth, (req, res) => {
  if (req.session.usuario.rol !== 'admin') return res.status(403).json({ error: 'Solo admin' });
  const update = db.prepare("UPDATE configuracion SET valor=?, updated_at=datetime('now','localtime') WHERE clave=?");
  const allowed = ['microsip_habilitado','microsip_host','microsip_puerto','microsip_db_path','microsip_usuario','nombre_empresa'];
  allowed.forEach(k => {
    if (req.body[k] !== undefined) update.run(String(req.body[k]), k);
  });
  if (req.body.microsip_password && req.body.microsip_password !== '***') {
    update.run(req.body.microsip_password, 'microsip_password');
  }
  res.json({ ok: true });
});

module.exports = router;
