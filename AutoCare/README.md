# AutoCare Vehicle Maintenance Tracker

## NOTICE:

.The project conatains VULNERABiLiTiES use the code cautiously.

The project has a React/Vite frontend and a Flask API. Deploy the frontend to Vercel, the API to Render, and use Neon for PostgreSQL.

## Deploy the backend to Render

The Render service files are organized as follows:

```text
render.yaml                 # Render Blueprint; stays at repository root
backend/
  .python-version           # Python runtime version
  app.py                    # Flask application entry point
  requirements.txt          # Runtime dependencies, including Gunicorn and psycopg
```

The Blueprint sets the service root directory to `backend`, so its build and start commands run from that folder. If creating a Render Web Service without the Blueprint, use `backend` as **Root Directory**, `pip install -r requirements.txt` as **Build Command**, and `gunicorn --bind 0.0.0.0:$PORT app:app` as **Start Command**.

1. Create a PostgreSQL project on Neon. In the Neon dashboard, choose **Connect** and copy the pooled connection string for your database. Keep it private.
2. In Render, choose **New → Blueprint** and connect this repository. Render will find `render.yaml` and create the Flask web service with its production start command and health check.
3. When prompted, provide `DATABASE_URL` using the Neon connection string. Render generates `JWT_SECRET` from the Blueprint configuration. Do not put either secret in Git or in frontend variables.
4. After the first deploy, copy the backend's public URL, for example `https://autocare-api.onrender.com`.

The API creates the required tables in Neon when it starts. Existing local SQLite data is not copied automatically.

## Deploy the frontend to Vercel

1. In Vercel, choose **Add New → Project** and import this repository.
2. Set **Root Directory** to `frontend`. The Vite app, package files, and Vercel config are all in that folder. Vercel uses `npm run build` and the `dist` output directory.
3. Add this environment variable in the Vercel project settings for Production (and Preview too, if needed):

   ```text
   VITE_API_URL=https://YOUR-RENDER-SERVICE.onrender.com/api
   ```

   Replace the example with the backend URL from Render, including `/api`. The frontend also appends `/api` if the service URL is entered without it. Redeploy after setting or changing environment variables.

4. Copy the deployed Vercel URL, for example `https://autocare.vercel.app`.

## Connect the frontend and backend

In the Render service's environment settings, set `CORS_ORIGINS` to the exact Vercel site origin, with no trailing slash:

```text
https://YOUR-VERCEL-SITE.vercel.app
```

Save the setting and allow Render to redeploy. For Vercel Preview deployments, add the specific preview origins as a comma-separated list if they need API access.

Check `https://YOUR-RENDER-SERVICE.onrender.com/api/health` for a JSON response with `"status": "ok"`, then visit the Vercel site and create an account.

## Local development

See [LOCAL_SETUP.md](./LOCAL_SETUP.md). Run frontend npm commands from `frontend/`. Local development uses SQLite by default; setting `DATABASE_URL` switches the backend to PostgreSQL.

## Deployment configuration

- [`render.yaml`](./render.yaml) configures the Render Flask service.
- [`frontend/vercel.json`](./frontend/vercel.json) configures the Vite static build.
- `DATABASE_URL` and `JWT_SECRET` are backend-only secrets. `VITE_API_URL` is public and contains only the API base URL.
