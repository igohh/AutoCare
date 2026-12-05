# Run AutoCare Locally

This guide covers running the Flask API and Vite frontend directly on your computer. Start them in separate PowerShell terminals and keep both running while you use the app.

## Prerequisites

Install:

- Node.js 20.19+ or 22.12+ (includes npm)
- Python 3.9+

Check that they are available in PowerShell:

```powershell
node --version
npm --version
py --version
```

## 1. Install frontend dependencies

Open PowerShell and change to the project folder:

```powershell
cd "D:\onedrive\Desktop\vehicle_maintenance_tracker\AutoCare"
cd frontend
npm ci
cd ..
```

## 2. Set up the Python backend

In the same terminal, create and activate a virtual environment, then install the backend dependencies:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements.txt
```

If PowerShell blocks the activation script, allow it for the current terminal session and try activation again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

Alternatively, you can skip activation and run pip through the virtual environment directly:

```powershell
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

## 3. Start the backend

In the first terminal, from the `AutoCare` folder, run:

```powershell
python backend\app.py
```

The Flask API listens on port `5000`. Check that it is responding by running this in another terminal:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

A successful response contains `status: ok`.

The backend creates or uses the SQLite database at `backend\vehicle_tracker.db`. Keep this file if you want to retain your local account and vehicle data.

## 4. Start the frontend

Open a second PowerShell terminal and run:

```powershell
cd "D:\onedrive\Desktop\vehicle_maintenance_tracker\AutoCare"
cd frontend
npm run dev
```

Open the address printed by Vite, usually <http://localhost:5173>. Vite forwards `/api` requests to the Flask API on port `5000`, so keep both the backend and frontend terminals running.

## 5. Create an account and use the app

Choose **Create account** in the app to sign up. Then add a vehicle and service record. Local account and vehicle data is stored in the SQLite database.

## Troubleshooting

- **Port 5000 is already in use:** Stop the other process using that port, then restart Flask.
- **The app loads but API requests fail:** Check that Flask is still running and that `http://localhost:5000/api/health` responds successfully.
- **`npm ci` fails:** Confirm you are in the `AutoCare\frontend` folder and that `package-lock.json` is present there.
- **Python activation is blocked:** Use the current-session execution policy command above, or install dependencies using `.\.venv\Scripts\python.exe`.
