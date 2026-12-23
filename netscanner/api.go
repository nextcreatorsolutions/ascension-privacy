package main

import (
	"encoding/json"
	"net"
	"net/http"
	"os"
	"strings"
	"time"
)

type API struct {
	store *Store
	token string
	scan  ScanJob
	ports PortJob
}

func (a *API) auth(h func(http.ResponseWriter, *http.Request)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Token") != a.token {
			writeErr(w, http.StatusForbidden, "token inválido")
			return
		}
		h(w, r)
	}
}

func decode(r *http.Request, v any) error {
	return json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20)).Decode(v)
}

func (a *API) Register(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/heartbeat", a.auth(func(w http.ResponseWriter, r *http.Request) {
		lastHeartbeat.Store(time.Now().Unix())
		writeJSON(w, map[string]bool{"ok": true})
	}))
	mux.HandleFunc("GET /api/info", a.auth(func(w http.ResponseWriter, r *http.Request) {
		subs := localSubnets()
		if subs == nil {
			subs = []Subnet{}
		}
		writeJSON(w, map[string]any{"subnets": subs, "commonPorts": commonPorts, "hostname": hostnameOrEmpty(), "dataDir": dataDir})
	}))

	// ---- Scanner IP
	mux.HandleFunc("POST /api/scan", a.auth(func(w http.ResponseWriter, r *http.Request) {
		var req struct{ Range string }
		if err := decode(r, &req); err != nil {
			writeErr(w, 400, "pedido inválido")
			return
		}
		if err := a.scan.Start(req.Range); err != nil {
			writeErr(w, 400, err.Error())
			return
		}
		writeJSON(w, map[string]bool{"ok": true})
	}))
	mux.HandleFunc("GET /api/scan", a.auth(func(w http.ResponseWriter, r *http.Request) {
		snap := a.scan.Snapshot()
		snap["monitored"] = a.store.MonitoredMACs()
		writeJSON(w, snap)
	}))
	mux.HandleFunc("POST /api/scan/stop", a.auth(func(w http.ResponseWriter, r *http.Request) {
		a.scan.Stop()
		writeJSON(w, map[string]bool{"ok": true})
	}))

	mux.HandleFunc("POST /api/scan/clear", a.auth(func(w http.ResponseWriter, r *http.Request) {
		a.scan.Clear()
		writeJSON(w, map[string]bool{"ok": true})
	}))

	// ---- Scanner de portas
	mux.HandleFunc("POST /api/ports", a.auth(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			IP      string `json:"ip"`
			Ports   string `json:"ports"`
			Timeout int    `json:"timeout"`
		}
		if err := decode(r, &req); err != nil {
			writeErr(w, 400, "pedido inválido")
			return
		}
		ip := strings.TrimSpace(req.IP)
		if net.ParseIP(ip) == nil {
			// aceita nomes de host
			if addrs, err := net.LookupHost(ip); err == nil && len(addrs) > 0 {
				ip = addrs[0]
			}
		}
		if err := a.ports.Start(ip, req.Ports, req.Timeout); err != nil {
			writeErr(w, 400, err.Error())
			return
		}
		writeJSON(w, map[string]bool{"ok": true})
	}))
	mux.HandleFunc("GET /api/ports", a.auth(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, a.ports.Snapshot())
	}))
	mux.HandleFunc("POST /api/ports/stop", a.auth(func(w http.ResponseWriter, r *http.Request) {
		a.ports.Stop()
		writeJSON(w, map[string]bool{"ok": true})
	}))

	// ---- Dispositivos monitorizados
	mux.HandleFunc("GET /api/devices", a.auth(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, a.store.List())
	}))
	mux.HandleFunc("POST /api/devices", a.auth(func(w http.ResponseWriter, r *http.Request) {
		var req struct {
			MAC      string `json:"mac"`
			IP       string `json:"ip"`
			Name     string `json:"name"`
			Interval int    `json:"interval"`
		}
		if err := decode(r, &req); err != nil {
			writeErr(w, 400, "pedido inválido")
			return
		}
		req.IP = strings.TrimSpace(req.IP)
		if req.IP != "" && net.ParseIP(req.IP).To4() == nil {
			writeErr(w, 400, "IP inválido")
			return
		}
		if strings.TrimSpace(req.MAC) == "" {
			if req.IP == "" {
				writeErr(w, 400, "indique o IP ou o MAC")
				return
			}
			if m, ok := localMACs()[req.IP]; ok {
				req.MAC = m
			} else {
				Ping(req.IP, time.Second) // preenche a cache ARP
				if inLocalSubnet(req.IP) {
					req.MAC = ResolveMAC(req.IP)
				}
			}
			if req.MAC == "" {
				writeErr(w, 400, "não foi possível obter o MAC de "+req.IP+" (o dispositivo tem de estar ligado e na mesma rede local)")
				return
			}
		}
		if req.IP == "" {
			req.IP = FindIPByMAC(normMAC(req.MAC))
		}
		d, err := a.store.Add(req.MAC, req.IP, req.Name, req.Interval)
		if err != nil {
			writeErr(w, 400, err.Error())
			return
		}
		writeJSON(w, d)
	}))
	mux.HandleFunc("POST /api/devices/update", a.auth(func(w http.ResponseWriter, r *http.Request) {
		var u DeviceUpdate
		if err := decode(r, &u); err != nil {
			writeErr(w, 400, "pedido inválido")
			return
		}
		if u.IP != nil && *u.IP != "" && net.ParseIP(strings.TrimSpace(*u.IP)).To4() == nil {
			writeErr(w, 400, "IP inválido")
			return
		}
		if err := a.store.Update(u); err != nil {
			writeErr(w, 400, err.Error())
			return
		}
		writeJSON(w, map[string]bool{"ok": true})
	}))
	mux.HandleFunc("POST /api/devices/delete", a.auth(func(w http.ResponseWriter, r *http.Request) {
		var req struct{ MAC string }
		if err := decode(r, &req); err != nil {
			writeErr(w, 400, "pedido inválido")
			return
		}
		a.store.Delete(req.MAC)
		writeJSON(w, map[string]bool{"ok": true})
	}))
	mux.HandleFunc("POST /api/devices/interval", a.auth(func(w http.ResponseWriter, r *http.Request) {
		var req struct{ Interval int }
		if err := decode(r, &req); err != nil {
			writeErr(w, 400, "pedido inválido")
			return
		}
		a.store.SetIntervalAll(req.Interval)
		writeJSON(w, map[string]bool{"ok": true})
	}))
	mux.HandleFunc("POST /api/devices/reorder", a.auth(func(w http.ResponseWriter, r *http.Request) {
		var req struct{ MACs []string }
		if err := decode(r, &req); err != nil {
			writeErr(w, 400, "pedido inválido")
			return
		}
		a.store.Reorder(req.MACs)
		writeJSON(w, map[string]bool{"ok": true})
	}))
}

func hostnameOrEmpty() string {
	h, _ := os.Hostname()
	return h
}
