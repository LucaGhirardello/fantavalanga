-- SPEC 5b, H2 (16/11/2026): every race has the illustrated scene of its venue,
-- shown behind the Team screen on race weekends (assets/grafica/sfondi/<sfondo>.svg,
-- rules in sfondi.json). A race without a scene (e.g. added later) uses "normale".
-- Alta Badia's slalom is at night: its own night scene.

alter table public.races
  add column sfondo text not null default 'normale' check (sfondo ~ '^[A-Za-z]{2,20}$');

comment on column public.races.sfondo is 'Scene of the venue (assets/grafica/sfondi), "normale" when none.';

update public.races r set sfondo = m.sfondo
from (values
    ('Adelboden', 'adelboden'),
    ('Alta Badia', 'altabadia'),
    ('Beaver Creek', 'beaver'),
    ('Bormio', 'bormio'),
    ('Chamonix', 'chamonix'),
    ('Copper Mountain', 'copper'),
    ('Cortina d''Ampezzo', 'cortina'),
    ('Courchevel', 'courchevel'),
    ('Crans-Montana', 'crans'),
    ('Flachau', 'flachau'),
    ('Garmisch-Partenkirchen', 'garmisch'),
    ('Gosau', 'gosau'),
    ('Gurgl', 'gurgl'),
    ('Jasná', 'jasna'),
    ('Killington', 'killington'),
    ('Kitzbühel', 'kitz'),
    ('Kranjska Gora', 'kranjska'),
    ('Kronplatz', 'kronplatz'),
    ('Kvitfjell', 'kvitfjell'),
    ('Lenzerheide', 'lenzerheide'),
    ('Levi', 'levi'),
    ('Madonna di Campiglio', 'campiglio'),
    ('Saalbach', 'saalbach'),
    ('Schladming', 'schladming'),
    ('Soldeu', 'soldeu'),
    ('St. Moritz', 'stmoritz'),
    ('Sun Valley', 'sunvalley'),
    ('Sölden', 'soelden'),
    ('Tremblant', 'tremblant'),
    ('Val Gardena', 'gardena'),
    ('Val d''Isère', 'valdisere'),
    ('Val di Fassa', 'fassa'),
    ('Wengen', 'wengen'),
    ('Åre', 'are')
) as m(location, sfondo)
where r.location = m.location;

update public.races set sfondo = 'altabadiaN' where location = 'Alta Badia' and discipline = 'SL';
