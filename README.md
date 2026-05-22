# VTRADING CRM - Call Center de Ventas

Sistema CRM completo, local y responsivo diseñado específicamente para un **Call Center de Ventas**. Este sistema permite importar bases de leads desde Excel, asignar agentes de forma dinámica, gestionar seguimientos con alarmas en tiempo real, guardar el historial de interacciones y conectarse a Microsip ERP para consultas rápidas de existencias y estatus.

## 🌟 Características Principales

*   **Dashboard Moderno (Dark Mode Premium)**: Métricas clave de rendimiento (KPIs), gráficas interactivas mediante Chart.js, agenda diaria de seguimientos y resúmenes de rendimiento.
*   **Gestión de Prospectos**:
    *   **Vista de Tabla**: Filtros avanzados por etapa de venta, prioridad y agente. Buscador global rápido.
    *   **Vista Kanban**: Tablero visual de pipeline de ventas por prioridades.
*   **Importación Masiva de Excel**: Mapeador inteligente de columnas (drag-and-drop) para integrar bases de datos externas en segundos.
*   **Registro de Llamadas**: Cronómetro de llamada activa, notas preestablecidas y agenda de seguimiento integrada.
*   **Seguimientos y Alertas**: Alarmas automáticas que notifican a los agentes sobre llamadas programadas.
*   **Integración con Microsip ERP**: Panel para consultar catálogo de clientes, límites de crédito, pedidos anteriores y existencias en tiempo real desde la base de datos Firebird (`.fdb`) en modo seguro de solo lectura.
*   **Control de Accesos (Roles)**:
    *   `admin` / `supervisor`: Acceso a reportes de rendimiento, configuración general, importaciones de Excel y reasignación de prospectos.
    *   `agente`: Visualiza únicamente sus prospectos asignados, agenda personal y formulario de llamadas.
*   **100% Local y Offline**: Diseñado para correr en redes internas cerradas. No requiere internet; utiliza recursos locales (como fuentes del sistema y Chart.js local).

---

## 🏗️ Arquitectura de Archivos

```text
crm/
├── INICIAR_CRM.bat       # Lanzador automático interactivo para Windows
├── package.json          # Dependencias y scripts del proyecto
├── backend/              # Lógica de la API y servidor Node.js
│   ├── server.js         # Servidor principal y cronjob de alertas
│   ├── db/
│   │   ├── database.js   # Manejador de la conexión SQLite
│   │   ├── init.js       # Inicializador del esquema de base de datos
│   │   └── crm.db        # Base de datos SQLite (se autogenera)
│   └── routes/           # Módulos de la API REST
├── frontend/             # Interfaz web de usuario (HTML, CSS y JS puro)
│   ├── index.html        # Dashboard principal
│   ├── login.html        # Página de acceso
│   ├── css/
│   │   └── styles.css    # Hoja de estilos premium
│   └── pages/            # Módulos frontend (prospectos, llamadas, agenda, etc.)
```

---

## 🚀 Guía de Inicio Rápido (Windows)

El proyecto incluye un script inteligente que automatiza la configuración inicial de dependencias y levanta el servidor web.

1.  Asegúrate de que tienes instalado **Node.js** (versión 18 o superior). Si no lo tienes, al iniciar el script se abrirá el navegador para descargarlo.
2.  Haz doble clic en el archivo **`INICIAR_CRM.bat`** en la carpeta raíz del CRM.
3.  El script instalará las dependencias necesarias de manera automática la primera vez y encenderá el servidor en `http://localhost:3000`.
4.  Se abrirá tu navegador web predeterminado de forma automática en la dirección correspondiente.

### 🔑 Credenciales por Defecto

*   **Usuario**: `admin@vtrading.com`
*   **Contraseña**: `Admin2024!`

*(Puedes cambiar esta contraseña y dar de alta a nuevos agentes desde la pestaña de **Configuración** una vez dentro).*

---

## 🛡️ Notas de Seguridad y GitHub

Este repositorio cuenta con reglas estrictas de exclusión en `.gitignore` para proteger la información confidencial. **Bajo ninguna circunstancia** se subirán a GitHub:
*   Archivos de bases de datos locales (`crm.db`, `crm.db-wal`, `crm.db-shm`).
*   Variables de entorno o credenciales de conexión (`.env`).
*   Carpetas de archivos subidos por los usuarios (`uploads/`).
*   Archivos de configuración con contraseñas del ERP (`config.js`).
