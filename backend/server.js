const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const cron = require('node-cron');

const app = express();
const PORT = 3000;

// ─── Middlewares ───────────────────────────────────────────────────────────────
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use(session({
  secret: 'vtrading-crm-secret-2024',
  resave: true,
  saveUninitialized: true,
  cookie: {
    secure: false,
    httpOnly: true,
    maxAge: 8 * 60 * 60 * 1000 // 8 horas
  }
}));

// ─── Inicializar Base de Datos ─────────────────────────────────────────────────
const { initDB } = require('./db/init');
initDB();

// Middleware para soportar autenticacion sin cookies (via headers desde localStorage)
app.use((req, res, next) => {
  const userId = req.headers['x-user-id'];
  const userRol = req.headers['x-user-rol'];
  if (userId && !isNaN(parseInt(userId))) {
    // Asignar solo la propiedad, sin sobrescribir el objeto de sesion de Express
    req.session.usuario = {
      id: parseInt(userId),
      rol: userRol || 'agente'
    };
  }
  next();
});

// ─── Rutas ─────────────────────────────────────────────────────────────────────
const authRoutes        = require('./routes/auth');
const prospectosRoutes  = require('./routes/prospectos');
const llamadasRoutes    = require('./routes/llamadas');
const seguimientosRoutes = require('./routes/seguimientos');
const importarRoutes    = require('./routes/importar');
const reportesRoutes    = require('./routes/reportes');
const usuariosRoutes    = require('./routes/usuarios');
const microsipRoutes    = require('./routes/microsip');

app.use('/api/auth',         authRoutes);
app.use('/api/prospectos',   prospectosRoutes);
app.use('/api/llamadas',     llamadasRoutes);
app.use('/api/seguimientos', seguimientosRoutes);
app.use('/api/importar',     importarRoutes);
app.use('/api/reportes',     reportesRoutes);
app.use('/api/usuarios',     usuariosRoutes);
app.use('/api/microsip',     microsipRoutes);

// ─── Rutas de pagina ───────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/login.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// ─── Cron: recordatorio de seguimientos pendientes ────────────────────────────
cron.schedule('*/15 * * * *', () => {
  const db = require('./db/database');
  const ahora = new Date();
  const en15min = new Date(ahora.getTime() + 15 * 60 * 1000);
  const stmt = db.prepare(`
    SELECT s.*, p.nombre, p.telefono
    FROM seguimientos s
    JOIN prospectos p ON s.prospecto_id = p.id
    WHERE s.fecha_hora BETWEEN ? AND ?
    AND s.completado = 0
    AND s.notificado = 0
  `);
  const pendientes = stmt.all(ahora.toISOString(), en15min.toISOString());
  if (pendientes.length > 0) {
    const update = db.prepare('UPDATE seguimientos SET notificado = 1 WHERE id = ?');
    pendientes.forEach(s => update.run(s.id));
  }
});

// ─── Inicio del servidor ───────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('  ╔═══════════════════════════════════════════╗');
  console.log('  ║   🚀 VTRADING CRM - Call Center           ║');
  console.log(`  ║   Servidor corriendo en puerto ${PORT}       ║`);
  console.log('  ║   http://localhost:3000                    ║');
  console.log('  ╚═══════════════════════════════════════════╝');
  console.log('');
});

module.exports = app;
