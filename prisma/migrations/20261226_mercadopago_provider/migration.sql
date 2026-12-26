-- Cobrança migrada do Hotmart para o Mercado Pago: alinha o provider das versões de preço ativas.
UPDATE "PlanPrice" SET "provider" = 'mercadopago' WHERE "provider" = 'hotmart';
