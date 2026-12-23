# Bildwerk

**Live:** [technolau.github.io/bildwerk](https://technolau.github.io/bildwerk/)

Ein kleines, rein clientseitiges KI-Bildstudio für
[Venice AI](https://venice.ai). Du hinterlegst deinen Venice-API-Key einmal im
Browser, wählst ein Prompt-Modell und ein Bildmodell, beschreibst deine Idee –
und bekommst fertige Bilder, die lokal auf deinem Gerät gespeichert bleiben.

Die App ist eine statische Vite-Web-App. Sie braucht keinen eigenen Server und
lässt sich direkt über GitHub Pages, Vercel oder jeden anderen Static-Host
betreiben.

![Bildwerk mit gefüllter Galerie](docs/preview.png)

> Vorschau aus einem Testlauf mit Beispielbildern.

## Funktionen

- **Alle Modelle aus dem Venice-Katalog:** Die Modellliste wird live über
  `GET /api/v1/models?type=text` und `GET /api/v1/models?type=image` geladen.
- **NSFW-fähige Auswahl:** Bildmodelle mit dem Venice-Flag `uncensored` sind
  mit „Unzensiert“ markiert und lassen sich im Modell-Dialog filtern.
- **Optionaler Prompt-Modell-Schritt:** Ein ausgewähltes Sprachmodell formt die
  Idee vor der Bildgenerierung in einen präzisen englischen Bild-Prompt um.
  Alternativ kann „Ohne Prompt-Modell“ gewählt werden.
- **1–6 Bilder pro Lauf:** Jedes Bild ist eine eigene Anfrage an
  `/api/v1/image/generate`; zwei Anfragen laufen parallel. Erfolgreiche Bilder
  erscheinen sofort in der Galerie.
- **Lokale Galerie:** Bilder und Metadaten liegen in IndexedDB. Der API-Key und
  die Bedien-Einstellungen liegen in `localStorage`. Nichts davon wird an einen
  eigenen Server übertragen.
- **Download-Formate:** PNG, JPG (mit weißem Hintergrund bei Transparenz) und
  WebP. Das Format gilt für Einzel-Downloads, die Bildansicht und den
  Sammel-Download als ZIP.
- **Bildansicht:** Große Vorschau, vollständiger Prompt (kopierbar), verwendete
  Modelle, Auflösung, Erstellzeit und Quellformat.
- **Fehlerbehandlung:** Verständliche Meldungen für ungültige Keys, Rate Limits,
  fehlendes Guthaben, abgelehnte Modellanfragen, Speicherprobleme und Abbrüche.
- **Responsive Oberfläche:** Von schmalen Smartphones bis zum Desktop.

## Venice-API-Key erstellen

1. Öffne die [Venice-API-Einstellungen](https://venice.ai/settings/api).
2. Erstelle dort einen neuen API-Key. Ein **Inference Only**-Key reicht für
   Bildwerk vollständig aus.
3. Kopiere den Key und füge ihn in Bildwerk oben rechts über den
   Verbindungsstatus ein.

Neue Keys beginnen mit `VENICE_INFERENCE_KEY_…` oder `VENICE_ADMIN_KEY_…`;
ältere Keys können ein anderes Format haben. Füge den Key genau so ein, wie
Venice ihn ausgibt – ohne `Bearer` davor.

Die Nutzung wird über dein Venice-Guthaben abgerechnet. Die in der App
angezeigten Preise sind Näherungswerte aus der Venice-Modellliste. Wird ein Key
abgelehnt, zeigt Bildwerk die konkrete Meldung von Venice an – zum Beispiel ein
inaktives Pro-Abo. Ein versehentlich mitkopiertes `Bearer ` am Anfang wird
automatisch entfernt.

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

### Andere Static-Hosts

`npm run build` ausführen und den Inhalt von `dist/` ausliefern. Es gibt keine
weiteren Laufzeit-Abhängigkeiten. Eine
[`vercel.json`](vercel.json) für Hosting auf Vercel liegt bei.

## Wie die Anfragen laufen

Alle Aufrufe gehen direkt vom Browser an `https://api.venice.ai/api/v1`. Venice
erlaubt Browser-Anfragen per CORS (`access-control-allow-origin: *`), deshalb
ist kein Proxy nötig.

| Aufgabe | Endpunkt | Hinweis |
| --- | --- | --- |
| Modellliste | `GET /models?type=text`, `GET /models?type=image` | Öffentlich, ohne Key. |
| Key prüfen | `GET /api_keys/rate_limits` | Akzeptiert jeden Key-Typ, kostet nichts und wird beim Verbinden und Laden mit gespeichertem Key aufgerufen. |
| Prompt verfeinern | `POST /chat/completions` | Wird nur aufgerufen, wenn ein Prompt-Modell gewählt ist. |
| Bild erzeugen | `POST /image/generate` | Sendet `model`, `prompt` und `safe_mode: false`; die Antwort enthält base64-Bilder in `images`. |

Die Modellliste wird nicht fest in den Code geschrieben. Neue Modelle, die im
Venice-Katalog verfügbar sind, erscheinen nach dem nächsten Laden automatisch in
der Auswahl. Die Standardauswahl bevorzugt bekannte Modelle und fällt auf das
erste passende Modell zurück.

Bildwerks Anfragen an `/image/generate` verwenden `model`, `prompt` und
`safe_mode: false`. Position, Seitenverhältnis, Auflösung und Qualität bleiben
auf den Standardwerten des jeweiligen Modells. Venice liefert die Bilder
standardmäßig als WebP; die Umwandlung in PNG, JPG oder ZIP passiert im Browser.

Preisangaben in der Modellauswahl und die Kostenschätzung stammen aus der
Venice-Modellliste. Bei Bildmodellen werden Standardauflösung und
Standardqualität angenommen; die tatsächliche Abrechnung kann abweichen.

## Lokale Speicherung

- **IndexedDB (`bildwerk` → `images`):** Bild-Blobs, Prompt, verwendete Modelle,
  Auflösung und Erstellzeit. Bilder werden als Blob gespeichert, nicht als
  Data-URL.
- **`localStorage`:** Venice-API-Key (`bildwerk.veniceApiKey.v1`) sowie die
  zuletzt gewählten Modelle, Anzahl und das Download-Format
  (`bildwerk.prefs.v1`).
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
  ihren eigenen Venice-Key.
- **Key widerrufen:** Wenn ein Key abhandenkommt, widerrufe ihn in den
  Venice-API-Einstellungen.
- **Guthaben und Limits:** Reicht das Guthaben nicht oder greift ein Rate Limit,
  zeigt Bildwerk die entsprechende Meldung von Venice an.
- **Modellunterschiede:** Die Bildmodelle haben unterschiedliche
  Prompt-Längenlimits und Größenlogiken. Bildwerk nutzt die Standardwerte des
  Modells; lehnt ein Modell eine Eingabe ab, wird die Fehlermeldung angezeigt.
- **Blockierte Bilder:** Manche Modelle und Anbieter setzen ihre eigenen
  Inhaltsrichtlinien durch. Sie antworten dann trotz HTTP 200 mit einem
  schwarzen Bild. Bildwerk erkennt das an den Venice-Response-Headern
  `x-venice-is-content-violation` bzw.
  `x-venice-is-adult-model-content-violation`, speichert solche Bilder nicht und
  zeigt stattdessen einen Hinweis.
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

## NSFW und Erwachseneninhalte

- Bildwerk sendet bei der Bildgenerierung `safe_mode: false`. Damit werden
  Bilder, die Venice als Erwachseneninhalt einstuft, nicht geblurrt. Laut Venice
  ist das mit jedem API-Key möglich und unabhängig von der Einstellung in der
  Venice-App.
- Die Inhaltsrichtlinien der einzelnen Modellanbieter bleiben trotzdem aktiv.
  Für explizite Inhalte sind Modelle gedacht, die Venice als **Unzensiert**
  markiert – besonders die Lustify-Modelle (`lustify-v8`, `lustify-v7`,
  `lustify-sdxl`) sowie Anime (WAI) und Chroma. Im Bildmodell-Dialog gibt es
  dafür den Filter **Nur unzensierte**.

  ![Bildmodell-Dialog mit dem Filter Nur unzensierte](docs/nsfw-filter.png)
- Blockieren ein Modell oder sein Anbieter ein Bild, liefert Venice ein
  schwarzes Bild und setzt den Content-Violation-Header. Bildwerk speichert
  dieses schwarze Bild nicht, sondern meldet die Blockierung und schlägt ein
  unzensiertes Modell vor.
- Auch ein unzensiertes Modell kann einzelne Prompts ablehnen. Bildwerk umgeht
  keine Content-Policies; es macht die Ablehnung nur sichtbar und verhindert,
  dass schwarze Platzhalter in der Galerie landen.
- Für direkte Kontrolle über den Prompt lohnt sich „Ohne Prompt-Modell“: Der
  optionale Prompt-Schritt kann explizite Formulierungen entschärfen.
- Erwachseneninhalte sind nur für volljährige Personen bestimmt. Beachte die
  Nutzungsbedingungen von Venice und das geltende Recht.

## Projektstruktur

```text
src/
  App.tsx                  Zustand, Generierungs-Pipeline, Dialoge
  components/              Studio, Galerie, Modellauswahl, Bildansicht, …
  lib/
    api.ts                 Venice-API-Aufrufe und Fehlerübersetzung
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

## API-Dokumentation

- [Venice API Docs](https://docs.venice.ai)
- [Bildgenerierung](https://docs.venice.ai/guides/media/image-generation)
- [API-Key erstellen](https://docs.venice.ai/guides/getting-started/generating-api-key)
