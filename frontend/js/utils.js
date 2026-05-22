// ─── Toast Notifications ────────────────────────────────────────────────────────
function toast(msg, tipo = 'info', duracion = 3500) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${tipo}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  el.innerHTML = `<span>${icons[tipo] || 'ℹ️'}</span><span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('hiding');
    setTimeout(() => el.remove(), 300);
  }, duracion);
}

// ─── API helper ─────────────────────────────────────────────────────────────────
// redirectOn401: si es true (default solo para auth), redirige al login en 401.
// Para llamadas de datos del dashboard usa redirectOn401: false.
async function api(url, options = {}, redirectOn401 = false) {
  const uStr = localStorage.getItem('usuario');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (uStr) {
    try {
      const u = JSON.parse(uStr);
      headers['x-user-id'] = String(u.id);
      headers['x-user-rol'] = u.rol;
    } catch (e) {}
  }

  // Timeout de 8 segundos para evitar que la pestaña se quede cargando
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  let res;
  try {
    res = await fetch(url, { ...options, headers, signal: controller.signal });
    clearTimeout(timeoutId);
  } catch (networkErr) {
    clearTimeout(timeoutId);
    if (networkErr.name === 'AbortError') {
      console.warn('Timeout en petición:', url);
    } else {
      console.warn('Error de red en api():', url, networkErr.message);
    }
    return null;
  }

  if (res.status === 401) {
    if (redirectOn401) {
      localStorage.removeItem('usuario');
      window.location.href = '/';
    }
    return null;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

// Helper para llamadas de DATOS (nunca redirige, nunca borra sesión)
async function apiData(url, options = {}) {
  return api(url, options, false);
}

// ─── Badge helpers ───────────────────────────────────────────────────────────────
const ETAPA_BADGE = {
  nuevo:      'badge-gray',
  contactado: 'badge-blue',
  interesado: 'badge-yellow',
  propuesta:  'badge-purple',
  cerrado:    'badge-green',
  perdido:    'badge-red'
};
const ETAPA_LABEL = {
  nuevo:'Nuevo', contactado:'Contactado', interesado:'Interesado',
  propuesta:'Propuesta', cerrado:'Cerrado', perdido:'Perdido'
};
const RESULTADO_BADGE = {
  venta:'badge-green', interesado:'badge-yellow', sin_respuesta:'badge-gray',
  no_interesado:'badge-red', promesa_pago:'badge-cyan', cita:'badge-purple', buzon:'badge-gray'
};
const RESULTADO_LABEL = {
  venta:'✅ Venta', interesado:'🔥 Interesado', sin_respuesta:'📵 Sin respuesta',
  no_interesado:'❌ No interesado', promesa_pago:'💰 Promesa pago', cita:'📅 Cita', buzon:'📬 Buzón'
};
const PRIORIDAD_LABEL = { alta:'🔴 Alta', media:'🟡 Media', baja:'⚪ Baja' };
const TIPO_LLAMADA_LABEL = { saliente:'📤 Saliente', entrante:'📥 Entrante', whatsapp:'💬 WhatsApp' };

function etapaBadge(etapa) {
  return `<span class="badge ${ETAPA_BADGE[etapa]||'badge-gray'}">${ETAPA_LABEL[etapa]||etapa}</span>`;
}
function resultadoBadge(r) {
  return `<span class="badge ${RESULTADO_BADGE[r]||'badge-gray'}">${RESULTADO_LABEL[r]||r}</span>`;
}

// ─── Format date ─────────────────────────────────────────────────────────────────
function fmtFecha(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-MX', { day:'2-digit', month:'short', year:'numeric' });
}
function fmtFechaHora(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('es-MX', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' });
}
function fmtDuracion(seg) {
  if (!seg) return '0:00';
  const m = Math.floor(seg / 60), s = seg % 60;
  return `${m}:${String(s).padStart(2,'0')}`;
}

// ─── Sidebar active state ────────────────────────────────────────────────────────
function setActiveNav(id) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

// ─── Shared logout ───────────────────────────────────────────────────────────────
async function logout() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch (e) {}
  localStorage.removeItem('usuario');
  window.location.href = '/';
}

// ─── Load sidebar user info ──────────────────────────────────────────────────────
async function loadSidebarUser() {
  try {
    const uStr = localStorage.getItem('usuario');
    if (!uStr) return null;
    
    let u;
    try {
      u = JSON.parse(uStr);
    } catch (parseError) {
      console.error('Error al parsear usuario de localStorage:', parseError);
      localStorage.removeItem('usuario');
      return null;
    }
    
    if (!u || !u.nombre || !u.rol) {
      localStorage.removeItem('usuario');
      return null;
    }

    // Rellenar datos en la interfaz
    const nameEl = document.getElementById('userName');
    const roleEl = document.getElementById('userRole');
    const avatarEl = document.getElementById('userAvatar');
    if (nameEl) nameEl.textContent = u.nombre;
    if (roleEl) roleEl.textContent = { admin:'Administrador', supervisor:'Supervisor', agente:'Agente' }[u.rol] || u.rol;
    if (avatarEl) avatarEl.textContent = u.nombre.charAt(0).toUpperCase();
    
    if (u.rol === 'agente') {
      document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
    }

    // Cargar badge de seguimientos de forma asíncrona y segura (sin bloquear el login)
    api('/api/seguimientos/pendientes-hoy')
      .then(pending => {
        const badge = document.getElementById('badge-seguimientos');
        if (badge) {
          if (pending && pending.length > 0) {
            badge.textContent = pending.length;
            badge.style.display = 'inline-block';
          } else {
            badge.style.display = 'none';
          }
        }
      })
      .catch(badgeError => {
        console.warn('Error al cargar badge de seguimientos:', badgeError);
      });

    return u;
  } catch (e) {
    console.error('Error general en loadSidebarUser:', e);
    // Si hay un error general inesperado de JS, pero tenemos el usuario en localStorage, intentemos salvar la sesión
    try {
      const uStr = localStorage.getItem('usuario');
      if (uStr) return JSON.parse(uStr);
    } catch (_) {}
    return null;
  }
}
