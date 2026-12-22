# 0001. Hold 100% in Trusted Fund with 50% Reserved Display

Date: 2026-12-19
Status: Accepted

## Context

Nexa Hub needs to build trust between Seekers and Merchants/Scouts in Kenya, where buyers fear paying upfront for scams and sellers fear dispatch without guaranteed funds. Sending 50% directly to a Merchant's personal M-Pesa before delivery makes refunds impossible if an order is cancelled or defective.

## Decision

Keep **100%** of every Booked Viewing and Marketplace payment inside Nexa Hub's **Trusted Fund** until the handover code is exchanged (**Check-In PIN** for viewings, **Delivery Code** for Marketplace orders). For Marketplace orders, display a **50% Reserved Balance** in the Merchant's wallet while in transit so they have clear proof of committed funds. Release **100%** to the Merchant's chosen destination (Nexa Wallet or M-Pesa) only upon confirmed handover.

## Consequences

- Cancellations and disputes can be refunded cleanly because funds never leave the Trusted Fund prematurely.
- Merchants still gain confidence before dispatching goods via the visible Reserved Balance.
- **Location Unlock** (capped at KES 100–200) stays outside long escrow because revealed addresses cannot be "un-seen"; abuse is handled via dispute reporting.
