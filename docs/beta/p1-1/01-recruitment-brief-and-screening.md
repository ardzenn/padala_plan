# P1-1 Recruitment Brief and Screening

**Wave:** 2  
**Gate item:** `P1-1` Adult Paired Fictional Beta Kit  
**Product:** PadalaPlan by ZENYX ([https://padalaplan.asia/](https://padalaplan.asia/))  
**Status:** Draft kit for a closed, invite-only practice beta  
**Attorney spend for this gate:** `$0`  
**Data rule:** strictly synthetic / fictional practice data. Zero real PII. Zero real financial or remittance data.

This document is an operating brief for recruiting and screening adult pairs. It is not a live-app change, not a public launch, and not permission to collect real household money records.

---

## 1. What PadalaPlan is (and is not)

PadalaPlan is ZENYX’s **manual OFW remittance record-tracker**, household bill handoff, and savings planner.

- **Padala** means money remittance sent home to family.
- PadalaPlan records what a sender typed, what a family recipient reported, which household bills were marked paid elsewhere, and planned versus recorded savings.
- PadalaPlan **does not move money**, hold balances, connect to banks or e-wallets, verify transfers, issue certified receipts, give financial advice, or run auto-recurrence.

It is a record tracker. It is not a payment processor, wallet, bank, lender, or money-transfer app. It is not a parcel, courier, or package-delivery service.

Every screening conversation, invite, and consent notice must keep that distinction.

### Core live features in the Fictional-Practice Preview

Participants practice only these record-keeping flows:

1. Manual external remittance recording (`Type estimate` / `Paste receipt` on the signed-in **Send** view; practice mode uses `+ Log Padala` and `Paste transfer receipt`).
2. Family receipt confirmation: **Received** amount, **Not received yet**, and **Correct reported amount**, with a full non-retractable audit history.
3. **Next unpaid bill on your list** tracking.
4. Planned versus recorded savings (**Savings Progress**: recorded amount toward goal, plus **Planned allocation (separate from recorded savings)**).
5. Optional **7-day** expiring, revocable, **totals-only** public summary link.
6. Shared-device session isolation (sign out locks the private view on that device).

No AI features are in v1. Practice mode uses fictional records in the browser. Assigned receipt reporting requires a signed-in family account.

### Held or rejected items (do not recruit against these)

| Item | Status | Recruiter instruction |
| --- | --- | --- |
| Worksheet shortcut | Killed | Do not mention or promise it. |
| OFW document expiry tracker | No-go | Do not collect passport, visa, or work-permit dates. |
| `PAYDAY-02` Staged Check-In / next-payday card | Hold | Do not show, demo, or promise it. Evidence from this paired beta decides later whether it graduates or stays cut. See `03-feedback-rubric-and-payday02-decision-gate.md`. |

---

## 2. Target profile

**P1-1** targets **15–25 adult OFW sender + Philippines family recipient pairs**.

Each pair is two adults who already coordinate household padala in real life and are willing to practice the PadalaPlan record loop with **invented** numbers only.

### Sender (abroad)

- Adult, **18 or older**.
- Currently working or living outside the Philippines, or recently returned and still coordinating household padala.
- Able to open PadalaPlan on a phone or computer and type a practice remittance record.
- Willing to invite one adult household recipient with a one-time `PADALA-XXXX` household invite code after both people have passed screening.

### Recipient (Philippines household)

- Adult, **18 or older**.
- Lives in the Philippines and is the person who would usually confirm that a padala arrived and mark household bills paid elsewhere.
- Able to open **Family View**, read English or Tagalog labels, and submit a practice receipt report.
- Willing to use a personal sign-in. Password sharing is not allowed.

### Pair rules

- One sender + one recipient = one pair = two accounts.
- Both people must independently pass screening.
- Both people must independently accept the fictional-practice notice.
- A pair is enrolled only when both accounts exist and the recipient has joined the sender’s practice household.
- Minors are out of scope, even if they live in the household.

### Out of scope for P1-1

- Anyone under 18.
- Anyone who wants to log real remittances, real bill amounts, real receipts, or real names.
- Anyone seeking money transfer, cash-out, loans, investment advice, or bank linking.
- Anyone who wants PadalaPlan to confirm that a bank or e-wallet payment happened.
- Households that can participate only if a minor operates the recipient account.

---

## 3. Screening checklist

Screen **each adult separately**. A pair proceeds only when every required box is yes for **both** people.

### 3.1 Identity and eligibility (no document upload)

Recruiters record only a pair code (example: `P1-1-07`) and two role labels (`Sender` / `Recipient`). Do not store passport numbers, government IDs, employer names, or home addresses.

| # | Check | Pass condition |
| --- | --- | --- |
| S1 | Age | Person confirms they are 18 or older. |
| S2 | Role | Person confirms they are the OFW sender abroad **or** the adult household recipient in the Philippines. |
| S3 | Pair completeness | The matching adult partner is identified by pair code only and will complete the same checklist. |
| S4 | Device access | Person can open PadalaPlan on a phone or computer with a current browser. |
| S5 | Language | Person can follow English or Tagalog on-screen labels used in the walkthrough. |
| S6 | Voluntary | Person understands participation is optional and can stop at any time. |

### 3.2 Fictional-practice agreement (required)

| # | Check | Pass condition |
| --- | --- | --- |
| F1 | Practice-only data | Person agrees to enter **strictly fictional practice data**. |
| F2 | No real names | Person agrees not to type real personal names of senders, recipients, children, employers, or billers’ account holders. Use the assigned practice labels (see §5). |
| F3 | No real amounts | Person agrees not to type real salary, remittance, bill, or savings amounts. Use the kit’s practice amounts. |
| F4 | No real receipts | Person agrees not to paste real SMS, attach real receipt photos, or upload real transfer confirmations. Use the kit’s fictional sample text only. |
| F5 | No real references | Person agrees not to type real GCash, Maya, bank, or provider reference numbers. |
| F6 | No credential sharing | Person agrees never to share PadalaPlan passwords, bank passwords, GCash MPINs, or card details. PadalaPlan never asks for bank or e-wallet logins. |
| F7 | Not a money service | Person can restate: PadalaPlan records practice entries; it does not send money or verify bank transfers. |

### 3.3 Immediate screen-out

Stop enrollment if any of these occur:

- The person is under 18, or age cannot be confirmed.
- The person wants to “try it with our real December padala.”
- The person offers real receipt photos, real SMS, or real account numbers.
- The person asks PadalaPlan to send, hold, or cash out money.
- The person asks for investment, tax, loan, or remittance-provider advice.
- The matching partner declines fictional-practice rules.

If a participant later pastes real data, facilitators follow the incident steps in §7. Do not continue the session on that household until the practice records are cleared.

---

## 4. Invite-code allocation plan

Gate 1 locks the allowlist at **30 pairs / 60 accounts**. P1-1 enrolls **15–25 pairs** and keeps unused slots as a controlled reserve.

### 4.1 Caps

| Cap | Limit | Notes |
| --- | --- | --- |
| Target enrolled pairs | 15–25 | Primary success band for this beta. |
| Hard allowlist cap | 30 pairs | Do not issue pair slots 31+. |
| Hard account cap | 60 accounts | 2 accounts per pair. |
| Reserve | Up to 5 pairs (slots 26–30) | Replacements only, after a pair withdraws or fails screening. |
| Household invite codes | 1 live `PADALA-XXXX` code per pair at a time | Single-use, expires after 24 hours. Generate a new code if unused. |

### 4.2 Slot ledger (facilitator-only)

Keep a private ledger with pair codes only. Do not put real names in the ledger.

| Slot | Pair code | Sender account issued | Recipient account issued | Household invite used | Status |
| --- | --- | --- | --- | --- | --- |
| 01 | `P1-1-01` | Yes / No | Yes / No | Yes / No | Screening / Active / Withdrawn / Reserve |
| … | … | … | … | … | … |
| 25 | `P1-1-25` | Yes / No | Yes / No | Yes / No | Target band |
| 26–30 | `P1-1-R1` … `P1-1-R5` | Yes / No | Yes / No | Yes / No | Reserve only |

Rules:

1. Issue a sender practice account only after the sender passes §3.
2. Issue a recipient practice account only after the recipient passes §3.
3. The sender generates a household invite from **Account & Family Sync** (`Generate invite code`) or **Settings → Household & Invite Code**.
4. The recipient joins with **Join Family** and **Join household**, using their own email and password.
5. Count the pair against the 30-pair cap when the first account in that pair is created.
6. If a pair withdraws, mark the slot `Withdrawn`. A reserve pair may take a new reserve code; do not recycle a withdrawn household’s records.
7. Stop issuing accounts at 60, even if fewer than 25 pairs completed onboarding.

### 4.3 What invite codes are for

There are two different codes. Do not mix them.

| Code | Purpose | Who holds it |
| --- | --- | --- |
| Beta allowlist slot (`P1-1-01` …) | Caps closed-beta enrollment at 30 pairs / 60 accounts. | Facilitator ledger only. |
| Household invite (`PADALA-XXXX`) | Lets the screened recipient join that sender’s practice household. | Sender shares privately with the paired recipient. |

Household invite codes are not a public signup path. Practice mode (`Try Interactive Demo`) stays available for fictional exploration, but P1-1 observation uses signed-in practice households so receipt reports can sync.

### 4.4 Account labels (fictional)

Use practice display names only:

- Sender display name: `Practice Sender 01`
- Recipient display name: `Practice Recipient 01`
- Household / family name: `Practice Household 01`

Emails, if the beta host requires them, must be facilitator-issued practice mailboxes or clearly synthetic addresses. Do not collect personal Gmail, work email, or phone numbers in the observation notes.

---

## 5. Fictional practice data pack

Give every pair the same invented figures so observation stays comparable. These numbers are **practice amounts**, not examples of anyone’s real padala.

### 5.1 Practice remittance (sender)

| Field | Practice value |
| --- | --- |
| Provider label | `Wise` (label only; no provider login) |
| Amount sent | `500` practice USD |
| Fee | `4.00` practice USD |
| Transfer date | A date inside the current practice month |
| Reference # | `PRACTICE-REF-01` |
| Recipient assignment | `Practice Recipient 01` |

On-screen reminder to read aloud: **“This records the padala; it does not send money.”**

### 5.2 Practice recipient reports (use all three during the 14 days)

| Step | Practice action |
| --- | --- |
| First report | **Not received yet** / **Hindi pa natatanggap** |
| Later report | **It arrived now**, then enter practice amount `₱31,200.00` and **Save amount received** |
| Correction | **Correct reported amount**, enter `₱31,150.00`, **Save corrected report** |

Facilitators confirm that earlier reports remain visible in history. Corrections add a new report; they do not erase the prior one.

### 5.3 Practice bills

| Practice bill name | Practice amount | Due day |
| --- | --- | --- |
| `Practice Electric Bill` | `₱2,400` | 12 |
| `Practice Water Bill` | `₱650` | 18 |
| `Practice Fiber Bill` | `₱1,500` | 24 |
| `Practice Tuition Envelope` | `₱3,000` | 28 |

Mark paid with practice reference `PRACTICE-BILL-01`. Do not attach a real receipt photo. If a photo is needed for the flow, use a blank image labeled `PRACTICE RECEIPT — NOT A REAL PAYMENT`.

### 5.4 Practice savings

- Planned split stays at the default **50% Bills · 20% Savings · 30% Family Allowance** unless the pair is asked to tap **Adjust split** once.
- Recorded savings toward goal: practice entry only, labeled as recorded savings, separate from the planned allocation.

---

## 6. Fictional-practice consent and notice language

Read this notice to each adult before any account is created. Both people must say yes. This notice is an operating script for a `$0` attorney-spend practice beta. It is not a substitute for a later public privacy policy.

### 6.1 Short notice (chat or call)

> PadalaPlan is a practice record tracker for money remittance sent home. It does not send money, hold money, or check bank transfers.  
> For this beta you will use made-up names, made-up amounts, and made-up receipts only.  
> Please do not type real family names, real padala amounts, real bill amounts, or real receipt photos.  
> You must be 18 or older. You can stop at any time.  
> PadalaPlan will never ask for your bank password, GCash MPIN, or card details.

### 6.2 Full notice (send before onboarding)

**PadalaPlan P1-1 fictional-practice notice**

PadalaPlan by ZENYX helps an adult OFW sender and an adult family recipient keep a shared household record of padala (money remittance sent home), bills paid elsewhere, and savings plans.

PadalaPlan does **not**:

- send, receive, hold, or convert money
- connect to banks, GCash, Maya, Wise, Remitly, or any e-wallet
- verify that a transfer arrived
- issue a certified receipt
- give financial, tax, investment, or legal advice
- automatically repeat remittances

**This beta uses fictional practice data only.**

You agree that you will:

1. Confirm you are 18 or older.
2. Enter only the practice names, amounts, references, and sample messages given by the facilitator.
3. Keep real personal names, phone numbers, addresses, account numbers, salaries, remittance amounts, bill amounts, and receipt images out of PadalaPlan.
4. Use your own PadalaPlan sign-in and never share your password.
5. Treat any optional 7-day public summary link as totals-only practice output. Anyone with the link can read those totals until the link expires or is revoked.
6. Sign out when you finish, especially on a shared phone or computer.

You understand that:

- A recipient report is a household record. It is not bank verification.
- Marking a bill paid records that someone in the household marked it. PadalaPlan does not confirm the payment with a biller or bank.
- Practice mode in the browser uses fictional records and does not sync receipt reports. Assigned **Confirm money received** reporting needs a signed-in family account.
- You may leave the beta at any time by telling the facilitator and signing out.

**Acceptance line (each adult):**  
“I am 18 or older. I will use fictional practice data only. I understand PadalaPlan does not move money or verify bank transfers.”

Record acceptance as: pair code, role, date, `Accepted` / `Declined`. Do not record a signature image that shows a real legal name if a typed pair-code confirmation is enough for this closed practice beta.

### 6.3 Facilitator reminder before every session

Say this at the start of onboarding and at the day-7 check-in:

> Today we practice with made-up records. If a real amount or real receipt appears, we stop, remove it, and restart with practice data.

---

## 7. Real-data incident handling

If real PII or real financial data appears:

1. Stop the walkthrough.
2. Ask the participant to delete or undo the entry if the screen allows it. Transfers with any recipient report history cannot be deleted; in that case, stop using that household.
3. Do not copy the real value into notes, screenshots, or chat.
4. Mark the pair `Paused — practice data reset`.
5. If the household cannot be returned to fictional records, withdraw the pair and, if a reserve slot remains under the 30-pair cap, invite a replacement pair.
6. Continue only after both adults reconfirm the fictional-practice notice.

Screenshots used for internal observation must show practice labels only.

---

## 8. Recruiter script (short)

1. Confirm both people are adults and can join as a sender + recipient pair.
2. Explain padala = money remittance sent home; PadalaPlan is a record tracker.
3. Read the short notice in §6.1.
4. Walk the §3 checklist with each adult separately.
5. Assign the next open pair code inside the 15–25 target band (reserve slots 26–30 only as replacements).
6. Send the full notice in §6.2.
7. After both accept, follow `02-fictional-practice-onboarding-script.md`.
8. Observe for 14 days using `03-feedback-rubric-and-payday02-decision-gate.md`.

---

## 9. Recruitment success for this kit

P1-1 recruitment is complete when:

- 15–25 adult pairs have accepted the fictional-practice notice.
- Account issuance has stayed within 30 pairs / 60 accounts.
- Every active household uses practice labels and practice amounts only.
- No participant was asked for bank credentials, real receipts, or real remittance amounts.
- `PAYDAY-02` was not shown or promised.
