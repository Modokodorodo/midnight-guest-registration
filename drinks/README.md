# The Midnight Cocktail Bar

| Weergave | Pad |
|---|---|
| Kaart voor gasten | `drinks/` |
| Barscherm | `drinks/?kiosk=1` |
| Barbeheer | `drinks/admin/` |
| A3-kaart | `drinks/print/` |

Voeg `?lokaal=1` toe voor een versie zonder server, op één toestel (localStorage). Een lokale build zonder Supabase-variabelen doet dat altijd.

## Tijdens het feest
1. Open `drinks/admin/` op uw telefoon en meld u aan met het organisatoraccount van het gastenregister.
2. Tik per ingrediënt op **Beschikbaar**, **Bijna op** of **Op**. Drankjes verdwijnen en keren vanzelf terug. **Bijna op** ziet alleen de organisatie.
3. Vergist? **Maak ongedaan** onderaan. Kleurt de balk geel, dan is iets niet opgeslagen: tik **Opnieuw proberen**.
4. **Te bevestigen** toont producten die nog niemand bevestigd heeft. Zet ze op Beschikbaar als ze er zijn.
5. Onder **Drankjes** zet u een drankje of categorie uit, wijzigt u de volgorde, of bewerkt en maakt u recepten.
6. Onder **Instellingen** staan Pulco-omrekening, voorraadtelling, schermtijden en de reset.

**Barscherm:** open `drinks/?kiosk=1`, tik op **Volledig scherm**. Het scherm blijft wakker waar de browser dat ondersteunt; schakel voor de zekerheid ook de slaapstand uit. Aanraken pauzeert de rotatie tot de inactiviteitstijd voorbij is.

**Scherm op zijn kant?** Kies in het beheer onder Instellingen → Barscherm → **Beeld draaien** de stand waarin u de kaart recht leest. De kaart draait binnen de pagina; laat de rotatie van het toestel zelf ongemoeid. Gebruik een recente browser: Chrome 74 is te oud.

**Afdrukken:** open `drinks/print/`, kies de versie en de drankjes. In het printvenster: A3, staand, geen marges, achtergrondafbeeldingen aan. De selectie is los van de digitale kaart; drankjes die op zijn, vallen weg.

## Architectuur
| Bestand | Taak |
|---|---|
| `src/engine.js` | Beschikbaarheid, vervangers, porties, filters. Puur en los te testen |
| `src/data.js` | Startgegevens; bron voor lokale modus en de SQL-seed |
| `src/store.js` | Lokale opslag of Supabase, met Realtime, polling en offline kopie |
| `src/queue.js` | Wijzigingen van de organisator: bezig, bewaard of mislukt |
| `src/session.js` | Aanmelden en schrijven naar Supabase |
| `src/main.js`, `kiosk.js`, `recipe-view.js` | Kaart, barscherm, receptvenster |
| `src/admin.js`, `editor.js` | Barbeheer |
| `src/print.js`, `art.js` | A3-kaart, SVG-illustraties |

Gasten roepen alleen `bar_menu()` aan en lezen `bar_revision`, één teller die bij elke wijziging oploopt. Schermen volgen die teller via Realtime en halen dan de kaart op. Zonder Realtime kijken ze elke 4 seconden. De tabellen zelf zijn gesloten voor gasten.

## Beschikbaarheidsengine
Een drankje staat op de kaart als het aanstaat, de categorie zichtbaar is en elke verplichte regel een beschikbaar product heeft. Per regel telt eerst het ingrediënt zelf, dan de `alternatives` in volgorde. Een vervanger met een hoeveelheid heeft een eigen `quantity` nodig, of een `conversion` op het ingrediënt. Ontbreken beide, dan is er geen vervanging. Aanzetten omzeilt nooit een tekort.

Met voorraadtelling aan geldt de slechtste van de handmatige status en de telling. **Cocktail gemaakt** trekt alle hoeveelheden samen af, of geen enkele.

## Huisstijl wijzigen
Kleuren en letterfamilies komen uit het `:root`-blok in `survey/style.css`; de build maakt daar `tokens.css` van. Opmaak staat in `drinks.css`, `admin.css` en `print.css`. Glazen en garnituren tekent `src/art.js`.

Meer: [RECIPES.md](RECIPES.md), [INVENTORY.md](INVENTORY.md), [DEPLOYMENT.md](DEPLOYMENT.md).
