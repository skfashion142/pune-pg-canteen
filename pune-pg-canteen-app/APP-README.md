# Pune PG Canteen Android app

Ye app ek native shell hai. Andar wahi live website khulti hai, isliye UI website jaisa hi rahega. Website update karoge to app mein bhi apne aap update dikhega. Sirf app ka icon, naam ya Android settings badalne par naya APK banana padega.

## Pehle website live karo
1. `canteen-system` folder ko Render, Railway ya kisi Node.js host par deploy karo. Command: `node server.js`.
2. Milne wala HTTPS URL copy karo, jaise `https://canteen-xyz.onrender.com`.

## App ko us URL se jodo
1. `capacitor.config.json` mein `YOUR-LIVE-SITE-URL` ki jagah apna URL likho.
2. Terminal mein is folder mein chalao: `npm install` phir `npx cap sync android`

## APK banao (aapke PC par)
1. Android Studio install karo.
2. Android Studio mein `android` folder kholo (File > Open).
3. Build > Generate Signed App Bundle / APK chuno. Pehli baar ek keystore file banegi. Ise sambhal kar rakho, har update ke liye yahi chahiye.
4. APK ya AAB file milegi. Testing ke liye phone par APK install karo.

## Play Store par daalna
1. Google Play Console account banao (ek baar ka fee lagta hai).
2. Naya app banao, AAB upload karo, aur store listing bhar do.

## Dhyan rakhna
- App chalane ke liye internet chahiye. Offline mein error page dikhega.
- Admin, kitchen aur delivery ke liye login abhi nahi hai. Store par daalne se pehle login zaroor lagao.
- Online payment abhi nahi hai.
