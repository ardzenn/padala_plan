# P1-1 Help Center and Tutorial Copy Drafts

**Wave:** 2  
**Gate item:** `P1-1`  
**Status:** Draft copy only. These pages are **not** published in the live app.  
**Sources inspected:** live Help Center at [https://padalaplan.asia/help](https://padalaplan.asia/help), live **Tutorials** tab, landing page, signed-in Send / Family View labels, and this repo’s Help Center shell (`src/components/HelpCenter.tsx`).  
**Repo note:** `src/data/helpDocs.ts` is imported by Help Center but is not present on `main` (the `data` ignore rule). Live Help Center articles were used as the current published copy.

PadalaPlan is a manual OFW remittance **record** tracker. Padala means money remittance sent home. These drafts keep that meaning. They do not describe parcel delivery, money movement, bank verification, or financial advice.

Use the live button names below. Where current Help Center or Tutorial copy uses an older name, the draft follows the live screen and lists the mismatch.

---

## 1. Live screen names these drafts must match

| Live name | Where it appears | Current Help / Tutorial mismatch |
| --- | --- | --- |
| **Try Interactive Demo** | Landing | — |
| **Practice mode · fictional records only** | Demo banner | Help Center says “Practice mode” / “fictional records” |
| **Sign in** | Top bar | Quickstart and Family View article say “Sign in / Sync” |
| **Register (OFW)** / **Create OFW household** | Account modal | — |
| **Join Family** / **Join household** | Account modal | Family View article says “Join with Invite Code” |
| **Account & Family Sync** | Account modal eyebrow | Still accurate |
| **Generate invite code** | Account modal | Tutorials say “Generate Household Invite Code” |
| **Settings → Household & Invite Code** | Settings | Tutorials use this path |
| **OFW Sender** / **Family View** / **Tutorials** / **Help Center** / **Settings** | Top nav | Help Center still describes an older three-tab header |
| **Overview** / **Rates & SMS** / **Share summary** | Sender tabs | Sender article says “Rates & Receipt” |
| **Add record** / **Type estimate** / **Paste receipt** | Signed-in Send | Practice mode shows **+ Log Padala** and **Paste transfer receipt** |
| **Save estimated transfer** / **Log This Transfer** | Signed-in forms | Matches Tutorials guide 01 |
| **Confirm money received** / **Kumpirmahin ang padala** | Signed-in Family View | Help Center still says “reports what arrived” without the card title |
| **Not received yet** / **Hindi pa natatanggap** | Confirmation card | Matches Tutorials |
| **Save amount received** / **Save not received report** | Confirmation card | Not named in current Help Center |
| **Correct reported amount** / **Save corrected report** | Confirmation card | Tutorials say “corrections preserve earlier reports” |
| **Next unpaid bill on your list** / **Susunod na hindi pa bayad** | Family View | Family View article says “which bills are due next” |
| **Mark as paid after paying** | Next unpaid card | Bills article says “checkboxes” |
| **Mark Paid + Add Receipt** / **Confirm Paid** | Bills list | Matches Family View |
| **Savings Progress** | Family View | No “Planned vs Actual Savings” heading on screen |
| **Planned allocation (separate from recorded savings)** | Family View | Matches the live savings distinction |
| **Optional public summary link** / **Create 7-day public link** / **Revoke link** | Signed-in share | Digest article is close; practice mode cannot create a link |
| **Copy for Messenger / Viber** | Share summary | Digest article says “Copy message” |
| **Sign Out** / **Sign out (Local Mode)** | Settings / account modal | Not covered in current FAQ |
| **Privacy Mode** | Settings | Tutorials already describe blur-only behavior |

**Copy defect to fix later in the app (not in this docs PR):** some signed-in amount labels still say **Estimated delivery**. That word can be misread as parcel language. Drafts below use **Sender estimate** / **Indicative estimate**, which already appear on the landing page and estimate form.

---

## 2. Standing disclaimer (reuse on Help Center and Tutorials)

> PadalaPlan by ZENYX is a household record tracker for padala — money remittance sent home. It does not send money, hold balances, connect to banks or e-wallets, verify transfers, or give financial advice. Practice mode uses fictional records in this browser. A synced household needs sign-in. Recipient reports and “Marked paid” bills are household records, not bank confirmation.

Short footer:

> No bank passwords. No e-wallet MPINs. Record what happened elsewhere.

---

## 3. Help Center FAQ drafts

Replace the current **Frequently Asked Questions** article (`/help/faq`) with the items below. Keep the article in **Guides & Security**. Drop self-hosting as the lead FAQ for the public Help Center; operators can keep deploy notes in `docs/`.

### 3.1 Article header

**Title:** Frequently Asked Questions  
**Subtitle:** Straight answers about practice records, family reports, bills, savings, and private links.

### 3.2 FAQ items

**Does PadalaPlan send my padala or connect to my bank?**  
No. You send money remittance with the provider you already use, outside PadalaPlan. PadalaPlan records what you type and what your family reports. It never asks for a bank password, GCash MPIN, or card details. It does not move money or verify a bank transfer.

**What does “padala” mean here?**  
Padala means money remittance sent home to family. PadalaPlan is a record tracker for that household money plan.

**What is practice mode?**  
Tap **Try Interactive Demo**. The banner reads **Practice mode · fictional records only**. Changes stay in this browser. Practice mode is for exploring screens with fictional records. Assigned receipt reporting does not sync until a family member signs in.

**Can I use real names and real amounts?**  
On the live household you may keep your own household records after you sign in. During the P1-1 beta, facilitators will ask you to use fictional practice names and amounts only. Never paste a real receipt into a practice session.

**How do I log a remittance?**  
On the signed-in Send view, open **Add record**. Choose **Type estimate** to enter provider, amount, fee, and date, then **Save estimated transfer**. Or choose **Paste receipt**, review the extracted figures, then **Log This Transfer**. Both actions save a record. Neither action sends money. On-screen reminder: **This records the padala; it does not send money.**

**How does my family report what arrived?**  
Assign the transfer to a family account. That person opens **Family View** and uses **Confirm money received**. They can save a received peso amount, save **Not received yet**, or later use **Correct reported amount**. Earlier reports stay in history. A report is not bank verification. Practice mode does not sync reports.

**What is “Next unpaid bill on your list”?**  
**Family View** shows the next household bill that is still unmarked. After the bill is paid elsewhere, tap **Mark as paid after paying** or **Mark Paid + Add Receipt**. PadalaPlan does not pay the biller and does not confirm the payment with a bank.

**What is the difference between planned savings and recorded savings?**  
**Savings Progress** shows what the household recorded toward the savings goal. **Planned allocation (separate from recorded savings)** is the planned slice from the monthly split. PadalaPlan does not hold savings.

**What does the 7-day public link share?**  
A signed-in household can tap **Create 7-day public link**. The public page shows totals and counts only. It does not show names, recipient reports, references, receipts, individual bills, or activity. Anyone with the link can read those totals until the link expires or you tap **Revoke link**. Revoking stops new access. It cannot recall screenshots or other saved copies. The link is not bank-verified payment evidence. Demo mode does not create this link.

**How do invite codes work?**  
The sender opens **Account & Family Sync** or **Settings → Household & Invite Code** and taps **Generate invite code**. The `PADALA-XXXX` code is single-use and expires after 24 hours. The recipient taps **Sign in → Join Family**, enters the code, and taps **Join household** with their own email and password. Never share a password.

**What if we share one phone?**  
Tap **Sign Out** in **Settings** (or **Sign out (Local Mode)**) before handing the phone over. The private household view should lock on that device. **Privacy Mode** only blurs amounts on screen. It does not sign you out. If sign-out cannot reach the server, the device stays locked until you reconnect and finish sign-out.

**Can my family use PadalaPlan on a slow connection?**  
Practice mode can keep working after the page has loaded. Signed-in household records need a verified session and a connection. If the app cannot verify access, private records stay hidden.

**Can I record more than one sending currency in a month?**  
Yes. Each remittance keeps its own source currency. Household totals are shown in Philippine pesos. Currency tools record and compare figures. They are not a provider quote and not advice to send.

**Does PadalaPlan recommend Wise, Remitly, or another provider?**  
No. Provider names on a record are labels for what you already used. PadalaPlan does not give financial advice and does not send the transfer.

**Is there an AI assistant in this version?**  
No. v1 has no AI features. Paste-receipt only helps you review figures from a confirmation you paste. You still choose **Log This Transfer**.

**Where did the payday check-in card go?**  
A staged next-payday check-in is on hold. This beta does not include that card. **Settings → Payday Schedule** only stores a pacing preference. It does not send money and it is not a check-in card.

---

## 4. Help Center article drafts (Getting Started)

These drafts refresh the current Help Center articles so they match the fictional-practice manual workflow and the live screens.

### 4.1 About PadalaPlan (`about-padalaplan`)

**Title:** About PadalaPlan  
**Subtitle:** A household record tracker for OFW padala, family reports, bills, and savings plans.

**What PadalaPlan does**  
PadalaPlan by ZENYX helps an OFW sender and family in the Philippines keep one household record: the sender’s remittance entry, the recipient’s report, bills marked paid elsewhere, and planned versus recorded savings.

Practice mode uses fictional records in your browser without an account. A synced household requires sign-in, a connection, and invite codes for authorized family members.

**How a remittance record moves through PadalaPlan**

1. **Record the remittance you already sent elsewhere.** On the signed-in Send view, use **Type estimate** or **Paste receipt**. Review the figures. Save the record. PadalaPlan does not send the money.
2. **Assign a family recipient.** Only that signed-in family account can open **Confirm money received**.
3. **Recipient reports the practice or household result.** They save a received amount, **Not received yet**, or **Correct reported amount**. Earlier reports stay.
4. **Plan bills and savings.** Use **Bills Checklist**, **Next unpaid bill on your list**, and **Savings Progress**. Marking a bill paid records a payment made elsewhere.
5. **Share only what you choose.** Copy a private digest with **Copy for Messenger / Viber**, or create an optional 7-day totals-only public link and revoke it anytime.

**Key concepts**

- **Zero bank logins.** PadalaPlan never asks for a banking password, GCash MPIN, or card details.
- **Practice mode vs signed-in household.** Practice mode keeps fictional records in this browser. Signed-in household records stay hidden until the session is verified.
- **Sender vs Family.** The sender records remittances, split percentages, and invite codes. The assigned recipient files receipt reports. Family members can mark bills paid elsewhere.
- **One-time invite codes.** Senders generate single-use `PADALA-XXXX` codes that expire after 24 hours.

Remove from this article’s lead flow: “Compare live FX” as step 1, and “inspect hidden FX margins” as the Sender card description. Those tools may remain under **Guides & Security** as optional estimate comparisons, labeled as estimates, not advice.

### 4.2 Quickstart (5-minute setup) (`quickstart`)

**Title:** Quickstart (5-minute setup)  
**Subtitle:** Record a fictional or household padala, invite family, and keep the money boundary clear.

1. **Open the right room.** Use **OFW Sender** to record. Use **Family View** to report and mark bills. Use **Sign in** on the top bar. The current button label is **Sign in**.
2. **Log the first remittance record.** On the signed-in Send view, tap **Type estimate** under **Add record**. Enter provider, amount, fee, and date. Assign a family recipient if you want a report. Tap **Save estimated transfer**. Or use **Paste receipt**, review the figures, and tap **Log This Transfer**.
3. **Set the household plan.** Adjust **Bills**, **Savings / Ipon**, and **Family Allowance**. Add practice or household bills with due days. Planned amounts are a plan. They are not cash on hand.
4. **Invite family.** Generate a `PADALA-XXXX` code. The recipient uses **Join Family** and **Join household**.
5. **Recipient reports.** On **Family View**, use **Confirm money received**.

**Callout — Want to look around first?**  
In practice mode you can switch between **OFW Sender** and **Family View** to explore fictional records. **Confirm money received** needs a signed-in family account. Practice mode does not sync reports.

### 4.3 How remittances flow (`how-remittances-flow`)

**Title:** How remittance records flow  
**Subtitle:** Sender figures, recipient reports, and planned household allocations.

**Sender figure**  
The month total is a sender-recorded amount and may include estimates. The Send view says these figures are **not cash confirmed by the recipient**.

**Recipient report**  
The assigned family member reports what they received, or that the money has not arrived yet. Compare the two household records together. The comparison is not bank verification.

**Planned split**  
Bills, Ipon, and Allowance percentages create planned amounts. Allocations are planned figures.

**Fictional worked example**  
A practice sender enters `500` USD with a `4.00` USD fee. The form shows an indicative peso estimate, not bank confirmation. The practice recipient later reports `₱31,200.00`, then corrects the report to `₱31,150.00`. Both reports stay in history.

### 4.4 OFW Sender Dashboard (`sender-dashboard`)

**Title:** OFW Sender  
**Subtitle:** Record remittances, assign a recipient, and review household progress.

**This month’s padala**  
The summary shows sender-recorded figures and estimates, not cash confirmed by the recipient.

**Add record**  
Use **Type estimate** or **Paste receipt**. Read **This records the padala; it does not send money.** You can remove an entry that has no recipient report. After any recipient report, the entry stays.

**Tabs**  
**Overview**, **Rates & SMS**, and **Share summary**. **Rates & SMS** can show indicative comparisons. Confirm any real quote in the provider’s own app. PadalaPlan does not tell you where to send.

**Bills Checklist**  
Add bills, mark a payment made elsewhere, and keep references private.

### 4.5 Family View & Invite Codes (`family-view-invites`)

**Title:** Family View & Invite Codes  
**Subtitle:** A calm household view for the adult recipient in the Philippines.

**Family View**  
Shows sender-recorded amounts this month, **Includes estimates; not recipient-confirmed cash**, **Next unpaid bill on your list**, **Bills to pay**, and **Savings Progress**. English and Tagalog toggles are on this view.

**Confirm money received**  
Appears for the signed-in assigned recipient. Buttons include **Not received yet**, **It arrived now**, **Save amount received**, **Save not received report**, **Correct reported amount**, and **Save corrected report**.

**Invite steps**

1. Sender opens **Account & Family Sync** and taps **Generate invite code**.
2. Sender shares the `PADALA-XXXX` code privately.
3. Recipient taps **Sign in → Join Family**, enters the code, and taps **Join household**.

**Role permissions**  
Family members can view household records, file assigned receipt reports, and mark bills paid elsewhere. Only the sender adds remittance records, changes split percentages, or issues invite codes.

### 4.6 Bills & Budget Split (`bills-budget-split`)

**Title:** Bills & Budget Split  
**Subtitle:** Plan monthly bills, ipon, and allowance, and record payments made elsewhere.

**Three buckets**  
**Bills**, **Savings / Ipon**, and **Family Allowance**. The split is a plan.

**Next unpaid bill**  
**Family View** highlights **Next unpaid bill on your list**. After paying elsewhere, mark it paid and optionally add a private reference or receipt photo.

**Payment proof panel**  
**References and receipts stay in your private household. Public summary links contain totals and counts only. PadalaPlan does not confirm bank payments.**

**Savings Progress**  
Read recorded savings toward the goal separately from **Planned allocation (separate from recorded savings)**.

---

## 5. Help Center drafts (Guides & Security)

### 5.1 SMS & receipt paste (`sms-receipt-parser`)

**Title:** Paste a transfer confirmation  
**Subtitle:** Review figures from a confirmation you paste, then save a record yourself.

Paste only a confirmation you choose to copy. In practice and beta sessions, paste fictional sample text only. Review amount, fee, date, and reference. The message is not a recipient report. Tap **Log This Transfer** only after review. This records the padala; it does not send money.

Replace current worked examples that use personal-looking names or e-wallet **balance** lines. Use this fictional sample instead:

```
PRACTICE SAMPLE — NOT A REAL TRANSFER
Provider: Wise
You sent: 500.00 USD
Fee: 4.00 USD
Practice recipient recorded amount: 31200.00 PHP
Reference: PRACTICE-REF-01
```

### 5.2 Live FX & rate alerts (`fx-rate-alerts`)

**Title:** Indicative rates (optional)  
**Subtitle:** Optional mid-market reference figures. Not a provider quote and not advice.

If you open **Rates & SMS**, PadalaPlan may show indicative reference rates and fee estimates. Always read the provider’s own quote before you send money outside PadalaPlan. A target-rate notice is a personal threshold on a reference figure. It is not a recommendation to send.

Keep this article out of the first-run path.

### 5.3 Share summary (`weekly-family-digest`)

**Title:** Share summary  
**Subtitle:** Copy a private household digest, or create a separate 7-day totals-only public link.

**Private digest**  
On **Share summary**, choose English or Tagalog and tap **Copy for Messenger / Viber**. The digest can include household details. Send it only to people you trust.

**Public link**  
**Optional public summary link** is separate. Tap **Create 7-day public link**. The public page shows totals and counts only. Tap **Revoke link** to stop new access. Saved copies cannot be recalled. The link does not verify a bank payment. Practice mode cannot create this link.

### 5.4 Security & Privacy (`security-privacy`)

**Title:** Security & Privacy  
**Subtitle:** No bank credentials, household sign-in, and shared-device sign-out.

- PadalaPlan never connects to bank or e-wallet logins.
- Practice records stay in this browser.
- Signed-in household records are visible to authorized household members.
- Sign out on a shared device. If the server cannot confirm sign-out, the private view stays locked until you reconnect and finish.
- **Privacy Mode** blurs amounts on your screen. It does not change who can open the household.
- A 7-day public link is optional, totals-only, and revocable.

### 5.5 Install (`mobile-install`)

Keep the current PWA install steps. Add one line: installing the app does not create a bank connection and does not turn PadalaPlan into a money-transfer service.

---

## 6. Tutorials page copy drafts

Live location: in-app **Tutorials** tab. There is no separate `/tutorial` route; that path shows the landing page.

### 6.1 Page header

**Eyebrow:** PadalaPlan Academy  
**Title:** Record, report, and plan together  
**Subtitle:** Learn the signed-in household loop: save a remittance record, review a family report, mark bills paid elsewhere, and share a limited summary. PadalaPlan does not move money.

### 6.2 Walkthrough video card

**Label:** Walkthrough video  
**Title:** Earlier layout video  
**Body:** This video shows an earlier practice layout. Use the written guides below for the current signed-in steps: **Add record**, **Confirm money received**, **Next unpaid bill on your list**, and the 7-day totals-only link.

Do not add new chapters that mention AI, bank verification, or a payday check-in card.

### 6.3 Hands-on tour

**Title:** 4-step interactive walkthrough  
**Body:** Preview Send, Family View, Settings, and Tutorials with guided tips inside the app.  
**Button:** Start Interactive Walkthrough

Tour tip drafts:

1. **Send:** Record a remittance you already made elsewhere. Tap **Type estimate** or **+ Log Padala**. Saving a record does not send money.
2. **Family View:** Use **Next unpaid bill on your list**. Mark a bill paid after it was paid elsewhere. Recorded payment is not bank verification. Assigned recipients use **Confirm money received**.
3. **Settings:** Adjust text size. **Privacy Mode** blurs amounts. Sign out on a shared device.
4. **Tutorials:** Return here for the written guides. Open **Help Center** for the full FAQ.

### 6.4 Step-by-step guides (replace current guides 01–04)

**01 Logging your first padala**  
Summary: Save a manual estimate or review a pasted confirmation.

1. On the signed-in Send view, choose **Type estimate** or **Paste receipt** under **Add record**. In practice mode the buttons are **+ Log Padala** and **Paste transfer receipt**.
2. Review amount, provider, rate or peso figure, and the date. Assign an eligible family recipient if you want a receipt report.
3. Choose **Save estimated transfer** or **Log This Transfer**. The assigned family member can later report a received amount or **Not received yet**. **Correct reported amount** keeps earlier reports. Practice mode does not sync reports.

**02 Inviting family with a PADALA-XXXX code**  
Summary: Share one household record without sharing passwords.

1. Sign in as the sender. Open **Account & Family Sync**, or **Settings → Household & Invite Code**.
2. Tap **Generate invite code**. The `PADALA-XXXX` code works once and expires after 24 hours.
3. Send the code privately. The recipient taps **Sign in → Join Family**, enters the code, and taps **Join household**.

**03 Recipient reports and bill records**  
Summary: Family confirmation and bills paid elsewhere.

1. Recipient opens **Family View** and **Confirm money received**.
2. Save **Not received yet**, or enter the peso amount and **Save amount received**. Use **Correct reported amount** if the figure needs a later fix. History keeps the earlier report.
3. Use **Next unpaid bill on your list**. After the bill is paid elsewhere, tap **Mark as paid after paying**, add an optional private reference, and **Confirm Paid**.

**04 Optional 7-day link, savings, and shared-device sign-out**  
Summary: Share totals only when you choose, and lock a shared phone.

1. Read **Savings Progress**. Planned allocation is separate from recorded savings.
2. To share outside the household, tap **Create 7-day public link**. The public page shows totals and counts only. Tap **Revoke link** when you are done.
3. On a shared phone, tap **Sign Out**. **Privacy Mode** is not a substitute for sign-out.

**05 Currency labels and reading comfort** (optional fifth guide)  
Summary: Change the sending-currency label and text size.

1. Use the currency control in the top bar.
2. Adjust text size in **Settings**.
3. **Privacy Mode** blurs peso amounts on your screen. It does not change household access.

---

## 7. Landing and banner lines to keep aligned

Keep these live lines; they already match the product boundary:

- **Track your padala. Keep your family on the same page.**
- **Log what you send, ask your family to report what arrived, and plan bills and savings together. No bank password required.**
- **Explore with fictional practice records. PadalaPlan tracks your household’s records; it does not move money or verify bank transfers.**
- **Family reports what arrived** — compare the report with the sender figure; it is not bank verification.
- **Share totals only when you choose** — seven-day link, revoke anytime, public link excludes names, individual bills, references, and receipts.

Draft refresh for landing step 1, if a later copy change is approved:

**Current:** “Log or paste an SMS.”  
**Draft:** “Record a remittance. Type the figures, or paste a confirmation and review them before saving. Saving a record does not send money.”

---

## 8. Words and claims these drafts refuse

Do not publish Help Center or Tutorial lines that say PadalaPlan:

- sends, delivers, ships, or tracks a package
- holds a wallet balance or “new balance”
- verifies a bank, GCash, or Maya transfer
- certifies a receipt
- recommends a remittance provider
- gives savings, tax, loan, or investment advice
- auto-repeats a payday remittance
- includes the held `PAYDAY-02` check-in card
- includes an OFW document-expiry tracker
- includes a worksheet shortcut

Provider names may appear only as labels on a record the household typed.

---

## 9. Publication note

These drafts are for review with the P1-1 kit. Applying them to `src/data/helpDocs.ts` or the Tutorials view is a later copy change. This Wave 2 PR does not edit live app code, does not deploy, and does not publish Help Center pages.
