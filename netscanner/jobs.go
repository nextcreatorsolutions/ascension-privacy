package main

import (
	"fmt"
	"net"
	"sort"
	"sync"
	"time"
)

type HostResult struct {
	IP       string  `json:"ip"`
	MAC      string  `json:"mac"`
	Hostname string  `json:"hostname"`
	Ping     bool    `json:"ping"`
	RTT      float64 `json:"rtt"`
	Self     bool    `json:"self"`
}

type ScanJob struct {
	mu      sync.Mutex
	Running bool         `json:"running"`
	Total   int          `json:"total"`
	Done    int          `json:"done"`
	Error   string       `json:"error,omitempty"`
	Results []HostResult `json:"results"`
	stop    chan struct{}
}

func (j *ScanJob) Snapshot() map[string]any {
	j.mu.Lock()
	defer j.mu.Unlock()
	res := append([]HostResult{}, j.Results...)
	sort.Slice(res, func(a, b int) bool {
		return ip2u(net.ParseIP(res[a].IP)) < ip2u(net.ParseIP(res[b].IP))
	})
	return map[string]any{"running": j.Running, "total": j.Total, "done": j.Done, "error": j.Error, "results": res}
}

func (j *ScanJob) Stop() {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.Running && j.stop != nil {
		close(j.stop)
		j.stop = nil
	}
}

// Limpa os resultados do último varrimento (pára-o se ainda estiver a correr).
func (j *ScanJob) Clear() {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.Running && j.stop != nil {
		close(j.stop)
		j.stop = nil
	}
	j.Total, j.Done, j.Error, j.Results = 0, 0, "", nil
}

func (j *ScanJob) Start(spec string) error {
	ips, err := parseRange(spec)
	if err != nil {
		return err
	}
	j.mu.Lock()
	if j.Running {
		j.mu.Unlock()
		return fmt.Errorf("já existe um varrimento em curso")
	}
	stop := make(chan struct{})
	j.Running, j.Total, j.Done, j.Error, j.Results, j.stop = true, len(ips), 0, "", nil, stop
	j.mu.Unlock()

	go func() {
		self := localMACs()
		sem := make(chan struct{}, 128)
		var wg sync.WaitGroup
	loop:
		for _, ip := range ips {
			select {
			case <-stop:
				break loop
			case sem <- struct{}{}:
			}
			wg.Add(1)
			go func(ip string) {
				defer wg.Done()
				defer func() { <-sem }()
				r := probeHost(ip, self)
				j.mu.Lock()
				if j.Total == 0 { // lista foi limpa
					j.mu.Unlock()
					return
				}
				j.Done++
				if r != nil {
					j.Results = append(j.Results, *r)
				}
				j.mu.Unlock()
			}(ip.String())
		}
		wg.Wait()
		j.mu.Lock()
		j.Running = false
		j.stop = nil
		j.mu.Unlock()
	}()
	return nil
}

// Um host é considerado presente se responde ao ping OU ao ARP
// (a firewall do Windows bloqueia ping por omissão, mas não ARP).
func probeHost(ip string, self map[string]string) *HostResult {
	if mac, ok := self[ip]; ok {
		return &HostResult{IP: ip, MAC: mac, Hostname: hostnameOrEmpty(), Ping: true, Self: true}
	}
	var (
		ok  bool
		rtt time.Duration
		mac string
		wg  sync.WaitGroup
	)
	wg.Add(1)
	go func() { defer wg.Done(); ok, rtt = Ping(ip, 1000*time.Millisecond) }()
	local := inLocalSubnet(ip)
	if arpProbeParallel && local {
		wg.Add(1)
		go func() { defer wg.Done(); mac = ResolveMAC(ip) }()
	}
	wg.Wait()
	if !arpProbeParallel && ok && local {
		mac = ResolveMAC(ip)
	}
	if !ok && mac == "" {
		return nil
	}
	return &HostResult{IP: ip, MAC: mac, Ping: ok, RTT: ms(rtt), Hostname: reverseDNS(ip)}
}

func ms(d time.Duration) float64 { return float64(d.Microseconds()) / 1000 }

// ---------- Port scan ----------

type PortResult struct {
	Port    int    `json:"port"`
	Service string `json:"service"`
}

type PortJob struct {
	mu      sync.Mutex
	Running bool
	IP      string
	Total   int
	Done    int
	Open    []PortResult
	Started time.Time
	Elapsed time.Duration
	stop    chan struct{}
}

func (j *PortJob) Snapshot() map[string]any {
	j.mu.Lock()
	defer j.mu.Unlock()
	open := append([]PortResult{}, j.Open...)
	sort.Slice(open, func(a, b int) bool { return open[a].Port < open[b].Port })
	el := j.Elapsed
	if j.Running {
		el = time.Since(j.Started)
	}
	return map[string]any{"running": j.Running, "ip": j.IP, "total": j.Total, "done": j.Done, "open": open, "elapsed": el.Seconds()}
}

func (j *PortJob) Stop() {
	j.mu.Lock()
	defer j.mu.Unlock()
	if j.Running && j.stop != nil {
		close(j.stop)
		j.stop = nil
	}
}

func (j *PortJob) Start(ip, portSpec string, timeoutMs int) error {
	if net.ParseIP(ip) == nil {
		return fmt.Errorf("IP inválido")
	}
	if portSpec == "" {
		portSpec = commonPorts
	}
	ports, err := parsePorts(portSpec)
	if err != nil {
		return err
	}
	if timeoutMs < 50 || timeoutMs > 10000 {
		timeoutMs = 600
	}
	j.mu.Lock()
	if j.Running {
		j.mu.Unlock()
		return fmt.Errorf("já existe um scan de portas em curso")
	}
	stop := make(chan struct{})
	j.Running, j.IP, j.Total, j.Done, j.Open, j.Started, j.stop = true, ip, len(ports), 0, nil, time.Now(), stop
	j.mu.Unlock()

	go func() {
		timeout := time.Duration(timeoutMs) * time.Millisecond
		sem := make(chan struct{}, 400)
		var wg sync.WaitGroup
	loop:
		for _, p := range ports {
			select {
			case <-stop:
				break loop
			case sem <- struct{}{}:
			}
			wg.Add(1)
			go func(p int) {
				defer wg.Done()
				defer func() { <-sem }()
				c, err := net.DialTimeout("tcp", net.JoinHostPort(ip, fmt.Sprint(p)), timeout)
				j.mu.Lock()
				j.Done++
				if err == nil {
					c.Close()
					j.Open = append(j.Open, PortResult{Port: p, Service: serviceNames[p]})
				}
				j.mu.Unlock()
			}(p)
		}
		wg.Wait()
		j.mu.Lock()
		j.Running = false
		j.Elapsed = time.Since(j.Started)
		j.stop = nil
		j.mu.Unlock()
	}()
	return nil
}
