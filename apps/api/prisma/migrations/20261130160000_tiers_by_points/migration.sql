-- Los niveles pasan de "gasto mínimo" a "puntos mínimos".
-- Los existentes se convierten con la regla de puntos de la tienda (1 punto cada $X), así nadie cambia de nivel.
ALTER TABLE "membership_tiers" ADD COLUMN "min_points" INTEGER;

UPDATE "membership_tiers"
SET "min_points" = floor(
  "min_spent" / coalesce((SELECT nullif("amount_per_point", 0) FROM "store_settings" LIMIT 1), 1000)
)::int;

ALTER TABLE "membership_tiers" ALTER COLUMN "min_points" SET NOT NULL;
ALTER TABLE "membership_tiers" DROP COLUMN "min_spent";
