//go:build windows

package main

import (
	"encoding/binary"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
	"unsafe"
)

var (
	iphlpapi            = syscall.NewLazyDLL("iphlpapi.dll")
	procIcmpCreateFile  = iphlpapi.NewProc("IcmpCreateFile")
	procIcmpSendEcho    = iphlpapi.NewProc("IcmpSendEcho")
	procIcmpCloseHandle = iphlpapi.NewProc("IcmpCloseHandle")
	procSendARP         = iphlpapi.NewProc("SendARP")
	procGetIpNetTable   = iphlpapi.NewProc("GetIpNetTable")
)

// No Windows o ARP é feito em paralelo com o ping (detecta PCs com firewall).
const arpProbeParallel = true

// IPAddr do Windows = 4 bytes do IP pela ordem de rede, lidos como uint32 little-endian.
func ipAddrArg(ip string) (uintptr, bool) {
	p := net.ParseIP(ip).To4()
	if p == nil {
		return 0, false
	}
	return uintptr(binary.LittleEndian.Uint32(p)), true
}

// Ping ICMP via IcmpSendEcho (não precisa de privilégios de administrador).
func Ping(ip string, timeout time.Duration) (bool, time.Duration) {
	addr, ok := ipAddrArg(ip)
	if !ok {
		return false, 0
	}
	h, _, _ := procIcmpCreateFile.Call()
	if h == 0 || h == uintptr(syscall.InvalidHandle) {
		return false, 0
	}
	defer procIcmpCloseHandle.Call(h)

	data := []byte("NetScannerPing!!")
	reply := make([]byte, 256+len(data))
	start := time.Now()
	n, _, _ := procIcmpSendEcho.Call(h, addr,
		uintptr(unsafe.Pointer(&data[0])), uintptr(len(data)), 0,
		uintptr(unsafe.Pointer(&reply[0])), uintptr(len(reply)),
		uintptr(timeout.Milliseconds()))
	if n == 0 {
		return false, 0
	}
	// ICMP_ECHO_REPLY: Address(4) Status(4) RoundTripTime(4) ...
	if binary.LittleEndian.Uint32(reply[4:8]) != 0 { // IP_SUCCESS
		return false, 0
	}
	// O endereço que respondeu tem de ser o pedido (evita "destination unreachable" do router)
	if uintptr(binary.LittleEndian.Uint32(reply[0:4])) != addr {
		return false, 0
	}
	rtt := time.Duration(binary.LittleEndian.Uint32(reply[8:12])) * time.Millisecond
	if rtt == 0 {
		rtt = time.Since(start)
		if rtt > time.Millisecond {
			rtt = time.Millisecond / 2
		}
	}
	return true, rtt
}

// Obtém o MAC de um IP da rede local através de um pedido ARP.
func ResolveMAC(ip string) string {
	addr, ok := ipAddrArg(ip)
	if !ok {
		return ""
	}
	var mac [8]byte
	size := uint32(6)
	r, _, _ := procSendARP.Call(addr, 0, uintptr(unsafe.Pointer(&mac[0])), uintptr(unsafe.Pointer(&size)))
	if r != 0 || size < 6 {
		return ""
	}
	return normMAC(net.HardwareAddr(mac[:6]).String())
}

// Procura na tabela ARP do Windows o IP actual de um MAC.
func FindIPByMAC(mac string) string {
	for ip, m := range arpTable() {
		if m == mac {
			return ip
		}
	}
	return ""
}

func arpTable() map[string]string {
	out := map[string]string{}
	var size uint32
	procGetIpNetTable.Call(0, uintptr(unsafe.Pointer(&size)), 0)
	if size == 0 {
		return out
	}
	buf := make([]byte, size)
	r, _, _ := procGetIpNetTable.Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)), 0)
	if r != 0 {
		return out
	}
	n := binary.LittleEndian.Uint32(buf[0:4])
	const rowSize = 24 // MIB_IPNETROW
	for i := uint32(0); i < n; i++ {
		off := 4 + int(i)*rowSize
		if off+rowSize > len(buf) {
			break
		}
		row := buf[off : off+rowSize]
		plen := binary.LittleEndian.Uint32(row[4:8])
		typ := binary.LittleEndian.Uint32(row[20:24])
		if plen != 6 || typ == 2 { // 2 = inválido
			continue
		}
		m := normMAC(net.HardwareAddr(row[8:14]).String())
		if m == "" {
			continue
		}
		out[net.IP(row[16:20]).String()] = m
	}
	return out
}

// Abre a interface numa janela própria do Edge (modo aplicação), sem barra de endereço.
func openUI(url string) {
	candidates := []string{
		filepath.Join(os.Getenv("ProgramFiles(x86)"), `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(os.Getenv("ProgramFiles"), `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(os.Getenv("LOCALAPPDATA"), `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(os.Getenv("ProgramFiles"), `Google\Chrome\Application\chrome.exe`),
		filepath.Join(os.Getenv("ProgramFiles(x86)"), `Google\Chrome\Application\chrome.exe`),
		filepath.Join(os.Getenv("LOCALAPPDATA"), `Google\Chrome\Application\chrome.exe`),
	}
	profile := filepath.Join(dataDir, "browser-profile")
	for _, exe := range candidates {
		if _, err := os.Stat(exe); err == nil {
			cmd := exec.Command(exe, "--app="+url, "--window-size=1280,820",
				"--user-data-dir="+profile, "--no-first-run", "--no-default-browser-check")
			if cmd.Start() == nil {
				return
			}
		}
	}
	_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	fmt.Println(url)
}
