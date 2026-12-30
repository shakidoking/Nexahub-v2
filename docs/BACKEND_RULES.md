# Nexa Hub Backend Rules (Canonical Contract)

Keep backend build simple by enforcing these 13 rules directly in schema and API transitions.

## 1. Pricing & Fees (No Double-Charging)
- Separate **Location Unlock** (exact GPS pin & address) from **Booked Viewing** (in-person visit).
- Show the **combined total upfront** before payment, including `% of rent` warning on low-rent rooms.
- **Credit rule:** if a renter paid `unlockFee` on a listing, credit it toward that listing's `viewingFee` so they are never charged twice for one outcome.

## 2. Freshness & Availability (Not a Reservation)
- Track `confirmedAt` and `confirmationExpiresAt` (short window, e.g., 24h) on every listing.
- Always label availability as **last confirmed time — not a reservation**.
- Require a fresh in-person or caretaker confirmation before enabling paid viewings.

## 3. Reply Window & Chat SLA
- Set `replyDeadlineAt` on every viewing request.
- If unanswered when the window expires, auto-mark `unconfirmed` and refund the commitment hold.
- Keep fee totals, pin status, appointment time, and payment state inside the chat thread.

## 4. Disputes, Refunds & Scout Protection (Staged Review)
- Use `ListingReport` with `status: open | under_review | refunded | dismissed | appealed`.
- **Eligible refund criteria:** renter arrived at the confirmed time and room was unavailable or materially different from the listing.
- **Never auto-deduct from a Scout's next payout.** Both sides can submit evidence and appeal.
- Staged response: **investigate -> refund eligible renter -> warn/restrict only on repeated, evidenced pattern**.

## 5. Structured Ratings (Anti-Manipulation)
- Only allow `ViewingReview` after a confirmed viewing interaction (`booking.status === 'released'`).
- Score three specific facts: `availabilityAccurate`, `punctual`, `matchedListing` (plus optional comment & Scout response).
- Store **reliability** separately from **popularity** (stars/saves).

## 6. Flat Rewards (Prevent Upscale Drift)
- Pay Scouts flat fees for verified work and fresh confirmations — **not a percentage of rent**.
- Track active listing coverage by **area x rent band** (e.g., KES 2k–5k, 5k–10k, 10k+) before expanding.

## 7. Separate Verification Claims
Store and display each claim independently on `HomeListing.verificationClaims`:
1. `phoneChecked` — verified `+254` account
2. `idChecked` — ID reviewed
3. `caretakerPermission` — permission evidence stored privately (never expose tenant/caretaker phone publicly)
4. `propertyVisited` — on-site media verified
- Never imply Nexa Hub guarantees the room, landlord, or tenancy.

## 8. Phased Coverage & Informal Inventory
- Launch only in neighborhoods with dependable Scout supply.
- Publish real listing counts by area & rent band rather than advertising "any house anywhere."
- Protect tenant privacy: blur/avoid occupied personal details and keep exact addresses hidden until unlocked/booked.

## 9. Legal & Payments Gates (Before Live Launch)
- **EARB / Estate Agents Act:** Obtain Kenyan legal advice on Scout activities & compensation before enabling paid showing/matching flows.
- **CBK / Payment Provider:** Replace the prototype's simulated Trusted Fund with a licensed payment-provider arrangement covering fund holding, refund timing, fees, dispute losses, and settlement.

## 10. Single Viewing Lifecycle (No Conflicting Shortcuts)
- Canonical flow across Home, Listing Detail, and Inbox:
  `Ask availability -> Scout reconfirms -> Renter sees net total upfront -> Request viewing time -> Scout accepts or proposes change -> Viewing happens -> Check-In PIN release OR staged dispute`.
- Remove direct one-tap booking shortcuts and legacy auto-refund copy (`2 flags = 50% refund`) so every screen enforces one policy.

## 11. Building vs Unit Separation (Per-Unit Pricing & Availability)
- Model a **Property/Building** separately from its **Units**.
- Each Unit tracks its own `type`, `monthlyRent`, `deposit`, `availableCount`, and `availability` status (e.g., 1 vacant bedsitter and 2 occupied 1-bedrooms in the same plot).
- Duplicate checks match `building + unit`, explaining *"This unit is already listed"* vs *"Add another unit to this building."*

## 12. Separate Product vs Service Models (Market)
- Products use inventory stock, delivery fee/option, and a **Delivery Code** release.
- Services (Fundi / local pros) use separate fields for rate type (`fixed | hourly | quote`), service area, appointment slots, cancellation rules, and a **Service Completion** confirmation.

## 13. Server-Authoritative Payments, Codes & Data Adapter
- The backend owns balances, Check-In PINs, Delivery Codes, refunds, payout records, and verified GPS pins — never trust client-generated values as proof of payment or location.
- Expose screen actions through a named data adapter (`loadFeed`, `createDraft`, `submitListing`, `checkAvailability`, `requestViewing`, `sendMessage`, `reportIssue`) so the mock store swaps cleanly to live APIs.
