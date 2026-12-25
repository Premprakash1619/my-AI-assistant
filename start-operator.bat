@echo off
title Personal AI Assistant - Windows Operator
echo Starting Personal AI Assistant on http://127.0.0.1:8787 ...
powershell -ExecutionPolicy Bypass -File "%~dp0assistant-operator.ps1"
pause
