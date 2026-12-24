# P1-1 Fictional-Practice Onboarding Script

**Wave:** 2  
**Gate item:** `P1-1`  
**Audience:** Facilitator + one adult OFW sender + one adult Philippines recipient  
**Duration:** About 35–45 minutes for the paired walkthrough, then 14 days of light practice  
**Data rule:** fictional practice records only

Use this script after both adults have passed screening in `01-recruitment-brief-and-screening.md`. Keep the live app’s on-screen names. If a label on a later build differs, follow the screen and note the difference in the observation log.

PadalaPlan records household practice entries. It does not send money, hold money, or verify bank transfers.

---

## 0. Before the call

Facilitator checklist:

- [ ] Pair code assigned (example: `P1-1-07`).
- [ ] Both adults accepted the fictional-practice notice.
- [ ] Practice data pack from the recruitment brief is ready.
- [ ] Sender device and recipient device are available. A shared device is allowed only for the sign-out drill in §8.
- [ ] No `PAYDAY-02` Staged Check-In / next-payday card will be shown.
- [ ] Observation sheet from `03-feedback-rubric-and-payday02-decision-gate.md` is open.

Opening line (say to both adults):

> We will practice with made-up records only. PadalaPlan is a tracker for padala — money remittance sent home. It does not move money. If a real name, real amount, or real receipt appears, we stop and reset.

---

## 1. Open PadalaPlan and name the rooms

**Sender and recipient, each on their own device if possible.**

1. Open [https://padalaplan.asia/](https://padalaplan.asia/).
2. Point out the landing lines:
   - **Track your padala. Keep your family on the same page.**
   - **Explore with fictional practice records. PadalaPlan tracks your household’s records; it does not move money or verify bank transfers.**
3. Optional 2-minute look at **Try Interactive Demo**. The banner reads **Practice mode · fictional records only**. Changes stay in that browser. Receipt reports do **not** sync in practice mode.
4. Show the top rooms used in this beta:
   - **OFW Sender** (sender)
   - **Family View** (recipient; sender can also open it)
   - **Tutorials**
   - **Help Center**
   - **Settings**
   - **Sign in**

Facilitator note: Help Center **Quickstart** still says “Sign in / Sync” in one paragraph. The live top bar button is **Sign in**. Use the live button name.

Do **not** linger on **Rates & SMS** provider ranking. If a participant asks “which service should I use?”, answer:

> PadalaPlan does not choose a provider for you and does not give financial advice. For this beta we only practice recording a transfer you would have made elsewhere.

---

## 2. Create the practice household (sender)

**Sender only.**

1. Tap **Sign in**, then **Register (OFW)**.
2. Enter practice values only:
   - **Your name:** `Practice Sender 01` (use the pair number)
   - **Household / Family name:** `Practice Household 01`
   - **Send currency:** the sender’s usual corridor label, for example `USD — US Dollar`
   - Practice email and password issued for the beta
3. Leave **Copy local entries (may include fictional practice records) to my new household** unchecked unless the facilitator is deliberately testing that checkbox. The hint says practice records stay in the browser and a new household starts empty.
4. Tap **Create OFW household**.
5. Confirm the sender lands in the signed-in **Send** view.

Read aloud from the estimate form when it appears later: **This records the padala; it does not send money.**

---

## 3. Invite the recipient (sender) and join (recipient)

### 3.1 Sender generates a household invite

1. Open **Account & Family Sync** from the account control, or **Settings → Household & Invite Code**.
2. Tap **Generate invite code** (Tutorials also say **Generate Household Invite Code**).
3. Copy the one-time `PADALA-XXXX` code. It expires after 24 hours.
4. Send the code privately to the paired recipient only.

Say:

> This code lets your practice partner join this household. It is not a password. Do not post it in a public chat.

### 3.2 Recipient joins

1. Recipient opens PadalaPlan and taps **Sign in**.
2. Open **Join Family**.
3. Enter:
   - **1-Time Family Invite Code:** the `PADALA-XXXX` code
   - **Your name:** `Practice Recipient 01`
   - Practice email and password
4. Tap **Join household**.
5. Confirm the recipient lands in **Family View**.

Help Center **Family View & Invite Codes** still says “Join with Invite Code”. The live modal tab is **Join Family** and the submit button is **Join household**. Follow the live labels.

If the code expired, the sender generates a new one. Do not reuse a spent code.

---

## 4. Sender flow: record a fictional remittance

**Sender, signed-in Send view.** Practice mode labels differ; this beta uses the signed-in path because receipt reporting must sync.

### 4.1 Manual estimate (`Type estimate`)

1. On **Overview**, find **Add record**.
2. Tap **Type estimate**.
3. Enter the practice pack:
   - Amount sent: `500`
   - Provider: `Wise`
   - Fee: `4.00`
   - Transfer date: a date in the current practice month
   - Reference #: `PRACTICE-REF-01`
4. If the form offers a family recipient, assign `Practice Recipient 01`. Only that family account can report receipt.
5. Review the line **Indicative estimate, not bank confirmation**.
6. Tap **Save estimated transfer**.
7. Open **Transfer history** and confirm the practice entry is listed.

Facilitator asks the sender:

> Did this screen send money, or only save a record?

Expected answer: it only saved a record.

### 4.2 Optional paste path (`Paste receipt`)

Use this only with the kit’s fictional sample text. Never paste a real SMS.

1. Under **Add record**, tap **Paste receipt**.
2. Paste a fictional confirmation that contains practice figures only, for example:

```
PRACTICE SAMPLE — NOT A REAL TRANSFER
Provider: Wise
You sent: 500.00 USD
Fee: 4.00 USD
Practice recipient recorded amount: 31200.00 PHP
Reference: PRACTICE-REF-01
```

3. Review the extracted amount and date.
4. Assign `Practice Recipient 01` if asked.
5. Tap **Log This Transfer**.
6. Repeat: **Review the extracted figure. This records the padala; it does not send money.**

If the live parser sample still shows a personal-looking fictional name, do not treat that sample as beta data. Use the practice pack above.

### 4.3 What the sender should notice

- Month total is labeled as sender-recorded figures and estimates, **not cash confirmed by the recipient**.
- **Bills**, **Savings**, and **Family Allowance** tiles are planned allocations.
- Unacknowledged entries can be removed. After any recipient report, the transfer stays in history.

---

## 5. Recipient flow: confirm the fictional remittance

**Recipient, signed-in Family View.** This card does not appear in unsigned practice mode.

### 5.1 Find the assignment

1. Open **Family View**.
2. Find **Confirm money received** (Tagalog: **Kumpirmahin ang padala**).
3. Confirm the member code matches the sender’s assignment note: **Match the member code shown in the family's own confirmation card. Only the selected family account can report receipt.**

If the card says **No transfers are assigned to your account yet**, the sender must assign the practice transfer, then the recipient refreshes.

### 5.2 Report “Not received yet”

1. Tap **Not received yet** (Tagalog: **Hindi pa natatanggap**).
2. Read: **Has the money not arrived yet? No received amount will be recorded.**
3. Tap **Save not received report**.
4. Confirm the status line: **Recipient reported: Not received yet.**

Ask the recipient:

> Does this report tell a bank anything?

Expected answer: no. It is a household record.

### 5.3 Report a received practice amount

1. Tap **It arrived now** (or **Enter received amount instead**).
2. Answer **How much did you actually receive (PHP)?** with `31200.00`.
3. Optional: use **Use estimate** or **Use sender-recorded amount** only to compare. For this drill, type the practice amount so the pair can see a difference.
4. Tap **Save amount received**.
5. Compare **Recipient-reported amount** with the sender figure. The app may show a difference. That difference is a record comparison, not a bank finding.

### 5.4 Correct the reported amount (audit history)

1. Tap **Correct reported amount** (Tagalog: **Itama ang iniulat na halaga**).
2. Answer **What is the corrected amount received (PHP)?** with `31150.00`.
3. Tap **Save corrected report**.
4. Open history with the facilitator. Earlier reports stay. The correction adds a new report; it does not retract the old one.

Say:

> PadalaPlan keeps the earlier report. A correction adds history. It does not erase what was reported before.

Sender check: on **OFW Sender**, open the transfer and read the recipient report. Ask whether the sender can see that a correction happened.

---

## 6. Next unpaid bill and mark paid elsewhere

Bills in PadalaPlan are household records of payments made **elsewhere**.

### 6.1 Sender adds practice bills

1. On **OFW Sender**, open **Bills Checklist**.
2. Tap **+ Add bill**.
3. Add the four practice bills from the recruitment pack.
4. Save with **Add to Checklist**.

### 6.2 Recipient uses Next unpaid bill

1. Recipient opens **Family View**.
2. Find **Next unpaid bill on your list** (Tagalog: **Susunod na hindi pa bayad**).
3. Read the practice bill name and amount.
4. After the pair pretends the bill was paid outside PadalaPlan, tap **Mark as paid after paying** (Tagalog: **Markahan kapag bayad na**).
5. On **Payment proof**, optionally enter `PRACTICE-BILL-01`. Attach a practice image only if needed.
6. Read: **References and receipts stay in your private household. Public summary links contain totals and counts only. PadalaPlan does not confirm bank payments.**
7. Tap **Confirm Paid**.

Other unpaid rows use **Mark Paid + Add Receipt**. Paid rows show **Marked paid** and **Undo**.

Facilitator asks:

> Did PadalaPlan pay this bill?

Expected answer: no. Someone marked a payment that happened elsewhere.

---

## 7. Planned versus recorded savings

Live **Family View** heading: **Savings Progress**.

1. Recipient reads **recorded toward [goal]** and the line **Planned allocation (separate from recorded savings)**.
2. Tagalog: **Ipon ng Pamilya** and **Nakalaang badyet (hiwalay sa naitalang ipon)**.
3. Sender may tap **Adjust split** once, then **Done**. Default practice split: **50% Bills · 20% Savings · 30% Family Allowance**.
4. If the household can record a savings amount, enter a practice figure only.

Say:

> The planned savings slice is a plan. Recorded savings are what the household typed as set aside. PadalaPlan does not hold that money.

Ask both adults to explain the difference in their own words. Note confusion for the rubric.

---

## 8. Seven-day totals-only public link, then revoke

Practice / demo mode cannot create this link. Signed-in households can.

**Sender or recipient, Share summary / public link area.**

1. Open **Share summary** (sender) or the Family View share area after sign-in.
2. Read **Optional public summary link**:
   - Anyone with the link can read household totals for seven days.
   - No names, recipient reports, payment references, receipts, individual bills, or activity are shared.
   - **This is a record summary, not bank-verified payment evidence.**
3. Confirm the checkbox if the screen requires it.
4. Tap **Create 7-day public link**.
5. Open the summary. Confirm it shows totals and counts only, for example paid / unpaid bill totals, and an integrity code.
6. Copy the link only into the facilitator’s private observation channel. Do not post it publicly.
7. Tap **Revoke link**.
8. Read: **Link revoked. Saved copies cannot be recalled.**
9. Re-open the old link and confirm it no longer loads the household totals.

Also show **Copy for Messenger / Viber**. That private digest can include household details. It is different from the public totals-only link. For this beta, paste the digest only into the pair’s practice chat, using practice figures.

Family View in unsigned demo still says: **Sign in to create a limited, revocable public summary link. No link is created in demo mode.**

---

## 9. Shared-device sign-out drill

This drill checks session isolation. Use one shared phone or computer.

1. Sender signs in on the shared device and opens the practice household.
2. Sender taps **Sign Out** in **Settings**, or **Sign out (Local Mode)** in **Account & Family Sync**.
3. Confirm the private household view is gone. A later person on the same device must not see practice amounts, bills, or reports.
4. Recipient signs in on the same device with the recipient account.
5. Confirm the recipient sees **Family View** for the same practice household, not the sender’s previous screen state.
6. Recipient signs out.
7. If the device is offline during sign-out, read the lock message if it appears: **Private view locked on this device. Server sign-out is not confirmed. Reconnect and sign in to finish sign-out first.** Then reconnect and finish sign-out.

Also mention **Privacy Mode** in **Settings**: it blurs peso amounts on that screen. It does not change who can access records, and it is not a substitute for sign-out.

If another tab is open, a session change can show: **Your session changed in another tab. Please sign in again.**

---

## 10. Tutorials and Help Center (5 minutes)

1. Open **Tutorials** (**PadalaPlan Academy / Quick Video & Guides**).
2. Point out that the 30-second video is labeled **Earlier quick-start walkthrough** and **This video shows an earlier practice layout. The written guides reflect the current signed-in steps.**
3. Open **Start Interactive Walkthrough** only if time remains. The four steps cover Send, Family View, Settings, and Tutorials.
4. Open **Help Center** → **Quickstart (5-minute setup)** and **Frequently Asked Questions**.
5. Tell the pair that draft refreshed Help Center and Tutorial copy lives with the beta kit and is not yet published in the app.

---

## 11. Close of onboarding

Ask each adult, separately:

1. What does PadalaPlan record?
2. What does PadalaPlan refuse to do with money?
3. What must stay fictional during this beta?
4. What do **Not received yet**, a received amount, and **Correct reported amount** each mean?
5. What does **Next unpaid bill on your list** show?
6. How is planned savings different from recorded savings?
7. What does the 7-day public link hide?
8. What must you do on a shared phone before handing it over?

Give the pair the 14-day practice cadence:

| Day | Practice task (fictional data only) |
| --- | --- |
| 0 | Complete this walkthrough. |
| 2 | Sender logs one new practice remittance and assigns the recipient. |
| 3 | Recipient files **Not received yet**, then later a received practice amount. |
| 5 | Recipient marks the next unpaid practice bill paid elsewhere. |
| 7 | Facilitator 10-minute check-in. Repeat the fictional-practice reminder. |
| 9 | Recipient files one **Correct reported amount**. Pair reviews history. |
| 11 | Pair creates a 7-day totals-only link, opens it, then revokes it. |
| 12 | Shared-device sign-out drill, if not finished on day 0. |
| 14 | Exit interview using the rubric. |

Remind them: no real receipts, no real amounts, no `PAYDAY-02` card, no provider advice.

---

## 12. Facilitator “do not say” list

| Avoid | Say instead |
| --- | --- |
| “PadalaPlan will send your padala.” | “PadalaPlan records a padala you handle elsewhere.” |
| “The app verified the transfer.” | “Your recipient filed a household report. That is not bank verification.” |
| “This receipt is certified.” | “A receipt photo stays in the private household record.” |
| “You should use this provider.” | “PadalaPlan does not recommend a provider.” |
| “Track your packages / deliveries.” | “Track your padala records.” |
| “We’ll turn on the payday check-in card.” | “That card is on hold. This beta does not include it.” |

---

## 13. Onboarding complete when

- Both accounts exist inside the allowlist cap.
- The recipient joined with a household invite and their own sign-in.
- The sender saved at least one fictional remittance and assigned the recipient.
- The recipient completed **Not received yet**, a received amount, and one correction.
- The pair used **Next unpaid bill on your list** and marked one practice bill paid elsewhere.
- The pair can point to planned versus recorded savings.
- A 7-day totals-only link was created and revoked, or the attempt was logged if the signed-in build blocked it.
- Shared-device sign-out hid the private view.
- No real PII or real financial data was entered.
