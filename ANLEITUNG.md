# Weihnachtsquiz

## Fragen anpassen
Alle Fragen stehen in `questions.js`. Die Stellen mit TODO mit echten Werten füllen.
`correct` ist die richtige Antwort: 0 = A, 1 = B, 2 = C, 3 = D, 4 = E. `"all"` heißt: alle richtig.

## Auf Render hochladen
1. Ordner als neues Repository auf GitHub hochladen (ohne node_modules).
2. Auf render.com: New, Web Service, Repository auswählen.
3. Einstellungen: Runtime Node, Build Command `npm install`, Start Command `npm start`, Instance Type Free.
4. Unter Environment eine Variable `HOST_KEY` mit eigenem Passwort anlegen (sonst ist es `weihnachten`).
5. Deploy. Render gibt eine Adresse wie `https://weihnachtsquiz.onrender.com`.

## Am Abend
1. Etwa 5 Minuten vorher die Adresse einmal aufrufen (Free Tarif schläft nach 15 Minuten ein).
2. Laptop am Beamer: `https://DEINE-ADRESSE/host` öffnen, Passwort eingeben, Vollbild mit Taste F.
3. Der QR Code erscheint automatisch, die Gäste scannen und geben ihren Namen ein.
4. Weiter mit Leertaste, Pfeil rechts, Enter oder einem Presenter. Ablauf pro Frage:
   a) Frage erscheint auf Beamer und Handys, du liest vor (Antworten noch gesperrt)
   b) Weiter = Antworten freigeben, 20 Sekunden Countdown läuft
   c) Auflösung kommt automatisch, wenn die Zeit um ist oder alle geantwortet haben (oder vorher per Weiter)
   d) Weiter = Zwischenstand, Weiter = nächste Frage. Nach Frage 8 kommt die Siegerehrung.
   Die Handys folgen immer automatisch deinem Stand, niemand kann vorspringen.
   Taste F = Vollbild, Taste M = Ton an oder aus. Den Laptop für den Ton an die Anlage anschließen.
6. Punkte: richtig 500 bis 1000, je schneller desto mehr.

Optional: Variable `QUESTION_SECONDS` ändert die Antwortzeit.
Danach den Service in Render einfach löschen.

## Lokal testen
`npm install` und `npm start`, dann http://localhost:3000/host öffnen.
