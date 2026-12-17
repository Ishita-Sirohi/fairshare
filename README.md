# 🍕 FairShare – Split bills, not friendships

A bill-splitting web app for trips, hostels and flatmates. Add your friends, log who paid for what, and FairShare tells you **exactly who should pay whom, using the fewest payments.**

**🔗 Live demo:** https://Ishita-Sirohi.github.io/fairshare/

!\[FairShare desktop screenshot](screenshots/desktop.png)

## The problem

After a group trip or a month of hostel expenses, nobody remembers who paid for what. Settling up usually takes a messy WhatsApp thread and lots of back-and-forth payments. For example, if A owes B, B owes C, and C owes A, that's three payments where one or two would be enough.

## Features

* 👥 **Multiple groups**: keep separate groups for "Goa Trip" and "Hostel Room 204"
* 🧾 **Add, edit and delete expenses** with a description, amount and payer
* ⚖️ **Equal or custom splits**: split equally among selected people, or assign exact amounts (with a live "₹X left to assign" check)
* 📊 **Live balances**: see who gets money back and who owes money
* 🤝 **Smart settle-up**: the fewest payments needed to clear all debts
* 💸 **Mark as paid**: record a payment, and the balances update right away
* 📋 **Copy a summary for WhatsApp** with one click
* 💾 **Works offline**: data is saved in your browser's localStorage, and no account is needed
* 🌐 **4 languages**: English, हिन्दी (Hindi), Deutsch (German), Français (French), switchable at any time
* ➕➖ **Clear balances**: `+₹3,900 gets back` / `−₹700 owes`
* 🏞️ **Animated trip scene** in the background: a sunset sky, a plane flying the trip route past monuments (Delhi, Agra, Paris, Berlin, London), a café, a beach, and a scooty, auto and car full of friends on the road

  * Move your mouse and the layers shift at different depths (parallax)
  * Click a vehicle and it honks and zooms ahead
  * The road sign shows your current group as the "Next stop"
  * Respects the *reduced motion* accessibility setting
* 📱 **Mobile-friendly**, keyboard-accessible design

## How it works

### 1\. Net balances

For every expense, the payer's balance goes **up** by the full amount, and each person in the split has their balance go **down** by their share.

> Rahul pays ₹300 for Rahul, Priya and Aman → Rahul \*\*+₹200\*\*, Priya \*\*−₹100\*\*, Aman \*\*−₹100\*\*

The balances always add up to exactly 0. The test suite checks this.

### 2\. Settle up (greedy algorithm)

1. Split people into **creditors** (balance > 0) and **debtors** (balance < 0), sorted biggest first.
2. The biggest debtor pays the biggest creditor `min(debt, credit)`.
3. Whoever reaches 0 is done; repeat with the next person.

Every payment clears at least one person, so it needs **at most n − 1 payments** and runs in **O(n log n)**.

> \*\*Limitation:\*\* finding the \*absolute\* minimum number of payments is NP-hard in general (it relates to partitioning people into zero-sum subgroups). The greedy approach is fast and gives a near-optimal answer for real groups.

### 3\. Money stored as integer paise

JavaScript decimals aren't exact (`0.1 + 0.2 !== 0.3`), so all amounts are stored as **integer paise** (₹1 = 100 paise). When ₹100 is split 3 ways, the leftover paisa goes to one person (₹33.34 + ₹33.33 + ₹33.33), so totals always match exactly.

## Tech stack

* HTML, CSS, vanilla JavaScript (no frameworks)
* Hand-drawn SVG + CSS animations for the background scene (GPU-friendly `transform` animations)
* `localStorage` for saving data and the chosen language
* Node.js `assert` for unit tests
* Hosted on GitHub Pages

## Project structure

```
fairshare/
├── index.html          # Page layout
├── style.css           # Dark, cartoon-style theme + responsive layout
├── logic.js            # Pure logic: balances, splitting, settle-up, validation
├── i18n.js             # All UI text in English, Hindi, German and French
├── scene.js            # Animated, interactive SVG trip background
├── app.js              # UI: state, rendering, language, events, localStorage
├── tests/
│   └── logic.test.js   # Unit tests for logic.js
└── screenshots/
```

The **logic is kept separate from the UI** (`logic.js` has no DOM code), so it can be tested on its own with Node.

## Translations (i18n)

All text lives in `i18n.js` as key → sentence tables, one per language, with placeholders such as `'{name} joined the group 👋'`. Validation errors come back from `logic.js` as **codes** (e.g. `customSum`) rather than English sentences, so the UI can show them in any language. A test checks that **every language has every key with the same placeholders**, so a missing translation is caught right away.

## Run it locally

```bash
git clone https://github.com/Ishita-Sirohi/fairshare.git
cd fairshare
# Open index.html in your browser – that's it!
```

### Run the tests

```bash
node tests/logic.test.js
```

The 15 tests cover rupee/paise conversion, uneven splits, custom splits, input validation, translation completeness, and a **random stress test** of 500 groups, which checks that balances always add up to 0 and that settle-up uses at most n − 1 payments.

## Security

All user-entered text (names, descriptions) is inserted with `textContent`, never `innerHTML`, so a name like `<img src=x onerror=alert(1)>` is shown as plain text and can't run code (XSS protection).

## Future improvements

* \[ ] Expense categories with a spending pie chart
* \[ ] Day / night toggle for the background scene
* \[ ] Export / import a group as a JSON file
* \[ ] Share a group via a link
* \[ ] Backend + login so friends can add expenses from their own phones
* \[ ] UPI payment links for each settle-up payment

## Author

**Ishita** – B.Tech, Graphic Era
[GitHub](https://github.com/YOUR-USERNAME) · [LinkedIn](https://linkedin.com/in/YOUR-PROFILE)

