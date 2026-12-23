# Bildwerk

**Live:** [technolau.github.io/bildwerk](https://technolau.github.io/bildwerk/)

Ein kleines, rein clientseitiges KI-Bildstudio für den
[Vercel AI Gateway](https://vercel.com/ai-gateway). Du hinterlegst deinen
AI-Gateway-API-Key einmal im Browser, wählst ein Prompt-Modell und ein
Bildmodell, beschreibst deine Idee – und bekommst fertige Bilder, die lokal auf
deinem Gerät gespeichert bleiben.

Die App ist eine statische Vite-Web-App. Sie braucht keinen eigenen Server und
lässt sich direkt über GitHub Pages, Vercel oder jeden anderen Static-Host
betreiben.

![Bildwerk mit gefüllter Galerie](docs/preview.png)

> Vorschau aus einem Testlauf mit Beispielbildern.

## Funktionen

- **Alle Modelle aus dem AI Gateway:** Die Modellliste wird live über
  `GET /v1/models` geladen. Die Prompt-Auswahl enthält alle Sprachmodelle, die
  Bild-Auswahl alle Bildmodelle – inklusive multimodaler Sprachmodelle mit
  Bildausgabe.
- **Optionaler Prompt-Modell-Schritt:** Ein ausgewähltes Sprachmodell formt die
  Idee vor der Bildgenerierung in einen präzisen englischen Bild-Prompt um.
  Alternativ kann „Ohne Prompt-Modell“ gewählt werden.
- **1–6 Bilder pro Lauf:** Es werden einzelne Anfragen mit begrenzter
  Parallelität gestellt. Erfolgreiche Bilder erscheinen sofort in der Galerie.
- **Lokale Galerie:** Bilder und Metadaten liegen in IndexedDB. Der API-Key und
  die Bedien-Einstellungen liegen in `localStorage`. Nichts davon wird an einen
  eigenen Server übertragen.
- **Download-Formate:** PNG, JPG (mit weißem Hintergrund bei Transparenz) und
  WebP. Das Format gilt für Einzel-Downloads aus der Galerie, die Bildansicht
  und den Sammel-Download als ZIP.
- **Bildansicht:** Große Vorschau, vollständiger Prompt (kopierbar), verwendete
  Modelle, Auflösung, Erstellzeit und Quellformat.
- **Fehlerbehandlung:** Verständliche Meldungen für ungültige Keys, Rate Limits,
  abgelehnte Modellanfragen, Speicherprobleme und Abbrüche.
- **Responsive Oberfläche:** Von schmalen Smartphones bis zum Desktop.

## API-Key erstellen

1. Öffne die
   [AI Gateway API Keys](https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai-gateway%2Fapi-keys&title=AI+Gateway+API+Keys)
   in deinem Vercel-Dashboard.
2. Klicke auf **Create key**, vergib einen Namen und kopiere den Key.
3. Öffne Bildwerk, klicke oben rechts auf den Verbindungsstatus und füge den
   Key ein.

Das ist ein **AI-Gateway-API-Key** (`vck_…`), kein allgemeiner Vercel-Access-
Token. Die Nutzung wird über dein Vercel-Team bzw. dein Guthaben abgerechnet.
Ein Budget-Limit für den Key ist empfehlenswert.

## Lokal starten

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev
```

Danach ist die App unter der ausgegebenen lokalen Adresse erreichbar.

```bash
npm run build     # Typprüfung + Produktions-Build nach dist/
npm run preview   # Produktions-Build lokal ansehen
```

## Deployment

### GitHub Pages

1. Lege das Projekt in einem GitHub-Repository ab und push den Code auf `main`
   oder `master`.
2. Gehe im Repository zu **Settings → Pages**.
3. Wähle unter **Build and deployment** als **Source** den Eintrag
   **GitHub Actions**.
4. Der Workflow [`GitHub Pages`](.github/workflows/deploy.yml) baut die App und
   veröffentlicht `dist/` automatisch. Die URL steht anschließend unter
   **Settings → Pages**.

Die Vite-Konfiguration verwendet relative Pfade (`base: './'`), damit die App
auch unter einer Projekt-URL wie
`https://<name>.github.io/<repository>/` funktioniert.

### Vercel

Repository importieren, Framework **Vite** wählen und ohne Environment
Variablen deployen. Die mitgelieferte [`vercel.json`](vercel.json) setzt Build-
Befehl und Ausgabeverzeichnis. Der API-Key wird weiterhin erst zur Laufzeit im
Browser eingegeben und nicht als Build-Variable hinterlegt.

### Andere Static-Hosts

`npm run build` ausführen und den Inhalt von `dist/` ausliefern. Es gibt keine
weiteren Laufzeit-Abhängigkeiten.

## Wie die Anfragen laufen

Alle Aufrufe gehen direkt vom Browser an `https://ai-gateway.vercel.sh/v1`. Der
AI Gateway erlaubt Browser-Anfragen per CORS, deshalb ist kein Proxy nötig.

| Aufgabe | Endpunkt | Hinweis |
| --- | --- | --- |
| Modellliste | `GET /v1/models` | Ohne Key öffentlich; mit gespeichertem Key wird der Key gleich mitgeprüft. |
| Prompt verfeinern | `POST /v1/chat/completions` | Wird nur aufgerufen, wenn ein Prompt-Modell gewählt ist. |
| Bildmodelle vom Typ `image` | `POST /v1/images/generations` | Modell und Prompt werden gesendet. |
| Multimodale Sprachmodelle mit Bildausgabe | `POST /v1/chat/completions` | Mit `modalities: ["text", "image"]`; das Bild kommt in `message.images`. |

Die Modellliste wird nicht fest in den Code geschrieben. Neue Modelle, die im
Gateway verfügbar sind, erscheinen nach dem nächsten Laden automatisch in der
Auswahl. Die Standardauswahl bevorzugt bekannte Modelle und fällt auf das erste
passende Modell zurück.

Preisangaben in der Modellauswahl und die Kostenschätzung stammen aus der
Modellliste des Gateways. Sie sind Näherungswerte; die tatsächliche Abrechnung
erfolgt über Vercel und kann insbesondere bei token-basierten Modellen
abweichen.

## Lokale Speicherung

- **IndexedDB (`bildwerk` → `images`):** Bild-Blobs, Prompt, verwendete Modelle,
  Auflösung und Erstellzeit. Bilder werden als Blob gespeichert, nicht als
  Data-URL.
- **`localStorage`:** API-Key (`bildwerk.apiKey.v1`) sowie die zuletzt gewählten
  Modelle, Anzahl und das Download-Format (`bildwerk.prefs.v1`).
- **Löschen:** Einzelne Bilder lassen sich in der Galerie und in der Bildansicht
  löschen. „Leeren“ entfernt alle Bilder. Der API-Key bleibt dabei gespeichert,
  bis er im Key-Dialog entfernt wird.

Die Galerie bleibt an das jeweilige Browser-Profil bzw. Gerät gebunden. Es gibt
keine Cloud-Synchronisierung. Ein Browser-Reset, das Löschen der Websitedaten
oder ein privates Fenster können die Bilder entfernen.

## Sicherheit und Grenzen

- **Der Key ist ein Geheimnis.** Er wird nur lokal gespeichert, ist aber
  zwangsläufig im Browser und im Netzwerkverkehr sichtbar. Auf gemeinsam
  genutzten Geräten oder in geteilten Browser-Profilen sollte er nach der
  Nutzung entfernt werden.
- **Kein Backend:** Es gibt keine serverseitige Prüfung und keine
  Zugriffsbeschränkung für Dritte, die die Seite öffnen. Jede Person braucht
  ihren eigenen Key.
- **Key-Widerruf:** Wenn ein Key abhandenkommt, widerrufe ihn direkt in der
  Vercel-Konsole.
- **Modellabhängigkeiten:** Manche Einträge der Bildmodellliste sind auf
  Spezialaufgaben wie Inpainting oder Upscaling ausgelegt und erwarten
  Referenzbilder. Bildwerk sendet ausschließlich Text-Prompts; solche Modelle
  können daher mit einer Fehlermeldung antworten. Die Fehlermeldung des
  Gateways wird in der App angezeigt.
- **Formate:** JPG und WebP werden clientseitig per Canvas erzeugt. Ob ein
  Browser ein Format encodieren kann, hängt vom Browser ab; die App meldet
  einen Fehler, wenn die Umwandlung nicht möglich ist. PNG ist die
  kompatibelste Wahl.
- **Anzahl:** Pro Lauf sind 1–6 Bilder möglich. Jedes Bild ist eine eigene
  Anfrage und kann einzeln fehlschlagen.
- **Prompt-Sprache:** Das Prompt-Modell wird angewiesen, den finalen Prompt auf
  Englisch auszugeben, da viele Bildmodelle damit bessere Ergebnisse erzielen.
  Mit „Ohne Prompt-Modell“ wird die Idee unverändert an das Bildmodell
  gesendet.

## Projektstruktur

```text
src/
  App.tsx                  Zustand, Generierungs-Pipeline, Dialoge
  components/              Studio, Galerie, Modellauswahl, Bildansicht, …
  lib/
    api.ts                 AI-Gateway-Aufrufe und Fehlerübersetzung
    models.ts              Modellfilter, Preise, Standardauswahl
    db.ts                  IndexedDB-Speicherung
    image.ts               Formatkonvertierung, Downloads, ZIP
  styles.css               komplettes Design
public/                    Favicon und statische Dateien
.github/workflows/         GitHub-Pages-Deployment
```

## Technik

- Vite 8, React 19, TypeScript
- Schriften: Inter und Instrument Serif (lokal gebündelt)
- JSZip für den ZIP-Download
- Keine Analytics, keine Cookies, kein Backend
