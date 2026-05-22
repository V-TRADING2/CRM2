const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '../backend/db/crm.db');
console.log('Using DB path:', DB_PATH);

try {
  const db = new Database(DB_PATH);
  console.log('Connection successful!');
  
  // Test query
  const hoy = new Date().toISOString().slice(0, 10);
  console.log('Hoy:', hoy);
  
  const result = db.prepare(`
    SELECT COUNT(*) as c FROM seguimientos
    WHERE date(fecha_hora) = date('now','localtime') AND completado = 0
  `).get();
  console.log('Query result:', result);
  
  console.log('All tests passed successfully!');
} catch (err) {
  console.error('Test failed with error:', err);
}
