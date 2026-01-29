# 👻 Ghost — Frontend Integration Guide (MVP)

Welcome to **Ghost**, a secure gaming account marketplace.

This document is written **specifically for frontend developers** joining the project. It explains:
- What Ghost is
- How the backend works
- What endpoints exist
- What data flows look like
- What rules must be respected (VERY IMPORTANT)

This is **not a marketing doc** — it is an **implementation guide**.

---

## 🧠 What is Ghost?

Ghost is a **gaming account marketplace** where:
- Users can **buy and sell** game accounts
- Payments are held in **escrow**
- Credentials are revealed **only after payment**
- Messaging is **transaction-scoped only**
 
A user can be **both a buyer and a seller**.

---

## 🧱 Core Concepts (Must Understand)

### 1️⃣ Profile
Every authenticated user has **one Profile**.

Profile determines:
- Whether user can upload accounts
- Whether user can interact with marketplace

**Profile Statuses**:
- `INCOMPLETE` → user must set username
- `ACTIVE` → full access
- `SUSPENDED` → blocked

Frontend MUST gate actions based on status.

---

### 2️⃣ Account (Seller Upload)

An **Account** is a game account uploaded by a seller.

It includes:
- Title (e.g. Fortnite OG Account)
- Description
- Price
- Screenshots
- Credentials (SENSITIVE)
- Owner (Profile)

⚠️ Credentials are **never shown publicly**.

---

### 3️⃣ Listing (Marketplace View)

A **Listing** is a READ-ONLY marketplace representation of an Account.

Listings:
- Only show ACTIVE / AVAILABLE accounts
- Never expose credentials
- Are fetched via `GET /listings`

Listings are NOT created directly.

---

## 🔐 Authentication

Ghost uses **Supabase Auth (Google OAuth)**.

### Frontend Responsibility
1. Authenticate user via Supabase
2. Obtain Supabase JWT
3. Send JWT as:

```
Authorization: Bearer <supabase_jwt>
```

All protected routes require this.

---

## 🧩 Backend Base URL
(run server): `npm run start:dev`

```
http://localhost:3000
```
(or production URL later)

---

## 👤 Profile Endpoints

### Get My Profile
```
GET /profile/me
```

Response:
```json
{
  "id": "...",
  "email": "user@email.com",
  "username": null,
  "status": "INCOMPLETE"
}
```

Frontend use:
- Determine onboarding
- Gate uploads

---

### Complete Profile (Set Username)
```
POST /profile/complete
```

Body:
```json
{
  "username": "ghostseller"
}
```

Rules:
- Username required to become ACTIVE
- Username must be unique

---

## 🎮 Accounts (Seller Uploads)

### Create Account (Upload Game Account)
```
POST /accounts
```

Requires:
- Authenticated user
- Profile status = ACTIVE

Body (example):
```json
{
  "title": "Fortnite OG Account",
  "description": "Rare skins included",
  "price": 50000,
  "credentials": "email + password",
  "screenshots": []
}
```

Notes:
- Credentials stored securely
- Account becomes AVAILABLE immediately

---

### Update Account (⏱️ 30-Min Rule)
```
PATCH /accounts/:id
```

Rules:
- Only owner can update
- Editable ONLY within 30 minutes after creation

Body (partial allowed):
```json
{
  "price": 55000
}
```

After 30 minutes → FORBIDDEN

---

### Delete Account
```
DELETE /accounts/:id
```

Rules:
- Only owner can delete
- Deleted accounts disappear from listings

---

## 🛒 Listings (Marketplace)

### Get Marketplace Listings
```
GET /listings
```

Response:
```json
[
  {
    "id": "...",
    "title": "Fortnite OG Account",
    "price": 50000,
    "seller": {
      "username": "ghostseller"
    }
  }
]
```

Rules:
- Public
- No auth required (optional later)
- Never includes credentials

---

## 🚫 Messaging Rules (IMPORTANT)

Messaging is NOT free chat.

Messages are enabled ONLY when:
1. Buyer has paid
2. Credentials are revealed
3. Verification timer has started

If no payment → no chat UI.

---

## 💰 Escrow (Coming Next Phase)

Planned flow:
1. Buyer places order
2. Payment held (Paystack)
3. Credentials unblurred
4. Timer starts
5. Buyer confirms OR timer expires
6. Funds released

Frontend will receive:
- Order status
- Timer countdown
- Credential reveal flag

---

## ⚠️ Critical Frontend Rules

❌ Never cache credentials
❌ Never expose seller email
❌ Never allow chat before payment
❌ Never allow edit after 30 mins

✅ Always respect profile status

---

## 🧪 Development Notes

- Backend is strict on ownership
- 403 = forbidden
- 401 = unauthenticated
- 404 = not found

---

## 📌 Summary

Ghost is:
- Secure by default
- Escrow-first
- Marketplace-driven
- Trust-focused

This backend is **locked and stable**.

Frontend should now:
- Implement onboarding
- Marketplace browsing
- Account upload UI

---

👻 Welcome to Ghost.
Build carefully.

