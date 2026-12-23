@echo off
rem Compila o NetScanner.exe no Windows (requer Go instalado: https://go.dev/dl/)
cd /d "%~dp0"
if not exist dist mkdir dist
set GOOS=windows
set GOARCH=amd64
set CGO_ENABLED=0
go build -trimpath -ldflags "-s -w -H windowsgui" -o dist\NetScanner.exe .
echo OK - dist\NetScanner.exe
