# BRACU Lost & Found

A MERN web app where BRAC University students report lost items, post found items, search and filter, and contact the reporter.

**Stack:** MongoDB · Express · React (Vite) · Node.js

## Features (working now)

- Register and sign in with a BRACU email only (`@bracu.ac.bd` or `@g.bracu.ac.bd`), passwords hashed with bcrypt, JWT sessions
- Report a lost or found item (category, place, date, description)
- Browse, text-search, and filter by lost/found and category
- Reporter contact details are shown only to signed-in students
- Reporter can mark an item resolved or delete it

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

Tests (validators and auth middleware): `cd server && npm test`

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | no | Create account (BRACU email only) |
| POST | `/api/auth/login` | no | Sign in |
| GET | `/api/auth/me` | yes | Current user |
| GET | `/api/items?q=&type=&category=&status=` | no | Search and filter items |
| GET | `/api/items/:id` | no | One item |
| GET | `/api/items/:id/contact` | yes | Reporter name and email |
| POST | `/api/items` | yes | Report an item |
| PATCH | `/api/items/:id/resolve` | reporter | Mark resolved |
| DELETE | `/api/items/:id` | reporter | Delete |

## Not built yet (next steps)

1. **Email verification.** Sign-up currently checks the email *domain*, not that the student owns the inbox. Add a verification link sent by email before an account can post.
2. **Ownership verification.** A claim flow where the claimant answers a question only the owner would know, and the finder approves it before contact details are shared.
3. **Match notifications.** When a new "found" post matches an open "lost" post (same category, similar words), notify the owner.
4. **Photos.** Image upload for items; optional image-based matching later.
5. **Integration tests** against a test database (for example `mongodb-memory-server`).
