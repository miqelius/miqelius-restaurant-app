# Savane Restaurant

Savane is a multilingual restaurant demo served from `restaurant.miqelius88.com`.

## Stack
- Static storefront: Georgian, Russian and English; theme switcher; menu, cart, order handoff, table reservation request, location and contact links.
- Backend: Neon PostgreSQL (project: `savane-restaurant`, database: `savane_restaurant`).
- API: Vercel serverless functions in `/api`.
- Admin: `/admin.html`.

## Neon schema
Run `neon/migrations/202612240001_savane.sql` against the `savane_restaurant` database. It creates categories, products, branches, orders, reservations, site settings and admin users, and seeds the current menu.

## Vercel environment
Set these variables for Production, Preview and Development:
- `DATABASE_URL`: Neon connection string for `savane_restaurant`.
- `ADMIN_JWT_SECRET`: long random secret used to sign admin sessions.
- `ADMIN_SETUP_TOKEN`: one-time token used to create the first admin account.

The first admin is created at `/admin.html`. Use the one-time setup token, a valid email and a password of at least 12 characters. After the first account exists, setup is permanently disabled; sign in normally.

## API
- `GET /api/menu`: public menu, categories, branch and settings.
- `POST /api/orders`: validate and persist an order; prices are recalculated from the database.
- `POST /api/reservations`: persist a table request.
- `/api/admin`: authenticated admin operations for products, categories, branches, order status and reservation status.

The storefront continues to hand requests off through the existing WhatsApp, Viber or Messenger contact flow after attempting to save them in Neon.
