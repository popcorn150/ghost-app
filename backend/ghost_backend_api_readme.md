# Ghost Backend API – MVP Reference

This document is the **single source of truth** for how the Ghost backend works and how to interact with it.

It is written for:
- Frontend developers integrating Ghost
- Backend contributors
- Future you (so nobody guesses routes ever again)

---

## 🔐 Authentication (Required for ALL routes)

Ghost uses **Supabase Auth**.

Every protected request **must** include:

```
Authorization: Bearer <SUPABASE_ACCESS_TOKEN>
```

If the token is missing or invalid → `401 Unauthorized`.

---

## 👤 Profile Flow

Profiles are auto-created on first authenticated request.

### Get Current Profile
```
GET /profile/me
```

**Response**
```json
{
  "id": "profileId",
  "supabaseId": "uuid",
  "email": "user@email.com",
  "username": null,
  "status": "INCOMPLETE"
}
```

---

### Complete Profile (Username Onboarding)
Required before selling or uploading accounts.

```
POST /profile/complete
```

**Body**
```json
{
  "username": "ghostseller"
}
```

**Result**
- Profile status → `ACTIVE`

---

## 🎮 Accounts (Game Accounts for Sale)

Accounts belong to **Profile**, not User.

---

### Upload Account (Seller)
```
POST /accounts
```

**Body**
```json
{
  "title": "Fortnite OG Account",
  "description": "Stacked skins + rare emotes",
  "price": 200000,
  "genre": "Battle Royale",
  "credentials": {
    "email": "email@example.com",
    "password": "hidden"
  },
  "screenshots": [
    "img1.png",
    "img2.png",
    "img3.png",
    "img4.png"
  ]
}
```

**Rules**
- Profile must be `ACTIVE`
- Account starts as `AVAILABLE`

---

### Edit Account (≤ 30 minutes)
```
PATCH /accounts/:accountId
```

**Body (partial allowed)**
```json
{
  "price": 180000,
  "description": "Updated description"
}
```

**Rules**
- Only owner can edit
- After 30 minutes → `403 Forbidden`

---

### Delete Account
```
DELETE /accounts/:accountId
```

**Rules**
- Owner only

---

## 📦 Listings (Marketplace)

Listings are **read-only** and show only active accounts.

### Get All Listings
```
GET /listings
```

**Returns**
- Accounts with status `AVAILABLE`
- No credentials
- Public-safe data only

---

## 💰 Orders (Buying Flow)

---

### Buy an Account
```
POST /orders
```

**Body**
```json
{
  "accountId": "accountIdHere"
}
```

**Rules**
- Buyer ≠ Seller
- Account must be `AVAILABLE`

**Result**
- Order → `PAID`
- Escrow → `FUNDS_HELD`
- Account → `IN_ESCROW`
- 📧 Seller notified via email

---

## 🔐 Escrow Flow

---

### Seller Reveals Credentials
```
POST /escrow/:orderId/reveal
```

**Rules**
- Seller only
- Escrow must be `FUNDS_HELD`

**Result**
- Escrow → `CREDENTIALS_REVEALED`
- 24h timer starts

---

### Buyer Confirms Account
```
POST /escrow/:orderId/confirm
```

**Rules**
- Buyer only
- Credentials must be revealed

**Result**
- Escrow → `RELEASED`
- Order → `COMPLETED`
- Account → `SOLD`

---

### Auto-Release (System)

Handled automatically by cron job.

If buyer does nothing after 24h:
- Escrow → `AUTO_RELEASED`
- Order → `COMPLETED`
- Account → `SOLD`

(No API call required)

---

## 📧 Email Notifications

Emails are **non-blocking**. Business logic never fails if email fails.

### Email Events
| Event | Trigger |
|------|--------|
| Buyer paid | OrdersService |
| Seller notified | OrdersService |
| Credentials revealed | EscrowService |
| Buyer confirmed | EscrowService |
| Auto-release | EscrowScheduler |

---

## 🧪 Test Email (Dev Only)

Temporary route used to confirm Resend integration.

```
POST /test-email
```

⚠️ This route will be removed after templates go live.

---

## 🧠 Core Rules Summary

- Profiles gate selling
- Buyers can also be sellers
- Accounts ≠ Listings
- Orders create escrow
- Escrow controls credentials
- Messaging is unlocked only after payment + reveal
- Email never blocks logic

---

🔥 This backend is escrow-safe, frontend-ready, and production-minded.

