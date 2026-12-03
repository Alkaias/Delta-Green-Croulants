-- Migration 08 : « Plan de la cellule » rédigé en fin de séance, affiché sur le Tableau.
-- Rejouable sans perte de données.
alter table public.seances add column if not exists suite text not null default '';
