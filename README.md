# FoodBridge

FoodBridge is a React + Vite prototype for connecting surplus-food donors with verified receiver organisations such as orphanages, ashramas and NGOs in Karnataka.

## Current prototype features

- Public homepage accessible without signing in.
- Homepage impact cards with photos and live client-side totals for verified organisations with open requests, people requiring food, meals committed to receivers and meals successfully delivered.
- Donor and receiver registration with address fields and mandatory browser GPS capture.
- Donor and receiver portal access only after registration and sign-in in this prototype.
- Receiver registrations enter a pending verification queue.
- Admin demo workspace can approve receiver organisations; only approved organisations appear in the public verified directory and organisation impact counts.
- Verified receivers can submit food requirements with beneficiary count, meal quantity and required-by time.
- Donors can list surplus food and administrators can update donation status through Available, Assigned, Collected, In transit and Delivered.
- Impact numbers are derived from records created in the browser; all counters start at zero for a new browser profile.

## Run locally

Node.js 22 recommended.

```bash
npm install
npm run dev
```

Build and preview:

```bash
npm run build
npm run preview
```

## Important: prototype, not production authentication

This branch is a front-end prototype. It stores demo records in browser localStorage. Passwords are not securely hashed, sessions and role checks are client-side, and the visible “Admin demo” entry is only for demonstrating the workflow. It is **not secure authentication or authorization** and must not be exposed as a real production admin portal.

Before public launch, implement:

1. Backend authentication with password hashing (Argon2id/bcrypt), secure HttpOnly cookies or a vetted identity provider, email/phone verification, password reset and session expiry.
2. Server-side role-based authorization for every donor, receiver and admin API. Never trust client-side role values or hide-only UI restrictions.
3. PostgreSQL persistence for users, organisations, verification evidence, food requests, donations, allocations, delivery events and audit logs.
4. Admin verification workflow with organisation registration documents, authorised contact checks, address checks, reviewer identity, timestamps, approval/rejection reasons and audit history.
5. Atomic donation allocation and status transitions to avoid duplicate fulfilment and inaccurate impact totals.
6. Impact API definitions: people requiring assistance should be calculated from active, verified receiver requests; organisation counts should be distinct verified organisations with active requests; committed meals should count allocated/accepted donations; delivered meals should count only receiver-confirmed deliveries. Exclude cancelled/expired records.
7. Secure photo storage, map integration, opt-in live delivery tracking, OTP confirmation, notifications, privacy policy, data retention, backups, monitoring, HTTPS and food-safety controls.

## Impact statistics

The homepage uses live browser demo data, not public Karnataka statistics. It starts at zero. No sample organisations or beneficiary totals are preloaded. A production deployment should fetch aggregate counts from the backend and should publish counts only when the underlying records are verified and current.

## Image assets

The homepage uses remote Unsplash image URLs as visual placeholders for the food-serving and community support theme. Replace these with approved FoodBridge-owned or properly licensed image assets before production.
