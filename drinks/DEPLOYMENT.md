# Publiceren

## 1. Database (eenmalig)
Voer in de Supabase SQL Editor van het bestaande project uit, in deze volgorde:
1. [004_drinks.sql](../supabase/migrations/004_drinks.sql): tabellen, rechten en functies. Eén keer.
2. [005_drinks_seed.sql](../supabase/migrations/005_drinks_seed.sql): recepten en voorraad. Mag opnieuw; bestaande gegevens blijven staan.
3. [006_drinks_citrus.sql](../supabase/migrations/006_drinks_citrus.sql): nieuwe Amaretto Sour en keuze tussen citroen, limoen en Pulco. Mag opnieuw, maar zet de Amaretto Sour telkens terug.

Alle drie draaien in één transactie: bij een fout verandert er niets. Ze wijzigen geen registratietabellen. Uw bestaande organisatoraccount krijgt meteen toegang. Een tweede organisator voegt u toe zoals in de [hoofd-README](../README.md).

## 2. Website
Een push naar `main` start de bestaande Pages-workflow: tests, build en publicatie. Publiceren raakt de database niet aan. Zonder stap 1 toont de kaart de standaardselectie met een melding.

## 3. Nakijken
1. Open de kaart. Er staat geen gele melding.
2. Zet in het beheer gin op **Op**: Gin-tonic verdwijnt binnen enkele seconden. Zet gin terug.
3. Scan de QR-code op het barscherm.

## Problemen
- **Geel: ‘nog niet actief’**: stap 1 ontbreekt. Net uitgevoerd? Wacht een minuut of voer `notify pgrst, 'reload schema';` uit.
- **Wijzigingen komen traag door**: Realtime staat uit, polling neemt over. Controleer in Supabase of `bar_revision` in de publicatie `supabase_realtime` zit.
- **Supabase onbereikbaar**: open kaart en beheer met `?lokaal=1` op het barscherm zelf. Dat werkt per toestel.
