# Recepten

**Tijdens het feest:** Barbeheer → Drankjes → Drankje toevoegen of Bewerken.

**Standaardkaart:** voeg een `drink(...)` toe in `src/data.js` en neem dezelfde wijziging op in een nieuwe migratie. De seed voegt alleen ontbrekende drankjes toe. Receptregels komen er enkel bij in een lege database, dus voor een draaiende database gebruikt u het barbeheer.

Een receptregel:
```json
{ "ingredient_id": "lime", "quantity": 25, "unit": "ml", "required": true, "label": "Vers limoensap",
  "scale": true, "needs_alcohol_free": false, "alternatives": [{ "id": "pulco-lime", "quantity": null }] }
```
- `required: false`: garnituur of extra. Blokkeert het drankje niet.
- `scale: false`: vermenigvuldigt niet mee (ijs, garnituur, schuimdruppels).
- `needs_alcohol_free: true`: alleen gebruiken als het product als alcoholvrij nagekeken is.

In stappen wordt `{lime}` de naam van het gebruikte product. Een stap die begint met `[mint]` verschijnt alleen als munt er is.

De nummers volgen de kaart: 01 tot 20 voor cocktails, M1 tot M7 voor mocktails. Ze blijven gelijk als een drankje wegvalt.
