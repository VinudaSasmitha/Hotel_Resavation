# Nelum Bay: 3D hotel site and booking server
The site is plain HTML, CSS and JavaScript with three.js, in `public/`. The booking server is `server/index.js`. Both run together on Cloudflare Workers, and bookings are kept in a Cloudflare D1 database.

## Put it online
You need a Cloudflare account and Node.js 22 or newer. Run these in this folder, one at a time:

1. `npm install`
2. `npx wrangler login` opens the browser. Sign in and allow access.
3. `npm run deploy` creates the database, uploads the site and prints its address.
4. `npm run password` asks for the staff password. Use at least 10 characters. Until you set one, nobody can sign in to the hotel desk.

Open the address, press Your stay, then Hotel staff, and sign in with that password. Set the real room rates under Rates.

To use your own domain, open the Worker in the Cloudflare dashboard, then Settings, Domains & Routes.

## Try it on your computer
Put `STAFF_PASSWORD=choose-a-password` in a file named `.dev.vars`, then run `npm run dev`. `npm test` starts a separate server with an empty database and books against it.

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
