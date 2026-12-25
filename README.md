# Nelum Bay: 3D hotel site and booking server
The site is plain HTML, CSS and JavaScript with three.js, in `public/`. The booking server is `server/index.js`. It runs on Vercel with a Turso database, or on Cloudflare with a D1 database.

## Put it online with Vercel
1. Put every file in this folder at the top of a GitHub repository, so that `vercel.json` is on its first page. Upload with GitHub Desktop or git: the GitHub web page takes only 100 files at a time.
2. In Vercel choose Add New, Project, and import that repository. Leave Root Directory empty and Framework Preset on Other. Press Deploy.
3. In the project open Storage and create a Turso database. Connect it to the project. It adds `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` by itself.
4. In Settings, Environment Variables, add `STAFF_PASSWORD` with at least 10 characters.
5. In Deployments, open the menu of the newest one and choose Redeploy. Settings take effect only after this.

Open `/api/state` on your address to check. It should show `"hotel":"nelum-bay"`. If it shows `nodatabase`, step 3 or 5 is missing.

Vercel's free Hobby plan is for personal, non-commercial use. A hotel that takes real bookings needs a paid plan, or Cloudflare below.

## Put it online with Cloudflare
You need a Cloudflare account and Node.js 22 or newer. Run these in this folder, one at a time:

1. `npm install`
2. `npx wrangler login`
3. `npm run deploy` creates the database, uploads the site and prints its address.
4. `npm run password` asks for the staff password, at least 10 characters.

## After either one
Open the address, press Your stay, then Hotel staff, and sign in with the staff password. Set the real room rates under Rates.

## Try it on your computer
Put `STAFF_PASSWORD=choose-a-password` in a file named `.dev.vars`, then run `npm run dev`. `npm test` and `npm run test:vercel` start a separate server with an empty database and book against it.

## What the server does
- One room or parking slot can be booked once for each night. The database refuses a second booking even when two guests press Reserve at the same moment.
- It works out every price itself and refuses a booking whose total does not match.
- A guest can see or cancel a booking only on the device that made it, or with the booking code and phone number.
- Names and phone numbers go only to signed-in staff. Contact details are removed 90 days after the stay ends.
- It limits repeated booking, search and sign-in attempts from one address.

## What it does not do yet
- Take payment. Guests pay at the hotel.
- Send email, SMS or WhatsApp. Staff see new bookings on the desk page.
- Keep separate staff accounts. Everyone at the desk shares one password.

## Files
Phones and tablets get lighter models and textures from `public/assets/s/`. The files below are in `public/`.

- `js/journey.js`: the opening flight from Sri Lanka to Colombo to the hotel
- `js/world.js`: camera, walking, first and third person, light, lift, valet
- `js/nav.js`: where people can walk, and the shortest way there
- `js/people.js`: the staff, guests and the visitor's own body
- `js/kit.js`: materials, models, mirrors
- `js/outdoors.js`, `js/indoors.js`: the hotel, city, lobby, room, restaurant and dishes
- `js/data.js`: rooms, rates, menu, parking, hotspot text
- `js/batch.js`: joins objects that never move, so phones draw faster
- `js/store.js`: reservations and the hotel desk. Uses the booking server when there is one, the shared list on a claude.ai artifact, and this browser anywhere else
- `js/concierge.js`: host replies in English and Sinhala
