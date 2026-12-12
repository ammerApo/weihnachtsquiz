// Fragen des Quiz.
// correct = Index der richtigen Antwort (0 = A, 1 = B, 2 = C, 3 = D, 4 = E)
// correct = "all" bedeutet: jede Antwort zaehlt als richtig.
// info = Text, der bei der Aufloesung auf dem Beamer erscheint.

module.exports = [
  {
    question: "Wie viele Arbeitsstunden haben alle Mitarbeiter und Inhaber 2026 zusammen geleistet?",
    answers: ["ca. 55.000", "ca. 75.000", "ca. 95.000", "ca. 115.000"],
    correct: 1,
    info: "Rund 75.600 Stunden. Das sind über 8,5 Jahre am Stück, Tag und Nacht. Danke für euren Einsatz!"
  },
  {
    question: "Wie viele Kunden hatten wir 2026 in allen fünf Apotheken?",
    answers: ["ca. 180.000", "ca. 280.000", "ca. 380.000", "ca. 480.000"],
    correct: 2,
    info: "380.000 Kunden in einem Jahr. Darauf können wir alle stolz sein!"
  },
  {
    question: "Wer war der schlechteste Gesundheitsminister?",
    answers: ["Ulla Schmidt", "Philipp Rösler", "Jens Spahn", "Karl Lauterbach"],
    correct: "all",
    info: "Alle richtig! Jeder bekommt Punkte."
  },
  {
    question: "Welcher Anteil der Ausgaben der gesetzlichen Krankenkassen landet bei den Apotheken?",
    answers: ["1,7 %", "6 %", "12 %", "20 %"],
    correct: 0,
    info: "Nur 1,7 % der rund 352 Mrd. Euro (2025). Die Verwaltung der Krankenkassen kostet mit 3,8 % mehr als doppelt so viel. (Quelle: ABDA)"
  },
  {
    question: "Welches Weihnachtsgewürz wirkt in größeren Mengen berauschend und giftig?",
    answers: ["Zimt", "Nelke", "Muskatnuss", "Kardamom"],
    correct: 2,
    info: "Verantwortlich ist das Myristicin. Schon eine ganze Nuss kann Rausch, Herzrasen und Übelkeit auslösen."
  },
  {
    question: "Wie viel Cannabis hat die Nikolai-Apotheke 2026 abgegeben?",
    answers: ["ca. 350 g", "ca. 800 g", "ca. 1.550 g", "ca. 4.000 g"],
    correct: 2,
    info: "Gut 1,5 Kilo Cannabis, alles aus der Nikolai-Apotheke und streng nach Rezept."
  },
  {
    question: "Welcher Artikel wurde 2026 im ganzen Verbund am häufigsten verkauft?",
    answers: ["Ibudolor 20 Stück", "Olynth 0,1 % Nasenspray", "Novaminsulfon 500 mg 1A Pharma", "Metamizol Zentiva 500 mg"],
    correct: 1,
    info: "Olynth mit rund 9.400 Packungen vor Ibudolor (7.300), Novaminsulfon 1A (4.400) und Metamizol Zentiva (4.000)."
  },
  {
    question: "Wie viele Mitglieder hat die Betriebsfeuerwehr der Nikolai-Apotheke?",
    answers: ["0", "1", "3", "12"],
    correct: 1,
    info: "Der Helm ist schon gedruckt."
  }
];
