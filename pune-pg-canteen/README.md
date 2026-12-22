# Pune PG Canteen

Pune PG Canteen is one system with four connected screens that share the same design:

| Screen | URL | Who uses it | Sign in |
|---|---|---|---|
| Customer website | `/` | Students and staff who order food | No |
| Kitchen | `/kitchen` | Kitchen team: new orders, production list | Staff PIN |
| Delivery | `/delivery` | Delivery team: runs grouped by hostel block | Staff PIN |
| Admin | `/admin` | Manager: sales, orders, menu, CSV export | Staff PIN |

## Run locally
1. Install Node.js 18 or newer.
2. Set a staff PIN (required before going live):
   - Windows PowerShell: `$env:STAFF_PIN="your-pin"; node server.js`
   - macOS / Linux: `STAFF_PIN=your-pin node server.js`
   If not set, the PIN defaults to `1234`.
3. Open `http://localhost:3000`.

## Menu
Add, price, and hide dishes from the Admin screen under "Menu management". The starting menu is defined in `SEED_MENU` in `server.js` and is only used on first run.

## Features
- **Customer:** menu with Veg / Non-veg filter, cart, delivery details (GPS or manual entry), kitchen wait-time banner, order notes, live order tracking, reorder last order, 1–5 star rating after delivery, and reward points (1 point per ₹10).
- **Kitchen:** open orders oldest first, production list showing total portions per dish, and an age timer that highlights orders older than 15 minutes.
- **Delivery:** orders grouped by hostel block, cash to collect, one-tap status updates, and direct calling.
- **Admin:** today's orders, active orders, sales, average rating, top dishes, cash vs UPI split, full order table, CSV export, and menu management.

## Security
- Staff screens and staff API calls require the PIN.
- Customers only receive live updates for their own order.
- Staff sessions end when the server restarts.

## Data
Orders and menu are stored in `data.json`.

## Not included yet
- Customer accounts and phone OTP sign-in
- Individual staff accounts and roles
- Online payment gateway (UPI and card are labels only)
- Production database

## Store settings (Admin, "Store settings")
- **Shop status:** open or closed. When closed, customers see a notice and cannot place orders.
- **Payment methods:** cash, UPI, or both.
- **UPI ID and name:** customers who choose UPI get a "Open UPI app to pay" button with the exact amount, and the UPI ID is shown. Payment is confirmed by the team with "Mark paid" (in Admin orders table or on the Delivery screen).
- **Delivery fee and minimum order:** applied at checkout and shown in the cart.
- **Customer message:** a banner shown on the customer website.

## Assistant (Admin, "Assistant")
Type a request in plain English. Examples: "set price of paneer roll to 85", "hide samosa", "show samosa", "close the shop", "open the shop", "upi id set shop@upi", "delivery fee 10", "minimum order 50", "add dish cold coffee price 60 category drinks", "order 12 is ready", "mark order 12 paid", "sales today".

Anything it cannot do is saved to **Requests from the assistant** for the team to follow up. Mark it done when handled.

**Smarter AI mode (optional):** set the environment variable `ANTHROPIC_API_KEY` (and optionally `ASSISTANT_MODEL`). The assistant then understands free-form requests with Claude. Without the key it uses the built-in command rules above, which work offline.

## Products (Admin and Kitchen)
Admin ("Menu management") and Kitchen ("Add a new product") can add dishes. New dishes appear on the customer website straight away. Admin can also change prices and hide or show dishes.

## AI assistant (every staff screen)
The AI button (bottom right) is on the Kitchen, Delivery and Admin screens. Type a request, or tap **Mic** and speak (Chrome and Android Chrome). Examples:
- "add product cold coffee price 60 category drinks"
- "hide samosa", "show samosa", "set price of paneer roll to 85"
- "close the shop", "open the shop", "delivery fee 10", "minimum order 50"
- "reply to ticket 3 saying your order is on the way"
- "order 12 is ready", "mark order 12 paid", "sales today", "what can you do"

Anything it cannot do is saved under Requests for the team.

## Customer support and WhatsApp
- **Customer website:** "Help and support" section. Customers send a message and see replies from the team in the same place. Each device keeps one support conversation.
- **Admin:** "Customer support inbox" lists all messages. Reply there, close a conversation, or tap **WhatsApp** to message the customer directly.
- **WhatsApp button:** set your WhatsApp number in Admin → Store settings (with country code, for example 919876500000). Customers then see "Chat on WhatsApp" on the website.
- WhatsApp links open the WhatsApp app or web with a pre-filled message. Sending automatically from the system needs the WhatsApp Business API, which is not included.

## AI providers (the assistant tries them in this order)
1. **Claude** if `ANTHROPIC_API_KEY` is set (paid).
2. **Google Gemini** if `GEMINI_API_KEY` is set. Google AI Studio gives a free key with no card. Optional: `GEMINI_MODEL` (default `gemini-2.0-flash`).
3. **Keyless free service** (`text.pollinations.ai`, no account). On by default. Set `AI_KEYLESS=0` to turn it off. It is a third-party service, so it may be slow or unavailable, and the request text (including dish names and commands) is sent to it.
4. **Built-in commands** (always available, offline). Covers the commands listed above.

If a provider fails or takes more than 8 seconds, the next one is used. The assistant never stops working because of AI.

**Recommended:** create a free Gemini key at Google AI Studio and set `GEMINI_API_KEY`. It is more reliable than the keyless option and does not need a card.

## Deploy in one go (GitHub + Render + Play Store)
1. **Website + backend:** push this repo to GitHub, then Render: New > Blueprint (uses `render.yaml`). Set `STAFF_PIN` and `GEMINI_API_KEY`.
2. **Android app:** copy the Render HTTPS URL into `pune-pg-canteen-app/capacitor.config.json` (`server.url`), run `npx cap sync android`, then build the signed AAB or APK in Android Studio.
3. **Install from the website:** set "Android app download link" in Admin > Store settings to your APK or Play Store link.

## 3D hero
The customer website shows a real 3D plate (three.js, served locally from `public/vendor/`). It uses the thali photo as the surface and turns with the cursor, finger or scroll, with a soft shadow and steam. It is switched off automatically for reduced-motion settings and when the browser has no WebGL.

## Look and feel
The customer website uses the reference design: an intro curtain, a photo hero with floating spice bubbles, live kitchen status and dish photos on menu cards. The 3D plate is shown below the hero.

## Scroll story (dish breaks apart)
The thali and pav bhaji sections are pinned while you scroll. The dish photo breaks into tiles, spices fly outward and smoke rises. It is drawn live on a canvas, so it stays sharp on any screen (up to 3x pixel density). For a sharper result, replace `public/images/dish-*.webp` with high-resolution photos (at least 2000 px wide).

## Video dish sections (scroll story)
Each dish (Thali, Paneer Roll, Pav Bhaji, Masala Chai) has a pinned section. The footage in `public/videos/` (desktop `name.mp4`, phone `name-mobile.mp4`) plays while the section is on screen, and scrolling scrubs it forwards and backwards with smooth easing. Smoke drifts over the whole page. Order buttons add the dish to the cart. To change footage, replace the files in `public/videos/` keeping the same names.

## Changelog 2026-12-23
- Customer page se Kitchen/Delivery/Admin links hataye (staff URL: /kitchen, /delivery, /admin).
- "Place order" button ka duplicate id bug theek kiya.
- Bottom tabs (Menu, Cart, Order, Help), chhota banner; 3D plate aur videos hataye.
- APK: loading screen, /api/health check. Website link `pune-pg-canteen-app/www/index.html` me `SITE` me dalein, phir `npx cap sync android` aur APK dobara banayein. Custom domain ho to `allowNavigation` me bhi jodein.
- Dish search, "Cart dekho" bar, aur address is phone par yaad rehta hai.
- Smooth: add/+/- par menu ka dobara fade (atakna) band, heavy blur effects hataye, halke tap/tab/cart animations jode.
- Admin me Shop name (locked): badalne ke liye payment + unlock code. Render env me `OWNER_CODE` set karein (sirf apne paas rakhein).
- Kitchen/Delivery/Admin: naye order par beep + vibration (screen par ek baar tap zaroori), screen on rehti hai.
- UPI ID aur UPI name: Admin > Store settings.
- Security: weak PIN band, login limit, 12h session, order tracking secret key, qty fraud fix, crash fix, points delivery ke baad.
- Offers (Admin, default 0%): discount, regular, bada order, VIP 30 din free delivery (phone+hostel+room match). Total discount max 50%.
- `STAFF_PIN` (1234 nahi) aur `OWNER_CODE` Render env me zaroor set karein.
- Free third-party AI service ab default band (admin data bahar nahi jata).
- AI offer (Gemini > Claude > Groq > offline), admin ki max % limit ke andar, admin approve karke live.
- Web push notification (band app par bhi, Chrome/installed PWA). APK ke liye Firebase chahiye.
- Offer banner aur order confetti.
- Admin me daily AI report (9 PM IST notification), AI customer care (on/off), Kitchen/Delivery me Care room.
