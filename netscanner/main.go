package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed web
var webFS embed.FS

const listenAddr = "127.0.0.1:47811"

var (
	dataDir       string
	lastHeartbeat atomic.Int64
)

func main() {
	dataDir = appDataDir()
	_ = os.MkdirAll(dataDir, 0o755)
	logFile, err := os.OpenFile(filepath.Join(dataDir, "netscanner.log"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err == nil {
		log.SetOutput(logFile)
	}
	tokenPath := filepath.Join(dataDir, "session.token")

	ln, err := net.Listen("tcp", listenAddr)
	if err != nil {
		// Já existe uma instância a correr: abre apenas a janela dela.
		if b, rerr := os.ReadFile(tokenPath); rerr == nil {
			openUI("http://" + listenAddr + "/?t=" + strings.TrimSpace(string(b)))
			return
		}
		log.Fatalf("porta %s ocupada: %v", listenAddr, err)
	}

	token := randomToken()
	_ = os.WriteFile(tokenPath, []byte(token), 0o600)

	store := NewStore(filepath.Join(dataDir, "devices.json"))
	go store.Run()

	api := &API{store: store, token: token}
	mux := http.NewServeMux()
	sub, _ := fs.Sub(webFS, "web")
	mux.Handle("/", http.FileServer(http.FS(sub)))
	api.Register(mux)

	url := "http://" + listenAddr + "/?t=" + token
	lastHeartbeat.Store(time.Now().Unix())
	go watchHeartbeat(store)
	go func() {
		time.Sleep(300 * time.Millisecond)
		openUI(url)
	}()
	log.Printf("a servir em %s", url)
	log.Fatal(http.Serve(ln, mux))
}

// Termina a aplicação quando a janela é fechada (sem heartbeat durante 20 s).
func watchHeartbeat(store *Store) {
	for range time.Tick(5 * time.Second) {
		if time.Since(time.Unix(lastHeartbeat.Load(), 0)) > 20*time.Second {
			store.Save()
			os.Exit(0)
		}
	}
}

func appDataDir() string {
	if d, err := os.UserConfigDir(); err == nil {
		return filepath.Join(d, "NetScanner")
	}
	exe, _ := os.Executable()
	return filepath.Join(filepath.Dir(exe), "NetScanner-data")
}

func randomToken() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, code int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}
