# try-onetake — codebase notes

## Price localization

**Rule: every product price shown to a visitor must be localized.** Never display a bare hardcoded price string. Use the `data-paddle-price-id` attribute so `price-localizer.js` can replace it with the visitor's local currency at runtime.

**Exception:** plans sold through Airwallex (see "Airwallex checkout" below) are shown in EUR excl. VAT as plain text (`999 € HT / an`), because the Paddle localizer can't convert them.

### How it works

1. Load `paddle.js` from the CDN, then `price-localizer.js` (relative path from the page to the repo root).
2. Call `Paddle.Initialize({ token: 'live_bb0b00885e63d509a759b2e2b29' })` — do this in `DOMContentLoaded`.
3. Call `window.localizePrices()` right after initialization.
4. Mark every price element:

```html
<span class="paddle-price" data-paddle-price-id="pri_xxx">995 €</span>
```

- The fallback text (shown until the API responds) should be the EUR amount in European format: `995 €`, `4 995 €`.
- Localized prices are always rounded to the nearest integer and shown with the compact currency symbol (`S$` not `SGD`, `$` not `USD`).
- Always include the CSS class `paddle-price` — Weglot is configured to skip these elements.
- For a price that is a subdivision of another (e.g. quarterly total displayed as per-month), add `data-paddle-price-divisor="3"`. The localizer divides and floors.

### Price IDs

All Paddle price IDs live in `/pricing-data.js`. Each plan entry has a `product` field. Example:

```js
'cercle-monthly':   { product: 'pri_01ks52ts0n6vqgkb1xvqn569hw', price: 995,  ... }
'cercle-semester':  { product: 'pri_01ks5316ncrk8gzk6g2h6ty6ss', price: 4995, ... }
```

### Per-plan post-purchase redirect

Add `successUrl` to any plan preset in `/pricing-data.js` to send buyers to a custom page instead of the default `/onboarding/`. `app.js` picks this up automatically — no other changes needed.

```js
// Root-relative (domain is prepended automatically)
'cercle-monthly': { ..., successUrl: '/onboarding/cercle/' }

// Absolute URL (used as-is, no domain prepended)
'cercle-application': { ..., successUrl: 'https://onfire.onetake.ai/ehv-application/' }
```

The value can be either a root-relative path (e.g. `/onboarding/ehv/`) or a full absolute URL (e.g. `https://onfire.onetake.ai/ehv-application/`). When root-relative, `app.js` prepends `https://try.onetake.ai`; when absolute, it is used as-is. The standard query params (`email`, `language`, `product`, `plan`) are always appended.

### Live token

`live_bb0b00885e63d509a759b2e2b29` — used for both client-side `PricePreview` calls and checkout.

### Pricing table (`/pricing-table/`)


`pricing-table.js` handles price localization internally — it generates `paddle-price` elements and calls `window.localizePrices()` after rendering. No extra setup needed on pages that embed the pricing table. See `/pricing-table/CLAUDE.md` for the full component docs.

## Airwallex checkout

**Files:** `/airwallex-data.js`, `/assets/airwallex/airwallex-checkout.js`, `/assets/airwallex/airwallex-checkout.css`, `/edge-scripts/airwallex-checkout.ts`

Card payments through Airwallex Hosted Billing Checkout (subscriptions), used instead of Paddle on the `/4dcm/` Challenge pages. Never send a raw price ID or URL from the browser: pages only use plan keys.

- **Plans:** declared twice by the same key. `/airwallex-data.js` holds what the page shows and tracks (label, value, live and sandbox edge script URLs). `LIVE_PLANS` in `edge-scripts/airwallex-checkout.ts` holds the allowlist: Airwallex price ID, optional `bonusPriceIds` (0 € prices with the same billing cycle, listed under the plan on the checkout page as included bonuses without changing the total), sales window (`opensAt`, `closesAt`, ISO 8601 UTC, both optional) and the success and back pages. To sell a new plan, add it to both.
- **Subscription length:** `subscription_data` is required in SUBSCRIPTION mode. Without a plan `duration` it is sent empty, so the subscription renews until cancelled ("Billing duration: Forever" in Airwallex). `duration` is the subscription's total length, not its billing cycle (that comes from the price): set it only on a plan whose payments must stop (the Cercle in 3 payments).
- **Other optional plan fields:** `couponId` (Airwallex coupon applied to the whole subscription; its sandbox equivalent goes in `SANDBOX_COUPONS`), `requiresCommitment` (refused with `COMMITMENT_REQUIRED` unless the button carries `data-commitment="accepted"`; the time of consent is saved as `commitment_12_months_accepted_at` in the metadata), `notifyKind` (owner SMS, `challenge` by default).
- **Markup:** `<button data-airwallex-plan="challenge-yearly">` opens a popup asking first name, email and the optional WhatsApp number (see "Phone field"), then redirects to a checkout created on the spot (it expires after 1 hour, never create one in advance). A plan's optional `checkoutIntro` in `/airwallex-data.js` replaces the popup's intro text. Load `airwallex-data.js`, then `airwallex-checkout.js`, plus the CSS.
- **Success page:** call `oneTakeAirwallex.confirmPurchase()`. It asks the edge script whether the checkout started in this browser is `COMPLETED`, then fires `Purchase` once. OneTake accounts are not created automatically: the team creates them from the Userlist `Purchase` event.
- **Events:** `AddToCart` when the email is entered (AnyTrack, Plausible, Userlist), `Purchase` on the success page (AnyTrack, Plausible with revenue, Userlist). No `InitiateCheckout`: the hosted checkout gives no signal back. FirstPromoter: see "FirstPromoter sales tracking".
- **Edge script** (Bunny script 99045 at `https://directpayments.onetake.ai`, our own domain because filters block `*.bunny.run` more often; deployed by `.github/workflows/deploy-airwallex-checkout.yml`): endpoints `/checkout`, `/purchase`; CORS limited to `https://try.onetake.ai`; reuses the newest billing customer with the buyer's email, the plan currency and our legal entity (a lookup failure creates a new one); the checkout always gets the page's `metadata`, the customer only when all its subscriptions are `CANCELLED`, because renewals are credited from the customer `metadata`; refuses checkouts outside the plan's window with `NOT_OPEN_YET` or `OFFER_CLOSED` (the page then redirects to `/oto/too-late/`). Every refused request is logged (`Refused POST /checkout: CODE (status)` with origin, plan and email) in the Bunny logs. The popups show the error code after the error message, e.g. `(code : NOT_OPEN_YET)`; `NETWORK` means the request never got an answer the browser could read (offline, blocked by a filter, or refused by CORS), so nothing is logged and Userlist gets no `AddToCart`. Secrets, set in the Bunny dashboard: `AIRWALLEX_CLIENT_ID`, `AIRWALLEX_API_KEY` (scoped key: Billing customers and Billing checkouts, read and write; Billing subscriptions, read), `AIRWALLEX_LEGAL_ENTITY_ID`, `AIRWALLEX_LINKED_PAYMENT_ACCOUNT_ID`, `AIRWALLEX_LOGIN_AS` (optional, only for a key linked to several accounts), `USERLIST_PUSH_KEY`.
- **Sandbox:** `?environment=sandbox` (read once into `window.oneTakeSandbox` by `tools.js`) points the page to the sandbox deployment of the same edge script (a second Bunny script, ID 101151, at `https://beta.directpayments.onetake.ai`, deployed by `.github/workflows/deploy-airwallex-checkout-sandbox.yml`, with `ENVIRONMENT=SANDBOX` and the Airwallex sandbox account credentials, `api-demo.airwallex.com`, offering `SANDBOX_PLANS`, derived from `LIVE_PLANS` with the same keys, paths and attribution, only the price IDs swapped per cycle in `SANDBOX_CYCLES`; to add a cycle, add it there and in `LIVE_PLANS`), and skips AnyTrack and Plausible. The success and back URLs it gives Airwallex keep `?environment=sandbox` and carry `fp_test` and `unlockfor` from the sales page. The workflow runs on manual dispatch and on a push to `main` that changes the edge script. Live links never reach it. Plans of one cycle share a price ID, so `/purchase` prefers the plan in the checkout metadata when its price ID is on a line item, else the first plan with that price ID. The script skips Userlist and the owner SMS when `ENVIRONMENT=SANDBOX`, and fails closed: it refuses requests on the `beta.` host when that variable is missing, and on any other host when it is set (checked after the CORS preflight, so the page reads the error).
- **Attribution:** `?ref=` and `utm_*` (last visit with any, kept 30 days) and the AnyTrack click ID go to Userlist and to the metadata of the Airwallex customer and checkout. The metadata is attached by update calls after creation, never at creation, and is retried without the attribution if Airwallex refuses it: metadata must never block a sale.

## FirstPromoter sales tracking

Sales are sent to FirstPromoter (`POST /api/v2/track/sale`) by our webhook handler for Paddle and Airwallex, which lives outside this repo. The pages only make sure each payment carries what that call needs, under the same names on both platforms:

| Field | Paddle (`custom_data` of the transaction) | Airwallex (`metadata` of the billing customer and checkout) |
|-------|------|------|
| `tid` | Visitor tracking ID (`_fprom_tid` cookie) | Same |
| `ref_id` | Last `?ref=` seen in the browser in the past 30 days | Same |
| `email` | Buyer email | Buyer email (also on the billing customer) |
| `plan` | Plan key from `pricing-data.js` (`plan_id` holds the Paddle price ID) | Plan key from `airwallex-data.js` |

- **Source:** `window.oneTakeFirstPromoter` in `tools.js` (`tid()`, `refId()`, `canSendReferral()`). It saves `?ref=` on every page (last touch, 30 days), so it works whatever page the affiliate link pointed to.
- **Lead registration (`uid`):** after a purchase, the page calls `fpr('referral', { email, uid })` with the Paddle customer ID (`checkout-core.js`) or the Airwallex billing customer ID (`confirmPurchase()`, returned by `/purchase` as `customer_id`). Renewals can then be matched by `uid` or `email`.
- **Airwallex metadata order:** if Airwallex refuses the metadata, the edge script retries without the utm attribution, then without `tid`/`ref_id`, so FirstPromoter values survive a refused utm value and never block a sale.
- **Handler side (not in this repo, `nuro-back-end`):** amount in minor units excl. VAT, `event_id` = transaction ID, `currency` when not the FirstPromoter default; `tid` and `ref_id` go with every sale (they create the lead and assign the sale), Airwallex renewals carry the customer's `metadata`; the backend also saves them on the user for renewals that carry none.
- **Sandbox test (`?fp_test=1`):** with `?environment=sandbox`, every browser-side `fpr('referral')` call (checkout, form submit, masterclass, free trial pages) is skipped, and `tid` and `ref_id` are left out of the Paddle `customData` and the Airwallex checkout, so fake purchases never reach FirstPromoter. Add `&fp_test=1` to send it. The rule lives in `oneTakeFirstPromoter.canSendReferral()` (`tools.js`), used by every page that sends a referral; the sandbox edge script forwards `fp_test` to the success URL, so it survives the Airwallex redirect. FirstPromoter has no test mode: use a Sandbox affiliate in the real campaign (payouts are manual, so no financial impact) and keep the production `cid` in `tools.js`.

## Owner SMS notifications

**Files:** `/edge-scripts/owner-notify.ts`, `.github/workflows/deploy-owner-notify.yml` (Bunny script 100963)

Texts Sébastien through the Free Mobile API (it only texts the account owner), only when the buyer or lead gave a phone number. Two SMS each time: first the first name, email and reason (`REASONS`: `achat Challenge`, `achat Cercle`, `inscription masterclass`, `essai gratuit OneTake`, `achat OneTake`) with a bare WhatsApp link, so he can send a voice note first; then the WhatsApp link with his message already typed (`MESSAGES`, and `PADDLE_WELCOME` in 8 languages). The masterclass message greets the lead by first name, gives the session as "jeudi à 20h", "demain, ce jeudi 19 novembre à 20h" (the day before, Paris date) or "ce soir (jeudi 19 novembre) à 20h" (the day of), and adds the lead's local time for the French overseas territories and Canada (`LOCAL_ZONES`, `CANADA_ZONES`, found from the phone number): "20h heure de Paris (15h en Guadeloupe)". `userlist-proxy.ts` passes the session date as `attends_masterclass_on`; without it the message falls back to "jeudi à 20h" and no local time.

- **Triggers:** Paddle notification destination `transaction.completed` on `/paddle` (signature checked; `origin: web` only, so first purchases, paid or trial, never renewals; name, language and phone from `custom_data`). `/notify` with `Authorization: Bearer OWNER_NOTIFY_SECRET` (JSON `kind`, `first_name`, `email`, `telephone`, `attends_masterclass_on`), called by `airwallex-checkout.ts` (`/purchase`, kind `challenge` or the plan's `notifyKind`) and `userlist-proxy.ts` (French `CompleteRegistration`, kind `masterclass`) through their `notifyOwner()`.
- **Secrets** (Bunny dashboard): `FREE_MOBILE_USER`, `FREE_MOBILE_PASS`, `PADDLE_WEBHOOK_SECRET`, `OWNER_NOTIFY_SECRET` on this script; `OWNER_NOTIFY_URL` and `OWNER_NOTIFY_SECRET` on the two callers (without them, they skip the SMS). Failures are logged, never retried, and never block a sale or a registration.

## Calendar page (`/tools/calendar/`)

**Files:** `/tools/calendar/index.html`, `app.js`, `link.js`, `style.css`, `create/` (link generator), `/edge-scripts/calendar-proxy.ts`

Public schedule of any shared Proton calendar. English, translated by Weglot; `noindex`.

- **Link:** `https://try.onetake.ai/tools/calendar/?id=<calendar ID>&key=<CacheKey>&pass=<PassphraseKey>`, all encoded (`==` becomes `%3D%3D`, so email and chat apps don't cut the link). `PassphraseKey` only exists in Proton "Full view" links and decrypts the event details: without it ("Limited view"), Proton only gives busy times, and the generator warns about it. Never log it. The team makes it with the generator `/tools/calendar/create/` (internal, `noindex`, no Weglot or tracking): paste a Proton share link, get the page link, checked through the relay (calendar name and number of events). The page also accepts a Proton share link with `https://calendar.proton.me` replaced by `https://try.onetake.ai/tools/calendar/?`. Parsing and building links live in `link.js`, shared by both pages. No calendar ID is ever stored in the repo (it is public).
- **Relay:** Proton sends no CORS header, so the preview reads the `.ics` through Bunny Edge Script 100436 (`edge-scripts/calendar-proxy.ts`, at `https://calendar.fluffybunny.onetake.ai`, `PROXY_URL` in `link.js`). It only fetches Proton shared calendar links, answers CORS for `https://try.onetake.ai` only, and caches 5 minutes. Deployed by `.github/workflows/deploy-calendar-proxy.yml`. Subscribe buttons point at Proton directly, never at the relay.
- **Proton steps** follow Proton's support article "subscribe to external calendar".
- **Parsing:** `ical.js` 2.2.1 (ES module from jsDelivr) expands recurring events, exceptions and cancellations, from 120 days back to 400 days ahead. ical.js drops the time zone of expanded occurrences, so times are converted with `Intl` from each event's own `TZID` (`icalToMs()` in `app.js`).
- **Descriptions:** often HTML (written in Google Calendar or pasted from it). `parseDescription()` in `app.js` reads them with `DOMParser` (inert: nothing runs or loads) and rebuilds only line breaks, bold, italic, underline, lists and `http(s)`/`mailto` links; everything else is dropped. Google redirect links (`https://www.google.com/url?q=<link>&sa=D...`) are replaced by the real link everywhere: description, location, Join button, `.ics` file and Google link (`unwrapLink()`). Never insert a description into the page without going through it.
- **Weglot:** UI text and messages (`#messages`) are translated; calendar content (titles, descriptions, dates) carries `data-wg-notranslate`. Dates are formatted with `Intl` in the Weglot language.
- **Plausible events:** `CalendarSubscribe` (prop `app`), `CalendarJoin`, `CalendarAddEvent` (prop `app`), `CalendarCopyLink` (prop `link`: `calendar` or `page`).

## Info bubbles

**Files:** `/assets/info-bubbles/info-bubbles.js`, `/assets/info-bubbles/info-bubbles.css`

Accessible tooltips without dependencies: open on hover and keyboard focus, tap toggles, Escape and outside tap close, one open at a time, kept inside the viewport. `oneTakeInfoBubbles.renderGroups(container, families, items)` renders groups of chips from data (see `/4dcm/challenge-skills.js`); `oneTakeInfoBubbles.bind(root)` binds triggers written in HTML (`<button data-info-bubble="ID" aria-describedby="ID">` + an element `#ID` with the text).

## Phone field (WhatsApp number)

**Files:** `/assets/phone-field/phone-field.js`, `/assets/phone-field/phone-field.css`, library in `/assets/vendor/intl-tel-input/`

Every form that captures a buyer or a lead has this optional field, with a country picker. The value always leaves the page in E.164 format (`+33612345678`) and ends up in the Userlist user property `telephone`.

- **Library:** intl-tel-input, self-hosted. Version, source and file hashes are in `/assets/vendor/intl-tel-input/README.md`, with the upgrade steps. Country names come from the browser in the page language; the picker's own strings for our 8 languages are in `UI_TRANSLATIONS` in `phone-field.js`.
- **Markup:** load `phone-field.js` (it adds both stylesheets itself), then put an `<input type="tel" name="telephone" autocomplete="tel">` with its own label after the email field. Keep the 50 px under the email field for useBouncer: the phone label may sit in that space (see `.signup__phone-label` in `/try-free/style.css`), the input never does.
- **API:** `oneTakePhoneField.attach(input, { lang })` turns the input into the picker (initial country from the browser locale, else the page language); `read(input)` returns `{ value, valid }` (empty is valid, `value` is E.164 or `''`); `setValue(input, number)` prefills; `fromUrl()` reads `?telephone=` (an unencoded `+` is read correctly, a Liquid tag is ignored).
- **French overseas numbers:** leads often leave "France" selected but type a Guadeloupe (0690, 0691, 0590), Martinique (0696, 0697, 0596), La Réunion (0692, 0693, 0262), Guyane (0694, 0594) or Mayotte (0639, 0269) number. As soon as the number is complete, the field switches to the right country, and `read()` returns the right code (`+590690123456`, never `+33690123456`). The rules are the `OVERSEAS` table in `phone-field.js`, repeated as `OVERSEAS_PHONES` in `owner-notify.ts`, `userlist-proxy.ts` and `airwallex-checkout.ts` (their phone cleaning), so a stale page, a Paddle `custom_data` value or a `?telephone=` prefill is also fixed before it is stored or texted. Keep the four tables in sync. Numbers already saved with the wrong code are not rewritten.
- **Optional, never blocking:** an invalid number shows an error until it is fixed or erased. If the library cannot load, the field stays a plain input and only a well-formed international number is kept.
- **Where it goes:** Paddle flows put it in `customData.telephone` (`checkout-core.js`), and the Paddle webhook sync writes it to Userlist. Airwallex (`/checkout`, then `Purchase` from the checkout metadata) and the masterclass forms (`userlist-proxy.ts`) set the Userlist property directly.

## Le Challenge des Experts à Haute Valeur (`/4dcm/le-challenge/`)

French-only sales page (Weglot disabled), styled like `/bootcamps/ehv/le-cercle/` (its `style.css` is a copy plus the page's components). Card payments through Airwallex, success page `/4dcm/le-challenge/merci/`.

- **Dates:** the offer dates live in three places, keep them in sync: `CONFIG` in `app.js`, `data-deadline` in `index.html`, `LIVE_PLANS` in `edge-scripts/airwallex-checkout.ts`.
- **Preview:** `?preview_state=launch` or `?preview_state=quarterly` changes the display only (the edge script still follows the real dates); `?unlockfor=1` disables the countdown redirect.
- **Skills:** they live in `/4dcm/challenge-skills.js`, shared with `/4dcm/acces-challenge/` and `/4dcm/comeagain-challenge/`. `app.js` only handles the offer dates.

## Accès Challenge for OneTake customers (`/4dcm/acces-challenge/`)

For subscriptions that are active, delayed or delinquent. Sent by link (`noindex`), no countdown, never closes.

- **Plans:** `challenge-access-yearly` (same price and bonuses as `challenge-yearly`, no `closesAt`). `?plan=quarterly` also shows `challenge-access-quarterly` (same as `challenge-quarterly`, no window), through `data-offer-state="quarterly"` on `<html>` set by the inline script in `<head>`; it is remembered in `sessionStorage` for the browser session, so the checkout's back link (no parameter) keeps it. Both plans redirect to `/4dcm/acces-challenge/merci/`.
- **Accounts:** the team applies the remaining time of the current subscription (and reactivates former customers) by hand, from the Userlist `Purchase` event.
- **Shared files:** `/4dcm/le-challenge/style.css` and `/4dcm/challenge-skills.js`. It does not load `le-challenge/app.js` (offer dates).

## Comeback Challenge (`/4dcm/comeagain-challenge/`)

For customers who cancelled OneTake in the past. Sent by link (`noindex`), no countdown, never closes.

- **Plans:** `challenge-comeback-yearly` and, with `?plan=quarterly` (same mechanism as acces-challenge), `challenge-comeback-quarterly`; same prices and bonuses as the acces plans, no sales window, success page `/4dcm/comeagain-challenge/merci/`. Their `checkoutIntro` asks for the same email as the old account.
- **Accounts:** old accounts and their content are kept; signing up with the same email reactivates the account at the Scale level.
- **Shared files:** same as acces-challenge; page-specific styles are in its own `<style>`.

## Rejoindre le Challenge (`/4dcm/rejoindre-challenge/`)

For people who were never OneTake customers, or who tried OneTake without staying. Sent by link (`noindex`).

- **Plans:** `challenge-join-yearly` and, with `?plan=quarterly` (same mechanism as acces-challenge), `challenge-join-quarterly`; same prices and bonuses as the acces plans, standard popup text, success page `/4dcm/rejoindre-challenge/merci/`. No sales window in the edge script: the deadline is per link.
- **Deadline:** `?sent_on=2026-11-21` (the day the email is sent; also `21/11/2026` or a date and time). The page closes after 3 full days, at midnight Paris time (sent Nov 21: closes at the end of Nov 24), then redirects to `/oto/too-late/`. `deadline.js` (in `<head>`) stores the date in `localStorage` (a newer link replaces it; without any, the first visit counts), injects the countdown bar and fills `[data-join-deadline]` with the closing day. `?unlockfor=1` disables the redirect and the bar.
- **Accounts:** the team creates them from the Userlist `Purchase` event; the buyer gets an email.
- **Shared files:** same as acces-challenge.

## Coaching Black Friday (`/4dcm/black-friday-coaching/`)

"Coachs et Formateurs : comment faire des ventes record pendant Black Friday": 90-minute recorded workshop, live group coaching on Wed Nov 18 (with replay), 3 Black Friday AI skills, plus everything in the Challenge. Same prices and Airwallex price IDs as the Challenge. French only (Weglot disabled), styled with `/4dcm/le-challenge/style.css` plus the folder's `style.css`.

- **Pages:** `offre/` (general audience, indexed), `clients/` (current customers, `noindex`, prorata box), `retour/` (former customers, `noindex`, "Depuis ton départ" section and the same-email popup text). Each has its own `merci/`. The folder's `index.html` redirects to `offre/`.
- **Plans:** `bf-coaching-yearly`/`-quarterly`, `bf-coaching-access-*` (clients), `bf-coaching-comeback-*` (retour). The checkout reuses the 3 Challenge bonus lines; the 0 € prices "Atelier Black Friday" and "Coaching live" go in `bonusPriceIds` (TODO in `LIVE_PLANS`).
- **Dates:** sales open Fri Nov 13; quarterly plans from Mon Nov 16 (last 2 days); every page closes after Tue Nov 17 23:59:59 Paris (countdown redirect to `/oto/too-late/`). `?unlockfor=1` keeps a page open: the edge script enforces the opening dates (`opensAt`) but has no `closesAt`, so a late buyer with that link can still pay. Keep in sync: `CONFIG` in `app.js`, `data-deadline` in the three pages, `BF_COACHING_*` in `edge-scripts/airwallex-checkout.ts`.
- **Preview:** `?preview_state=launch|quarterly` (display only).
- **Sales video:** none yet; the player markup is commented out in each hero. When adding it, also remove `hero-grid--novideo`.
- **Thank-you pages:** links to the workshop and the coaching session are sent by email; the pages say so and show the same three steps as the Challenge.

## Offre Black Friday 2026 (`/4dcm/black-friday/`)

"Mon offre INCROYABLE pour que ce Black Friday soit le plus rentable de ta vie": the 12 recorded Cercle Ateliers, La Sellette (monthly live group coaching with replay), the 28 courses (opened one at a time, the buyer's choice), OneTake Scale and everything in the Challenge. One page for everyone (current OneTake customers included; current Cercle members are left out of the campaign). French only (Weglot disabled), styled with `/4dcm/le-challenge/style.css` plus the folder's `style.css`. Success page `/4dcm/black-friday/merci/`.

- **Plans:** `bf-cercle-quarterly` (999 € HT every 12 weeks, featured), `bf-cercle-monthly` (399 € HT every 4 weeks) and `bf-cercle-yearly` (3 495 € HT / year, a link under the two cards), all shown from the opening. Price locked while the subscription is active, no commitment; buyers can switch to a longer cycle at the offer price by writing to support. The sandbox `monthly` cycle in `SANDBOX_CYCLES` is still TODO (sandbox tests of that plan fail until it is set).
- **Dates:** opens Fri Nov 27 00:00 Paris (`BF_2026_OPENS_AT`), closes after Mon Nov 30 23:59:59 Paris (countdown redirect to `/oto/too-late/`). `?unlockfor=1` still lets a late buyer pay for the quarterly plan only: the monthly and yearly plans are retired (`BF_2026_RETIRED_AT`), their Airwallex prices now belong to the Cercle. Keep in sync: `BF_2026_OPENS_AT`, `data-deadline` and the dates written in the page.
- **Headline:** split-tested with CrazyEgg; the `<h1>` holds the control version. The hero has no button to `#prix` on purpose: without a sales video, visitors read the offer before the price. For the same reason, the mobile sticky CTA stays hidden until the bottom of the offer section (`#offre`) is on screen (inline script at the end of `index.html`).
- **Credits (by hand, from the Userlist `Purchase` event):** Challenge buyers and OneTake customers get everything they paid in the last 3 months credited towards this purchase.
- **Values:** the course list total (29 708 €) and the value stack total (47 649 €) are written in the page: keep them equal to the sum of their rows.
- **Sales video:** none yet; the player markup is commented out in the hero. When adding it, also remove `hero-grid--novideo`.

**Thank-you pages:** every Challenge `merci/` page (`noindex`, including `/4dcm/black-friday-coaching/*/merci/` and `/4dcm/black-friday/merci/`) shows the same three steps: welcome survey (`https://onfire.onetake.ai/challenge/bienvenue`; `/4dcm/black-friday/merci/` has its own, `https://onfire.onetake.ai/r/bienvenue-dans-le-cercle`), Telegram group (`https://www.onetake.ai/challenge/telegram`) and the Temps Réel calendar (`https://www.onetake.ai/calendrier-sessions-live`). Keep them in sync.

## Le Cercle des Experts à Haute Valeur (`/sparta/le-cercle/`)

Public sales page of the 12-month group coaching, sold on application (Tally form, then a call). French only (Weglot disabled), styled with `/4dcm/le-challenge/style.css` plus the folder's `style.css` (accent `#E3AE28`; on light backgrounds, text uses the darker `--accent-2` to stay readable).

- **Name:** always "Le Cercle" or "Le Cercle des Experts à Haute Valeur", never followed by a year.
- **Price:** never shown on this page; the Tally form gives it at the end.
- **Dates:** applications close after Mon Jan 4, 2027 23:59:59 Paris: `data-closes-at` on the `cercle.js` tag, plus the dates written in the page. At the deadline, `cercle.js` sets `data-offer-state="closed"` on `<html>`: the form, countdowns and floating button give way to the closing message, and `[data-apply]` links stop working. The form stays for a visitor who is typing in it at that moment. `?preview_state=closed` previews it.
- **Form:** `?email=` and `?prenom=` are added to `data-tally-src` (hidden fields of the form, which must have these exact names in Tally); a value still holding an unrendered Liquid tag is ignored. Email links put them before the `#`: `/sparta/le-cercle/?email={{ user.email | url_encode }}&prenom={{ user.first_name | capitalize | url_encode }}#candidature`. Keep `embed=1` in the form URL: on our Tally domain, the iframe is resized to each form page only with it.
- **Workshop descriptions** (foldable, in the year timeline): copied from `/4dcm/acces-challenge/` and `/4dcm/black-friday/`; the two "Page de Vente & VSL" ones are specific to this page.
- **Sales video:** none yet; the player markup is commented out in the hero.

### Private pages (`renouvellement/`, `inscription/`, `merci/`)

`noindex, nofollow`, sent by link: never link to `renouvellement/` or `inscription/` from another page. Card payments through Airwallex.

- **Plans:** `cercle2027-1x`, `-3x`, `-mensuel` (`inscription/`, accepted new members); `cercle2027-membre-50-*` then `cercle2027-membre-25-*` (`renouvellement/`, 2026 members: same prices with a -50 % or -25 % coupon, kept on every payment and renewal). `1x` renews every year and `mensuel` every month until cancelled; `3x` stops after 3 monthly payments (`CERCLE_3X_DURATION`) and the team creates the renewal by hand.
- **Price IDs:** `CERCLE_PRICES` in `edge-scripts/airwallex-checkout.ts`. The yearly and monthly prices are former Black Friday 2026 prices, changed in Airwallex.
- **Dates (Paris):** `renouvellement/` goes from -50 % to -25 % after Dec 31, 2026 and closes after Jan 4, 2027; `inscription/` closes after Jan 13, 2027. Keep in sync: `data-switch-at` and `data-closes-at` on the `cercle.js` tag, the dates written in the pages, `CERCLE_*_CLOSES_AT` in the edge script (which refuses late checkouts).
- **Preview:** `?preview_state=early|open|closed` (display only).
- **Commitment box:** `<input data-commitment-for="BUTTON_ID">` on the monthly card; `cercle.js` keeps the button disabled until it is ticked.
- **Prefill:** `?email=` and `?prenom=` fill the payment popup.
- **Shared content:** the "Tout ce que tu reçois" list of `inscription/` and the guarantee box are the same as on the public page: keep them in sync.
- **Thank-you page:** `merci/ceremonie-bienvenue.ics` holds the welcome ceremony (Jan 14, 2027, 16:00 to 17:30 Paris); its date is also in the pages and in `MESSAGES.cercle` (`owner-notify.ts`).

## Embeddable checkout snippet

**Files:** `/assets/checkout/checkout-embed.js`, `/assets/checkout/checkout-embed.css`, `/assets/checkout/checkout-core.js`

A self-contained embeddable checkout form that can be loaded on any page (same domain or external). It shows a 2-step form that ends with a Paddle checkout popup, preserving all tracking and downsell behaviors from the main signup page.

### Architecture

- `checkout-core.js` — shared checkout logic (Paddle init, checkout opening, tracking, downsell) used by both `app.js` and the embed snippet. Exposes `window.oneTakeCheckout`.
- `checkout-embed.js` — the embeddable snippet (UI rendering, form flow, dependency loading). Dynamically loads all required scripts from `try.onetake.ai`.
- `checkout-embed.css` — self-contained styles, all classes prefixed with `otc-` to avoid collisions.

### Usage

```html
<div id="onetake-checkout"></div>
<script src="https://try.onetake.ai/assets/checkout/checkout-embed.js"
        data-plans="launch-monthly-trial,pro-monthly-trial"
        data-container="onetake-checkout"></script>
```

### Data attributes

| Attribute | Required | Default | Description |
|-----------|----------|---------|-------------|
| `data-plans` | No* | `launch-monthly-trial` | Comma-separated plan keys from `pricing-data.js`. Required in standard mode; defaults to `launch-monthly-trial` in minimalist and lightbox modes. |
| `data-container` | No* | — | ID of the mount element. Required unless using `data-trigger` in lightbox mode. |
| `data-minimalist` | No | — | Presence enables minimalist mode: email + CTA inline, no name/use-case/frequency fields, opens Paddle checkout directly |
| `data-lightbox` | No | — | Presence enables lightbox mode: renders only a CTA button; click opens a full-viewport overlay with headline, benefits, email, and submit |
| `data-lightbox-headline` | No | Translated `special.headline` | Override the eyebrow marketing headline in the lightbox |
| `data-lightbox-subheadline` | No | Translated trial-aware headline | Override the main action headline in the lightbox |
| `data-trigger` | No | — | CSS selector for existing element(s) to use as lightbox triggers (e.g. `.cta-button` or `#my-button`). Binds to all matching elements. When set, no trigger button is rendered and `data-container` is not required. Lightbox mode only. |
| `data-cta-1` | No | Translated button text | Button text for step 1 (or the only CTA in minimalist/lightbox trigger) |
| `data-cta-2` | No | Same as cta-1 | Button text for step 2 (ignored in minimalist and lightbox modes) |
| `data-success-url` | No | Plan's `successUrl` or `/onboarding/` | Post-purchase redirect URL |

### Minimalist mode

A compact inline layout (email field + CTA button side by side) that opens the Paddle checkout directly; no first name, use case, or frequency fields. Add `data-minimalist` to the script tag:

```html
<div id="onetake-checkout"></div>
<script src="https://try.onetake.ai/assets/checkout/checkout-embed.js"
        data-minimalist
        data-container="onetake-checkout"></script>
```

When `data-plans` is omitted in minimalist mode, it defaults to `launch-monthly-trial`. Multiple plans still produce a radio selector above the email row.

### Lightbox mode

A button-only layout for tight spaces. Only a CTA button is rendered in the container; clicking it opens a full-viewport overlay lightbox with a marketing eyebrow headline, a trial-aware action headline, benefit bullets, an email field, and a submit CTA that opens the Paddle checkout. Add `data-lightbox` to the script tag:

```html
<div id="onetake-cta"></div>
<script src="https://try.onetake.ai/assets/checkout/checkout-embed.js"
        data-lightbox
        data-container="onetake-cta"></script>
```

Both headlines are customizable via data attributes:

```html
<div id="onetake-cta"></div>
<script src="https://try.onetake.ai/assets/checkout/checkout-embed.js"
        data-lightbox
        data-plans="pro-monthly-trial"
        data-cta-1="Start editing now"
        data-lightbox-headline="Your videos, professionally edited"
        data-lightbox-subheadline="Try OneTake free for 7 days"
        data-container="onetake-cta"></script>
```

To attach the lightbox to existing buttons (e.g. on a Webflow page), use `data-trigger` with a CSS selector instead of `data-container`. The selector matches all elements with that class, so every CTA on the page opens the lightbox:

```html
<script src="https://try.onetake.ai/assets/checkout/checkout-embed.js"
        data-lightbox
        data-trigger=".cta-button"></script>
```

When `data-trigger` is set, no trigger button is rendered and `data-container` is not required. The `click` event on every matched element opens the lightbox (with `preventDefault` so `<a>` tags don't navigate). Works with any CSS selector: `.class`, `#id`, `[data-attr]`, etc.

When `data-plans` is omitted, it defaults to `launch-monthly-trial`. Multiple plans produce a radio selector inside the lightbox. The lightbox overlay is appended to `document.body` (not inside the container) so it covers the full viewport regardless of host page CSS. The downsell flow works inside the lightbox card after the Paddle checkout closes without purchase.

### Prices and VAT

All prices displayed in the embed (plan radio labels, downsell modal) are shown **exclusive of VAT**. The localized price comes from Paddle's `PricePreview` subtotal. A localized "excl. VAT" label is appended automatically (e.g. "HT" in French, "zzgl. MwSt." in German).

### Multi-plan radio selector

When `data-plans` contains multiple plan keys, a radio list appears between the name/email fields and the CTA button. Each option shows the plan tier name and payment conditions with localized prices via `Paddle.PricePreview()`. EUR fallback text is shown until the API responds.

When only one plan is provided, no radio list is shown.

### 2-step flow

1. **Step 1:** First name + email + optional WhatsApp number (see "Phone field") + (if multi-plan) plan selector + CTA
2. **Step 2:** Use cases multi-select + usage frequency dropdown + CTA
3. **After step 2 CTA:** Tracking fires, then Paddle checkout overlay opens

### Dependencies

The snippet dynamically loads from `try.onetake.ai`: `pricing-data.js`, `translations.js`, `tracking-params.js`, `cohort.js`, `tools.js` (tracking scripts), `checkout-core.js`, Paddle SDK, and Montserrat font.

### Relationship to app.js

`app.js` (the main signup page controller) also uses `checkout-core.js`. Any page loading `app.js` must load `checkout-core.js` first (see the script order in `index.html`). The embed snippet loads its own dependencies dynamically, so no manual script setup is needed.

## Survey thank-you pages

`/oto/survey-thanks/` (English, translated by Weglot) and `/oto/merci-sondage/` (French, written by hand, Weglot disabled): `noindex`, used as redirects after surveys. Keep their content in sync.

## Countdown bar

**File:** `/oto/countdown/countdown.js`

A self-contained sticky countdown bar that injects its own CSS and DOM. Add a single `<script>` tag in `<head>` — no `async` or `defer`.

```html
<script
  src="/oto/countdown/countdown.js"
  data-deadline="2026-05-29T22:00:00Z"
  data-redirect="/oto/too-late/"
  data-label="Offer closes in"
  data-label-hours="hours"
  data-label-min="min"
  data-label-sec="sec"
></script>
```

**Required attributes:**

| Attribute | Description |
|-----------|-------------|
| `data-deadline` | ISO 8601 UTC string for when the countdown ends |
| `data-redirect` | URL (absolute or root-relative) to redirect to on expiry |

**Optional attributes** (all have English defaults):

| Attribute | Default |
|-----------|---------|
| `data-label` | `"Offer closes in"` |
| `data-label-hours` | `"hours"` |
| `data-label-min` | `"min"` |
| `data-label-sec` | `"sec"` |
| `data-show-within` | Hours before deadline to start showing the bar. Bar is hidden until the deadline is within this window (e.g. `"48"` shows it only during the last 2 days). |
| `data-label-days` | Unit label for days (no default). When set, a days unit is shown while at least one day is left, and hours count from 0 to 23. When not set, hours keep counting past 24. |

The bar inserts itself as the first child of `<body>` and is `position: sticky; top: 0`, so it scrolls with the page and stays pinned at the top. When the deadline is reached the script calls `location.replace(data-redirect)`.

## YouTube lazy embed

**Files:** `/assets/youtube-thumbnails.css` and `/assets/youtube-thumbnails.js`

When a page embeds YouTube testimonial videos, use this lightweight pattern instead of loading iframes on page load. It displays a static thumbnail with a play button; clicking replaces the thumbnail with an autoplay iframe.

### Setup

Include both files on any page that uses YouTube embeds:

```html
<link rel="stylesheet" href="/assets/youtube-thumbnails.css">
<!-- ... -->
<script src="/assets/youtube-thumbnails.js"></script>
```

(Adjust the relative path based on the page's depth in the folder tree.)

### Usage

```html
<div class="youtube-player" data-id="YOUTUBE_VIDEO_ID"></div>
```

The script initializes all `.youtube-player` elements on `DOMContentLoaded`. For elements added dynamically after that (e.g. rendered by JS), call `initThumbs()` manually after inserting them into the DOM — see `bootcamps/mav/vpl1-secret/testimonials.js` for the pattern.

### Playlists

```html
<div class="youtube-player" data-id="VIDEO_ID" data-list="PLAYLIST_ID" data-index="1"></div>
```

## Email fields and useBouncer

`tools.js` loads useBouncer, which checks every email field on the page and shows its validation message (about 44 px tall) right under the field. Every email field must leave at least 50 px of free space below it, so the message never covers the next field or the submit button: give the field a bottom margin of 50 px, or put a short text label in that space. Also give the input the `bouncer` class, like the other forms. Examples: `.awx-field--email` in `/assets/airwallex/airwallex-checkout.css`, `.mc-field--email` in `/masterclass/masterclass.css`, `.signup__cta-label` in `/try-free/style.css`.

## Standard footer

Every landing page ends with this footer. Copy the version matching the page language. Copy rules apply: OneTake is "an AI agent" (never a tool, software or platform), no em dashes, no separator lines. The Meta/Google disclaimer is required on every page, since traffic comes from Instagram, Facebook, Google and YouTube ads and links.

### English

```html
<footer>
  <div class="footer-inner">
    <p>By signing up, I agree to the <a href="https://www.onetake.ai/terms-of-service" target="_blank">Terms of Service &amp; Refund Policy</a> and the <a href="https://www.onetake.ai/privacy-policy" target="_blank">Privacy Policy</a>.</p>
    <p>Do you have an audience of entrepreneurs? You can <a href="https://onetake.firstpromoter.com/signup/40830" target="_blank">become an affiliate of OneTake AI and earn recurring commissions</a>.</p>
    <p><strong>What is OneTake?</strong></p>
    <p><strong>OneTake AI turns raw videos into professional presentations.</strong> To help experts, trainers, coaches and authors create and publish their video content, we've created <a href="https://www.onetake.ai" target="_blank">OneTake, the first AI video editing agent</a>.</p>
    <p>Useful links: <a href="https://www.onetake.ai/blog" target="_blank">OneTake's Blog</a> · <a href="https://welove.onetake.ai/" target="_blank">Wall of Love (reviews)</a> · <a href="https://docs.onetake.ai/en/" target="_blank">FAQ &amp; Docs</a></p>
    <p><strong>Who came up with the idea?</strong></p>
    <p>Sébastien Night, our CEO, is the founder of the Free Entrepreneur Movement. Since 2010, this organization has helped more than 300,000 entrepreneurs in 41 countries grow their business. <strong>After producing and editing thousands of videos himself over 15+ years, Sébastien decided to create an AI agent that would be both incredibly powerful and utterly easy to use: OneTake.</strong></p>
    <p>To contact Sébastien and his team, <a href="https://www.onetake.ai/contact" target="_blank">simply click here</a>.</p>
    <p class="footer-disclaimer">This site is not part of the Facebook, Instagram or Google websites, and is not endorsed by Meta Platforms, Inc. or Alphabet Inc. in any way. Facebook and Instagram are trademarks of Meta Platforms, Inc. Google and YouTube are trademarks of Google LLC.</p>
  </div>
</footer>
```

### French

```html
<footer>
  <div class="footer-inner">
    <p>En m'inscrivant, j'accepte les <a href="https://www.onetake.ai/terms-of-service" target="_blank">Conditions d'utilisation et la Politique de remboursement</a> ainsi que la <a href="https://www.onetake.ai/privacy-policy" target="_blank">Politique de confidentialité</a>.</p>
    <p><strong>Qu'est-ce que OneTake ?</strong></p>
    <p><strong>OneTake AI transforme des vidéos brutes en présentations professionnelles.</strong> Pour aider les experts, les formateurs, les coachs et les auteurs à créer et à publier leur contenu vidéo, nous avons développé <a href="https://www.onetake.ai" target="_blank">OneTake, le premier agent IA de montage vidéo</a>.</p>
    <p><strong>Qui a eu cette idée ?</strong></p>
    <p>Sébastien Night, notre PDG, est le fondateur du Mouvement des Entrepreneurs Libres, une organisation qui a aidé depuis 2010 plus de 300 000 entrepreneurs dans 41 pays à développer leur activité. <strong>Après avoir lui-même produit et monté des milliers de vidéos pendant plus de 15 ans, Sébastien a décidé de créer un agent IA à la fois incroyablement puissant et d'une simplicité d'utilisation absolue : OneTake.</strong></p>
    <p>Pour contacter Sébastien et son équipe, <a href="https://www.onetake.ai/contact" target="_blank">il suffit de cliquer ici</a>.</p>
    <p class="footer-disclaimer">Ce site ne fait pas partie des sites Facebook, Instagram ou Google, et n'est en aucun cas approuvé par Meta Platforms, Inc. ou Alphabet Inc. Facebook et Instagram sont des marques de Meta Platforms, Inc. Google et YouTube sont des marques de Google LLC.</p>
  </div>
</footer>
```

Pages that use `translations.js` (e.g. `/onboarding/`) read the same text from the `onboarding.footer.*` keys, including `onboarding.footer.disclaimer`, in all 8 languages. Weglot-translated pages use the English version and let Weglot translate it.

## Free trial landing page (`/try-free/`)

Mobile-first free trial page (`launch-monthly-trial`) for all traffic, including Manychat DMs on Instagram. Written in English and translated by Weglot.

- **Former URL:** the page used to live at `/instagram/`, which now only redirects here and keeps every URL parameter and the anchor. Links already sent use it: never delete it.
- **`?plan=` and `?product=`:** this page only sells `launch-monthly-trial`, so a link with either parameter is sent to the signup page (`/`), which honors them. `special-offer.html` in this folder is an older redirect to the same signup page.
- The signup form is prefilled from `?first_name=`, `?email=` and `?telephone=` (`prefillFromUrl()` in `app.js`); a value still holding an unrendered Liquid tag is ignored. The optional WhatsApp field (see "Phone field") has its error message in `#messages`.
- Never write new checkout logic: every CTA outside the form uses `.js-go-to-form`, which sends the visitor to the existing form.
- Weglot translates each block element as one sentence and moves inline tags around in the translation. Never put a label (a name, a screen-reader prefix) inline inside a translated sentence; give it its own block element.
- In the feature cards, premium options (gaze correction, background removal) always carry a "Try once free" label, and anything reserved for higher plans carries "Higher plans". The "Editing complete" checklist has no labels.
- Comparison and calculator amounts are always marked up as `.money` elements (or `[data-calc]`), never as bare text: `app.js` shows them in dollars, or in euros (same numbers) on the French, Spanish and Italian versions.
- **Other pages share this page's content and code.** When you edit the copy, sections, prices, FAQ or checkout markup of `/try-free/`, update them the same way (and the other way around):
  - `/masterclass/traffic/check-your-inbox/` (English) and `/masterclass/trafic/confirmation/` (French) sell the same 3-day trial: they repeat this page's sections (same IDs, classes and `VIDEO_SLOTS`) and load `try-free/style.css` and `try-free/app.js` directly. Both leave out everything about translation and dubbing.
  - `/masterclass/traffic/watch/` and `/masterclass/trafic/offre/` reuse its sections for the Scale yearly/quarterly offer. They have no signup form: `try-free/app.js` then skips its form, Paddle and sticky bar setup, which `masterclass/offer.js` handles instead.
  - `try-free/app.js` must keep working without Weglot (it falls back to `<html lang>`) and without the signup form.
- On desktop (768px and up), five sections are wider than the mobile column, through modifier classes in `style.css`: `section--checklist` (each step on one line), `section--story`, `section--reviews` (full-width wall), `section--fit` and `section--faq` (two columns from 960px). Keep these classes on the same sections in every page listed above.
- `try-free/legacy.html` is an archive: never link to it. It still loads the shared scripts (`tools.js`, `checkout-core.js`...), so changes to those also affect it.

## Masterclass funnels (`/masterclass/`)

Two registration funnels for Sébastien's free masterclass, written by hand (Weglot is disabled with `window.__disable_weglot = true` before `tools.js`):

| | English (prerecorded) | French (live, every Thursday at 20:00 Paris time) |
|---|---|---|
| Page 1: registration (indexed) | `/masterclass/traffic/` | `/masterclass/trafic/` |
| Page 2 (`noindex`) | `/masterclass/traffic/check-your-inbox/` | `/masterclass/trafic/verifiez-vos-emails/` |
| Page 3: link in the email (`noindex`) | `/masterclass/traffic/watch/` (includes the offer) | `/masterclass/trafic/confirmation/` |
| Offer after the live (`noindex`) | (on the watch page) | `/masterclass/trafic/offre/` |

- **Status:** the French funnel is live. The English funnel is offline (`live: false` in `traffic/config.js`): `masterclass/live-guard.js`, loaded in `<head>` after `config.js`, redirects every page to `offlineRedirectUrl` (`/try-free/`); `?preview=1` bypasses it. Its page 1 carries a `noindex` tag while offline.
- **Config:** every changeable value (emails, video URLs, offer, proof screenshots, session time) lives in `config.js` in each funnel folder. Never hardcode them in the markup. Never show a placeholder in production: an empty video URL hides its player (and a video with `days`, e.g. the French replay on `[0, 1]`, counts as empty outside those weekdays in the session time zone), `[data-mc-show-if="path"]` shows an element only once that config value is set and `[data-mc-hide-if="path"]` does the opposite (e.g. the French offer page headline while the replay is missing). Unconfirmed texts stay out of the pages until confirmed. Each folder's `PLACEHOLDERS.md` lists what is still missing.
- **Shared files:** `masterclass.css` (styles), `masterclass.js` (forms, config bindings, proof grid, join button), `session-date.js` (next French session and time zone helpers). Load order on every page: `config.js`, `session-date.js`, `masterclass.js` (offer pages: `config.js`, `session-date.js`, `offer-deadline.js`, `masterclass.js`, `offer.js`, all in `<head>`).
- **Prefill:** every registration form (`form.mc-form`) is prefilled from `?first_name=` and `?email=` (and `?telephone=`); a value still holding an unrendered Liquid tag is ignored.
- **WhatsApp number:** every registration form has the optional phone field (see "Phone field"), sent to the proxy as `telephone`; its error message is `messages.telephone` in each `config.js`. It is saved with the lead in the browser, so the offer pages and the trial form of page 3 reuse it.
- **Leads:** forms POST to the Userlist proxy (`edge-scripts/userlist-proxy.ts`) with `Accept: application/json`, `event=CompleteRegistration`, `language`, `masterclass_slug=traffic` and, in French, `attends_masterclass_on` (ISO 8601 UTC of the session). The proxy answers JSON in that mode, so the page can show an inline error; plain HTML forms still get the 302 redirect. Only `Lead`, `CompleteRegistration` and `FormSubmit` events are allowed.
- **Variant `/masterclass/trafic/recherche/`** (`noindex`, canonical to `/masterclass/trafic/`): same funnel and config (`../config.js`), different angle. Compare it with page 1 through the UTMs of the ad links; it adds no tracking value of its own. After registration, `masterclass.js` replaces the form with `<template id="mcStep2Template">`: optional questions sent to the proxy with `event=FormSubmit` and saved on the Userlist user. Choice values are English slugs (multiple choices as comma-separated slugs) or numbers: `audience_size` is the top of the range (0, 100, 1000, 10000, 100000, 1000000) and `estimated_volume` reuses the signup form's video frequency field (videos per year: 365, 150, 50, 25, 10, 1, 0); the allowed values live in `QUALIFICATION_CHOICES` in `edge-scripts/userlist-proxy.ts`, so add a new option there as well as in the page. It also fires the Plausible goal `formSubmit`, the same goal as the signup form. Whatever happens, the visitor then goes to page 2.
- **Layout variants `/masterclass/trafic/1/` and `/masterclass/trafic/2/`** (`noindex`, canonical to `/masterclass/trafic/`): same funnel, config (`../config.js`), copy and forms as page 1, laid out like the former Systeme.io pages. `/1/` copies `yes.onetake.ai/webinaire-fr`: every CTA (`[data-mv-open]`) opens the registration popup. `/2/` copies `yes.onetake.ai/webinaire-direct-fr-fb`: the form is on the page (`#inscription`) and the bottom CTA scrolls to it (`[data-mv-scroll]`). Both show the same form in a popup on exit intent (desktop only, once per browser session). Shared files: `masterclass/variants.css` (classes `mv-`, `mv1-`, `mv2-`) and `masterclass/variants.js`, loaded after `masterclass.js`. When you change page 1's copy, update these two pages too. Compare them through the UTMs of the ad links.
- **Tracking:** after Userlist accepts a lead, the page fires the FirstPromoter referral (`fpr('referral', { email })`, as on `/try-free/`) and the Plausible goal `CompleteRegistration` (props `language`, `masterclass_slug`) before going to page 2. The edge script also sets the user property `Register_to_a_webinar_on` (UTC time of the registration) on every `CompleteRegistration`.
- **Affiliates and UTMs:** affiliate links use `?ref=` (FirstPromoter). The forms send `ref` as `referred_by`, plus `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` and `utm_channel`; the edge script saves them on the Userlist user (last touch: a new value replaces the old one, an empty value never erases it) and on the `CompleteRegistration` event. The last link with any of these parameters is remembered for 30 days in the browser (`localStorage`), so a visitor who registers later without them is still attributed.
- **Offer pages** (`masterclass/offer.js`, `masterclass/offer-deadline.js`, settings in `MASTERCLASS_CONFIG.offer`):
  - Two plans, `scale-yearly-offer` (999 a year) and `scale-quarterly-offer` (299 a quarter) from `pricing-data.js`. Mark prices with `data-offer-price="yearly|quarterly"`: `offer.js` adds the Paddle price ID from `pricing-data.js`, then `price-localizer.js` localizes them. Values of bonuses are `.money` amounts ($ in English, same numbers in € in French).
  - CTA blocks are cloned from `<template id="offerCtaTemplate">` into every `[data-offer-cta]`; the selectors stay in sync. Every checkout button first opens the buyer popup (first name, email, optional WhatsApp number), always shown and prefilled from `?first_name=` / `?email=` / `?telephone=` or the lead saved in the browser; its copy lives in `offer.form` in each `config.js`. The popup saves the lead and fires the FirstPromoter referral, then checkout goes through `checkout-core.js`, so the abandoned checkout carries the buyer's details.
  - `/oto/` is the only other page that opens Paddle without a form, on purpose: it is a one-click upsell right after a purchase, with the email from `?email=`.
  - Deadlines: English, 6 days after `?registered_on=` (the earlier of the URL and stored values) at midnight in the visitor's time zone; French, the Wednesday after the Thursday live (or after `?attends_masterclass_on=`) at midnight Paris time. Dates in the URL can be ISO 8601 or Userlist's email format (`2026-10-08 18:00:00 UTC`); without an offset they are read as UTC. After the deadline the page redirects to `expiredRedirectUrl` (`/oto/too-late/`); `?unlockfor=1` previews without the redirect.
  - English reveal: the sales content (`#offerContent`) is hidden for `revealAfterSeconds` (270) of time on page, unless `?offer=1` or a previous unlock (stored in `localStorage`).
  - Tests: `/masterclass/tests/offer-deadline.test.html`.
- **Session date:** always use `masterclassSession.next()` / `formatFr()` from `session-date.js`, never a date computed elsewhere. The cutoff (default Thursday 21:00) is in the config. Thursdays with no live go in `session.skip` (`'YYYY-MM-DD'`, Paris date) in `trafic/config.js`: `next()` moves on to the following Thursday that is not skipped, so the form, the displayed dates, the countdown and the join button all follow. The offer deadline (`offer-deadline.js`) ignores the list. Tests: open `/masterclass/tests/session-date.test.html` in a browser; all tests must pass.
- **French page 3 countdown:** `masterclass.mountSessionCountdown()` injects `/oto/countdown/countdown.js` with the session start as `data-deadline` and the live URL as `data-redirect`, so visitors are sent to the live when it starts (or immediately if they open the page during the session).
- **Accounts scanner (page 1):** `masterclass.js` renders `MASTERCLASS_CONFIG.profiles` into `#mcScan`. Screenshots live in `/masterclass/images/` (288x640 JPEG). That folder's `index.html` redirects to `/masterclass/traffic/`, so the folder is never listed.
- **Email subject on page 2:** `email.subject` keeps the Userlist Liquid tag `{{ user.first_name | capitalize }}`; the page replaces it with the visitor's first name (or drops it when unknown).
- **Copy:** in this funnel only, "our AI" / "notre IA" is allowed. French typography: non-breaking space (`&nbsp;`) before `:`, `;`, `!`, `?` and inside « guillemets ». Highlight key headline words with `<span class="hl">`.
