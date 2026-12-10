# PortAlad Firestore Security Specification

## 1. Data Invariants
1. `config/contacts` and `config/pricing` can be read (`get`) publicly for the storefront, but NEVER listed or written by non-admin users.
2. `artworks/{artworkId}` is a public gallery showcase containing zero PII; only the verified Admin (`aladrinnkashama9@gmail.com` or `/admins/{uid}`) may create, update, or delete artworks.
3. `users/{userId}` contains sensitive PII (`nom`, `prenom`, `adresseReelle`, `whatsapp`, `telegramUsername`); ONLY the owning verified user (`request.auth.uid == userId`) or Admin may read or write that document, and non-admins cannot `list` users.
4. `orders/{orderId}` always belongs to a verified `ownerUid`; clients can ONLY `get`, `list`, `create`, `update`, or `delete` orders where `ownerUid == request.auth.uid`, and clients cannot change `status`, `ownerUid`, `createdAt`, `deliveryInvoice`, or modify an order once it reaches `En cours de livraison`, `En route pour livraison`, or `Livré`.
5. All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings enforce explicit `.size()` bounds, all timestamps validate `request.time`, and unknown shadow fields are rejected via `keys().hasOnly(...)` / `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated write to `/config/contacts`
2. Authenticated non-admin write to `/config/pricing`
3. Authenticated non-admin `create` or `delete` on `/artworks/art_1`
4. Shadow field injection (`isAdmin: true`) on `/users/{uid}` creation
5. Cross-user `get` read on `/users/{otherUid}`
6. Non-admin `list` query on `/users` collection
7. Unverified email user (`email_verified == false`) attempting admin action even with spoofed email
8. Client creating `/orders/ORD-1` with `ownerUid` set to another user's UID
9. Client creating `/orders/ORD-1` directly with `status: "Livré"` instead of `"En attente"`
10. Client updating `/orders/ORD-1` to escalate `status` to `"Livré"` or attach `deliveryInvoice`
11. Client updating `/orders/ORD-1` after status has moved to `"En cours de livraison"`
12. Overlong ID / 1MB payload poisoning on `/orders/{overlongId}` or forging client `createdAt` timestamp != `request.time`
