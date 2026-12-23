#!/usr/bin/env bash
# Compila o NetScanner.exe para Windows (64 bits). Funciona em Linux, macOS ou Windows (Git Bash).
set -e
cd "$(dirname "$0")"
mkdir -p dist
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-s -w -H windowsgui" -o dist/NetScanner.exe .
echo "OK -> dist/NetScanner.exe"
