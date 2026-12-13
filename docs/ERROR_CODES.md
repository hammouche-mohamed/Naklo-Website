# Naklo error codes

Every error the app shows ends with its code, for example `(SUB-004)`. Ask the user for the code, find it here.

Regenerate this file with `npm run errors:list`. Codes are never reused.


## ACC

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `ACC-001` | 401 | admin/access | Unauthorized | Not signed in (owner changing the sign-in password). |
| `ACC-001` | 401 | admin/account/password | Unauthorized | Not signed in (owner changing the sign-in password). |
| `ACC-002` | 403 | admin/access | Forbidden | Only the owner can change the sign-in password. |
| `ACC-002` | 403 | admin/account/password | Forbidden | Only the owner can change the sign-in password. |
| `ACC-003` | 429 | admin/account/password | Too many tries. Wait a few minutes. | Too many tries to change the sign-in password: wait 15 minutes. |
| `ACC-004` | 400 | admin/account/password | Password: at least 8 characters. | The new sign-in password is shorter than 8 characters. |
| `ACC-005` | 400 | admin/account/password | The new password must be different from the current one. | The new sign-in password is the same as the current one. |
| `ACC-006` | 403 | admin/account/password | The current password is wrong. | The current password typed is wrong (nothing was changed). |
| `ACC-020` | 401 | admin-panel/account/password | Unauthorized | Changing the platform password: the session ended. Sign in again. |
| `ACC-021` | 429 | admin-panel/account/password | Too many tries. Wait a few minutes. | Changing the platform password: too many tries in 15 minutes. Wait. |
| `ACC-022` | 400 | admin-panel/account/password | Password: at least 8 characters. | The new platform password is shorter than 8 characters. |
| `ACC-023` | 400 | admin-panel/account/password | The new password must be different from the current one. | The new platform password is the same as the current one. |
| `ACC-024` | 403 | admin-panel/account/password | The current password is wrong. | The current platform password typed is wrong. |

## ADD

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `ADD-001` | 401 | admin/addons | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `ADD-002` | 403 | admin/addons | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ADD-007` | 429 | admin/addons | Too many requests. | Too many tries from the same person/IP. Wait a few minutes. |
| `ADD-008` | 400 | admin/addons | Invalid request | The request was incomplete or invalid. Ask what they typed; fix the data. |

## ADR

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `ADR-101` | 401 | admin/subdomain | Unauthorized | Not signed in (choosing the restaurant address). |
| `ADR-102` | 403 | admin/subdomain | Forbidden | Only the owner or manager can change the restaurant address. |
| `ADR-103` | 404 | admin/subdomain | Not found | Restaurant not found while reading or changing its address. |
| `ADR-103` | 404 | admin/subdomain | Not found | Restaurant not found while reading or changing its address. |
| `ADR-104` | 429 | admin/subdomain | Too many requests. | Too many availability checks in a minute. |
| `ADR-105` | 429 | admin/subdomain | Too many tries. Try again later. | Too many address changes in an hour. |
| `ADR-107` | 400 | admin/subdomain | This is already your address. | The chosen name is the restaurant's current address. |
| `ADR-108` | 400 | admin/subdomain | 3 to 30 characters: lowercase letters, digits and hyphens (not at the start or end). | The chosen name has the wrong format (3-30 characters: letters, digits, hyphens inside). |
| `ADR-109` | 400 | admin/subdomain | This name is reserved. | The chosen name is reserved by the platform (www, admin, api...). |
| `ADR-110` | 409 | admin/subdomain | This name is already taken. | The chosen name is taken by another restaurant (or is the old address of one). |
| `ADR-111` | 409 | admin/subdomain | You already have a request waiting for an answer. | The restaurant already has an address change request waiting for an answer. |
| `ADR-112` | 400 | admin/subdomain | Tell us why you want to change your address (a few words). | An address change request needs a reason (a few words). |
| `ADR-113` | 404 | admin/subdomain | No pending request. | Nothing to cancel: there is no pending address change request. |
| `ADR-120` | 401 | admin-panel/restaurants/[id]/address | Unauthorized | Not signed in as super admin (restaurant address check). |
| `ADR-121` | 404 | admin-panel/restaurants/[id]/address | Restaurant not found. | Restaurant not found (address check). |
| `ADR-122` | 400 | admin-panel/restaurants/[id]/address | Type a name. | The address check was sent without a name. |
| `ADR-123` | 401 | admin-panel/restaurants/[id]/address | Unauthorized | Not signed in as super admin (address change). |
| `ADR-124` | 500 | admin-panel/restaurants/[id]/address | Could not release the address. | The address could not be taken back (database problem). Try again. |
| `ADR-125` | 400 | admin-panel/restaurants/[id]/address | 3 to 30 characters: lowercase letters, digits and hyphens (not at the start or end). | The address typed by the platform has a wrong format (3 to 30 characters: lowercase letters, digits, hyphens inside). |
| `ADR-126` | 400 | admin-panel/restaurants/[id]/address | This name is reserved for the platform. | The address typed by the platform is reserved (www, admin, api...). |
| `ADR-127` | 400 | admin-panel/restaurants/[id]/address | This is already its address. | The restaurant already has this address. |
| `ADR-128` | 409 | admin-panel/restaurants/[id]/address | msg | The address belongs to another restaurant: the message names it. Change that restaurant first (for example when someone took a name that was meant for another). |
| `ADR-129` | 404 | admin-panel/restaurants/[id]/address | Restaurant not found. | Restaurant not found (address change or release). |

## ARQ

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `ARQ-001` | 401 | admin-panel/address-requests | Unauthorized | Not signed in as super admin (address requests list). |
| `ARQ-002` | 401 | admin-panel/address-requests | Unauthorized | Not signed in as super admin (address request decision). |
| `ARQ-003` | 404 | admin-panel/address-requests | Request not found. | Address request not found. |
| `ARQ-004` | 409 | admin-panel/address-requests | This request was already handled. | The address request was already handled (approved, rejected or canceled). |
| `ARQ-004` | 409 | admin-panel/address-requests | This request was already handled. | The address request was already handled (approved, rejected or canceled). |
| `ARQ-004` | 409 | admin-panel/address-requests | This request was already handled. | The address request was already handled (approved, rejected or canceled). |
| `ARQ-005` | 409 | admin-panel/address-requests | s === "taken" ? "This name was taken in the meantime. Reject the request and tell the owner." : "This name is no longer valid or is reserved. | The requested name was taken or became invalid since the request was made: reject it and tell the owner. |
| `ARQ-006` | 409 | admin-panel/address-requests | The change could not be applied (the name was just taken). Try again. | The change could not be applied because the name was just taken; the request is back to pending. |
| `ARQ-007` | 400 | admin-panel/address-requests | Invalid action | Invalid action for an address request. |

## AST

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `AST-001` | 401 | admin-panel/assistants | Unauthorized | Listing assistants: only the super admin can. An assistant account tried it. |
| `AST-002` | 401 | admin-panel/assistants | Unauthorized | Creating an assistant: only the super admin can. |
| `AST-003` | 400 | admin-panel/assistants | Enter a name. | Assistant form: the name is empty. |
| `AST-004` | 400 | admin-panel/assistants | Enter a valid e-mail address. | Assistant form: the e-mail is not a valid address. |
| `AST-005` | 400 | admin-panel/assistants | Password: at least 8 characters. | Assistant form: the typed password is shorter than 8 characters. |
| `AST-006` | 409 | admin-panel/assistants | This e-mail already has an account. | Assistant form: this e-mail already has an account (any role). |
| `AST-007` | 401 | admin-panel/assistants | Unauthorized | Changing an assistant: only the super admin can. |
| `AST-008` | 404 | admin-panel/assistants | Not found | The assistant no longer exists (deleted in another tab). |
| `AST-009` | 401 | admin-panel/assistants | Unauthorized | Removing an assistant: only the super admin can. |
| `AST-010` | 404 | admin-panel/assistants | Not found | The assistant to remove no longer exists. |

## AUD

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `AUD-001` | 401 | admin/audit | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `AUD-002` | 403 | admin/audit | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |

## AUT

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `AUT-001` | 429 | auth/forgot-password | Too many requests  -  try again later. | Too many tries from the same person/IP. Wait a few minutes. |
| `AUT-002` | 429 | auth/login | Too many attempts  -  try again in a few minutes. | Too many tries from the same person/IP. Wait a few minutes. |
| `AUT-003` | 400 | auth/login | Email and password are required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-004` | 401 | auth/login | Invalid credentials | Not signed in, or the session ended. Ask them to sign in again. |
| `AUT-004` | 401 | auth/login | Invalid credentials | Not signed in, or the session ended. Ask them to sign in again. |
| `AUT-006` | 403 | auth/login | Your restaurant account has been suspended. Please contact Naklo support. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `AUT-007` | 500 | auth/login | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `AUT-008` | 401 | auth/select-role | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `AUT-009` | 429 | auth/select-role | Too many attempts  -  try again in a few minutes. | Too many tries from the same person/IP. Wait a few minutes. |
| `AUT-010` | 400 | auth/select-role | Invalid role | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-011` | 400 | auth/select-role | Admin password is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-012` | 404 | auth/select-role | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `AUT-013` | 400 | auth/select-role | Choose your account and enter your code | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-013` | 400 | auth/select-role | Choose your account and enter your code | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-014` | 400 | auth/select-role | … code is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-014` | 400 | auth/select-role | Till code is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-015` | 500 | auth/select-role | Failed to select role | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `AUT-016` | 429 | auth/signup | Too many attempts  -  try again later. | Too many tries from the same person/IP. Wait a few minutes. |
| `AUT-017` | 400 | auth/signup | Please fill in your restaurant and your name. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-018` | 400 | auth/signup | Enter a valid e-mail address. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-019` | 400 | auth/signup | Password: at least 8 characters. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `AUT-020` | 409 | auth/signup | This e-mail already has an account. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `AUT-021` | 500 | auth/signup | Something went wrong. Please try again. | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `AUT-022` | 401 | auth/waiters | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `AUT-023` | 429 | auth/login | lockMessage(wait) | The account is waiting after wrong passwords (15 s, 60 s, 3 min ... ). Even the right password is refused until the wait ends. The user sees a live countdown. The wait lives in memory: restarting the server clears it. |
| `AUT-024` | 429 | auth/select-role | lockMessage(lockedMs) | Same wait, for the role / staff-code step (kitchen code, waiter code, admin password). |
| `AUT-026` | 403 | auth/select-role | No till code is set. Ask the owner (Team page). | A cashier tried to sign in but the restaurant has no personal cashier account and no shared till code. The owner sets one on the Team page. |
| `AUT-027` | 400 | auth/signup | A code is 4 to 12 letters or digits. | At sign-up a team code (kitchen, waiter or till) is not 4 to 12 letters or digits. |
| `AUT-028` | 400 | auth/signup | Management password: at least 8 characters. | At sign-up the owner (management) password is shorter than 8 characters. |
| `AUT-029` | 409 | auth/signup | This code is already used by another restaurant. Choose another one. | At sign-up the kitchen or waiter code is already used by another restaurant: choose a different one. |
| `AUT-030` | 400 | auth/forgot-password | Enter a valid e-mail address. | Forgot password: the e-mail typed is not a valid address. |
| `AUT-031` | 429 | auth/reset-password | Too many requests  -  try again later. | Forgot password, step 2: too many tries from this address. Wait 15 minutes. |
| `AUT-032` | 400 | auth/reset-password | The code has 6 digits. | Forgot password, step 2: the code is not 6 digits or the e-mail is invalid. |
| `AUT-033` | 400 | auth/reset-password | Password: at least 8 characters. | Forgot password, step 2: the new password is shorter than 8 characters. |
| `AUT-034` | 400 | auth/reset-password | This code is wrong or has expired. Ask for a new one. | The reset code is wrong, already used, expired (3 minutes) or dead after 5 wrong tries. The person asks for a new code. |
| `AUT-035` | 401 | auth/admin-reset/request | Unauthorized | Management password reset: the person is not signed in to a restaurant account. |
| `AUT-036` | 429 | auth/admin-reset/request | Too many requests  -  try again later. | Management password reset: too many requests for a code (4 per 15 minutes). |
| `AUT-037` | 400 | auth/admin-reset/request | This is not the restaurant e-mail. | Management password reset: the e-mail typed is not the restaurant e-mail. Written in the access log. |
| `AUT-038` | 429 | auth/admin-reset/request | A code was just sent. Wait a minute before asking for another. | A code was just sent (one per minute). Wait before asking for another. |
| `AUT-039` | 502 | auth/admin-reset/request | The e-mail could not be sent. Contact Naklo support. | The reset e-mail could not be sent: SMTP is not set up or the mail server refused. Check Platform > E-mails. |
| `AUT-040` | 401 | auth/admin-reset/confirm | Unauthorized | Management password reset, step 2: not signed in to a restaurant account. |
| `AUT-041` | 429 | auth/admin-reset/confirm | Too many requests  -  try again later. | Management password reset, step 2: too many tries. Wait 15 minutes. |
| `AUT-042` | 400 | auth/admin-reset/confirm | The code has 6 digits. | Management password reset, step 2: the code is not 6 digits. |
| `AUT-043` | 400 | auth/admin-reset/confirm | Password: at least 8 characters. | Management password reset, step 2: the new password is shorter than 8 characters. |
| `AUT-044` | 400 | auth/admin-reset/confirm | This code is wrong or has expired. Ask for a new one. | Management password reset: the code is wrong, used, expired or dead after 5 wrong tries. |
| `AUT-045` | 403 | auth/login | This account is disabled. Contact the administrator. | A disabled assistant account tried to sign in. Re-enable it in Plateforme > Assistants. |

## BIL

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `BIL-001` | 400 | caisse/pay | Choose what is being paid. | Nothing was chosen to pay (no order selected). |
| `BIL-002` | 404 | lib/bills (payment at the till) | An order was not found. | One of the orders is not in this restaurant or no longer exists. |
| `BIL-003` | 409 | lib/bills (payment at the till) | This was already paid. | Already paid: another device recorded this payment a moment ago. Refresh the list. |
| `BIL-004` | 400 | lib/bills (payment at the till) | An order is not ready for payment yet. | An order is not ready yet (the kitchen has not finished it): it cannot be paid. |
| `BIL-005` | 400 | lib/bills (payment at the till) | A bill is for one table (or one takeaway) at a time. | Orders of two different tables were mixed in one payment. |
| `BIL-006` | 400 | lib/bills (payment at the till) | Invalid discount. | Invalid discount (percentage between 1 and 100, or an amount larger than the bill). |
| `BIL-007` | 400 | lib/bills (payment at the till) | A discount needs a reason. | A discount needs a reason (at least 3 characters). |
| `BIL-008` | 400 | lib/bills (payment at the till) | Invalid payment. | A payment line is invalid (unknown method or amount not a whole number). |
| `BIL-009` | 400 | lib/bills (payment at the till) | The payments (…) must add up to the amount due (…). | In a split payment the parts must add up exactly to the amount due. |
| `BIL-010` | 500 | lib/bills (payment at the till) | Could not record the payment. Try again. | The payment could not be recorded (database busy). Try again. |

## BKP

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `BKP-001` | 401 | admin-panel/backups/[kind]/[name] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `BKP-002` | 429 | admin-panel/backups/[kind]/[name] | Too many downloads, try again later. | Too many tries from the same person/IP. Wait a few minutes. |
| `BKP-003` | 404 | admin-panel/backups/[kind]/[name] | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `BKP-004` | 401 | admin-panel/backups | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `BKP-005` | 401 | admin-panel/backups | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `BKP-006` | 429 | admin-panel/backups | Too many backups requested, try again later. | Too many tries from the same person/IP. Wait a few minutes. |
| `BKP-007` | 500 | admin-panel/backups | r.error ?? "Backup failed | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `BKP-008` | 401 | admin-panel/backups | Unauthorized | Not signed in as super admin (backup settings). |
| `BKP-009` | 400 | admin-panel/backups | Check the numbers: every 1-90 days, keep 1-30 backups, warning after 1-180 days (or empty). | A backup setting is out of range: every 1-90 days, keep 1-30 backups, warning after 1-180 days (or empty for automatic), and automatic must be on or off. |

## BRN

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `BRN-001` | 401 | admin/branches | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `BRN-002` | 403 | admin/branches | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `BRN-003` | 404 | admin/branches | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `BRN-004` | 400 | admin/branches | Name required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `BRN-005` | 404 | admin/branches | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `BRN-006` | 401 | admin/branches/switch | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `BRN-007` | 403 | admin/branches/switch | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `BRN-008` | 403 | admin/branches/switch | This branch does not belong to your business. | Signed in but not allowed (wrong role, or the restaurant is locked). |

## CRN

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `CRN-001` | 401 | cron/check-subscriptions | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `CRN-002` | 500 | cron/check-subscriptions | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |

## CSA

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `CSA-001` | 401 | caisse | Unauthorized | Not signed in (till worklist). |
| `CSA-002` | 403 | caisse | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `CSA-003` | 403 | caisse | Payments are handled by management. | Waiters cannot take payments in this restaurant, or this waiter was not allowed to by the owner (Team page). |
| `CSA-004` | 401 | caisse/pay | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `CSA-005` | 403 | caisse/pay | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `CSA-006` | 403 | caisse/pay | You are not allowed to give a discount. | This person may not give discounts (owner setting on the cashier account). |
| `CSA-007` | 429 | caisse/pay | Too many tries. Wait a few minutes. | Too many wrong owner passwords at the till: wait 10 minutes. |
| `CSA-008` | 403 | caisse/pay | A discount above …% needs the owner password. | The discount is above the limit (Settings): the owner password must be typed at the till. |
| `CSA-009` | 403 | caisse/pay | Wrong owner password. | Wrong owner password typed at the till for a large discount (written in the journal). |
| `CSA-010` | 401 | caisse/bills | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `CSA-011` | 403 | caisse/bills | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `CSA-012` | 401 | caisse/bills/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `CSA-013` | 403 | caisse/bills/[id] | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `CSA-014` | 404 | caisse/bills/[id] | Bill not found. | The thing no longer exists (deleted, or wrong restaurant). |

## CSH

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `CSH-001` | 401 | admin/cash | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `CSH-002` | 403 | admin/cash | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `CSH-003` | 409 | admin/cash | The register is already open. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `CSH-004` | 409 | admin/cash | No open register. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `CSH-005` | 400 | admin/cash | Enter the cash you counted. | The request was incomplete or invalid. Ask what they typed; fix the data. |

## CUS

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `CUS-001` | 401 | admin/customers | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `CUS-002` | 403 | admin/customers | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `CUS-003` | 404 | admin/customers | Not found | The thing no longer exists (deleted, or wrong restaurant). |

## DSH

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `DSH-001` | 401 | admin/dashboard/analytics/export | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `DSH-002` | 403 | admin/dashboard/analytics/export | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `DSH-003` | 500 | admin/dashboard/analytics/export | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `DSH-004` | 401 | admin/dashboard/analytics | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `DSH-005` | 500 | admin/dashboard/analytics | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `DSH-006` | 401 | admin/dashboard | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `DSH-007` | 500 | admin/dashboard | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |

## GWY

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `GWY-001` | 429 | proxy.ts (gateway) | Too many requests  -  slow down. | One IP sent too many requests in a minute. Wait; if it is a restaurant behind one router, raise the limit in proxy.ts. |
| `GWY-001` | 429 | proxy.ts (gateway) | Too many requests  -  slow down. | One IP sent too many requests in a minute. Wait; if it is a restaurant behind one router, raise the limit in proxy.ts. |
| `GWY-002` | 403 | proxy.ts (gateway) | Forbidden | A request came from another website (cross-site). Normal for attackers; for a user it means an extension/proxy changed the Origin header. |
| `GWY-003` | 413 | proxy.ts (gateway) | Payload too large | A request body was too large (more than the size allowed for that route). |
| `GWY-004` | 401 | proxy.ts (gateway) | Unauthorized | No session on a protected API: signed out or the cookie expired. |
| `GWY-005` | 401 | proxy.ts (gateway) | Session expired, please sign in again. | The session is no longer valid (password changed, restaurant removed, or token expired). Sign in again. |
| `GWY-006` | 402 | proxy.ts (gateway) | Subscription ended or paused | The restaurant is locked: subscription not paid after the 5-day grace period, or paused. Only the payment page works. Pay (or approve their payment) to unlock. |
| `GWY-007` | 403 | proxy.ts (gateway) | Select a role first | Signed in but no role chosen yet (after an unlock the owner must pick a role and type the admin password again). |
| `GWY-008` | 403 | proxy.ts (gateway) | Forbidden | This role is not allowed on this area (e.g. a waiter on an owner page). |
| `GWY-008` | 403 | proxy.ts (gateway) | Forbidden | This role is not allowed on this area (e.g. a waiter on an owner page). |
| `GWY-009` | 200 | proxy.ts (gateway) | status === 404 ? "Restaurant not found" : "Restaurant unavailable | A restaurant address (pizza.naklo.dz) has no restaurant behind it, or the path is not served on restaurant addresses (staff and platform pages live on the main domain only). |
| `GWY-009` | 404 | proxy.ts (gateway) | Not found | A restaurant address (pizza.naklo.dz) has no restaurant behind it, or the path is not served on restaurant addresses (staff and platform pages live on the main domain only). |
| `GWY-011` | 403 | proxy.ts (gateway) | Access from this address is blocked. | The visitor address is blocked in the platform console (Blocage tab): no page and no API answers it. |

## HOK

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `HOK-001` | 403 | webhooks/chargily | Invalid signature | A request to the Chargily webhook had a wrong or missing signature. Either someone is probing the URL, or CHARGILY_SECRET_KEY in .env is not the key of the account that sends the events (test key vs live key). Real payments are NOT lost: the owner's return page and the daily job settle them anyway. |
| `HOK-002` | 400 | webhooks/chargily | Invalid payload | The webhook body was not valid JSON. |
| `HOK-003` | 500 | webhooks/chargily | Server error | The webhook failed on our side (database or Chargily API unreachable). Chargily will retry. Look for [CHARGILY_WEBHOOK] in the log. |

## ING

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `ING-001` | 401 | admin/ingredients | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `ING-002` | 403 | admin/ingredients | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ING-003` | 403 | admin/ingredients | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ING-004` | 400 | admin/ingredients | Name is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ING-005` | 409 | admin/ingredients | This ingredient already exists. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ING-006` | 403 | admin/ingredients | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ING-007` | 404 | admin/ingredients | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `ING-008` | 400 | admin/ingredients | Name is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ING-009` | 409 | admin/ingredients | This ingredient already exists. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ING-010` | 403 | admin/ingredients | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ING-011` | 404 | admin/ingredients | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `ING-012` | 409 | admin/ingredients | Used in … dish(es). Remove it from them first. | A conflict: it was already done, already used, or the state changed meanwhile. |

## INV

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `INV-001` | 401 | admin/inventory-usage | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `INV-002` | 401 | admin/inventory-usage | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `INV-003` | 403 | admin/inventory-usage | Only management can do this. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `INV-004` | 400 | admin/inventory-usage | Missing ids | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `INV-005` | 404 | admin/inventory-usage | Invalid mapping or not found | The thing no longer exists (deleted, or wrong restaurant). |
| `INV-006` | 401 | admin/inventory-usage | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `INV-007` | 403 | admin/inventory-usage | Only management can do this. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `INV-008` | 404 | admin/inventory-usage | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `INV-009` | 401 | admin/inventory/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `INV-010` | 404 | admin/inventory/[id] | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `INV-011` | 401 | admin/inventory/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `INV-012` | 403 | admin/inventory/[id] | Only management can do this. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `INV-013` | 404 | admin/inventory/[id] | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `INV-014` | 401 | admin/inventory | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `INV-015` | 401 | admin/inventory | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `INV-016` | 403 | admin/inventory | Only management can do this. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `INV-017` | 400 | admin/inventory | Name required | The request was incomplete or invalid. Ask what they typed; fix the data. |

## KIT

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `KIT-001` | 401 | admin-panel/kits | Unauthorized | Not signed in as super admin (kit to-dos list). |
| `KIT-001` | 400 | kitchen/notifications | Invalid request | Not signed in as super admin (kit to-dos list). |
| `KIT-002` | 401 | admin-panel/kits | Unauthorized | Not signed in as super admin (kit to-do update). |
| `KIT-002` | 400 | kitchen/notifications | Restaurant ID required | Not signed in as super admin (kit to-do update). |
| `KIT-003` | 404 | admin-panel/kits | Task not found. | Kit to-do not found. |
| `KIT-003` | 404 | kitchen/notifications | Table not found | Kit to-do not found. |
| `KIT-004` | 400 | admin-panel/kits | Invalid action | Invalid action for a kit to-do. |
| `KIT-004` | 500 | kitchen/notifications | Server error | Invalid action for a kit to-do. |
| `KIT-005` | 401 | kitchen/orders/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `KIT-006` | 400 | kitchen/orders/[id] | Invalid status | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `KIT-007` | 404 | kitchen/orders/[id] | Order not found | The thing no longer exists (deleted, or wrong restaurant). |
| `KIT-008` | 400 | kitchen/orders/[id] | This order is not being prepared. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `KIT-009` | 403 | kitchen/orders/[id] | Only management can change a paid or prepared order. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `KIT-010` | 400 | kitchen/orders/[id] | Cannot change order from "…" to "…" | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `KIT-011` | 500 | kitchen/orders/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `KIT-012` | 401 | kitchen/orders | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `KIT-013` | 500 | kitchen/orders | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `KIT-014` | 401 | kitchen/prep-list | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `KIT-015` | 500 | kitchen/prep-list | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `KIT-016` | 401 | kitchen/stations | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |

## LOG

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `LOG-001` | 401 | admin-panel/logs | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |

## MEP

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `MEP-001` | 401 | admin-panel/me | Unauthorized | The console asked who is signed in, but the session ended or the assistant was disabled. Sign in again. |

## MNU

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `MNU-001` | 401 | admin/menu/categories | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `MNU-002` | 403 | admin/menu/categories | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-003` | 400 | admin/menu/categories | Name is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `MNU-004` | 500 | admin/menu/categories | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `MNU-005` | 404 | admin/menu/categories | Category not found | The thing no longer exists (deleted, or wrong restaurant). |
| `MNU-006` | 500 | admin/menu/categories | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `MNU-007` | 404 | admin/menu/categories | Category not found | The thing no longer exists (deleted, or wrong restaurant). |
| `MNU-008` | 500 | admin/menu/categories | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `MNU-009` | 401 | admin/menu/import | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `MNU-010` | 403 | admin/menu/import | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-011` | 400 | admin/menu/import | Nothing to import. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `MNU-012` | 401 | admin/menu/items/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `MNU-013` | 404 | admin/menu/items/[id] | Item not found | The thing no longer exists (deleted, or wrong restaurant). |
| `MNU-014` | 403 | admin/menu/items/[id] | Invalid category | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-015` | 403 | admin/menu/items/[id] | Invalid station | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-016` | 500 | admin/menu/items/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `MNU-017` | 401 | admin/menu/items/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `MNU-018` | 403 | admin/menu/items/[id] | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-019` | 404 | admin/menu/items/[id] | Item not found | The thing no longer exists (deleted, or wrong restaurant). |
| `MNU-020` | 500 | admin/menu/items/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `MNU-021` | 401 | admin/menu/items | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `MNU-022` | 403 | admin/menu/items | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-023` | 400 | admin/menu/items | Name and category are required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `MNU-024` | 403 | admin/menu/items | Invalid category | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-025` | 403 | admin/menu/items | Invalid station | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `MNU-026` | 500 | admin/menu/items | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `MNU-027` | 401 | admin/menu | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `MNU-028` | 500 | admin/menu | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |

## MNY

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `MNY-001` | 401 | admin-panel/money | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |

## NTF

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `NTF-001` | 401 | admin/notifications | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `NTF-002` | 500 | admin/notifications | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `NTF-003` | 401 | admin/notifications | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `NTF-004` | 400 | admin/notifications | Only the floor and the kitchen take tasks. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `NTF-005` | 404 | admin/notifications | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `NTF-006` | 409 | admin/notifications | A colleague already took this. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `NTF-007` | 400 | admin/notifications | Invalid request | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `NTF-008` | 500 | admin/notifications | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `NTF-009` | 401 | admin/notifications | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `NTF-010` | 401 | admin/notifications | Invalid session restaurant | Not signed in, or the session ended. Ask them to sign in again. |
| `NTF-011` | 400 | admin/notifications | Invalid announcement payload | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `NTF-012` | 500 | admin/notifications | Failed to create announcement. Restaurant not found or invalid notification configuration. | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `NTF-013` | 401 | admin/notifications | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `NTF-014` | 500 | admin/notifications | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `NTF-015` | 500 | admin/notifications | message | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `NTF-016` | 409 | admin/notifications | You did not take this one. | Someone tried to give back a task that this device did not take (only the device that took it can give it back). |

## ONB

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `ONB-001` | 401 | admin/onboarding | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `ONB-002` | 403 | admin/onboarding | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |

## ORD

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `ORD-001` | 429 | orders/[id]/review | Too many attempts  -  try again later. | Too many tries from the same person/IP. Wait a few minutes. |
| `ORD-002` | 400 | orders/[id]/review | Rating must be 1 to 5 | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-003` | 404 | orders/[id]/review | Order not found | The thing no longer exists (deleted, or wrong restaurant). |
| `ORD-004` | 409 | orders/[id]/review | You can rate once your order has been served. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ORD-005` | 409 | orders/[id]/review | Already rated | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ORD-006` | 500 | orders/[id]/review | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `ORD-007` | 429 | orders/[id] | Too many requests | Too many tries from the same person/IP. Wait a few minutes. |
| `ORD-008` | 404 | orders/[id] | Order not found | The thing no longer exists (deleted, or wrong restaurant). |
| `ORD-009` | 500 | orders/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `ORD-010` | 429 | orders/[id] | Too many requests | Too many tries from the same person/IP. Wait a few minutes. |
| `ORD-011` | 404 | orders/[id] | Order not found | The thing no longer exists (deleted, or wrong restaurant). |
| `ORD-012` | 400 | orders/[id] | Order can only be cancelled before kitchen starts preparing | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-013` | 401 | orders/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `ORD-013` | 401 | orders/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `ORD-014` | 403 | caisse/pay | Payments are handled by management. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ORD-014` | 403 | orders/[id] | Payments are handled by management. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ORD-015` | 400 | orders/[id] | Order already paid | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-016` | 400 | orders/[id] | Order is not ready for payment yet | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-017` | 200 | orders/[id] | res.error |  |
| `ORD-018` | 400 | orders/[id] | Invalid action | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-019` | 500 | orders/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `ORD-020` | 401 | orders | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `ORD-021` | 403 | orders | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ORD-022` | 500 | orders | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `ORD-023` | 429 | orders | Too many orders  -  please wait a moment. | Too many tries from the same person/IP. Wait a few minutes. |
| `ORD-024` | 400 | orders | Invalid order data | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-025` | 429 | orders | Too many orders right now  -  please ask the staff. | Too many tries from the same person/IP. Wait a few minutes. |
| `ORD-026` | 400 | orders | Table required for dine-in orders | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-027` | 404 | orders | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `ORD-028` | 403 | orders | Online ordering is unavailable for this restaurant right now. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ORD-029` | 403 | orders | The restaurant is currently closed. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `ORD-030` | 404 | orders | Table not found | The thing no longer exists (deleted, or wrong restaurant). |
| `ORD-031` | 429 | orders | Too many attempts | Too many tries from the same person/IP. Wait a few minutes. |
| `ORD-032` | 400 | orders | This promo code is not valid. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-033` | 409 | orders | A dish in your order no longer exists  -  please refresh the menu. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ORD-034` | 409 | orders | … is sold out. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ORD-035` | 409 | orders | … is no longer available  -  please refresh the menu. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ORD-036` | 409 | orders | … is unavailable: … is sold out. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `ORD-037` | 400 | orders | Unknown size for …. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-038` | 400 | orders | … can't be removed from …. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `ORD-039` | 500 | orders | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `ORD-040` | 409 | orders | This table is switched off for now. Please ask the staff. | The table is switched off: the restaurant's plan allows fewer tables than it has, and this one is among the newest. It works again after an upgrade. |
| `ORD-041` | 400 | orders | Unknown status. | The order history was asked for with a status that does not exist (new, preparing, ready, completed, cancelled). |
| `ORD-042` | 400 | orders | Dates must look like 2026-11-23. | The order history was asked for with a date that is not written YYYY-MM-DD. |

## PAY

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `PAY-001` | 401 | admin-panel/invoices/[id] | Unauthorized | Not signed in as super admin while approving/rejecting an invoice. |
| `PAY-002` | 404 | admin-panel/invoices/[id] | Invoice not found | The invoice does not exist (deleted restaurant?). |
| `PAY-003` | 409 | admin-panel/invoices/[id] | This request was already handled. | Approve/reject on a request that was already approved/rejected (second admin or double click). Nothing changed; refresh the list. |
| `PAY-004` | 409 | admin-panel/invoices/[id] | This request was already handled. | Reject on a request already handled. Nothing changed. |
| `PAY-005` | 400 | admin-panel/invoices/[id] | Invalid action | Bad action sent (not approve/reject). A bug in the panel if you see it. |
| `PAY-006` | 409 | admin-panel/invoices/[id] | This request was already handled. | Two approvals at the same moment: only the first counted. The subscription was extended once. Safe. |
| `PAY-007` | 500 | admin-panel/invoices/[id] | Server error | Approving failed in the database. NOTHING was saved (all-or-nothing); the request is still pending. Look for [APPROVE_INVOICE] in the log, then approve again, or set plan/days by hand. |
| `PAY-008` | 404 | admin-panel/invoices/[id] | Invoice not found | The invoice disappeared while approving it. |

## PCK

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `PCK-001` | 401 | admin/packs | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PCK-002` | 403 | admin/packs | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `PCK-003` | 404 | admin/packs | Pack not found | The thing no longer exists (deleted, or wrong restaurant). |
| `PCK-004` | 404 | admin/packs | Pack not found | The thing no longer exists (deleted, or wrong restaurant). |
| `PCK-005` | 400 | admin/packs | c.error | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `PCK-006` | 400 | admin/packs | c.error | The request was incomplete or invalid. Ask what they typed; fix the data. |

## PHB

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `PHB-001` | 401 | admin/photo-background | Unauthorized | Dish photo background: the owner's session ended. Sign in again. |
| `PHB-002` | 403 | admin/photo-background | Forbidden | Dish photo background: only the owner area can use it. |
| `PHB-003` | 429 | admin/photo-background | Too many photos in a row. Wait a few minutes. | Dish photo background: more than 40 photos in 10 minutes for this restaurant. Wait a few minutes. |
| `PHB-004` | 400 | admin/photo-background | Unexpected data. | Dish photo background: the app sent data of the wrong size (an old page still open). Reload the page. |
| `PHB-005` | 400 | admin/photo-background | Unexpected data. | Dish photo background: the data received was cut short. Check the connection and try again. |
| `PHB-006` | 422 | admin/photo-background | No dish found in this photo. | Dish photo background: no dish was recognised. Use a photo where the plate is clearly visible. |
| `PHB-007` | 503 | admin/photo-background | Other photos are being processed. Try again in a moment. | Dish photo background: several photos are already waiting. Try again in a moment. |
| `PHB-008` | 500 | admin/photo-background | The photo could not be processed. | Dish photo background failed on the server. Look for [PHOTO_BACKGROUND] in the log; check that models/u2netp.onnx and onnxruntime-web are deployed and that the server has enough memory. |

## PLN

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `PLN-001` | 500 | plans | Failed to fetch plans | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `PLN-002` | 401 | plans | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLN-003` | 400 | plans | Plan name is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `PLN-004` | 500 | plans | Failed to create plan | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `PLN-005` | 401 | plans | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLN-006` | 400 | plans | Plan ID is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `PLN-007` | 500 | plans | Failed to update plan | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `PLN-008` | 401 | plans | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLN-009` | 400 | plans | Plan ID is required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `PLN-010` | 409 | plans | … restaurant(s) are on this plan  -  move them first. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `PLN-011` | 500 | plans | Failed to delete plan | Server or database problem. Look for this code in the server log (and /admin-panel errors). |

## PLT

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `PLT-001` | 401 | admin-panel/dashboard | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-002` | 500 | admin-panel/dashboard | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `PLT-003` | 401 | admin-panel/errors | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-004` | 401 | admin-panel/errors | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-005` | 404 | admin-panel/errors | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `PLT-006` | 401 | admin-panel/errors | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-007` | 401 | admin-panel/overview | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-008` | 500 | admin-panel/overview | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `PLT-009` | 401 | admin-panel/platform | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-010` | 401 | admin-panel/platform | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-011` | 401 | admin-panel/platform | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PLT-012` | 400 | admin-panel/platform | Enter a valid e-mail address | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `PLT-013` | 400 | admin-panel/platform | Invalid action | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `PLT-014` | 502 | admin-panel/platform | res.error \|\| "Send failed |  |

## PRM

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `PRM-001` | 401 | admin/promotions | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `PRM-002` | 403 | admin/promotions | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `PRM-003` | 404 | admin/promotions | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `PRM-004` | 404 | admin/promotions | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `PRM-005` | 400 | admin/promotions | c.error | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `PRM-006` | 400 | admin/promotions | c.error | The request was incomplete or invalid. Ask what they typed; fix the data. |

## QRC

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `QRC-001` | 401 | admin/tables/qr-request | Unauthorized | Not signed in (QR code change request). |
| `QRC-002` | 403 | admin/tables/qr-request | Forbidden | Only the owner or manager can request a QR code change. |
| `QRC-003` | 429 | admin/tables/qr-request | Too many requests. Try again later. | Too many QR change requests in an hour. |
| `QRC-004` | 400 | admin/tables/qr-request | Tell us why (a few words). | A QR change request needs a reason (a few words). |

## QRI

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `QRI-001` | 401 | admin-panel/qr | Unauthorized | Not signed in as super admin (QR codes tab). |
| `QRI-002` | 400 | admin-panel/qr | Choose a restaurant. | No restaurant chosen in the QR codes tab. |
| `QRI-003` | 404 | admin-panel/qr | Restaurant not found. | Restaurant not found in the QR codes tab. |
| `QRI-004` | 401 | admin-panel/qr | Unauthorized | Not signed in as super admin (replacing a QR code). |
| `QRI-005` | 404 | admin-panel/qr | Table not found. | Table not found when replacing its QR code. |
| `QRI-006` | 400 | admin-panel/qr | 6 to 60 characters: lowercase letters, digits and hyphens (not at the start or end, no double hyphen). | The typed QR code has the wrong format (6-60 characters: lowercase letters, digits, hyphens inside, no double hyphen). |
| `QRI-007` | 400 | admin-panel/qr | This code is reserved. | The typed QR code is reserved (takeaway). |
| `QRI-008` | 400 | admin-panel/qr | This table already uses this code. | The table already uses this QR code. |
| `QRI-009` | 409 | admin-panel/qr | This code is already used by another table. | The typed QR code is already used by another table (or equals a table id). |
| `QRI-009` | 409 | admin-panel/qr | This code is already used by another table. | The typed QR code is already used by another table (or equals a table id). |
| `QRI-010` | 409 | admin-panel/qr | This code was used before (a deleted or replaced table). A stand or card may still carry it, so it can never be reused. Choose another code. | The typed QR code was replaced earlier (something went wrong with it), so a stand or card may still carry it: it can never be reused. |
| `QRI-011` | 409 | admin-panel/qr | This code belongs to a deleted table and is waiting for the restaurant's next new table. Choose another code. | The typed code belongs to a deleted table and is waiting for the restaurant's next new table. |
| `QRI-012` | 400 | admin-panel/qr | Too simple (someone could order for this table from home). Use at least 10 characters with 2 digits, 3 letters and 6 different characters; no character 4 times in a row and no run like 12345 or abcde. | The typed QR code is too simple (under 10 characters, too few digits/letters/different characters, a character 4 times in a row, or a run like 12345): someone could order for that table from home. |

## REV

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `REV-001` | 401 | admin/reviews | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `REV-002` | 403 | admin/reviews | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `REV-003` | 404 | admin/reviews | Not found | The thing no longer exists (deleted, or wrong restaurant). |

## RMG

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `RMG-001` | 401 | admin-panel/restaurants/[id]/access | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-002` | 404 | admin-panel/restaurants/[id]/access | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-003` | 401 | admin-panel/restaurants/[id]/access | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-004` | 404 | admin-panel/restaurants/[id]/access | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-005` | 404 | admin-panel/restaurants/[id]/access | Waiter not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-006` | 400 | admin-panel/restaurants/[id]/access | Invalid e-mail address | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-007` | 404 | admin-panel/restaurants/[id]/access | This restaurant has no owner account. | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-008` | 409 | admin-panel/restaurants/[id]/access | This e-mail already has an account. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `RMG-009` | 400 | admin-panel/restaurants/[id]/access | Invalid action | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-010` | 500 | admin-panel/restaurants/[id]/access | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `RMG-011` | 401 | admin-panel/restaurants/[id]/limits | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-012` | 404 | admin-panel/restaurants/[id]/limits | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-013` | 401 | admin-panel/restaurants/[id]/limits | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-014` | 404 | admin-panel/restaurants/[id]/limits | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-015` | 400 | admin-panel/restaurants/[id]/limits | This restaurant has no plan. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-016` | 400 | admin-panel/restaurants/[id]/limits | This plan is already unlimited. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-017` | 401 | admin-panel/restaurants/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-018` | 404 | admin-panel/restaurants/[id] | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-019` | 404 | admin-panel/restaurants/[id] | Plan not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-020` | 400 | admin-panel/restaurants/[id] | Invalid billing e-mail | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-021` | 500 | admin-panel/restaurants/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `RMG-022` | 401 | admin-panel/restaurants/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-023` | 404 | admin-panel/restaurants/[id] | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RMG-024` | 400 | admin-panel/restaurants/[id] | Confirmation does not match. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-025` | 500 | admin-panel/restaurants/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `RMG-026` | 401 | admin-panel/restaurants | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-027` | 401 | admin-panel/restaurants | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RMG-028` | 400 | admin-panel/restaurants | Name, owner name and a valid email are required. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-029` | 400 | admin-panel/restaurants | This email already has an account. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-030` | 400 | admin-panel/restaurants | Create a plan first. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RMG-031` | 500 | admin-panel/restaurants | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `RMG-032` | 403 | admin-panel/restaurants/[id] | Your account is not allowed to do this. | An assistant tried to change something its rights do not cover (plan, extension, reset or edit). Tick the right in Plateforme > Assistants, or do it yourself. |

## RST

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `RST-001` | 429 | restaurants/[slug]/menu | Too many requests | Too many tries from the same person/IP. Wait a few minutes. |
| `RST-002` | 404 | restaurants/[slug]/menu | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RST-003` | 403 | restaurants/[slug]/menu | unavailable | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `RST-004` | 500 | restaurants/[slug]/menu | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `RST-005` | 429 | restaurants/[slug]/promo | Too many attempts | Too many tries from the same person/IP. Wait a few minutes. |
| `RST-006` | 429 | restaurants/[slug]/promo | Too many attempts | Too many tries from the same person/IP. Wait a few minutes. |

## RSV

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `RSV-001` | 401 | admin/reservations | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RSV-002` | 401 | admin/reservations | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RSV-003` | 400 | admin/reservations | Name and date/time are required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `RSV-004` | 404 | admin/reservations | Table not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RSV-005` | 401 | admin/reservations | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RSV-006` | 404 | admin/reservations | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RSV-007` | 404 | admin/reservations | Table not found | The thing no longer exists (deleted, or wrong restaurant). |
| `RSV-008` | 401 | admin/reservations | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `RSV-009` | 404 | admin/reservations | Not found | The thing no longer exists (deleted, or wrong restaurant). |

## SEC

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `SEC-001` | 401 | admin-panel/security | Unauthorized | Not signed in as super admin (reading the security page). |
| `SEC-002` | 401 | admin-panel/security | Unauthorized | Not signed in as super admin (security action). |
| `SEC-003` | 400 | admin-panel/security | Enter a valid IP address (41.200.1.5) or range (41.200.0.0/16). | No address given to block (or the address is empty / 'local'). |
| `SEC-004` | 409 | admin-panel/security | That is YOUR current address: blocking it would lock you out. | You tried to block YOUR OWN current address, which would lock you out. |
| `SEC-005` | 400 | admin-panel/security | Enter a valid e-mail address. | The security alert e-mail address is not valid. |
| `SEC-007` | 400 | admin-panel/security | Invalid action | Unknown action sent to the security API (a bug if you see it). |
| `SEC-008` | 500 | admin-panel/security | Server error | Server error in the security API (database). Look for [SECURITY_API] in the log. |

## SES

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `SES-001` | 401 | admin/sessions | Unauthorized | Not signed in (device list). |
| `SES-002` | 403 | admin/sessions | Forbidden | Only the owner can see the connected devices. |
| `SES-003` | 401 | admin/sessions | Unauthorized | Not signed in (sign-out of a device). |
| `SES-004` | 403 | admin/sessions | Forbidden | Only the owner can sign devices out. |
| `SES-005` | 404 | admin/sessions | Not found | That device is not in this restaurant (or was already signed out). |

## SET

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `SET-001` | 401 | admin/settings | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `SET-002` | 404 | admin/settings | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `SET-003` | 500 | admin/settings | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `SET-004` | 401 | admin/settings | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `SET-005` | 403 | admin/settings | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `SET-006` | 400 | admin/settings | A code is 4 to 12 letters or digits. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `SET-007` | 400 | admin/settings | A code is 4 to 12 letters or digits. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `SET-008` | 400 | admin/settings | Password must be at least 8 characters. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `SET-009` | 409 | admin/settings | This code is already used. Choose another one. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `SET-010` | 400 | admin/settings | This access code is already used by another restaurant  -  choose another one. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `SET-011` | 500 | admin/settings | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `SET-012` | 400 | admin/settings | A code is 4 to 12 letters or digits. | A station code (kitchen, waiter or till) is not 4 to 12 letters or digits. |

## STF

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `STF-001` | 403 | admin/waiters | Your plan allows … waiter / cashier account(s). Upgrade your plan to add more. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `STF-002` | 401 | admin/waiters | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `STF-003` | 403 | admin/waiters | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `STF-004` | 400 | admin/waiters | Name required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STF-005` | 400 | admin/waiters | Code must be 4 to 12 characters | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STF-006` | 400 | admin/waiters | This code is already used by another waiter | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STF-007` | 404 | admin/waiters | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `STF-008` | 400 | admin/waiters | Code must be 4 to 12 characters | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STF-009` | 400 | admin/waiters | This code is already used by another waiter | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STF-010` | 404 | admin/waiters | Not found | The thing no longer exists (deleted, or wrong restaurant). |

## STN

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `STN-001` | 401 | admin/stations | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `STN-002` | 403 | admin/stations | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `STN-003` | 400 | admin/stations | Name required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STN-004` | 400 | admin/stations | A station with this name already exists | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STN-005` | 400 | admin/stations | Name required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `STN-006` | 404 | admin/stations | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `STN-007` | 404 | admin/stations | Not found | The thing no longer exists (deleted, or wrong restaurant). |

## SUB

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `SUB-001` | 401 | admin/subscription | Unauthorized | Owner's session ended while opening Subscription. Sign in again. |
| `SUB-002` | 404 | admin/subscription | Restaurant not found | The restaurant of this session was deleted. Check it in the platform panel. |
| `SUB-003` | 500 | admin/subscription | Server error | Loading the subscription page failed (database). Look for [GET_SUBSCRIPTION] in the server log; check /api/health. |
| `SUB-004` | 401 | admin/subscription | Unauthorized | Owner's session ended while sending a payment request. Sign in again. |
| `SUB-005` | 403 | admin/subscription | Forbidden | A manager/waiter tried to pay or pause. Only the owner can. |
| `SUB-006` | 404 | admin/subscription | Not found | Pause/resume: the restaurant record is missing. |
| `SUB-007` | 400 | admin/subscription | Not paused. | Resume was pressed but the subscription is not paused (already resumed in another tab). |
| `SUB-008` | 404 | admin/subscription | Plan not found | The plan the owner chose was deleted or renamed meanwhile. Ask them to reload. |
| `SUB-009` | 409 | admin/subscription | You use … waiter account(s); … allows …. Choose a bigger plan or remove some first. | The chosen plan is smaller than what the restaurant uses (tables / waiters). They must remove some, or pick a bigger plan. You can also raise their limits in the platform panel. |
| `SUB-010` | 409 | admin/subscription | Your subscription is active for … more day(s). You can renew in the last … days, or upgrade to a bigger plan now. | The owner tried to pay too early (outside the renewal window) or to take a smaller plan. Normal; they can renew in the last 7 days or upgrade now. To help them anyway, change the plan/days by hand in the platform panel. |
| `SUB-011` | 409 | admin/subscription | A payment was already confirmed today. A second payment on the same day is not possible; an upgrade to a bigger plan is. | A second payment on the same day (not an upgrade). Check Invoices: the first one is probably fine. |
| `SUB-013` | 500 | admin/subscription | Server error | Sending the payment request failed (database). Look for [POST_SUBSCRIPTION] in the server log. The client can retry; nothing was activated. |
| `SUB-014` | 400 | admin/subscription | r.isTrial ? "A free trial can't be paused." : "Only an active | Pause pressed during the free trial. Not allowed. |
| `SUB-016` | 503 | admin/subscription | Online payment is not available yet. Please contact us. | CHARGILY_SECRET_KEY is missing in .env, so the Pay button cannot open Chargily. Add the key and restart the server. |
| `SUB-017` | 502 | admin/subscription | The payment page could not be opened. Nothing was charged. Please try again in a moment. | Chargily did not answer or refused to create the payment page (wrong key, Chargily down, amount refused). Nothing was charged and the invoice is marked failed. Look for [CHARGILY_CREATE] in the server log. |
| `SUB-101` | 401 | admin/subscription/checkout | Unauthorized | Not signed in while checking a payment after coming back from Chargily. |
| `SUB-102` | 404 | admin/subscription/checkout | Not found | That payment does not belong to this restaurant (or does not exist). |

## SUP

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `SUP-001` | 401 | admin-panel/support | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `SUP-002` | 404 | admin-panel/support | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `SUP-003` | 401 | admin-panel/support | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `SUP-004` | 400 | admin-panel/support | Write your reply first. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `SUP-005` | 401 | admin-panel/support | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `SUP-006` | 404 | admin-panel/support | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `SUP-007` | 401 | admin/support | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `SUP-008` | 403 | admin/support | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `SUP-009` | 404 | admin/support | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `SUP-010` | 400 | admin/support | Write your message first. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `SUP-011` | 404 | admin/support | Not found | The thing no longer exists (deleted, or wrong restaurant). |
| `SUP-012` | 400 | admin/support | Give your message a subject. | The request was incomplete or invalid. Ask what they typed; fix the data. |

## TBL

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `TBL-001` | 401 | admin/tables/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `TBL-002` | 400 | admin/tables/[id] | Invalid status | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `TBL-003` | 403 | admin/tables/[id] | Only management can do this. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `TBL-004` | 400 | admin/tables/[id] | Invalid seats | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `TBL-005` | 400 | admin/tables/[id] | Invalid table number | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `TBL-006` | 404 | admin/tables/[id] | Table not found | The thing no longer exists (deleted, or wrong restaurant). |
| `TBL-007` | 500 | admin/tables/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `TBL-008` | 401 | admin/tables/[id] | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `TBL-009` | 403 | admin/tables/[id] | Only management can do this. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `TBL-010` | 404 | admin/tables/[id] | Table not found | The thing no longer exists (deleted, or wrong restaurant). |
| `TBL-011` | 409 | admin/tables/[id] | This table still has open orders. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `TBL-012` | 500 | admin/tables/[id] | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `TBL-013` | 401 | admin/tables | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `TBL-014` | 404 | admin/tables | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `TBL-015` | 500 | admin/tables | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `TBL-016` | 401 | admin/tables | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `TBL-017` | 403 | admin/tables | Only management can do this. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `TBL-018` | 400 | admin/tables | Table number required | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `TBL-019` | 404 | admin/tables | Restaurant not found | The thing no longer exists (deleted, or wrong restaurant). |
| `TBL-020` | 403 | admin/tables | You have reached your plan limit of … tables. Upgrade your plan to add more. | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `TBL-021` | 500 | admin/tables | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `TBL-022` | 401 | admin/tables/transfer | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `TBL-023` | 400 | admin/tables/transfer | Choose two different tables | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `TBL-024` | 404 | admin/tables/transfer | Table not found | The thing no longer exists (deleted, or wrong restaurant). |
| `TBL-025` | 409 | admin/tables/transfer | That table is being cleaned. | A conflict: it was already done, already used, or the state changed meanwhile. |
| `TBL-026` | 400 | admin/tables/transfer | Nothing to move: this table has no open order. | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `TBL-027` | 500 | admin/tables/transfer | Server error | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `TBL-028` | 401 | admin/tables/[id]/activate | Unauthorized | Not signed in (switching a table on). |
| `TBL-029` | 403 | admin/tables/[id]/activate | Only management can do this. | Only management can switch a table on. |
| `TBL-030` | 404 | admin/tables/[id]/activate | Table not found | Table not found (switching it on). |
| `TBL-031` | 409 | admin/tables/[id]/activate | This table is not waiting to be switched on. | The table is not waiting in grey: nothing to switch on. |
| `TBL-031` | 409 | admin/tables/[id]/activate | This table is not waiting to be switched on. | The table is not waiting in grey: nothing to switch on. |
| `TBL-032` | 403 | admin/tables/[id]/activate | Your plan allows … active tables and you already use them. Upgrade your plan to switch this one on. | The plan has no room: the number of ON tables already equals what the plan allows. Upgrade to switch this table on. |

## TRF

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `TRF-001` | 401 | admin-panel/traffic | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |

## UPL

| Code | HTTP | Where | What the user sees | What it means / what to do |
|---|---|---|---|---|
| `UPL-001` | 401 | admin/upload | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `UPL-001` | 401 | admin/upload | Unauthorized | Not signed in, or the session ended. Ask them to sign in again. |
| `UPL-002` | 403 | admin/upload | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `UPL-002` | 403 | admin/upload | Forbidden | Signed in but not allowed (wrong role, or the restaurant is locked). |
| `UPL-003` | 400 | admin/upload | No file | The request was incomplete or invalid. Ask what they typed; fix the data. |
| `UPL-004` | 415 | admin/upload | Use a JPG, PNG or WebP image. |  |
| `UPL-005` | 413 | admin/upload | Image too large (900 KB max: photos are shrunk before sending). | File or request too large. |
| `UPL-006` | 415 | admin/upload | Invalid image file. |  |
| `UPL-007` | 500 | admin/upload | Upload failed | Server or database problem. Look for this code in the server log (and /admin-panel errors). |
| `UPL-008` | 413 | admin/upload | Your photo storage is full. Delete photos you no longer use, or contact us. | The restaurant has used all its photo storage (MEDIA_QUOTA_MB, default 100 MB). The owner deletes photos they no longer use; unused photos are also removed by the daily job. |
