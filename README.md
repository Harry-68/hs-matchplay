# HS Matchplay V1.1

Harry Stämpfli · Golf Matchplay für Einzel und Vierball

## 1. Auf GitHub veröffentlichen

1. Entpacke die ZIP-Datei.
2. In GitHub ein **neues** Repository erstellen, z. B. `hs-matchplay`. Die bisherige HS-Score-App nicht überschreiben. GitHub Pages ist bei GitHub Free für öffentliche Repositories verfügbar; bei einem öffentlichen Pages-Projekt ist der App-Code öffentlich. Die Runden und Zugangsdaten gehören **niemals** ins Repository.
3. Alle entpackten Dateien direkt in das Hauptverzeichnis hochladen (nicht die ZIP-Datei und nicht in einen zusätzlichen Unterordner). Die versteckte Datei `.nojekyll` gehört ebenfalls dazu; sie ist für die App nicht zwingend, verhindert einen Jekyll-Build.
4. In **Settings → Pages** unter Source **Deploy from a branch** auswählen, Branch `main`, Ordner `/(root)`, dann Save.
5. Die von GitHub erzeugte Pages-URL öffnen. Sie lautet typischerweise `https://<benutzername>.github.io/hs-matchplay/`.

Offizielle Anleitung: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 2. Als App auf dem iPhone installieren

Die GitHub-Pages-Adresse in Safari öffnen. Teilen antippen und **Zum Home-Bildschirm** wählen. Die App heisst Matchplay und zeigt das HS-Golf-Logo als Symbol. Einmal bei gutem Empfang vollständig laden und danach nochmals öffnen, damit die Dateien durch den Service Worker im Offline-Speicher verfügbar sind. Anschliessend funktioniert das Matchplay auch ohne Netz; für den Cloud-Upload muss später wieder eine Verbindung bestehen.

## 3. Automatische Cloud-Sicherung in Supabase (einmalig)

Das vorhandene Supabase-Projekt der anderen Golf-App kann weiterverwendet werden. Die neue Tabelle heisst `hs_matchplay_rounds`; die anderen Golf-Tabellen bleiben unverändert.

1. Supabase öffnen, Projekt auswählen, **SQL Editor → New query**.
2. Inhalt der Datei `supabase_setup.sql` vollständig einfügen und **Run** wählen. Der SQL-Code erstellt die Tabelle, schaltet Row Level Security ein und erlaubt jedem authentifizierten Benutzer nur die eigenen Runden.
3. In **Authentication → Users** einen bestätigten Benutzer mit E-Mail und Passwort anlegen (alternativ einen bereits bestätigten Benutzer des gleichen Projektes verwenden).
4. Im Supabase-Dashboard die Project URL und den öffentlichen **Publishable key** oder den früheren **anon-Key** kopieren. Niemals einen Secret- oder service_role-Key verwenden.
5. In HS Matchplay **Verlauf → Sicherung** öffnen. Projekt-URL, öffentlichen Key, E-Mail und Passwort des Supabase-Benutzers eingeben und **Verbinden & anmelden** wählen.
6. Die App meldet den Status. Nach dem Spielen **Match speichern** antippen. Die Runde wird sofort lokal gespeichert und anschliessend automatisch in Supabase gesichert. Ohne Empfang wartet die Sicherung und wird beim erneuten Online-Gehen oder Öffnen der App nachgeholt.

Der Benutzer muss sich im Supabase-Projekt authentifizieren, um auf die eigenen Rundendaten zuzugreifen. Das Passwort wird nicht im Browser gespeichert. Die browserlokale Sitzung und der öffentliche Projekt-Key werden lokal gespeichert, nicht in GitHub. Die Runden werden nicht in die öffentlich ausgelieferten App-Dateien geschrieben.

## 4. Daten wiederherstellen / Datei sichern

- **Aus Cloud laden:** Auf einem neuen iPhone die gleichen Supabase-Zugangsdaten verwenden. Unter Verlauf → Sicherung die fehlenden abgeschlossenen Runden laden. Vorhandene Runden werden nicht überschrieben und nicht dupliziert. Eine lokale Löschung löscht keine Sicherungsrunde in Supabase.
- **Sicherungsdatei erstellen:** Die JSON-Datei in Dateien / iCloud Drive speichern. Sie enthält alle bereits gespeicherten Matches, eigene Golfplätze und ein laufendes Match (keine Zugangsdaten).
- **Sicherung laden:** Eine solche JSON-Datei auswählen. Die App ergänzt fehlende Plätze und Runden. Eine auf dem Gerät laufende Runde wird nicht überschrieben.
- Ein CSV-Export einer einzelnen Scorekarte ist weiterhin möglich.

**Wichtig:** GitHub Pages und die zuvor bereitgestellte ChatGPT-Site sind verschiedene Browser-Adressen. Browserlokale Daten werden nicht automatisch zwischen diesen Adressen übertragen. Cloud-Backup wurde mit simulierten Supabase-Antworten getestet; die tatsächliche Verbindung funktioniert nach Einrichtung und Anmeldung im eigenen Supabase-Projekt. Die Installation auf einem echten iPhone muss noch getestet werden.

## 5. Vor dem ersten richtigen Match testen

- Ein Demo-Match mit 9 Löchern erstellen, speichern und die Cloud-Anzeige prüfen.
- Sicherungsdatei erstellen, im Dateien-Ordner kontrollieren und testweise wieder einlesen.
- Erstmaliges Offline-Öffnen nach erfolgreichem Online-Laden prüfen.
