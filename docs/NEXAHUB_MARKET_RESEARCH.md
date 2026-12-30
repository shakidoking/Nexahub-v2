# Nexa Hub: sourced market and competitor notes

**Research date:** 24 December 2026
**Scope:** Public, first-party and official sources for Kenya housing discovery, digital access, payments, and adjacent products. This is an evidence base, not a market-size estimate or legal opinion.

## What the product is today

The repo describes Nexa Hub as a Kenya-first mobile product with a Nairobi Metropolitan launch focus. It combines long-term residential listings and guided viewings, short-stay listings, paid area communities, and local product commerce. The current project specification explicitly calls this a frontend-only Expo prototype using mock data, before backend services, live M-Pesa, or AI verification. These are project claims, not validated customer demand. See [`SPEC.md`](SPEC.md).

## Market facts with direct sources

- **Nairobi household base:** KNBS's 2019 census housing report records **1,488,528 households** in Nairobi and **1,355,145 rental dwelling-unit households (90.7%)**. This is a strong baseline for a rental-discovery wedge, but it is a 2019 count and does not isolate the app's intended neighbourhoods, active movers, or digitally reachable renters. [KNBS, 2019 Kenya Population and Housing Census: Analytical Report on Housing Conditions and Amenities](https://www.knbs.or.ke/wp-content/uploads/2023/09/2019-Kenya-population-and-Housing-Census-Analytical-Report-on-Housing-Conditions-and-Amenities.pdf#page=27)
- **Nairobi urban population:** KNBS's 2019 census urban table reports **4,396,828** for Nairobi City. This is population, not prospective app customers. [KNBS, 2019 Kenya Population and Housing Census Volume III](https://www.knbs.or.ke/wp-content/uploads/2023/09/2019-Kenya-population-and-Housing-Census-Volume-3-Distribution-of-Population-by-Age-and-Sex.pdf#page=513)
- **Digital reach proxy:** Communications Authority reported **61.99 million mobile-data subscriptions** and **48.73 million smartphones connected to mobile networks** at December 2025; mobile-money subscriptions were **51.36 million**. These are subscriptions/devices, not unique people, and are national rather than Nairobi-specific. They support mobile delivery feasibility, not an addressable-user count. [CA, Sector Statistics Report Q2 2025/26](https://www.ca.go.ke/sites/default/files/2026-04/Sector%20Statistics%20Report%20Q2%202025-2026.pdf)
- **Housing price context:** KNBS's April 2026 residential property price index reports overall prices up 16.8% from 2022 Q1 to 2025 Q4, while the apartment index was 88.9 in 2025 Q4 (2022=100); the report notes variation by segment and area. It is not a rental-price series and must not be used as a rental market or revenue proxy. [KNBS, Kenya Residential Property Price Index – April 2026](https://www.knbs.or.ke/wp-content/uploads/2026/05/Kenya-Residential-Proprety-Price-Index-2026.pdf)

## Existing alternatives and overlap

| Product | First-party evidence | Confirmed overlap / what remains unknown |
|---|---|---|
| BuyRentKenya | The site offers sale and rental listings, alerts, agent contact, and says it has 18,500+ listings. [BuyRentKenya](https://www.buyrentkenya.com/) | Direct competitor for home discovery and listings. Its listing count and leadership language are self-reported. The pages reviewed do not establish whether it offers Nexa's paid location unlock, area subscriptions, guided viewing flow, or shop escrow. |
| Hauzisha | Its Apple App Store listing describes rent/buy searches, maps/radius, owner-versus-agent labels, filters, saved listings, and push alerts. [Hauzisha App Store listing](https://apps.apple.com/ke/app/hauzisha/id6449274930) | Direct mobile alternative for residential search. Public description does not prove listing quality, transaction completion, or current active supply. |
| Property24 Kenya | Its site advertises sale/rent listings, search tools, and a platform for agencies. [Property24 Kenya](https://www.property24.co.ke/) | Direct alternative for listing discovery and agent marketing. No independently comparable activity or conversion data found. |
| Airbnb | Airbnb operates a global short-stay platform and publishes a Kenya-specific host tax withholding help page. [Airbnb Kenya tax guidance](https://www.airbnb.com/help/article/4076) | Direct alternative for short stays. Airbnb's own Kenya guidance says withholding applies to Kenya listings: 5% for hosts with Kenyan PINs and 20% without, based on gross earnings. Validate applicability and current treatment with KRA/advisers before product or host-facing claims. |

These are feature-overlap observations, not a complete competitor set. Social media groups, agents, caretaker networks, classifieds, informal WhatsApp listings, and offline referrals may compete for the same user task; this pass did not quantify them.

## Payment and trust implications to validate

CBK describes payment service providers as entities involved in sending, receiving, storing, or processing electronic payments and points to the authorized PSP directory. Nexa's spec proposes holding 100% of some payments in a “Trusted Fund” until an event, then releasing funds. That design needs a qualified Kenya payments/legal review and a licensed provider/partner path before implementation; this note does not conclude that the product itself requires a licence or that the proposed flow is compliant. [CBK, National Payment System](https://centralbank.go.ke/national-payments-system/) · [CBK, Authorized Payment Service Providers](https://centralbank.go.ke/licensed_institution/authorized-payment-service-providers/)

## Seed workflow: what is and is not ready

- **Seed Scout:** Nexa Hub has no confirmed public App Store listing in the project context, so App Store review sampling cannot yet evaluate Nexa's own experience. The tool can still analyze competitor apps once the user approves which 2–4 apps and country/storefront to compare. Its keyword theme rules are oriented to consumer apps and may need a property-specific rules file; manual review of examples is required.
- **Seed Market:** KNBS gives a useful Nairobi rental-household baseline. A sourced TAM/SAM/SOM still needs a defined paying side and unit: renter unlocks, Scout subscriptions/fees, Host plans, community subscriptions, shop GMV/take rate, or a deliberately narrower first business. Geography, active annual transactions, prices, obtainable supply, and adoption assumptions are missing. Do not multiply population by assumed spend and present it as a fact.
- **Seed Model / Plan:** No customer acquisition cost, conversion, repeat frequency, pricing, take rates, refund/dispute costs, operating costs, launch supply, or fundraising assumptions are established in the repo. The project is currently a prototype, so a defensible operating model should start with one chosen transaction loop and measured pilot inputs.
- **Investor research:** The Seed investor finder requires stage, sector, geography, raise, public sources, and the founder's real SEC User-Agent identity for EDGAR requests. Those inputs are not present and should not be fabricated.

## Gaps that need answers or primary research

1. Which single user and painful job is first: renter finding a home, Scout earning from verified supply, landlord getting tenants, short-stay host booking, or merchant selling locally?
2. Which exact neighbourhoods and inventory types are in the first live pilot, and who can provide enough current listings to make discovery useful?
3. What user behavior or evidence shows people will pay for location unlocks, viewings, communities, or protected transactions? No evidence was present in this repo.
4. Who holds funds, controls release/refunds/disputes, and bears fraud, chargeback, and payment-provider costs? The app's “Trusted Fund” concept alone does not answer these questions.
5. What are current competitor listing counts, update rates, response times, prices, and negative-review themes in the exact launch neighbourhoods? Public pages are not enough to compare these reliably.
6. What is the app's customer acquisition channel and measured cost per activated renter/Scout/Merchant? National mobile subscriptions do not answer this.

## Sources checked

All external facts above are linked inline to KNBS, CA, CBK, or the relevant product's own pages. Accessed 24 December 2026. Competitor feature claims describe those companies' own public descriptions and are not independent verification of outcomes.
