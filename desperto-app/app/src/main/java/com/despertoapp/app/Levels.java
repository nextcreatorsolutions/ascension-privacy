package com.despertoapp.app;

/** Levels reached by time without coffee, plus withdrawal timeline and craving tips. */
final class Levels {
    private Levels() {}

    static final long HOUR = 3_600_000L;
    static final long DAY = 24 * HOUR;

    static final class Level {
        final String icon, name, desc;
        final long at;
        Level(String icon, String name, long at, String desc) {
            this.icon = icon; this.name = name; this.at = at; this.desc = desc;
        }
    }

    static final Level[] LEVELS = {
        new Level("🌱", "Grão Verde", 0, "A jornada começou. A primeira chávena que não bebes é a mais importante."),
        new Level("☕", "Última Chávena", 12 * HOUR, "12 horas sem cafeína. O corpo começa a notar a diferença."),
        new Level("🔥", "Primeiro Dia", DAY, "24 horas! Talvez sintas dor de cabeça — é sinal de que estás a limpar o sistema."),
        new Level("🛡️", "Sobrevivente", 3 * DAY, "Passaste o pico da abstinência (normalmente entre o 1.º e o 2.º dia)."),
        new Level("🌤️", "Mente Clara", 7 * DAY, "Uma semana. As dores de cabeça e o cansaço costumam desaparecer."),
        new Level("🌙", "Sono Profundo", 14 * DAY, "Duas semanas. Muitas pessoas notam que adormecem mais facilmente."),
        new Level("⚡", "Energia Natural", 30 * DAY, "Um mês! A tua energia já não depende de uma chávena."),
        new Level("🍵", "Mestre Zen", 60 * DAY, "Dois meses de calma. O hábito perdeu a força."),
        new Level("🌅", "Desperto", 90 * DAY, "Três meses. Acordaste de verdade."),
        new Level("🏔️", "Lenda Descafeinada", 180 * DAY, "Meio ano livre de cafeína. És uma inspiração."),
        new Level("👑", "Iluminado", 365 * DAY, "Um ano inteiro. Conquistaste o topo da montanha."),
    };

    static int levelFor(long elapsed) {
        int idx = 0;
        for (int i = 0; i < LEVELS.length; i++) if (elapsed >= LEVELS[i].at) idx = i;
        return idx;
    }

    /** What usually happens after quitting (general information, not medical advice). */
    static final String[][] TIMELINE = {
        {"12–24 h", "Os sintomas de abstinência podem começar: dor de cabeça, cansaço, irritabilidade."},
        {"1–2 dias", "Pico dos sintomas. Bebe água, descansa e lembra-te: passa depressa."},
        {"3–9 dias", "Os sintomas vão diminuindo dia após dia."},
        {"2 semanas", "O sono tende a ser mais profundo e regular."},
        {"1 mês", "Energia mais estável, sem os altos e baixos da cafeína."},
        {"2+ meses", "Menos ansiedade e um ritmo natural de sono e despertar."},
    };

    static final String[] TIPS = {
        "Bebe um copo grande de água. Muitas vezes a \"vontade\" é sede ou hábito.",
        "Experimenta um chá de ervas (camomila, hortelã, rooibos) — sem cafeína.",
        "Dá uma caminhada de 5 minutos ao ar livre. A luz do dia desperta melhor que o café.",
        "Respira fundo: inspira 4 segundos, segura 4, expira 6. Repete 5 vezes.",
        "A vontade dura poucos minutos. Espera 10 minutos e vê se ainda está lá.",
        "Muda a rotina: se o café era depois do almoço, faz outra coisa nesse momento.",
        "Come uma peça de fruta. Uma maçã dá energia de forma natural.",
        "Lembra-te porque começaste. Pensa no sono que vais ter esta noite.",
        "Se estás cansado, uma sesta de 15–20 minutos vale mais que uma chávena.",
        "Café descafeinado ou cevada podem manter o ritual sem a cafeína.",
        "Alonga o corpo durante 2 minutos — pescoço, ombros, costas.",
        "Vê quanto dinheiro já poupaste no ecrã inicial. Cada chávena conta!",
    };

    static final String[] REMINDERS = {
        "Toc, toc... Hoje é mais um dia sem café. Estás a conseguir! ☕🚫",
        "Bom dia! A tua energia é tua, não de uma chávena. 🌅",
        "Mais um dia, mais um passo. Vê a tua conquista no Desperto. ⚡",
        "Lembra-te: a vontade passa, o orgulho fica. 💪",
        "Bebe água, respira fundo e segue em frente. 🌱",
    };
}
