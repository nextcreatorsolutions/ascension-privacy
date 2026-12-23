# NetScanner (Windows)

Scanner de IPs + scanner de portas + monitorização de dispositivos por MAC.

## Usar
1. Copie `NetScanner.exe` para qualquer pasta e faça duplo clique (não precisa de instalação nem de administrador).
2. Abre uma janela própria (Edge em modo aplicação). Fechar a janela termina o programa.

### Separadores
- **Monitorização** – lista de dispositivos guardados pelo **MAC**. Clique no nome para lhe dar o nome que quiser.
  Cada dispositivo é pingado ao seu intervalo (5 s por omissão, editável por dispositivo ou para todos).
  Bolinha **verde** = respondeu ao ping; **vermelha** = não respondeu. Se o IP mudar (DHCP), o programa
  procura o MAC na tabela ARP e actualiza o IP sozinho.
- **Scanner IP** – varre a rede local (detectada automaticamente) ou um intervalo (`192.168.1.1-254`,
  `192.168.1.0/24`). Mostra IP, nome DNS, MAC e latência. Botão **+ Monitorizar** adiciona à lista.
- **Scanner de Portas** – TCP connect scan com predefinições (comuns, 1-1024, todas…) ou lista própria (`22,80,8000-8100`).

A lista fica guardada em `%APPDATA%\NetScanner\devices.json`.

## Notas
- Muitos PCs Windows bloqueiam ping na firewall: aparecem no scanner (via ARP) mas ficariam vermelhos na monitorização.
  Active "Partilha de ficheiros e impressoras (Pedido de Eco - ICMPv4)" na firewall desses PCs.
- O Windows SmartScreen pode avisar por o .exe não estar assinado: "Mais informações" → "Executar mesmo assim".

## Compilar
Requer Go 1.22+. Sem dependências externas.
```
./build.sh        # Linux/macOS/Git Bash
build.bat         # Windows
```
