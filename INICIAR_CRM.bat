@echo off
title VTRADING CRM - Call Center
color 0A
cls
echo.
echo  =======================================================
echo          VTRADING CRM - Call Center de Ventas          
echo                   Iniciando sistema...                  
echo  =======================================================
echo.

:: Verificar que Node.js esta instalado
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo  [ERROR] Node.js no esta instalado.
  echo.
  echo  Por favor instala Node.js desde: https://nodejs.org
  echo  Descarga la version LTS y ejecuta el instalador.
  echo.
  pause
  start https://nodejs.org/en/download
  exit /b 1
)

:: Verificar que las dependencias estan instaladas
if not exist "node_modules" (
  echo  Instalando dependencias por primera vez...
  echo  (Esto puede tardar unos minutos)
  echo.
  call npm install
  if %ERRORLEVEL% NEQ 0 (
    echo.
    echo  [ERROR] Hubo un problema al instalar las dependencias con npm.
    pause
    exit /b 1
  )
  echo.
)

echo  [OK] Dependencias listas.
echo  [OK] Iniciando servidor en http://localhost:3000
echo.
echo  ========================================================
echo   Abre tu navegador en: http://localhost:3000
echo   Usuario: admin@vtrading.com
echo   Contrasena: Admin2024!
echo  ========================================================
echo.
echo  Presiona Ctrl+C para detener el servidor.
echo.

:: Abrir navegador automaticamente despues de 2 segundos
start "" "http://localhost:3000"

:: Iniciar servidor
node backend/server.js
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo  [ERROR] El servidor se ha detenido inesperadamente.
  pause
)

