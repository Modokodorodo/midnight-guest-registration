# Ontwerp- en implementatiebeslissingen

- De bestaande checkout bevatte een losse HTML-keuzekaart. Het publicatiepad is een allowlist met uitsluitend gastenregistratie en beheer. Menukeuzes horen bij de interne planning.
- Eerst de vragen en grafische identiteit vastgelegd, vervolgens de invulroute, database en analyse gebouwd en ten slotte migraties en bezoekersroutes getest. Native HTML, CSS en ES-modules volstaan voor tien gasten. Een korte Node-build maakt de runtimeconfiguratie en de absolute Open Graph-afbeeldingslink. Relatieve assets werken ook onder een repositorypad.
- Een redactionele uitnodiging met origineel geïllustreerd toegangsbiljet vormt het startscherm. Het vragenformulier gebruikt dezelfde typografie met één vraag per stap en zichtbare toetsenbordfocus. Antwoorden blijven in geheugen tot na verzending. Er zijn geen trackers of externe lettertypeverzoeken.
- PostgreSQL valideert de JSON op type, lengte, bekende velden, toegestane opties, exclusieve keuzes, conditionele velden en toestemming. Gasten registreren zich via de gedeelde link. Een unieke aanvraag-ID voorkomt dubbele opslag bij een herhaalde verzending. De database aanvaardt maximaal tien nieuwe linkregistraties per minuut. Een nieuwe invulsessie krijgt een eigen aanvraag-ID, ook voor gasten met dezelfde naam. De database sluit inzendingen bij middernacht in Brussel.
- Een allowlist met Supabase Auth-UUID’s en RLS beveiligt het register. Publieke bezoekers mogen uitsluitend de inzendfunctie aanroepen. Organisatoren beheren de sessie in geheugen en melden na afloop opnieuw aan. Toegang tot volledige exports veronderstelt toegang tot de registratiegegevens.
- Vraag 13 biedt ook rechtstreeks overleg als iemand geen medische gegevens online wil delen. Bij twijfel wordt om toelichting en expliciete toestemming gevraagd. Het dashboard toont de originele bewoordingen. Het trekt geen medische conclusies.
- Alleen vaste keuzes gaan mee in de naamloze culinaire export. Individuele tekstvelden blijven beschikbaar in het dashboard. De bewaartermijn voor gastgegevens loopt tot 8 januari 2027. Geplande verwijdering vereist activering van Supabase Cron.

## Drankkaart

- Gasten lezen de kaart via één functie en volgen één revisienummer. Zo blijven tabellen, voorraadlogboek en notities gesloten, en hoeft Realtime geen gegevens te versturen.
- Statuswijzigingen zijn direct zichtbaar op het toestel van de organisator, maar heten pas opgeslagen na bevestiging door de database. Voorraadacties dragen een aanvraag-ID, zodat opnieuw proberen niet dubbel telt.
- Het barbeheer bewaart de sessie standaard per tabblad, want een telefoon herlaadt pagina's tijdens een feest. ‘Aangemeld blijven’ is een bewuste keuze: hetzelfde account geeft toegang tot het gastenregister.
- Pulco is een concentraat. Er is geen standaardomrekening; de organisator stelt die zelf in.
- Instrument Serif en IBM Plex Mono staan in de huisstijl en worden meegeleverd (OFL). Er zijn geen externe lettertypeverzoeken.
- Er is geen Midnight Pitabar-A3-bestand in de repository. De A3-kaart volgt de huisstijlgids en de uitnodiging.
- De browsertests draaien op de echte migraties in PGlite, achter een kleine nabootsing van de Supabase-API.
