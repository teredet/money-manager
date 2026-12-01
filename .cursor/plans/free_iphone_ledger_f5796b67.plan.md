---
name: Free iPhone ledger
overview: "Keep one shared Supabase database on the free tier so the same books open on an iPhone, another phone, and a PC. The site stays a free static file, and charts are drawn in the browser."
todos:
  - id: shared-db
    content: Keep Supabase as the only copy of the books, with the existing login on every device
    status: pending
  - id: transfers-wealth
    content: Add transfers between accounts and a wealth snapshot on every balance change, stored in Supabase
    status: pending
  - id: charts
    content: Fill Reports with SVG charts for expenses, income versus expenses, and wealth
    status: pending
  - id: backup-iphone
    content: Add JSON export/import and iPhone home-screen polish
    status: pending
isProject: false
---

# Free ledger on every device you use

The same site, the same login, the same rows. An iPhone, another phone, and a PC are just three browsers pointed at one free database you already use.

```mermaid
flowchart LR
  iphone[iPhone]
  other[Other phone]
  pc[PC browser]
  app[Vue app]
  db[Supabase free]
  pages[Cloudflare Pages]
  iphone --> app
  other --> app
  pc --> app
  pages -.->|app files only| app
  app -->|read and write| db
```

A phone-only database cannot do this. IndexedDB on the iPhone is invisible to the PC. The shared copy is [src/supabase.js](src/supabase.js), which [src/data/accounts.js](src/data/accounts.js) and [src/data/transactions.js](src/data/transactions.js) already call. Login in [src/components/AuthScreen.vue](src/components/AuthScreen.vue) stays: you sign in once per device, and each device reads and writes that project.

## What you get

- **Expenses and income.** Already recorded. A transfer between your own accounts is a third kind: it moves a balance and does not show up as spent or earned. The other device sees it on the next load.
- **Wealth.** Sum of account balances in UAH, using the same conversion as [src/components/pages/Dashboard.vue](src/components/pages/Dashboard.vue). Each balance change writes a snapshot (date, total, split by account) into Supabase, so the wealth line is the same on the PC and the phone.
- **Diagrams, drawn as SVG in the page.** No chart service. [src/components/pages/Reports.vue](src/components/pages/Reports.vue) is empty today. It becomes a donut of expenses by category, bars of income against expenses by month, and a line of wealth over time. Tapping a slice opens the transaction list you already have.

Money math stays in [src/money.js](src/money.js) and [src/data/validate.js](src/data/validate.js). Amounts stay integer minor units. Categories stay the lists already in code.

Rates stay in [src/rates.js](src/rates.js): National Bank of Ukraine and a BTC price, both free and keyless. The latest rates are cached in the browser so a chart can still render if that request fails.

## iPhone, other phone, PC

[vite.config.js](vite.config.js) already has a standalone manifest and icons. On the iPhone: Safari, Share, Add to Home Screen. The other phone does the same. The PC just opens the site. No App Store account.

Saving needs a network, because the saved copy lives in Supabase. Opening the app on any device shows that copy, not a private file on one phone.

## Cost stays zero

- Cloudflare Pages (or GitHub Pages) hosts the `vite build` output. It stores no transactions.
- Supabase free tier is the database and the login. One personal project is inside that tier: the storage limit is 500 MB, and a private ledger will not approach it.
- The free project pauses after about a week with no requests. Your rows stay. Restoring it is a click in the Supabase dashboard, still free. Using the app from the phone or the PC during the week keeps it awake.
- Settings gets Export and Import of one JSON file. That file is your own backup if you ever leave Supabase. It is not how devices sync.

Nothing here has a monthly bill: no paid database, no chart SaaS, no Apple Developer Program.
