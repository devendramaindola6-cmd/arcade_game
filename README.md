# Arcade Portal

Streamlit wrapper for the React mini-game portal in `remixed-4e4c835f.tsx`.

## Run locally

```powershell
pip install -r requirements.txt
streamlit run app.py
```

## Deploy on Streamlit Community Cloud

1. Push this folder to a GitHub repository.
2. In Streamlit Community Cloud, create a new app from that repository.
3. Set the main file path to `app.py`.

The app stores game sessions, players, and leaderboard data in the browser's `localStorage`, so data is local to each browser/device.
