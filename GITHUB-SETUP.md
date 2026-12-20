# Put this project on GitHub

1. Create an empty repository at https://github.com/new (name: `pune-pg-canteen`). Do NOT add a README, .gitignore or license there.
2. In this folder, run:

```bash
git remote add origin https://github.com/YOUR-USERNAME/pune-pg-canteen.git
git branch -M main
git push -u origin main
```

Git will ask you to sign in (use a GitHub personal access token as the password, or GitHub Desktop).

## Deploy (live URL)
1. Go to https://render.com and sign in with GitHub.
2. New > Blueprint > pick this repository. Render reads `render.yaml`.
3. Fill in `STAFF_PIN` and `GEMINI_API_KEY` in the Render dashboard.
4. You get a link like `https://pune-pg-canteen.onrender.com`. Use it for the Android app (`canteen-app/capacitor.config.json`).

## Before going live
- Set a real `STAFF_PIN`.
- Free hosting sleeps when idle and orders in `data.json` are lost on redeploy. For permanent data, use a paid plan with a persistent disk, or move data to a database.
