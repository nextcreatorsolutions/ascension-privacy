package main

import (
	"context"
	"encoding/binary"
	"fmt"
	"net"
	"sort"
	"strconv"
	"strings"
	"time"
)

type Subnet struct {
	Interface string `json:"interface"`
	IP        string `json:"ip"`
	CIDR      string `json:"cidr"`
	Range     string `json:"range"`
	MAC       string `json:"mac"`
}

func normMAC(s string) string {
	s = strings.ToUpper(strings.TrimSpace(s))
	s = strings.NewReplacer("-", ":", ".", ":").Replace(s)
	hw, err := net.ParseMAC(s)
	if err != nil {
		return ""
	}
	if len(hw) != 6 {
		return ""
	}
	out := strings.ToUpper(hw.String())
	if out == "00:00:00:00:00:00" || out == "FF:FF:FF:FF:FF:FF" {
		return ""
	}
	return out
}

func ip2u(ip net.IP) uint32 { return binary.BigEndian.Uint32(ip.To4()) }
func u2ip(u uint32) net.IP {
	b := make(net.IP, 4)
	binary.BigEndian.PutUint32(b, u)
	return b
}

// Interfaces IPv4 activas (não loopback) e as respectivas sub-redes.
func localSubnets() []Subnet {
	var out []Subnet
	ifs, _ := net.Interfaces()
	for _, ifc := range ifs {
		if ifc.Flags&net.FlagUp == 0 || ifc.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, _ := ifc.Addrs()
		for _, a := range addrs {
			ipn, ok := a.(*net.IPNet)
			if !ok || ipn.IP.To4() == nil || ipn.IP.IsLinkLocalUnicast() {
				continue
			}
			ones, _ := ipn.Mask.Size()
			if ones < 22 { // limita sub-redes muito grandes a /24 à volta do IP
				ipn = &net.IPNet{IP: ipn.IP.Mask(net.CIDRMask(24, 32)), Mask: net.CIDRMask(24, 32)}
				ones = 24
			}
			netw := ip2u(ipn.IP.Mask(ipn.Mask))
			bcast := netw | ^binary.BigEndian.Uint32(net.IP(ipn.Mask).To4())
			first, last := netw+1, bcast-1
			if ones >= 31 {
				first, last = netw, bcast
			}
			out = append(out, Subnet{
				Interface: ifc.Name,
				IP:        ipn.IP.To4().String(),
				CIDR:      fmt.Sprintf("%s/%d", u2ip(netw), ones),
				Range:     fmt.Sprintf("%s-%s", u2ip(first), u2ip(last)),
				MAC:       normMAC(ifc.HardwareAddr.String()),
			})
		}
	}
	// Prioriza redes privadas típicas (192.168.x, 10.x, 172.16-31.x)
	sort.SliceStable(out, func(i, j int) bool {
		return score(out[i].IP) > score(out[j].IP)
	})
	return out
}

func score(ip string) int {
	p := net.ParseIP(ip)
	if p == nil {
		return 0
	}
	if strings.HasPrefix(ip, "192.168.") {
		return 3
	}
	if p.IsPrivate() {
		return 2
	}
	return 1
}

// MAC das interfaces do próprio PC (SendARP não funciona para o próprio IP).
func localMACs() map[string]string {
	m := map[string]string{}
	for _, s := range localSubnets() {
		if s.MAC != "" {
			m[s.IP] = s.MAC
		}
	}
	return m
}

// Aceita: 192.168.1.0/24 · 192.168.1.1-192.168.1.254 · 192.168.1.1-254 · 192.168.1.10
func parseRange(spec string) ([]net.IP, error) {
	spec = strings.TrimSpace(spec)
	const maxHosts = 4096
	if strings.Contains(spec, "/") {
		_, ipn, err := net.ParseCIDR(spec)
		if err != nil || ipn.IP.To4() == nil {
			return nil, fmt.Errorf("CIDR inválido")
		}
		ones, _ := ipn.Mask.Size()
		if ones < 20 {
			return nil, fmt.Errorf("intervalo demasiado grande (máx. /20)")
		}
		netw := ip2u(ipn.IP)
		bcast := netw | ^binary.BigEndian.Uint32(net.IP(ipn.Mask).To4())
		if ones < 31 {
			netw, bcast = netw+1, bcast-1
		}
		return expand(netw, bcast), nil
	}
	if strings.Contains(spec, "-") {
		parts := strings.SplitN(spec, "-", 2)
		a := net.ParseIP(strings.TrimSpace(parts[0])).To4()
		if a == nil {
			return nil, fmt.Errorf("IP inicial inválido")
		}
		endStr := strings.TrimSpace(parts[1])
		var b net.IP
		if n, err := strconv.Atoi(endStr); err == nil && n >= 0 && n <= 255 {
			b = net.IPv4(a[0], a[1], a[2], byte(n)).To4()
		} else {
			b = net.ParseIP(endStr).To4()
		}
		if b == nil {
			return nil, fmt.Errorf("IP final inválido")
		}
		s, e := ip2u(a), ip2u(b)
		if e < s {
			s, e = e, s
		}
		if e-s+1 > maxHosts {
			return nil, fmt.Errorf("intervalo demasiado grande (máx. %d IPs)", maxHosts)
		}
		return expand(s, e), nil
	}
	ip := net.ParseIP(spec).To4()
	if ip == nil {
		return nil, fmt.Errorf("intervalo inválido")
	}
	return []net.IP{ip}, nil
}

func expand(s, e uint32) []net.IP {
	out := make([]net.IP, 0, e-s+1)
	for u := s; ; u++ {
		out = append(out, u2ip(u))
		if u == e {
			break
		}
	}
	return out
}

func reverseDNS(ip string) string {
	ctx, cancel := context.WithTimeout(context.Background(), 1500*time.Millisecond)
	defer cancel()
	names, err := net.DefaultResolver.LookupAddr(ctx, ip)
	if err != nil || len(names) == 0 {
		return ""
	}
	return strings.TrimSuffix(names[0], ".")
}

// "22,80,443,8000-8100"
func parsePorts(spec string) ([]int, error) {
	seen := map[int]bool{}
	var out []int
	for _, part := range strings.Split(spec, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		lo, hi := part, part
		if i := strings.Index(part, "-"); i >= 0 {
			lo, hi = strings.TrimSpace(part[:i]), strings.TrimSpace(part[i+1:])
		}
		a, err1 := strconv.Atoi(lo)
		b, err2 := strconv.Atoi(hi)
		if err1 != nil || err2 != nil || a < 1 || b > 65535 || a > b {
			return nil, fmt.Errorf("porta/intervalo inválido: %q", part)
		}
		for p := a; p <= b; p++ {
			if !seen[p] {
				seen[p] = true
				out = append(out, p)
			}
		}
	}
	if len(out) == 0 {
		return nil, fmt.Errorf("nenhuma porta indicada")
	}
	sort.Ints(out)
	return out, nil
}

var serviceNames = map[int]string{
	20: "FTP-data", 21: "FTP", 22: "SSH", 23: "Telnet", 25: "SMTP", 53: "DNS", 67: "DHCP",
	80: "HTTP", 81: "HTTP-alt", 88: "Kerberos", 110: "POP3", 111: "RPC", 123: "NTP", 135: "MS-RPC",
	137: "NetBIOS-NS", 139: "NetBIOS", 143: "IMAP", 161: "SNMP", 389: "LDAP", 443: "HTTPS",
	445: "SMB", 465: "SMTPS", 515: "LPD", 548: "AFP", 554: "RTSP", 587: "SMTP-sub", 631: "IPP",
	636: "LDAPS", 873: "rsync", 993: "IMAPS", 995: "POP3S", 1080: "SOCKS", 1194: "OpenVPN",
	1433: "MSSQL", 1521: "Oracle", 1723: "PPTP", 1883: "MQTT", 1900: "UPnP", 2049: "NFS",
	2375: "Docker", 3000: "HTTP-dev", 3306: "MySQL", 3389: "RDP", 5000: "UPnP/HTTP",
	5060: "SIP", 5353: "mDNS", 5432: "PostgreSQL", 5900: "VNC", 5985: "WinRM", 6379: "Redis",
	7547: "TR-069", 8000: "HTTP-alt", 8008: "HTTP-alt", 8080: "HTTP-proxy", 8081: "HTTP-alt",
	8443: "HTTPS-alt", 8888: "HTTP-alt", 9000: "HTTP-alt", 9100: "Impressora", 9443: "HTTPS-alt",
	10000: "Webmin", 27017: "MongoDB", 32400: "Plex", 49152: "UPnP",
}

const commonPorts = "20-23,25,53,80,81,88,110,111,135,139,143,161,389,443,445,465,515,548,554,587,631,636,873,993,995,1080,1194,1433,1521,1723,1883,1900,2049,2375,3000,3306,3389,5000,5060,5432,5900,5985,6379,7547,8000,8008,8080,8081,8443,8888,9000,9100,9443,10000,27017,32400,49152"

// Indica se o IP pertence a uma das redes locais deste PC (onde o ARP faz sentido).
func inLocalSubnet(ip string) bool {
	p := net.ParseIP(ip)
	if p == nil {
		return false
	}
	ifs, _ := net.Interfaces()
	for _, ifc := range ifs {
		addrs, _ := ifc.Addrs()
		for _, a := range addrs {
			if ipn, ok := a.(*net.IPNet); ok && ipn.IP.To4() != nil && !ipn.IP.IsLoopback() && ipn.Contains(p) {
				return true
			}
		}
	}
	return false
}
