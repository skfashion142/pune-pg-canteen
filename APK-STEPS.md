# APK banane ke steps (ek-ek karke)

Pehle website live honi chahiye (Render par). Uska link copy kar lo, jaise `https://pune-pg-canteen.onrender.com`.

## A. Link daalo
1. `capacitor.config.json` kholo.
2. `https://YOUR-LIVE-SITE-URL` ki jagah apna Render link likho. `https://` zaroor rakhna.
3. Save karo.
4. Terminal mein is folder mein chalao: `npm install` phir `npx cap sync android`

## B. Android Studio install
5. https://developer.android.com/studio se Android Studio download karke install karo.
6. Pehli baar setup wizard mein "Standard" chuno, aur SDK download hone do (kuch minute lagenge).

## C. Project kholo
7. Android Studio > File > Open > `pune-pg-canteen-app/android` folder chuno.
8. "Trust project" dabao. Gradle sync hone do (pehli baar kuch minute).

## D. Signing key banao (ek baar, bahut zaroori)
9. Build > Generate Signed App Bundle / APK > APK (ya Android App Bundle) chuno.
10. "Create new" dabao. Keystore file ka naam aur location chuno.
11. Password, alias aur details bharo.
12. Keystore file aur password kisi safe jagah save karo (Google Drive + pendrive). Ye kho gaya to app update nahi ho payega.

## E. APK banao
13. Build > Generate Signed App Bundle / APK > APK chuno, apni keystore chuno, "release" build chuno.
14. Finish karo. "locate" par click karke APK file dekh lo.
15. Phone par APK install karo (Settings mein "Unknown apps" allow karna padega) aur check karo.

## F. Play Store (optional)
16. Google Play Console account banao (ek baar ka fee).
17. Naya app banao, AAB upload karo (Step 9 mein "Android App Bundle" chuno), store listing bharo.
18. Product description file (`docs/PRODUCT-DESCRIPTION.md` website repo mein) se text copy karo.

## G. Website se APK download karwana
19. Website par admin kholo: `https://YOUR-LINK/admin`, PIN daalo.
20. Store settings > "Android app download link" mein APK ka link daalo (Google Drive link ya Play Store link).
21. Save settings.

## Dhyan rakhna
- Website band hui to app mein error aayega. Render free plan idle hone par so jaata hai, pehli baar load slow ho sakta hai.
- Keystore file kabhi GitHub par mat daalna.
