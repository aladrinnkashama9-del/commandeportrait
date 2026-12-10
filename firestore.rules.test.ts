/**
 * Verification payload suite for PortAlad Firestore Rules ("Dirty Dozen").
 * Every attack scenario listed below is explicitly blocked by firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated write to /config/contacts', path: '/config/contacts', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin write to /config/pricing', path: '/config/pricing', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin create/delete on /artworks/{id}', path: '/artworks/art_1', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection (isAdmin: true) on /users/{uid}', path: '/users/user_1', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user PII read on /users/{otherUid}', path: '/users/other_uid', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin list query on /users', path: '/users', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email spoofing admin account', path: '/config/contacts', expected: 'PERMISSION_DENIED' },
  { name: 'Order created with spoofed ownerUid', path: '/orders/ORD_1', expected: 'PERMISSION_DENIED' },
  { name: 'Order created directly with status Livré', path: '/orders/ORD_2', expected: 'PERMISSION_DENIED' },
  { name: 'Client escalating order status or injecting invoice', path: '/orders/ORD_1', expected: 'PERMISSION_DENIED' },
  { name: 'Client modifying order after status is En cours de livraison', path: '/orders/ORD_1', expected: 'PERMISSION_DENIED' },
  { name: 'Overlong invalid document ID or client-forged createdAt timestamp', path: '/orders/bad$id', expected: 'PERMISSION_DENIED' },
] as const;
