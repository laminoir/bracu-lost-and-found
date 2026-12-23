# BRACU Lost & Found

[![CI](https://github.com/laminoir/bracu-lost-and-found/actions/workflows/ci.yml/badge.svg)](https://github.com/laminoir/bracu-lost-and-found/actions/workflows/ci.yml)

A MERN web app where BRAC University students report lost items, post found items, search and filter, and contact the reporter.

**Live demo:** [https://bracu-lost-and-found-03u9.onrender.com](https://bracu-lost-and-found-03u9.onrender.com) (free tier: the first load can take ~50 seconds to wake up)

**Stack:** MongoDB · Express · React (Vite) · Node.js

## Screenshots

Sample data only: the posts are made up, set at real BRAC University campus places (Merul Badda campus).

**Browse, search and filter**

![Home page with search and filters](docs/screenshots/home.jpg)

**Report a lost or found item** (finders can add a question only the owner can answer)

![Report an item form](docs/screenshots/report-item.jpg)

**Finder's view: review claims on a found item**

![Item page with claims section](docs/screenshots/item-claims.jpg)

**Match notifications**

![Notifications page](docs/screenshots/notifications.jpg)

**Points and leaderboard for returns**

![Top finders leaderboard](docs/screenshots/leaderboard.jpg)

## Features (working now)

- Register with a BRACU email only (`@bracu.ac.bd` or `@g.bracu.ac.bd`) and **verify it by link** before you can sign in; passwords hashed with bcrypt, JWT sessions
- **Forgotten password:** a one-time link sent to the account's email, valid for 1 hour; using it signs out every device
- Report a lost or found item (category, place, date, description)
- Browse, text-search, and filter by lost/found and category
- Reporter contact details are shown only to signed-in students
- **Ownership check:** a finder can add a question only the owner could answer; claimants answer it, the finder approves or rejects, and contact details are shared only after approval
- **Match notifications:** a new lost/found post that looks like an open post of the opposite type (same category, similar words) notifies both students; claim decisions notify too. A bell badge shows unread count
- Reporter can mark an item resolved or delete it
- **Rewards and points:** an owner can offer an optional reward (on a lost post, or when claiming a found item). The finder earns 10 points once per item, when the owner with the approved claim confirms they got it back
- **Ratings:** each student can rate the app once (1 to 5 stars) and edit it. Comments are private unless the student agrees to show them with their first name. The average appears on the home page after 5 reviews. Accounts listed in `ADMIN_EMAILS` can read all feedback, and are left out of the Top finders list

## Run it

You need Node 18+ and MongoDB running locally (or a MongoDB Atlas URI).

```bash
# 1. API
cd server
cp .env.example .env      # then set JWT_SECRET to a long random string
npm install
npm run dev               # http://localhost:5000

# 2. Web app (second terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

If port 5000 is busy (macOS uses it for AirPlay), set `PORT=5055` in `server/.env` and start the client with `API_URL=http://localhost:5055 npm run dev`.

**Collecting an item:** whoever posts it can add a phone number, a Facebook or other social link, and where to collect it. Those details are shown only through the contact button, so on posts with a question only an approved claimant sees them.

**Claim time limit:** a found post has a claim deadline the finder chooses (date and time, at most 2 days ahead, because a finder cannot keep an item longer) and an optional place to claim. If no claim is waiting or approved when it ends, the post sends people to the BRACU official Lost & Found desk beside pocket gate 2, and the finder can record the handover.

**Verification emails:** without setup, emails are printed in the API console; copy the link from there to verify an account. To send real email from a Gmail account:

1. At [script.google.com](https://script.google.com), create a project and paste in `server/gmail-relay.gs`.
2. In Project Settings, add a script property named `SECRET` with a long random value.
3. Deploy it as a **Web app**, with *Execute as: Me* and *Who has access: Anyone*, and approve the permission to send email.
4. Set `GMAIL_RELAY_URL` (the web app URL) and `GMAIL_RELAY_SECRET` (the same value as `SECRET`) on the API.

A personal Gmail account can send to about 100 recipients a day this way. To protect that allowance, sign-up and resend are limited to 30 requests an hour per network address, and resend to 3 an hour per email.

Tests: `cd server && npm test` runs unit tests plus an end-to-end API test against a temporary in-memory MongoDB (the first run downloads a MongoDB binary, then it is cached).

## Deploy

1. **Database:** create a free MongoDB Atlas cluster and copy its connection string.
2. **API (Render or Railway):** root directory `server`, build `npm ci`, start `npm start`. Set `MONGODB_URI` and `CLIENT_ORIGIN` (the client URL from step 3). On Render, `render.yaml` in the repo root sets this up as a Blueprint and generates `JWT_SECRET` for you; elsewhere set `JWT_SECRET` to a long random string.
3. **Client (Render static site via `render.yaml`, or Vercel/Netlify):** `render.yaml` already defines the client as a static site. Otherwise: root directory `client`, build `npm run build`, output `dist`. Set `VITE_API_URL` to the API URL from step 2 (no trailing slash). `client/vercel.json` makes page refreshes work with client-side routing.

Then add the live link at the top of this README.

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | no | Create account (BRACU email only), sends verification link |
| GET | `/api/auth/verify?token=` | no | Confirm email |
| POST | `/api/auth/resend` | no | Send a new verification link |
| POST | `/api/auth/login` | no | Sign in (verified accounts only) |
| GET | `/api/auth/me` | yes | Current user |
| GET | `/api/items?q=&type=&category=&status=` | no | Search and filter items |
| GET | `/api/items/:id` | no | One item |
| GET | `/api/items/:id/contact` | yes | Reporter name and email (needs an approved claim if the item has a question) |
| POST | `/api/items/:id/claims` | yes | Answer the finder's question |
| GET | `/api/items/:id/claims` | finder | Review claims |
| GET | `/api/items/:id/my-claim` | yes | Your own claim and its status |
| POST | `/api/items/:id/received` | approved claimant | Confirm the return; gives the finder points |
| PATCH | `/api/items/:id/claims/:claimId` | finder | Approve or reject |
| GET | `/api/leaderboard` | yes | Top ten finders by points (names only) |
| GET | `/api/reviews` | no | Average rating and public comments, once there are 5 reviews |
| GET, PUT | `/api/reviews/mine` | yes | Read, or write and edit, your own review |
| GET | `/api/reviews/all` | admin | Every review, with private comments |
| PATCH | `/api/reviews/:id` | admin | Hide a comment from the home page, or show it again |
| GET | `/api/notifications` | yes | Your notifications |
| PATCH | `/api/notifications/read-all` | yes | Mark all read |
| POST | `/api/items` | yes | Report an item |
| PATCH | `/api/items/:id/resolve` | reporter | Mark resolved |
| DELETE | `/api/items/:id` | reporter | Delete |

## Not built yet (next steps)

1. **Photos.** Image upload for items; optional image-based matching later.
2. **Smarter matching.** Today it is word overlap within a category; synonyms or embeddings would catch more.
