# Ghost Backend ↔ Frontend Integration Guide (MVP)

> **Audience:** Frontend developer joining the Ghost project
>
> **Goal:** Explain how to connect the frontend UI/UX to the existing backend APIs without confusion.

---

## 1. Project Overview

Ghost is a **gaming account marketplace** with built-in escrow. Users can:

* Authenticate via Google (Supabase Auth)
* Create a profile
* List game accounts for sale (sellers)
* Browse and purchase accounts (buyers)
* Complete transactions safely via escrow

The backend is **NestJS + Prisma + PostgreSQL**, using **Supabase JWTs** for auth.

---

## 2. Authentication Flow (IMPORTANT)

### Tech

* **Supabase Auth** (Google OAuth)
* Backend does **NOT** handle passwords or sessions

### Frontend Responsibilities

1. Use Supabase client to sign users in
2. Retrieve `access_token` (JWT)
3. Attach JWT to every backend request

```
Authorization: Bearer <supabase_access_token>
```

### Backend Behavior

* JWT is validated by `SupabaseAuthGuard`
* `req.user` → Supabase user (id, email)
* `req.profile` → Ghost Profile (auto-created if missing)

---

## 3. Profile System

### Profile Status

```
INCOMPLETE → ACTIVE → SUSPENDED
```

### Endpoint

```
GET /profile/me
```

### Response Example

```json
{
  "id": "profile_id",
  "email": "user@email.com",
  "username": null,
  "status": "INCOMPLETE"
}
```

### Frontend Notes

* **Sellers must be ACTIVE** to list accounts
* Buyers can purchase even if INCOMPLETE (for now)
* Frontend should prompt profile completion when status = INCOMPLETE

---

## 4. Accounts (Seller-Owned Assets)

Accounts represent **game accounts being sold**.

### Create Account

```
POST /accounts
```

```json
{
  "title": "Clash of Clans TH14",
  "description": "Maxed base",
  "price": 200000,
  "genre": "Strategy",
  "credentials": {
    "email": "example@gmail.com",
    "password": "secret"
  },
  "screenshots": ["url1", "url2"]
}
```

### Rules

* Only owner can edit/delete
* Once in escrow or sold → locked

---

## 5. Listings (Marketplace View)

Listings expose accounts publicly **without credentials**.

### Fetch Listings

```
GET /listings
```

### Response (simplified)

```json
{
  "id": "listing_id",
  "title": "Clash of Clans TH14",
  "game": "Clash of Clans",
  "price": 200000,
  "seller": {
    "username": "ghostseller"
  }
}
```

### Frontend Notes

* Listings are read-only
* Clicking a listing leads to purchase flow

---

## 6. Orders (Purchase Intent)

Orders represent **a buyer paying for an account**.

### Create Order (Buy)

```
POST /orders
```

```json
{
  "accountId": "account_id"
}
```

### Backend Actions

* Prevent self-purchase
* Lock account
* Create escrow
* Mark order as `PAID` (dummy payment)

### Response

```json
{
  "id": "order_id",
  "status": "PAID"
}
```

Frontend should now redirect to **Order / Escrow page**.

---

## 7. Escrow Flow (CRITICAL)

### Escrow Lifecycle

```
FUNDS_HELD
→ CREDENTIALS_REVEALED
→ RELEASED
```

### Seller: Reveal Credentials

```
POST /escrow/:orderId/reveal
```

* Only seller allowed
* Credentials become visible to buyer
* 24h timer starts

### Buyer: Confirm Account

```
POST /escrow/:orderId/confirm
```

### Final Result

* Order → COMPLETED
* Escrow → RELEASED
* Account → SOLD

---

## 8. Ownership & Permissions (Frontend MUST respect this)

| Action             | Who        |
| ------------------ | ---------- |
| Edit Account       | Owner only |
| Delete Account     | Owner only |
| Buy Account        | Non-owner  |
| Reveal Credentials | Seller     |
| Confirm Account    | Buyer      |

Backend enforces everything, but frontend **must hide invalid actions**.

---

## 9. Errors You Will See

### 401 Unauthorized

* Missing or invalid Supabase token

### 403 Forbidden

* Action not allowed (not owner / not buyer / not seller)

### 404 Not Found

* Invalid resource ID

### 409 Conflict

* Account already sold / in escrow

---

## 10. What’s NOT Implemented Yet

* Real payments
* Email notifications (planned)
* Auto-release timer (Day 3 continuation)
* Disputes
* Messaging

---

## 11. How Frontend Should Be Structured (Suggested)

```
/auth
/profile
/marketplace
/listing/:id
/checkout/:orderId
/orders/:id
```

---

## 12. Final Notes

* Backend is **authoritative**
* Frontend focuses on UX, flow & state
* Never store credentials client-side

If something feels unclear → ask before guessing.

Welcome to Ghost 👻🚀
