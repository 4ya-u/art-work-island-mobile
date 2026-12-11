@echo off
rem 아일랜드 모바일 올리기 - 실행 정책과 상관없이 deploy.ps1을 돌림
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy.ps1" %*
