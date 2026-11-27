# TodoPulse — Polar.sh Billing & License Key Setup ($0/mo MoR)

TodoPulse reuses the live **$0/month Polar.sh** organization **`bani`** (`c9b3a57f-c07f-4f81-b9b8-aa9f5b497a1e`) and Polar's public Customer Portal License Keys API. **Zero secret API keys are shipped in the VS Code extension.**

---

## Step 1: Create the TodoPulse License Key Benefit
1. Open [polar.sh/dashboard/bani](https://polar.sh/dashboard/bani) → **Products → Benefits → + New Benefit**.
2. Select **License Keys** and configure:
   - **Description:** `TodoPulse Pro License (Up to 3 machines)`
   - **Prefix:** `TODOPULSE`
   - **Activation Limit:** `3` (allows use across up to 3 personal machines; seats can be freed anytime via `TodoPulse: Deactivate License`)
   - **Expiration:** `Never` (Polar automatically revokes keys on canceled monthly subscriptions)
3. Save the benefit.

---

## Step 2: Create TodoPulse Pro Products
Go to **Products → + New Product** in `bani` and create:

1. **TodoPulse Pro — Early Bird (Perpetual One-Time)**
   - **Pricing:** One-time purchase — **$12 USD**
   - **Benefits:** Attach `TodoPulse Pro License (Up to 3 machines)`
2. **TodoPulse Pro — Solo Perpetual (One-Time)**
   - **Pricing:** One-time purchase — **$15 USD**
   - **Benefits:** Attach `TodoPulse Pro License (Up to 3 machines)`
3. **TodoPulse Pro — Monthly (Optional)**
   - **Pricing:** Recurring Monthly — **$4 USD / month**
   - **Benefits:** Attach `TodoPulse Pro License (Up to 3 machines)`

---

## Step 3: Generate Checkout Links
1. Go to **Products → Checkout Links → + New Checkout Link**.
2. Generate links for:
   - **TodoPulse Pro — Early Bird ($12)** → set as `POLAR_CHECKOUT_URL_EARLY_BIRD`
   - **TodoPulse Pro — Solo Perpetual ($15)** → set as `POLAR_CHECKOUT_URL_LIFETIME`
   - **TodoPulse Pro — Monthly ($4/mo)** → set as `POLAR_CHECKOUT_URL_MONTHLY`
3. Copy `.env.example` to `.env` inside `products/todopulse/` and paste the live `https://buy.polar.sh/...` URLs.
4. Update the checkout URL constants in `products/todopulse/app/src/extension.ts` and `products/todopulse/website/index.html` before packaging `.vsix`.

---

## Step 4: Verify Activation Flow
1. Issue a test key from **Products → Benefits → License Keys** in Polar Dashboard.
2. In VS Code, run **Command Palette → `TodoPulse: Activate Pro License`** and paste the `TODOPULSE-...` key.
3. Verify Git-Blame filtering, Tech-Debt Dashboard, and Sprint Export unlock immediately, and `TodoPulse: Deactivate License` frees the machine slot.
