# Nexa Hub Glossary

Domain vocabulary for Nexa Hub. Terms here define business meaning, not implementation details.

## Participants

- **Seeker**: A person browsing homes, unlocking locations, joining Paid Communities, booking viewings, or buying products from local shops.
- **Scout**: A house hunter, agent, or broker who discovers, films, lists Plot/Apartment properties, sets unlock/viewing prices, guides Seekers during in-person viewings, and can open a Paid Community after reaching the listing threshold. Cannot list Airbnb stays.
- **Host (Landlord / Caretaker)**: A property owner or caretaker who lists their own Plot/Apartment directly. Can offer exact GPS pin and rent/deposit for free (or optionally add an unlock fee) and does not require a Scout Booked Viewing fee.
- **Airbnb Host**: A short-stay owner who lists Airbnb units exclusively through the Airbnb Host profile—no Scouts involved—with direct in-app guest booking.
- **Merchant**: A wholesaler or local shopkeeper who showcases products with visible neighborhood, pricing, and identity so Seekers know who they are buying from.
- **Runner**: A delivery rider who transports purchased goods from a Merchant to a Seeker.

## Homes & Discovery

- **Plot/Apartment**: A residential building or rental unit listed on Nexa Hub, tracked by building name/number and location. Supports multi-select Kenyan unit types (**Single Room**, **Double Room**, **Bedsitter**, **1-Bedroom**, **2-Bedroom**, **3-Bedroom**) in the same building without false duplicate rejection.
- **Amenities**: Structured building/unit features such as **24/7 Water**, **Lift**, **Parking**, **Swimming Pool**, **Wi-Fi**, **Security / CCTV**, and **Backup Power**.
- **Broad Area**: The public neighborhood/estate name shown before unlock (e.g., Githurai 44, Ruaraka, Kasarani) inside the **Nairobi Metropolitan** launch area.
- **Nearby Landmark**: Structured proximity references attached to a listing—such as **school**, **hospital**, **stage/matatu route**, or **shopping center**—used to power search filtering and help Seekers judge convenience before unlocking.
- **Location Unlock**: A paid option (capped at **KES 100–200** for Scouts; optional or **free** for Landlords/Hosts) allowing a Seeker to reveal the exact address/GPS pin—and, if the Scout chooses, the **monthly rent & deposit** as well.
- **Rent Visibility Mode**: Scout choice per listing: either **Location Only** (rent & deposit visible freely on the card) or **Location + Rent** (both revealed together under the single KES 100–200 unlock cap).
- **Booked Viewing**: A scheduled in-person house visit guided by a Scout on a chosen date, priced by the Scout and coordinated via Inbox chat. Not required for Landlord/Host direct listings.
- **Paid Community**: An area-based subscription group (e.g., Githurai 44 Community) unlocked by a Scout after reaching 100 listings. Paying members get direct access to locations and Scout perks inside that community.
- **Verification Tier**: Trust status applied to a Scout and their listings—**Unverified** (publicly visible with reduced trust when identity or property checks are incomplete) or **Verified** (Scout ID verified and property checked for uniqueness, location accuracy, and real media).
- **Permission Attestation**: A mandatory confirmation submitted by a Scout before publishing a listing, attesting they have received permission from the Host or caretaker to film and list the property, paired with acceptance of Nexa Hub's privacy and terms policy.
- **Private Caretaker Contact**: The Host or caretaker's phone number collected during Scout listing creation strictly for Nexa Hub's internal verification and dispute team—never visible to Seekers.
- **Availability Heartbeat**: Periodic check-in confirming a listing is still vacant, paired with a **Mark Taken** toggle and automatic pause after 2 Seeker flags (refunding 50% of the Location Unlock fee).
- **Duplicate Rejection**: The rule rejecting a recycled listing when the same plot, unit type, price, and media match an already-active listing—while allowing new unit types in the same building to upgrade the Plot/Apartment record.

## Trust & Payments

- **Trusted Fund**: Nexa Hub's in-app escrow mechanism that holds 100% of Seeker payments for Booked Viewings, Airbnb bookings, and Marketplace orders until the agreed meetup or delivery condition is confirmed.
- **Reserved Balance**: The 50% order indicator shown in a Merchant's Nexa Wallet while a Marketplace order is held in the Trusted Fund, signaling committed buyer funds without releasing money before delivery.
- **Check-In PIN**: A one-time code for **Home** Booked Viewings—issued to the Seeker after paying and shared with the Scout only upon meeting in person to release the Trusted Fund.
- **Delivery Code**: A one-time code strictly for **Shop** orders—confirming the delivered product matches expectations and releasing 100% of held funds to the Merchant's chosen payout destination (M-Pesa or Nexa Wallet).
- **No-Phone-Sharing Rule**: Inbox policy preventing phone numbers from being shared in chat so conversations stay auditable inside Nexa Hub; transactions moved off-app forfeit Trusted Fund protection.

## App Surfaces

- **Welcome & Auth**: First-time walkthrough followed by login/registration via **Phone Number** or **Gmail**, ending with **Role Selection** (`Seeker`, `Scout`, `Merchant`, `Host / Landlord`, or `Airbnb Host`) to personalize the experience immediately.
- **Home**: Apartments, Plot/Apartment, and Airbnb video/photo feed with top tabs for **For You**, **Airbnbs**, **Following**, and **Community**, landmark-based search filters, and **stars** instead of hearts.
- **Shop**: Separate product-first local marketplace with neighborhood visibility, search, and filters.
- **Inbox**: Unified hub for booking/order chats, messages, and notifications, enforcing the No-Phone-Sharing Rule.
- **Role Profile**: Account view tailored to the user's role—showing saved/followed/communities for Seekers, plus listings/products, creation tools, community progress, and earnings for Scouts, Merchants, Hosts, and Airbnb Hosts.

## Frozen Prototype Rules (Pre-Server Contract)

These rules match `mockAdapter.booking.rules` and must remain identical when moved to the backend:

- **Location Unlock Fee**: KES 100–200 for a Scout listing; optional or free for a Host/Landlord direct listing.
- **Viewing & Airbnb Hold**: Viewing commitment hold is up to **KES 100**. Airbnb hold is **10%** of nightly rate plus cleaning fee.
- **Unlock Credit**: Any Location Unlock fee already paid on a listing is credited toward that listing's viewing fee (never charged twice).
- **2-Hour Reply Window**: If a Scout does not reply within **2 hours**, the viewing hold is refunded.
- **Flag & Pause Rule**: **2 seeker flags** pause a listing and refund **50%** of the Location Unlock fee.
- **Release Codes**: **Check-In PIN** releases a Home booking. **Delivery Code** releases a Shop order.
- **Chat Access & Privacy**: Seeker-to-seeker chat is blocked (`isPermittedPair`). Phone numbers in chat stay masked.
- **Demo Wallet Notice**: Wallet balance starts at a local demo value (**KES 50,000**). Trusted Fund is simulated until a licensed payment provider and EARB clearance are in place.
