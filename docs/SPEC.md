# Nexa Hub v2 — Frontend Specification (Expo Go)

## 1. Purpose & Launch Scope
Nexa Hub v2 is a Kenya-first mobile app (initial launch data focused on **Nairobi Metropolitan**: Githurai 44, Ruaraka, Kasarani, Roysambu, Ruaka) bringing together two clearly separated experiences inside one trusted ecosystem:
- **Home**: TikTok-style residential discovery for **Plot/Apartment** rentals and **Airbnb/Host** stays—free to browse, paid to unlock exact locations or book Scout-guided viewings.
- **Shop**: Local product-first marketplace where Seekers see *who* they are buying from (Merchant name, neighborhood, rating) before ordering with **Trusted Fund** protection.

This specification covers the **frontend-only Expo Go prototype** using rich local mock data and client-side state before wiring backend services, live M-Pesa, or AI verification.

## 2. Visual Direction
- **Theme**: Crisp light-first UI with high-contrast dark surfaces for vertical Home video/photo cards.
- **Palette**: Deep slate/navy primary chrome, warm amber/gold for **stars** and **Verified** highlights, and subtle **emerald** reserved strictly for **Trusted Fund / Verified** safety indicators.
- **Interaction**: **Stars** replace heart likes on Home listings. Every button has clear visual weight and accessible touch targets.
- **Separation**: **Home** (`Check-In PIN`) and **Shop** (`Delivery Code`) keep distinct labels, visual tags, and workflows so users never confuse a viewing code with a delivery code.

## 3. Onboarding & Authentication Flow
1. **Welcome Walkthrough** (3 clean slides):
   - Discover verified homes in Nairobi Metropolitan (video/photo feed + landmarks)
   - Trusted Fund protection (Check-In PIN for viewings, Delivery Code for Shop)
   - Buy from real local Merchants you can see (Ruaraka, Githurai, Kasarani)
2. **Sign In / Create Account**:
   - **Phone Number** (Kenya `+254` input + mock OTP verification)
   - **Continue with Gmail / Google**
3. **Role Selection**:
   - `Seeker` (Find homes & shop locally)
   - `Scout` (Post houses, earn from unlocks, viewings & communities)
   - `Merchant` (Showcase local products & receive Trusted Fund payouts)
   - `Host / Airbnb` (List your own plots, apartments, or short stays)
   - Users can switch/preview roles later from **Profile** to test all dashboards in Expo Go.

## 4. Navigation Structure (4 Bottom Tabs)
1. **Home** — Apartments, Plots & Airbnbs
   - Top tabs: **`For You`** (mix of Plots/Apartments + Airbnbs) | **`Airbnbs`** (short stays only, direct Host booking—no Scouts) | **`Following`** | **`Community`**
   - Search & Landmark Filter bar: Broad Area (e.g., Githurai 44), Room Type (Bedsitter, 1BR, 2BR, Studio, Airbnb), **Nearby Landmark** (Near School, Near Hospital, Near Stage, Near Shopping Center, Near My Location), Price Range, Verified Only.
   - Card details: Media carousel/reel preview, **Star** button + count, Broad Area + Landmark chips, Rent & Room types available (supports multi-unit buildings), **Verification Tier** badge (`Verified` vs. `Unverified`), Availability badge (`Available` / `Taken`), Scout identity.
   - Listing Detail actions:
     - **Unlock Location** (capped at **KES 100–200**) — reveals exact address/directions/pin + "Report Fake/Taken" action (2 flags auto-pause + 50% refund simulation).
     - **Book Viewing** (Scout-set price) — pick date/time, pay into **Trusted Fund**, receive **Check-In PIN** (exchanged only when meeting Scout in person).
     - **Ask in Inbox** — confirm availability without sharing phone numbers.
2. **Shop** — Separate local Marketplace
   - Product-first grid/feed with category pills (Appliances, Electronics, Kitchenware, Shoes, Furniture), neighborhood filter (Ruaraka, Githurai 44, etc.), and search.
   - Every product card clearly shows **Merchant name**, **shop neighborhood**, price, delivery option (Free Delivery / Merchant Delivery Fee), and rating.
   - Checkout flow: Shows **Trusted Fund** summary (**100% held in Nexa**, **50% Reserved Balance** shown to Merchant until confirmed), payout destination preference for Merchant (M-Pesa / Nexa Wallet), and **Delivery Code** release on handover.
3. **Inbox** — Chats & Notifications
   - Segmented tabs: **Messages** (Home Viewing threads & Shop Order threads clearly tagged) and **Notifications** (Availability heartbeats, PIN alerts, Trusted Fund updates).
   - **No-Phone-Sharing Rule**: Typing a Kenyan phone number (`07...`, `01...`, `+254...`) triggers an inline warning and masks the number, reminding users that off-app bookings forfeit Trusted Fund protection.
4. **Profile** — Adapts to Selected Role
   - **`Seeker`**: Saved/Starred Homes, Following Scouts/Merchants, Joined Paid Communities, Active Check-In PINs & Delivery Codes, Orders/Bookings history.
   - **`Scout`**: My Listings (with **Available / Mark Taken** toggle + Availability Heartbeat indicator), **Add Listing** flow, **Paid Community Progress** (e.g., `18 / 100 listings to unlock Githurai 44 Community` + launch bonus callout), Verification ID status, Wallet & Earnings (Location Unlocks + Trusted Fund Viewings).
   - **`Merchant`**: My Products, **Add Product** flow, Active Orders (showing **50% Reserved Balance** in transit & **Delivery Code** verification), Payout Settings (M-Pesa / Nexa Wallet), Wallet & Earnings.
   - **`Host / Airbnb`**: My Properties / Stays, **Add Property** flow, Guest/Tenant Bookings, Verification Status, Earnings.

## 5. Add Listing Flow (Role-Gated: Scout vs. Host vs. Airbnb Host)
Multi-step form enforcing trust & accountability, showing only the listing type matching the user's active role:
1. **Media, Building & Unit Types**:
   - **Scout**: Lists `Plot / Apartment` only (`Add Airbnb` is hidden).
   - **Host / Landlord**: Lists their own `Plot / Apartment` directly.
   - **Airbnb Host**: Lists `Airbnb Stay` only (exclusive to Airbnb Host profile—no Scouts).
   - Upload **1 short video + 2–6 photos**, enter **Building / Plot Name & Number**, and multi-select unit types (`Single Room`, `Double Room`, `Bedsitter`, `1-Bedroom`, `2-Bedroom`, `3-Bedroom`) + **Amenities** (`24/7 Water`, `Lift`, `Parking`, `Swimming Pool`, `Wi-Fi`, `Security / CCTV`, `Backup Power`).
2. **Location & Landmarks**: **Broad Area** (Nairobi Metropolitan list, e.g., Githurai 44), **Nearby Landmarks** (School, Hospital, Stage, Shopping Center — e.g., Michuki School, Nairobi School), exact GPS pin (hidden until unlocked for Scouts; optionally free/visible for Landlords), and **Private Caretaker Phone Number** (for Scouts, marked *"Internal verification only — never shown to Seekers"*).
3. **Pricing & Visibility**:
   - **Scout**: **Rent Visibility Toggle** (`Show Rent & Deposit Freely` vs. `Include Rent & Deposit inside Unlock Fee`), **Location Unlock Fee** slider strictly capped at **KES 100–200**, and **Booked Viewing Fee** set freely by Scout.
   - **Host / Landlord**: Option to show **exact GPS pin & rent/deposit for FREE** (or set an optional unlock fee up to KES 200). **No Booked Viewing Fee** needed.
   - **Airbnb Host**: Nightly rate, optional cleaning/weekend fee, guest capacity, available dates, and direct in-app Host booking.
4. **Permission Attestation & Terms (Mandatory for Scouts)**:
   - Checkbox confirming the Scout has borrowed/received permission from the Host or caretaker to film and list the property.
   - Privacy Policy & Terms notice clarifying Nexa Hub is a platform intermediary.
   - Mock duplicate check warning if Plot + Unit Type + Price matches an active listing (while allowing new unit types to upgrade an existing Plot/Apartment).
