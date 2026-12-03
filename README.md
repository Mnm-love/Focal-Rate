# Focal Rate
Focus better. Build habits. Track your progress. A MERN app with a habit tracker, study timer and study rooms.

## Features
JWT auth, habits (categories, scheduled days, pause/archive/delete, undo, streaks, 90-day heatmap), study timer with manual entries and history, weekly stats, searchable study rooms, light/dark mode.

## Local setup
1. `cd server && cp .env.example .env` (add your MongoDB Atlas URI and a long random JWT_SECRET), then `npm install && npm run dev`
2. `cd client && cp .env.example .env && npm install && npm run dev` then open http://localhost:5173

## Deploy
- Database: create a free MongoDB Atlas cluster, allow network access, copy the connection string.
- Backend (Render): new Web Service from your repo (render.yaml included). Set `MONGODB_URI` and `CLIENT_URL` (your Vercel URL).
- Frontend (Vercel): import the repo, root directory `client`, set `VITE_API_URL` to your Render URL.

## Troubleshooting
CORS error: `CLIENT_URL` must exactly match the frontend URL. Server exits on start: `MONGODB_URI` or `JWT_SECRET` is missing.
