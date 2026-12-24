# Impérios em Guerra

Simulador de guerras em mapa, em português, para Windows. Three.js + Electron.

```bash
npm install
npm start          # gera os dados, compila e abre
npm run windows    # cria dist/ImperiosEmGuerra-portatil.exe
npm test           # todos os cenários em todos os mapas
```

- `src/epocas.js`: épocas, mapas e cenários (fronteiras históricas aproximadas)
- `src/mapa.js`: grelha, costas e mapas aleatórios ou importados
- `src/sim.js`: simulação (guerras, diplomacia, revoltas, exércitos, aviação)
- `src/terreno.js`, `src/cena.js`, `src/efeitos.js`, `src/modelos.js`: gráficos
- `src/main.js`: interface

Dados: Natural Earth (world-atlas), NASA Blue Marble e Black Marble (three-globe), GeoNames (all-the-cities), flag-icons, world-countries. Letras: Inter e Cinzel (OFL).
