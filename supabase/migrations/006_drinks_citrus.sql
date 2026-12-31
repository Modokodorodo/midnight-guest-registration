-- Amaretto Sour op verzoek van de organisatie, en vrije keuze tussen citroen, limoen en Pulco.
-- Raakt alleen dranktabellen. Voorraad, beschikbaarheid en andere hoeveelheden blijven staan. Mag opnieuw.
begin;
update public.bar_ingredients set conversion = 1 where id in ('lemon','lime','pulco-lime') and conversion is null;
update public.bar_ingredients set note = 'Vervangt vers sap in gelijke hoeveelheid. Bijstellen kan onder Instellingen.'
 where id = 'pulco-lime' and note = 'Vervangt vers limoensap pas nadat u een omrekening instelt. Dit is een concentraat.';
update public.bar_recipe_ingredients set alternatives = '[{"id":"lime","label":"Vers limoensap"},{"id":"pulco-lime"}]'
 where ingredient_id = 'lemon' and unit = 'ml' and alternatives = '[]';
update public.bar_recipe_ingredients set alternatives = '[{"id":"pulco-lime"},{"id":"lemon","label":"Vers citroensap"}]'
 where ingredient_id = 'lime' and unit = 'ml' and alternatives = '[{"id":"pulco-lime"}]';

delete from public.bar_recipe_ingredients where recipe_id = 'amaretto-sour';
insert into public.bar_recipe_ingredients(recipe_id,position,ingredient_id,quantity,unit,required,label,scale,alternatives) values
('amaretto-sour',1,'amaretto',75,'ml',true,null,true,'[]'),
('amaretto-sour',2,'lemon',50,'ml',true,'Vers citroensap',true,'[{"id":"lime","label":"Vers limoensap"},{"id":"pulco-lime"}]'),
('amaretto-sour',3,'sugar-syrup',15,'ml',true,'Suikersiroop',true,'[]'),
('amaretto-sour',4,'foam-drops',null,'volgens verpakking',true,'Schuimdruppels',false,'[]'),
('amaretto-sour',5,'ice-cubes',3,'stuk',true,'IJsblokjes',true,'[]'),
('amaretto-sour',6,'crushed-ice',null,null,true,'Crushed ice',false,'[{"id":"ice-cubes"}]'),
('amaretto-sour',7,'cherry',null,null,false,'Cocktailkers',false,'[]');
update public.bar_recipes set ice = 'Drie blokjes per cocktail in de shaker, crushed ice in het glas.', steps = array[
 'Doe de Disaronno, {lemon}, {sugar-syrup} en schuimdruppels in de shaker. Doseer de druppels volgens de verpakking.',
 'Shake eerst 10 seconden zonder ijs voor het schuim.',
 'Voeg de ijsblokjes toe en shake nog eens 12 seconden.',
 'Zeef in een tumbler met crushed ice.',
 '[cherry] Werk af met een cocktailkers.'] where id = 'amaretto-sour';
commit;
