@echo off
title Diagnostico de Instalacion - VTRADING CRM
echo Ejecutando npm install y guardando registro...
echo Esto puede tardar unos momentos...
call npm install > npm_install_error.log 2>&1
echo Proceso finalizado. Se ha creado el archivo npm_install_error.log
pause
