# Desperto — deixar o café

App Android (Java, sem bibliotecas externas) para deixar de beber café, no estilo do Ascension.

## Funcionalidades
- Contador ao segundo desde o último café, com anel de progresso até ao próximo nível.
- 11 níveis (Grão Verde → Iluminado, 1 ano) com notificação quando sobes de nível.
- Estatísticas: chávenas evitadas, dinheiro poupado, cafeína evitada, melhor série.
- Botão "Tenho vontade de café" com dicas e contador de vontades vencidas.
- Botão "Bebi café" que guarda a série no histórico e recomeça.
- Linha do tempo da abstinência ("O que esperar").
- Lembrete diário à hora escolhida (sobrevive a reinícios do telemóvel).
- Widget para o ecrã inicial: dias sem café e o nível atual.
- Tocar no tempo do ecrã inicial edita o início da jornada atual. Se intersetar a jornada anterior, pede confirmação e, com OK, ajusta o fim dessa jornada para 1 minuto antes.
- Histórico: editar o início/fim ou apagar cada jornada. As jornadas nunca se podem sobrepor.
- Tutorial inicial. Todos os dados ficam só no dispositivo.

## Compilar
```
./gradlew assembleDebug      # app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease      # AAB para a Play Store (precisa de configurar a tua keystore)
```
Política de privacidade: `../desperto/index.html`.
