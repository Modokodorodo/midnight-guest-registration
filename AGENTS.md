# Projectinstructies

Gedeelde bron voor Claude Code, OpenAI Codex en andere agents. `CLAUDE.md` verwijst hierheen.

## Wat dit is
Statische site op GitHub Pages met Supabase als backend, voor een privéfeest op 31 december 2026.
- `survey/`: gastenregistratie en gastenregister. Bevat persoonsgegevens in de database.
- `drinks/`: interactieve drankkaart, barbeheer en A3-print. Zie [drinks/README.md](drinks/README.md).
- `supabase/migrations/`: 001 t/m 003 registratie, 004 t/m 006 drankkaart.

## Regels
- Alle teksten voor gasten en organisatoren in Belgisch Nederlands met ‘u’. Zie [design/BRAND_GUIDELINES.md](design/BRAND_GUIDELINES.md).
- De drankkaart leest nooit registratiegegevens. Zet geen namen of medische informatie in code, data, docs of commits: de repository is publiek.
- Alleen de project-URL en publishable key in de frontend. Nooit een service-role-sleutel.
- Migraties die al uitgevoerd zijn, wijzigt u niet meer. Maak een nieuwe, genummerde migratie. Overschrijf nooit bestaande productiegegevens.
- Beschikbaarheid hoort in `drinks/src/engine.js`, nooit per drankje in de interface.
- Vanilla JS, HTML en CSS zonder framework of runtime-afhankelijkheden. Relatieve paden, want de site draait onder een submap.
- Geen rauw eiwit in recepten en geen appel in de standaardkaart. Bruisende dranken worden nooit geshaket.

## Werken
```sh
npm ci && npm run dev        # http://localhost:3000/drinks/ (lokale modus)
npm test                     # engine, database en registratie
npm run build && npm run test:browser
```
Na een wijziging in `drinks/src/data.js`: schrijf een nieuwe migratie met dezelfde wijziging. `npm test` vergelijkt de database na alle migraties met `data.js`.
