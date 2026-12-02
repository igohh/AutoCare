# Vehicle Maintenance Tracker

## Deploy with Docker Compose

The project root is this directory (`project/`). It contains a React/Vite frontend, a Flask API, and a SQLite database. Docker Compose serves the frontend on port `8080` by default, routes `/api` requests to Flask, and keeps database files in a persistent Docker volume.

1. Copy `.env.example` to `.env`.
2. Replace `JWT_SECRET` in `.env` with a unique, long random value. For example, generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
3. From this directory, build and start the services:

   ```powershell
   docker compose up --build -d
   ```

4. Open `http://localhost:8080`. To inspect service logs, run `docker compose logs -f`.

Set `APP_PORT` in `.env` to change the host port. The SQLite database is stored in the `vehicle_tracker_data` volume and survives container rebuilds. Back up that volume before deleting it; `docker compose down -v` removes the database.

The existing local `backend/vehicle_tracker.db` is intentionally excluded from the Docker image. A fresh deployment initializes an empty database. If that local database contains data you need, migrate or import it into the persistent volume before using the deployed app.

## Local development

Install frontend dependencies with `npm ci` and backend dependencies with `python -m pip install -r backend/requirements.txt`. Start Flask with `python backend/app.py`, then run `npm run dev`. Vite proxies `/api` requests to Flask on port `5000`. The production-only Gunicorn dependency is listed separately in `backend/requirements-prod.txt`.

## Checks

Run `npm run typecheck`, `npm run lint`, and `npm run build` to validate the frontend.
