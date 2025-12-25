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
