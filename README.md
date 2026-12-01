# PIW Devtools

Small set of developer tools in the browser.

- Generators: PESEL and NIP, plus real company NIPs and postal codes for testing
- JSON formatter with saved memory slots
- Text and JSON diff
- Base64 encode / decode
- PHP serialized ⇄ JSON

Built with Laravel 13, Inertia, React and Tailwind.

## Running

```sh
docker compose run --rm app composer setup
docker compose up
```

Open http://localhost:8000.

## Production

```sh
docker compose -f compose.prod.yaml up -d --build
```

Serves the app on port 8000 for a reverse proxy. Set `APP_URL` in `.env` to the public URL. Run the same command again after every update.

## Commands

Run inside the container (`docker compose exec app sh`):

```sh
php artisan test     # PHP tests
npm test             # frontend tests
composer fix         # Rector + PHP CS Fixer
composer fix:check   # same, dry run
npm run check        # frontend lint and format
```

A pre-commit hook in `.githooks` runs `fix:check` on staged PHP files. `composer install` enables it.
