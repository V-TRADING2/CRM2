const router = require('express').Router();
const db = require('../db/database');

function auth(req, res, next) {
  if (!req.session?.usuario) return res.status(401).json({ error: 'No autenticado' });
  next();
}

// GET /api/reportes/resumen — métricas globales del dashboard
router.get('/resumen', auth, (req, res) => {
  const hoy = new Date().toISOString().slice(0, 10);
  const agenteFiltro = req.session.usuario.rol === 'agente' ? req.session.usuario.id : null;

  const filtroAgente = agenteFiltro ? 'AND agente_id = ?' : '';
  const filtroProspecto = agenteFiltro ? 'AND asignado_a = ?' : '';
  const params = agenteFiltro ? [agenteFiltro] : [];
  const paramsP = agenteFiltro ? [agenteFiltro] : [];

  const llamadasHoy = db.prepare(`
    SELECT COUNT(*) as c FROM llamadas
    WHERE date(created_at) = ? ${filtroAgente}
  `).get(hoy, ...params).c;

  const llamadasSemana = db.prepare(`
    SELECT COUNT(*) as c FROM llamadas
    WHERE date(created_at) >= date('now', '-7 days') ${filtroAgente}
  `).get(...params).c;

  const prospectos = db.prepare(`
    SELECT COUNT(*) as c FROM prospectos WHERE 1=1 ${filtroProspecto}
  `).get(...paramsP).c;

  const prospectosPorEtapa = db.prepare(`
    SELECT etapa, COUNT(*) as total FROM prospectos
    WHERE 1=1 ${filtroProspecto}
    GROUP BY etapa
  `).all(...paramsP);

  const ventasHoy = db.prepare(`
    SELECT COUNT(*) as c FROM llamadas
    WHERE date(created_at) = ? AND resultado = 'venta' ${filtroAgente}
  `).get(hoy, ...params).c;

  const resultadosHoy = db.prepare(`
    SELECT resultado, COUNT(*) as total FROM llamadas
    WHERE date(created_at) = ? ${filtroAgente}
    GROUP BY resultado
  `).all(hoy, ...params);

  const seguimientosHoy = db.prepare(`
    SELECT COUNT(*) as c FROM seguimientos
    WHERE date(fecha_hora) = ? AND completado = 0 ${filtroAgente ? filtroAgente.replace('agente_id', 'agente_id') : ''}
  `).get(hoy, ...params).c;

  res.json({
    llamadasHoy, llamadasSemana, prospectos, ventasHoy,
    seguimientosHoy, prospectosPorEtapa, resultadosHoy
  });
});

// GET /api/reportes/agentes — rendimiento por agente
router.get('/agentes', auth, (req, res) => {
  if (req.session.usuario.rol === 'agente') return res.status(403).json({ error: 'Sin permiso' });
  const { fecha_desde, fecha_hasta } = req.query;
  const desde = fecha_desde || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const hasta = fecha_hasta || new Date().toISOString().slice(0, 10);

  const rows = db.prepare(`
    SELECT u.id, u.nombre,
      COUNT(l.id) as total_llamadas,
      SUM(CASE WHEN l.resultado = 'venta' THEN 1 ELSE 0 END) as ventas,
      SUM(CASE WHEN l.resultado = 'interesado' THEN 1 ELSE 0 END) as interesados,
      SUM(CASE WHEN l.resultado = 'sin_respuesta' THEN 1 ELSE 0 END) as sin_respuesta,
      ROUND(AVG(l.duracion_seg), 0) as duracion_promedio,
      SUM(l.duracion_seg) as duracion_total
    FROM usuarios u
    LEFT JOIN llamadas l ON l.agente_id = u.id
      AND date(l.created_at) BETWEEN ? AND ?
    WHERE u.activo = 1
    GROUP BY u.id
    ORDER BY total_llamadas DESC
  `).all(desde, hasta);

  res.json({ desde, hasta, data: rows });
});

// GET /api/reportes/llamadas-por-dia
router.get('/llamadas-por-dia', auth, (req, res) => {
  const { dias = 30, agente_id } = req.query;
  let where = ['1=1'];
  let params = [];
  if (req.session.usuario.rol === 'agente') {
    where.push('agente_id = ?'); params.push(req.session.usuario.id);
  } else if (agente_id) {
    where.push('agente_id = ?'); params.push(agente_id);
  }
  const rows = db.prepare(`
    SELECT date(created_at) as fecha, COUNT(*) as total,
      SUM(CASE WHEN resultado = 'venta' THEN 1 ELSE 0 END) as ventas
    FROM llamadas
    WHERE date(created_at) >= date('now', ? || ' days') AND ${where.join(' AND ')}
    GROUP BY date(created_at)
    ORDER BY fecha ASC
  `).all(`-${dias}`, ...params);
  res.json(rows);
});

module.exports = router;
