# Publish order

Two GitHub repositories. Both folders in this zip already have a Git commit.

1. Create empty repo `pune-pg-canteen` on GitHub, then in `pune-pg-canteen/`:
   git remote add origin https://github.com/YOUR-USERNAME/pune-pg-canteen.git && git push -u origin main
2. Deploy on Render (New > Blueprint). Set STAFF_PIN and GEMINI_API_KEY. Copy the live URL.
3. Put the live URL in `pune-pg-canteen-app/capacitor.config.json` as server.url. Commit it.
4. Create empty repo `pune-pg-canteen-app`, then in `pune-pg-canteen-app/`:
   git remote add origin https://github.com/YOUR-USERNAME/pune-pg-canteen-app.git && git push -u origin main
5. Open `pune-pg-canteen-app/android` in Android Studio, build a signed AAB (Play Store) or APK (direct install).
6. Put the APK or Play Store link in Admin > Store settings (Android app download link).
