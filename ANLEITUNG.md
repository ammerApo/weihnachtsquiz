# Weihnachtsquiz

## Fragen anpassen
Alle Fragen stehen in `questions.js`.
`correct` ist die richtige Antwort: 0 = A, 1 = B, 2 = C, 3 = D, 4 = E. `"all"` heißt: alle richtig.

## Auf Vercel veröffentlichen (ohne Kreditkarte)
1. Auf vercel.com mit GitHub anmelden (Hobby Tarif).
2. Add New, Project, Repository `weihnachtsquiz` importieren. Framework Preset: Other. Sonst nichts ändern, Deploy.
3. Im Projekt: Storage, Create Database, Upstash for Redis, Free Tarif, Region Frankfurt, mit dem Projekt verbinden.
4. Settings, Environment Variables: `HOST_KEY` mit eigenem Passwort anlegen (sonst ist es `weihnachten`).
5. Deployments, beim letzten Deployment die drei Punkte, Redeploy. Erst danach sind Datenbank und Passwort aktiv.

## Am Abend
1. Laptop am Beamer: `https://DEINE-ADRESSE/host` öffnen, Passwort eingeben, Vollbild mit Taste F.
2. Der QR Code erscheint automatisch, die Gäste scannen und geben ihren Namen ein.
3. Weiter mit Leertaste, Pfeil rechts, Enter oder einem Presenter. Ablauf pro Frage:
   a) Frage erscheint auf Beamer und Handys, du liest vor (Antworten noch gesperrt)
   b) Weiter = Abstimmung starten, die Handys zeigen die Antworten (kein Countdown)
   c) Weiter = Abstimmung beenden und auflösen. Wer bis dahin nicht abgestimmt hat, bekommt für diese Frage keine Punkte.
      Haben alle abgestimmt, wird automatisch aufgelöst.
   d) Weiter = Zwischenstand, Weiter = nächste Frage. Nach Frage 8 kommt die Siegerehrung.
   Die Handys folgen immer automatisch deinem Stand, niemand kann vorspringen.
4. Taste M = Ton an oder aus. Den Laptop für den Ton an die Anlage anschließen.
5. Nach einem Probelauf vor dem Abend einmal "Neu starten" drücken, damit alle Testspieler gelöscht sind.

Punkte: richtig 500 bis 1000, je schneller desto mehr (der Schnelligkeitsbonus läuft über 30 Sekunden aus).

## Lokal testen
`npm install` und `npm run dev`, dann http://localhost:3000/host öffnen. Ohne Upstash Zugangsdaten läuft eine Testdatenbank im Speicher.
