@echo off
rem SPDX-FileCopyrightText: 2026 Libre AI contributors
rem SPDX-License-Identifier: Apache-2.0
where bun >nul 2>nul
if %errorlevel%==0 (
  bun "%~dp0pipeau.ts" %*
  exit /b %errorlevel%
)
echo pipeau : Bun est requis. 1>&2
exit /b 2
