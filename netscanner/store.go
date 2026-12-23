package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"sort"
	"strings"
	"sync"
	"time"
)

type Device struct {
	MAC      string    `json:"mac"`
	Name     string    `json:"name"`
	IP       string    `json:"ip"`
	Interval int       `json:"interval"` // segundos entre pings
	Enabled  bool      `json:"enabled"`
	Added    time.Time `json:"added"`
	LastSeen time.Time `json:"lastSeen"`

	// Estado em tempo de execução
	Status    string    `json:"status"` // "unknown" | "up" | "down" | "paused"
	RTT       float64   `json:"rtt"`
	LastCheck time.Time `json:"lastCheck"`
	Since     time.Time `json:"since"`
	Fails     int       `json:"fails"`

	next time.Time
	busy bool
}

type Store struct {
	mu      sync.Mutex
	path    string
	devices []*Device
	dirty   bool
}

func NewStore(path string) *Store {
	s := &Store{path: path}
	b, err := os.ReadFile(path)
	if err == nil {
		var list []*Device
		if err := json.Unmarshal(b, &list); err == nil {
			for _, d := range list {
				if d.MAC = normMAC(d.MAC); d.MAC == "" {
					continue
				}
				if d.Interval < 1 {
					d.Interval = 5
				}
				d.Status = "unknown"
				if !d.Enabled {
					d.Status = "paused"
				}
				d.Since = time.Now()
				s.devices = append(s.devices, d)
			}
		}
	}
	return s
}

func (s *Store) Save() {
	s.mu.Lock()
	b, _ := json.MarshalIndent(s.devices, "", "  ")
	s.dirty = false
	s.mu.Unlock()
	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		log.Printf("erro a gravar: %v", err)
		return
	}
	_ = os.Rename(tmp, s.path)
}

func (s *Store) find(mac string) *Device {
	for _, d := range s.devices {
		if d.MAC == mac {
			return d
		}
	}
	return nil
}

func (s *Store) List() []Device {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]Device, 0, len(s.devices))
	for _, d := range s.devices {
		out = append(out, *d)
	}
	return out
}

func (s *Store) Add(mac, ip, name string, interval int) (*Device, error) {
	mac = normMAC(mac)
	if mac == "" {
		return nil, fmt.Errorf("endereço MAC inválido")
	}
	if interval < 1 {
		interval = 5
	}
	s.mu.Lock()
	if d := s.find(mac); d != nil {
		s.mu.Unlock()
		return nil, fmt.Errorf("este dispositivo (%s) já está na lista como \"%s\"", mac, d.Name)
	}
	if strings.TrimSpace(name) == "" {
		name = ip
	}
	d := &Device{MAC: mac, IP: ip, Name: strings.TrimSpace(name), Interval: interval, Enabled: true,
		Added: time.Now(), Status: "unknown", Since: time.Now()}
	s.devices = append(s.devices, d)
	cp := *d
	s.mu.Unlock()
	s.Save()
	return &cp, nil
}

type DeviceUpdate struct {
	MAC      string  `json:"mac"`
	Name     *string `json:"name"`
	IP       *string `json:"ip"`
	Interval *int    `json:"interval"`
	Enabled  *bool   `json:"enabled"`
}

func (s *Store) Update(u DeviceUpdate) error {
	s.mu.Lock()
	d := s.find(normMAC(u.MAC))
	if d == nil {
		s.mu.Unlock()
		return fmt.Errorf("dispositivo não encontrado")
	}
	if u.Name != nil {
		d.Name = strings.TrimSpace(*u.Name)
	}
	if u.IP != nil {
		d.IP = strings.TrimSpace(*u.IP)
		d.next = time.Time{}
	}
	if u.Interval != nil {
		v := *u.Interval
		if v < 1 {
			v = 1
		}
		if v > 86400 {
			v = 86400
		}
		d.Interval = v
		if time.Until(d.next) > time.Duration(v)*time.Second {
			d.next = time.Now()
		}
	}
	if u.Enabled != nil && *u.Enabled != d.Enabled {
		d.Enabled = *u.Enabled
		if d.Enabled {
			d.Status, d.next = "unknown", time.Time{}
		} else {
			d.Status = "paused"
		}
		d.Since = time.Now()
	}
	s.mu.Unlock()
	s.Save()
	return nil
}

func (s *Store) SetIntervalAll(v int) {
	if v < 1 {
		v = 1
	}
	s.mu.Lock()
	for _, d := range s.devices {
		d.Interval = v
		d.next = time.Now()
	}
	s.mu.Unlock()
	s.Save()
}

func (s *Store) Delete(mac string) {
	mac = normMAC(mac)
	s.mu.Lock()
	for i, d := range s.devices {
		if d.MAC == mac {
			s.devices = append(s.devices[:i], s.devices[i+1:]...)
			break
		}
	}
	s.mu.Unlock()
	s.Save()
}

func (s *Store) Reorder(macs []string) {
	pos := map[string]int{}
	for i, m := range macs {
		pos[normMAC(m)] = i
	}
	s.mu.Lock()
	sort.SliceStable(s.devices, func(a, b int) bool {
		pa, oka := pos[s.devices[a].MAC]
		pb, okb := pos[s.devices[b].MAC]
		if !oka {
			pa = 1 << 30
		}
		if !okb {
			pb = 1 << 30
		}
		return pa < pb
	})
	s.mu.Unlock()
	s.Save()
}

func (s *Store) MonitoredMACs() map[string]string {
	s.mu.Lock()
	defer s.mu.Unlock()
	m := map[string]string{}
	for _, d := range s.devices {
		m[d.MAC] = d.Name
	}
	return m
}

// Ciclo de monitorização: cada dispositivo é pingado ao seu próprio intervalo.
func (s *Store) Run() {
	tick := time.NewTicker(250 * time.Millisecond)
	lastSave := time.Now()
	for now := range tick.C {
		s.mu.Lock()
		for _, d := range s.devices {
			if d.Enabled && !d.busy && !now.Before(d.next) {
				d.busy = true
				go s.check(d.MAC)
			}
		}
		save := s.dirty && time.Since(lastSave) > 60*time.Second
		s.mu.Unlock()
		if save {
			lastSave = time.Now()
			s.Save()
		}
	}
}

func (s *Store) check(mac string) {
	s.mu.Lock()
	d := s.find(mac)
	if d == nil {
		s.mu.Unlock()
		return
	}
	ip, interval := d.IP, d.Interval
	s.mu.Unlock()

	timeout := 1500 * time.Millisecond
	if iv := time.Duration(interval) * time.Second; iv < 2*time.Second {
		timeout = iv * 3 / 4
	}

	var ok bool
	var rtt time.Duration
	if ip != "" {
		if self, isSelf := localMACs()[ip]; isSelf && self == mac {
			ok = true
		} else {
			ok, rtt = Ping(ip, timeout)
		}
	}
	newIP := ""
	if !ok {
		// O IP pode ter mudado (DHCP): procura o MAC na tabela ARP.
		if found := FindIPByMAC(mac); found != "" && found != ip {
			if ok, rtt = Ping(found, timeout); ok {
				newIP = found
			}
		}
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	d = s.find(mac)
	if d == nil {
		return
	}
	d.busy = false
	d.next = time.Now().Add(time.Duration(d.Interval) * time.Second)
	if !d.Enabled {
		return
	}
	if newIP != "" && d.IP == ip {
		log.Printf("%s (%s): IP mudou %s -> %s", d.Name, mac, ip, newIP)
		d.IP = newIP
		d.dirtyMark(s)
	}
	d.LastCheck = time.Now()
	status := "down"
	if ok {
		status = "up"
		d.RTT = ms(rtt)
		d.LastSeen = time.Now()
		d.Fails = 0
		s.dirty = true
	} else {
		d.Fails++
	}
	if status != d.Status {
		d.Since = time.Now()
		d.Status = status
	}
}

func (d *Device) dirtyMark(s *Store) {
	s.dirty = true
	go func() { time.Sleep(50 * time.Millisecond); s.Save() }()
}
