//go:build !windows

package main

import (
	"bufio"
	"fmt"
	"os"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Implementação para Linux/macOS (útil para desenvolvimento/testes).
const arpProbeParallel = false

var rttRe = regexp.MustCompile(`time[=<]([\d.]+)`)

func Ping(ip string, timeout time.Duration) (bool, time.Duration) {
	secs := int(timeout.Seconds())
	if secs < 1 {
		secs = 1
	}
	out, err := exec.Command("ping", "-c", "1", "-W", strconv.Itoa(secs), ip).Output()
	if err != nil {
		return false, 0
	}
	if m := rttRe.FindSubmatch(out); m != nil {
		f, _ := strconv.ParseFloat(string(m[1]), 64)
		return true, time.Duration(f * float64(time.Millisecond))
	}
	return true, 0
}

func arpTable() map[string]string {
	out := map[string]string{}
	f, err := os.Open("/proc/net/arp")
	if err != nil {
		return out
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	sc.Scan()
	for sc.Scan() {
		fs := strings.Fields(sc.Text())
		if len(fs) >= 4 {
			if m := normMAC(fs[3]); m != "" {
				out[fs[0]] = m
			}
		}
	}
	return out
}

func ResolveMAC(ip string) string { return arpTable()[ip] }

func FindIPByMAC(mac string) string {
	for ip, m := range arpTable() {
		if m == mac {
			return ip
		}
	}
	return ""
}

func openUI(url string) {
	if exec.Command("xdg-open", url).Start() != nil {
		fmt.Println("Abra no browser:", url)
	}
}
