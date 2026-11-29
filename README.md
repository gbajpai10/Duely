# Dakshina ₹

*दक्षिणा: fees, collected gracefully.*

A free, phone-first fee tracker for gyms, schools, tuition classes and any business that collects regular fees: dance, music, yoga, hostels, rent, society maintenance.

Live app: **https://gbajpai10.github.io/Dakshina/**

## What it does

- **Templates to start fast:** Gym & fitness, School, Tuition & coaching, or *My own business*. Each comes with ready-made fee plans, the details you keep per person (batch, trainer, class, roll no.…), and reminder messages in English or Hindi. Everything can be changed later in Settings.
- **Members / students:** plan, fee, how often it repeats (monthly, 3 / 6 / 12 months, one time), next due date, parent or guardian, notes. Add one by one, pick from phone contacts (Android Chrome), or paste a list from Excel.
- **Collect:** record cash, UPI, card or bank payments. Part payments and advance payments are handled: the app works out how many periods a payment covers and moves the next due date.
- **Receipts:** numbered receipts, sent on WhatsApp / SMS or printed / saved as PDF.
- **Reminders:** people show up a few days before their due date (you choose how many) and stay until they pay. Late payers come back every few days. Each message has the name, amount, due date and, if you add a UPI ID, a **pay link** that opens a page with a UPI QR code and a *Pay with any UPI app* button with the amount filled in.
- **Send one by one:** a queue that opens WhatsApp with each message ready. Tap send, come back, next.
- **Reports:** collected per month, outstanding, by payment mode and plan, CSV download for Excel / Google Sheets.
- **Two ways to use it:** start instantly on one phone with no sign-up, or sign in (Google / email) to sync across devices and add staff with a join code. Signing in moves the phone's data to the account.

## About fully automatic messages

Right now messages go out from the owner's own WhatsApp / SMS app with one tap each. This is free and works today. For messages that send themselves on a schedule, the app needs:

1. a WhatsApp Business API number (Meta directly, or a provider such as Interakt, AiSensy or Wati) with approved *utility* templates, which Meta charges for per delivered message;
2. for SMS in India, a DLT-registered sender ID and templates, plus a gateway like MSG91 or Twilio;
3. a scheduled job (Firebase Cloud Functions, on the pay-as-you-go plan) that runs each morning.

The message templates in the app are written so they can be submitted as utility templates later.

## Setup (once)

Dakshina shares the Firebase project used by Shubh Muhurat (`shubh-muhurat-c7c19`), with its own `dk_*` collections. Sign-in providers and the `gbajpai10.github.io` authorized domain are already set up there.

**Only one step is needed for sign-in / sync to work:** Firebase console → Firestore Database → **Rules** → replace everything with [`firestore.rules`](firestore.rules) → **Publish**. That file contains the rules for *both* apps (the same file is in the Shubh-Muhurat repo), so pasting it never breaks the other app.

The no-sign-up mode needs no setup at all.

## Data protection

| Data | Who can read | Who can write |
|---|---|---|
| A business and its members, payments, reminder log | Its owner and staff | Owner and staff; only the owner can change staff, the join code or delete the business |
| Staff join codes (`dk_invites`) | Signed-in users, one code at a time | The business owner |
| No-sign-up mode | Only this browser on this phone | Same |

## Files

- `index.html`, `app.js`: the app
- `store.js`: data layer (this phone, or Firestore)
- `templates.js`: business templates, plans and messages
- `pay.html`: the UPI pay page linked from reminders (QR code by [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT)
- `firestore.rules`: database security rules for the shared Firebase project
- `config.js`: Firebase web config (not secret)
