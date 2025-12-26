## Day 2 — Database & Core Models

### Goal
Define Ghost’s core domain models without authentication or payments.

### Models
- User (buyers & sellers unified)
- GameAccount (listed accounts)
- Transaction (purchase lifecycle)
- Flag (buyer reports)

### Design Decisions
- String IDs (cuid) for security
- No role-based users
- Price stored on GameAccount
- Transactions snapshot amounts

### Status
Database schema stable and ready for API development.

## Day 3 — Authentication

### Endpoints

POST /auth/register  
POST /auth/login  
POST /auth/refresh  

### Tokens
- Access Token: 15 minutes
- Refresh Token: 7 days
- Refresh tokens are rotated on use
- Revoked tokens cannot be reused

### Security
- Passwords hashed with argon2
- JWT-based authentication
- Refresh tokens stored in DB
