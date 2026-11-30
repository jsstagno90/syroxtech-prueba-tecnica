-- Ilustraciones para los productos de la demo que no tenían foto (solo si siguen sin imagen).
UPDATE "products" SET "image_url" = '/products/adidas-dame-8.svg', "images" = ARRAY['/products/adidas-dame-8.svg'] WHERE "name" = 'Zapatillas Adidas Dame 8' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/puma-future-7.svg', "images" = ARRAY['/products/puma-future-7.svg'] WHERE "name" = 'Botines Puma Future 7 Play' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/adidas-predator.svg', "images" = ARRAY['/products/adidas-predator.svg'] WHERE "name" = 'Botines Adidas Predator Club' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/topper-trekking.svg', "images" = ARRAY['/products/topper-trekking.svg'] WHERE "name" = 'Borcegos Topper Trekking' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/puma-softride.svg', "images" = ARRAY['/products/puma-softride.svg'] WHERE "name" = 'Sandalias Puma Softride' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/topper-kids.svg', "images" = ARRAY['/products/topper-kids.svg'] WHERE "name" = 'Zapatillas Escolares Topper Kids' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/adidas-tensaur.svg', "images" = ARRAY['/products/adidas-tensaur.svg'] WHERE "name" = 'Zapatillas Adidas Tensaur Run Niños' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/vans-slip-on.svg', "images" = ARRAY['/products/vans-slip-on.svg'] WHERE "name" = 'Zapatillas Vans Slip-On Kids' AND "image_url" IS NULL;
UPDATE "products" SET "image_url" = '/products/adidas-running-socks.svg', "images" = ARRAY['/products/adidas-running-socks.svg'] WHERE "name" = 'Medias Adidas Running' AND "image_url" IS NULL;
