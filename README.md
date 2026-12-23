# Deploy steps
1. GitHub par nayi **Private** repo banao (khali).
2. Is folder me:
   git init -b main && git add . && git commit -m "canteen"
   git remote add origin https://github.com/USERNAME/REPO.git && git push -u origin main
   (password ki jagah GitHub token, `workflow` permission ke saath)
3. Render: New > Blueprint > ye repo. STAFF_PIN (8 ank), OWNER_CODE, AI keys bharo. Purani service ho to use hatao ya uska Root Directory `pune-pg-canteen` karo.
4. Render service > Settings > Deploy Hook copy karo. GitHub repo > Settings > Secrets and variables > Actions:
   - Secret `RENDER_DEPLOY_HOOK` = hook link
   - Variable `SITE_URL` = https://aapki-site.onrender.com
5. GitHub > Actions > Run workflow. APK: run ke neeche Artifacts > canteen-apk.
Agli baar: git add . && git commit -m "update" && git push

## Changelog
- Ek workflow: check, Render deploy, APK build. render.yaml root me. Unused videos hataye.
- Original design wapas: intro, hero, 3D thali aur videos (Menu tab par).
- Samosa ka video-story section (photo se bana zoom video). Server crash guard.
- Workflow ab 4 APK banata hai: customer, admin, kitchen, delivery (Artifacts me alag-alag).
