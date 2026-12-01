# The Midnight Street Food Bar

Mobiele gastenregistratie voor 31 december 2026. De gastensite staat na publicatie op de hoofdroute, het organisatordashboard op `admin/`. De build bevat uitsluitend de publieke webbestanden.

## Lokaal starten

Gebruik Node.js 24, npm en Python 3. Voer in de hoofdmap uit:

```sh
npm ci
npm test
npm run build
npm start
```

Open `http://localhost:3000`. Zonder backend toont de website een voorvertoning. Voor een aangesloten lokale build kopieert u `.env.example` naar `.env`, vult u de twee publieke waarden in en voert u `node --env-file=.env scripts/build.js` uit. De antwoorden blijven tijdens het invullen in het geheugen. Herladen wist het formulier.

## Supabase activeren

1. Maak een gratis Supabase-project in een EU-regio onder uw eigen account. Bewaar het databasewachtwoord privé. Schakel de Data API voor schema `public` in. Houd `midnight_private` buiten de exposed schemas.
2. Voer in de besloten SQL Editor eerst [001_registration.sql](supabase/migrations/001_registration.sql) en daarna [002_questionnaire.sql](supabase/migrations/002_questionnaire.sql) uit. De eerste migratie is voor een nieuwe installatie.
3. Schakel in **Authentication → Sign In / Providers** e-mail en wachtwoord in. Schakel publieke sign-ups uit. Maak via **Authentication → Users → Add user** uw eigen bevestigde organisatoraccount aan. Kopieer de User UID en voer onderstaande SQL één keer uit met uw eigen UUID.

   ```sql
   insert into midnight_private.organizers(user_id) values ('UW-USER-UUID');
   ```

4. Voer [invitations.sql](supabase/invitations.sql) uit. Bewaar de tien willekeurige codes uit het resultaat privé. Geef iedere gast één code in een persoonlijk bericht, buiten de URL. De database bewaart de hashes. Opnieuw uitvoeren maakt geen extra codes aan. Houd een gastencode beschikbaar voor de echte gast. Gebruik voor proeven een afzonderlijk testproject met fictieve gegevens.
5. Activeer **Integrations → Cron** in Supabase en voer [retention.sql](supabase/retention.sql) uit. Controleer in Cron of de taak `midnight-cleanup` actief staat. Zij verwijdert registraties en codes op 8 januari 2027 om 00.00 UTC en heft zichzelf op. Controleer het resultaat en verwijder eigen exports, codelijsten en SQL-resultaten. De back-upbewaartermijn van de provider geldt apart. Handmatige opruiming kan in één transactie:

   ```sql
   begin;
   delete from public.registrations;
   delete from midnight_private.invites;
   commit;
   ```

6. Kopieer bij **Project Settings → API Keys / Data API** de project-URL en de **publishable key** (of legacy anon key). Alleen die twee waarden horen in de frontend. Houd wachtwoorden, uitnodigingen en geheime sleutels uit Git, issues en GitHub Actions. Laat request-bodylogging voor de registratie uit.

## GitHub Pages publiceren

1. Selecteer in **Settings → Pages → Build and deployment → Source** de optie **GitHub Actions**. Pages voor een privérepository vereist een GitHub-abonnement dat dit ondersteunt. De HTML en de JavaScript op een publiek toegankelijke Pages-site zijn leesbaar voor bezoekers.
2. Voeg bij **Settings → Secrets and variables → Actions → Variables** twee repositoryvariabelen toe met exact de namen `SUPABASE_URL` en `SUPABASE_PUBLISHABLE_KEY`.
3. De workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) start bij een push naar `main`. Na het aanpassen van variabelen start u **Actions → Test en publiceer gastenregistratie → Run workflow → main**. De workflow bouwt alleen `dist/`, voert PostgreSQL- en browsertests uit en publiceert het resultaat via HTTPS.
4. De beoogde uitnodigingslink is `https://modokodorodo.github.io/midnight-guest-registration/`. Open de link en controleer of de voorvertoningsmelding verdwenen is. Meld u aan op `admin/` en controleer het register voordat u de uitnodigingen verstuurt. Verifieer de volledige keten eerst op een testproject met een fictieve gast. Controleer ook de linkpreview op uw eigen telefoon.

## Vragen, profiel en huisstijl

Bewerk [questions.json](survey/src/config/questions.json) voor vragen en keuzes. Behoud bestaande vraag-ID’s bij tekstwijzigingen. Verander bestaande antwoorden liefst vóór de uitnodigingen uitgaan. Voer daarna `node scripts/schema.js` uit en voer de bijgewerkte tweede SQL-migratie opnieuw uit. Voorwaardelijke vragen volgen hun `when`-configuratie. Houd toestemmingsopties, beheeroverzichten en eventuele scorewaarden synchroon wanneer u de betekenis van een veld wijzigt.

[profiles.json](survey/src/config/profiles.json) bevat per profiel de punten per antwoord. De hoogste som wint. Bij gelijke scores wint het eerste profiel in het bestand. Zonder punten krijgt de gast het fallbackprofiel. Adressen en medische gegevens worden hiervoor niet gelezen.

Het dashboard toont individuele antwoorden, dieetwensen en te bespreken onzekerheden. De aggregeerde culinaire export bevat alleen vaste antwoordkeuzes. Vrije tekst kan herkenbare gegevens bevatten en is onderdeel van de beveiligde volledige exports. Individuele verwijdering in het dashboard is definitief. De gebruikte uitnodiging blijft opgebruikt. Een correctie na verzending kan de organisator privé afstemmen met de gast.

## Controles uitvoeren

```sh
npm test
npm run build
npx playwright install --with-deps chromium webkit
npm run test:browser
```

De PostgreSQL-tests gebruiken PGlite met testrollen, een fictieve Auth-identiteit en een testdeadline. De browsertests gebruiken fictieve HTTP-antwoorden voor Auth en de REST API. De tests controleren onder meer de mobiele invulroute, verplichte velden, bewaring na verzendfout, toegang, profielen en exports. Een bestaande Chromium-installatie kan lokaal met `CHROMIUM_PATH=/usr/bin/chromium` gebruikt worden.

Zie [DECISIONS.md](DECISIONS.md) en [de huisstijl](design/BRAND_GUIDELINES.md).
