# Nexa Hub v2 — Copilot Instructions

## Project Context
- Kenya-first Expo Go / React Native TypeScript mobile app (Nairobi Metropolitan launch scope: Githurai 44, Ruaraka, Kasarani, Roysambu, Ruaka).
- Frontend-only prototype backed by `src/store/NexaStore.tsx` and offline mock data in `src/data/mockData.ts`. Do not invent external image URLs or dead endpoints.
- Before making domain or flow changes, check `GLOSSARY.md`, `docs/SPEC.md`, and `docs/adr/0001-trusted-fund-hold-and-role-profiles.md`.

## Core Domain Rules (Do Not Violate)
- Keep **Home** (`For You` | `Airbnbs` | `Following` | `Community`) and **Shop** strictly separated (`Check-In PIN` for viewed homes vs. `Delivery Code` for shop orders).
- Five roles: `Seeker`, `Scout` (Plot/Apartment only — `Add Airbnb` hidden), `Merchant`, `Host / Landlord`, `Airbnb Host` (exclusive `Add Airbnb`, direct owner booking, no Scouts).
- `Location Unlock` capped at **KES 100–200** with `Location Only` vs. `Location + Rent` visibility toggle.
- `Trusted Fund` holds **100%** for Booked Viewings, Airbnbs, and Shop orders (with **50% Reserved Balance** display for Merchants).
- `Inbox` masks Kenyan phone numbers (`07...`, `01...`, `+254...`).
- `Availability Heartbeat`: 2 Seeker flags auto-pause a listing + **50% refund** of unlock fee.

## Visual & Engineering Rules
- **Light Mode default** (`#F8F7F4`) with working **Dark Mode toggle** via `src/theme.ts`.
- Warm amber accent (`#F97316`); **Trust Emerald (`#059669`)** reserved *only* for Trusted Fund / Verified badges.
- Keep the floating iPhone-style bottom nav pill (`Home` | `Shop` | `Inbox` | `Profile`) and unified centered `Nexa Hub` header across all 4 tabs.
- PowerShell on Windows: use `;` (never `&&`) to chain shell commands.
- After multi-file edits, verify types with `npx tsc --noEmit`.
