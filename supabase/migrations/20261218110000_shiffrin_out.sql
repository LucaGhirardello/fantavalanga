-- Mikaela Shiffrin out of the price list (Luca, 18/12/2026): she is not racing for now.
-- Same rule as Brignone (20261217180000_retired_athletes.sql): nobody can pick her,
-- the teams that already have her keep her until they change her, with no malus.
-- When she comes back, switch her on again (Admin → Atleti → Attivo, or active = true).
update public.athletes set active = false
where first_name = 'Mikaela' and last_name = 'Shiffrin';
