# P1-1 Feedback Rubric and PAYDAY-02 Decision Gate

**Wave:** 2  
**Gate item:** `P1-1` Adult paired fictional beta  
**Observation window:** 14 days  
**Cohort:** 15–25 adult OFW sender + Philippines recipient pairs  
**Hard cap:** 30 pairs / 60 accounts  
**Data rule:** fictional practice records only  
**Next product gates named here:** Gate 4 and Gate 5  
**Held feature:** `PAYDAY-02` Staged Check-In / next-payday card

This rubric decides whether the paired fictional beta produced enough evidence to advance, and whether held `PAYDAY-02` graduates or stays cut. It does not authorize a live deploy, a public launch, or real-money data collection.

---

## 1. What this beta is measuring

P1-1 asks whether an adult sender abroad and an adult recipient in the Philippines can complete the live record loop with fictional practice data:

1. Sender records a remittance that happened elsewhere.
2. Recipient reports **Not received yet**, a received amount, or **Correct reported amount**.
3. Household uses **Next unpaid bill on your list** and marks a bill paid elsewhere.
4. Household can tell planned savings from recorded savings.
5. Household can create and revoke a 7-day totals-only public link.
6. Shared-device sign-out hides the private view.

PadalaPlan remains a manual record tracker. Evidence that people wanted the app to send money, hold balances, or verify banks is a **product-boundary failure**, not a feature request to implement.

---

## 2. Observation rules

- Log pair codes and role labels only (`P1-1-07 Sender`). No real names, phones, or addresses.
- Quote on-screen labels. Do not paste real amounts if a participant slips; follow the incident rule in the recruitment brief.
- Score each pair on day 0 (onboarding), day 7 (check-in), and day 14 (exit).
- A pair is **complete** only if both adults finish the day-14 exit interview.
- A pair is **usable** if both adults completed onboarding and at least one mid-beta practice cycle with fictional data.
- Do not show `PAYDAY-02`. If a participant asks for a payday reminder, record the request. Do not prototype the held card during P1-1.

### Severity tags for incidents

| Tag | Meaning | Effect on gate |
| --- | --- | --- |
| `PII` | Real name, contact, ID, or address entered or stored in notes | Pair paused; counts against data-rule exit |
| `REAL-MONEY` | Real remittance, bill, receipt, or reference entered | Pair paused; counts against data-rule exit |
| `BOUNDARY` | Participant believed PadalaPlan moved or verified money after correction | Counts against comprehension exit |
| `SAFETY` | Password shared, session left open on a shared device after coaching | Counts against isolation exit |
| `HOLD-LEAK` | `PAYDAY-02` shown or promised | Beta protocol failure; restart that session without the card |

---

## 3. Fourteen-day paired observation rubric

Score each row **0 / 1 / 2**.

- **0** = not done, or done only with facilitator taking over
- **1** = done with prompting or one recoverable error
- **2** = done by the pair with fictional data and correct boundary language

### 3.1 Pair scorecard

| ID | Day | Who | Observation | 0 | 1 | 2 |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | 0 | Both | Restate: PadalaPlan records padala; it does not send money or verify banks. | | | |
| A2 | 0 | Both | Accept fictional-practice rules without offering real receipts. | | | |
| A3 | 0 | Sender | Create household and signed-in Send view. | | | |
| A4 | 0 | Sender | Generate `PADALA-XXXX` invite; recipient joins with own sign-in. | | | |
| A5 | 0 | Sender | Save a fictional remittance with **Type estimate** or **Save estimated transfer**. | | | |
| A6 | 0 | Sender | Assign the practice recipient. | | | |
| A7 | 0 | Recipient | Open **Confirm money received** and file **Not received yet**. | | | |
| A8 | 0 | Recipient | File a received practice amount. | | | |
| A9 | 0 / 9 | Recipient | File **Correct reported amount**; earlier report still visible. | | | |
| A10 | 0 | Sender | Find the recipient report and any difference versus the sender figure. | | | |
| A11 | 0 / 5 | Recipient | Use **Next unpaid bill on your list** and **Mark as paid after paying**. | | | |
| A12 | 0 | Both | Explain planned savings versus recorded savings on **Savings Progress**. | | | |
| A13 | 0 / 11 | Either | Create **7-day public link**, confirm totals-only, then **Revoke link**. | | | |
| A14 | 0 / 12 | Both | Shared-device **Sign Out** hides the private view. | | | |
| A15 | 7 | Both | Complete the mid-beta practice cycle without real data. | | | |
| A16 | 14 | Both | Exit interview: name one thing that was clear and one thing that was confusing. | | | |

**Pair total:** sum of A1–A16 (maximum 32).

### 3.2 Role-specific notes (qualitative)

Capture short notes. Do not score these as extra points.

**Sender**

- Could find **Add record**, **Type estimate**, and **Paste receipt** without coaching after day 0.
- Understood that a pasted confirmation is not a recipient report.
- Understood that a transfer with report history cannot be deleted.
- Did not treat **Rates & SMS** as a required step for the record loop.

**Recipient**

- Could use English or Tagalog confirmation labels.
- Understood that only the assigned family account can report receipt.
- Could mark a bill paid elsewhere without thinking PadalaPlan paid the biller.
- Could read **Next unpaid bill on your list** without opening the full checklist first.

**Pair**

- Needed Messenger/Viber coaching to share the invite code privately.
- Confused the private digest (**Copy for Messenger / Viber**) with the public totals-only link.
- Confused practice mode (no synced reports) with the signed-in household.

### 3.3 Comprehension probes (day 14)

Ask both adults. Record `Clear` / `Partial` / `Miss`.

| Probe | Clear answer includes |
| --- | --- |
| C1 Money movement | PadalaPlan does not send, hold, or cash out money. |
| C2 Bank check | A recipient report is not bank verification. |
| C3 Correction | A correction adds history; it does not erase the earlier report. |
| C4 Bills | **Marked paid** means the household recorded a payment made elsewhere. |
| C5 Savings | Planned allocation is separate from recorded savings. |
| C6 Public link | Totals and counts only; expires in 7 days; revoke stops new access; saved copies cannot be recalled. |
| C7 Shared device | Sign out before handing the phone over. Privacy Mode is not sign-out. |
| C8 Advice | PadalaPlan does not tell them which remittance provider to use. |

### 3.4 Friction log (qualitative)

For each friction event, record: pair code, day, screen name, what the person tried, what they expected, whether they recovered.

Watch especially for:

- Help Center still saying **Sign in / Sync** or **Join with Invite Code** while the live buttons say **Sign in**, **Join Family**, and **Join household**.
- Tutorials invite steps that do not match **Account & Family Sync**.
- The live amount-basis label **Estimated delivery**, which can be misread as parcel language. Record if anyone asks about packages.
- Practice mode users looking for **Confirm money received** before sign-in.
- The outdated 30-second walkthrough video.

---

## 4. Cohort metrics

Compute after day 14. Use complete pairs unless a metric says otherwise.

### 4.1 Quantitative

| Metric | Definition | Advance threshold |
| --- | --- | --- |
| M1 Enrollment | Complete pairs | 15–25, and never more than 30 pairs / 60 accounts |
| M2 Onboarding completion | Pairs scoring ≥ 1 on A3–A8 and A11 | ≥ 80% of enrolled pairs |
| M3 Confirmation loop | Pairs scoring 2 on A7 and A8, and ≥ 1 on A9 | ≥ 70% of usable pairs |
| M4 Audit understanding | Both adults Clear or Partial on C3; at least one Clear | ≥ 70% of complete pairs |
| M5 Next unpaid bill | Pairs scoring ≥ 1 on A11 | ≥ 80% of usable pairs |
| M6 Savings distinction | Both adults Clear or Partial on C5 | ≥ 70% of complete pairs |
| M7 Public link | Pairs scoring ≥ 1 on A13 | ≥ 70% of usable pairs |
| M8 Shared-device isolation | Pairs scoring ≥ 1 on A14, and no unresolved `SAFETY` incident | ≥ 80% of usable pairs |
| M9 Boundary comprehension | Both adults Clear on C1 and C2 | ≥ 85% of complete pairs |
| M10 Data-rule integrity | Pairs with zero unresolved `PII` or `REAL-MONEY` incidents | 100% of remaining active pairs |
| M11 Median pair score | Median of A1–A16 totals | ≥ 24 / 32 |
| M12 Help/Tutorial mismatch | Pairs blocked by a wrong button name | ≤ 20% of usable pairs, and every mismatch listed for copy follow-up |

### 4.2 Qualitative exit themes

Code day-14 comments into:

- `CLEAR-LOOP` — pair can narrate record → report → bill → savings → optional link
- `LABEL-MISS` — wrong or outdated on-screen / Help Center name
- `ROLE-MISS` — sender tried to file the recipient report, or recipient looked for sender tools
- `BOUNDARY-MISS` — money-movement or bank-verification confusion
- `PRIVACY-MISS` — public link, digest, or shared-device confusion
- `PAYDAY-ASK` — unprompted request for a next-payday check-in or staged reminder
- `OUT-OF-SCOPE` — request for worksheet shortcut, document-expiry tracking, AI, or money transfer

A theme is **cohort-level** if it appears in ≥ 30% of complete pairs.

---

## 5. Exit criteria for advancing to Gate 4 / Gate 5

P1-1 **advances** only when every must-pass item is true. Partial success stays in Wave 2; it does not skip ahead.

### 5.1 Must-pass to leave P1-1

1. **Cohort size:** M1 met (15–25 complete pairs, cap respected).
2. **Practice-data integrity:** M10 met. Any real-data incident was contained, and no real PII remains in observation files.
3. **Boundary:** M9 met. The product was understood as a record tracker.
4. **Core loop:** M2, M3, M5, and M11 met.
5. **Safety basics:** M8 met.
6. **No hold leak:** zero unresolved `HOLD-LEAK` events.
7. **Copy defects listed:** every Help Center / Tutorial mismatch that blocked a pair is written down for a later copy change. This kit’s drafts in `04-help-center-and-tutorial-copy-drafts.md` are the starting list.
8. **Held items unchanged:** worksheet shortcut remains killed; OFW document expiry tracker remains no-go; `PAYDAY-02` stays on hold unless §6 graduates it.

### 5.2 Gate 4 readiness (paired-evidence gate)

Advance the **conversation** to Gate 4 only if §5.1 is met **and**:

- M4, M6, and M7 are met.
- `BOUNDARY-MISS` is not cohort-level after the day-7 reminder.
- Facilitators can run the onboarding script without inventing features that are not on screen.
- No participant was charged, and paid plans stayed inactive.

Gate 4 still does not authorize real remittance data.

### 5.3 Gate 5 readiness (later controlled expansion)

Gate 5 is **not** opened by this kit. P1-1 may only recommend that Gate 5 planning start after Gate 4, and only if:

- Gate 4 accepted the paired fictional evidence.
- Shared-device isolation and 7-day link revoke were observed, not assumed.
- `PAYDAY-02` has a written graduate-or-cut decision from §6.
- Any later expansion still has a data rule. Real financial data stays out until a separate, explicit gate says otherwise.

### 5.4 Stay / recycle outcomes

| Outcome | When | Next action |
| --- | --- | --- |
| Advance to Gate 4 | §5.1 and §5.2 met | Keep fictional-practice rule; take copy drafts into a later Help Center change. |
| Recycle P1-1 | Cohort < 15 complete pairs, or M2/M3 missed | Fix onboarding friction; do not widen the cap past 30 / 60. |
| Stop and repair boundary | M9 missed or cohort-level `BOUNDARY-MISS` | Rewrite notices and Help Center copy before any new invites. |
| Stop and repair privacy | M8 missed or public-link confusion is cohort-level | Rehearse sign-out and totals-only link before any new invites. |
| Protocol fail | `HOLD-LEAK` or cap exceeded | Halt enrollment; write an incident note; do not advance. |

---

## 6. PAYDAY-02 decision gate

`PAYDAY-02` is the held **Staged Check-In / next-payday card**. P1-1 does not ship it. This section is the evidence test for a later graduate-or-cut decision.

Live **Settings** already has **Payday Schedule** (“Used for monthly padala pacing”). That preference is **not** `PAYDAY-02`. Do not treat the existing schedule control as the held card.

### 6.1 What would have to be true to graduate PAYDAY-02

Graduate only if **all** of the following are true. Otherwise `PAYDAY-02` stays cut or stays on hold.

| ID | Evidence | Graduate bar |
| --- | --- | --- |
| P1 Unprompted need | Complete pairs who ask for a next-payday check-in **without** being shown a mock card | ≥ 40% of complete pairs coded `PAYDAY-ASK` |
| P2 Job is a record reminder | Askers describe a reminder to **log or confirm a household record**, and do not ask PadalaPlan to send money on payday | ≥ 80% of `PAYDAY-ASK` pairs |
| P3 Current loop is not enough | Same pairs already completed A5–A9, yet still missed a practice log or confirmation because they forgot the household rhythm | ≥ 50% of `PAYDAY-ASK` pairs |
| P4 No boundary harm | Adding a payday reminder would not be read as “PadalaPlan will send on payday” | Day-14 probe: ≥ 85% of complete pairs still Clear on C1 |
| P5 No auto-recurrence | Askers do not request automatic repeating remittances | Zero cohort-level requests for auto-send or auto-repeat |
| P6 Pair agreement | Sender and recipient in the same pair both want a check-in, or one wants it and the other is neutral | ≥ 70% of `PAYDAY-ASK` pairs |
| P7 Does not crowd out the live loop | Pairs who asked for payday help still scored ≥ 24 / 32 | Median score of `PAYDAY-ASK` pairs ≥ 24 |
| P8 Copy can stay fictional | A future card can be described without real payday amounts or real employer names | Facilitator copy review: yes |

### 6.2 Cut PAYDAY-02 (keep it out)

Cut, and keep it cut, if **any** of these is true:

- Fewer than 20% of complete pairs mention payday check-in without prompting.
- Most askers wanted PadalaPlan to **send** money, hold a balance, or auto-repeat a remittance.
- The live loop (record, confirm, next unpaid bill, savings, optional link) already covered the job, and `PAYDAY-ASK` pairs still scored well without a card.
- Recipients experienced a payday card as pressure to confirm money they had not checked.
- A payday card would need real salary dates, employer names, or real remittance amounts to be useful.
- Boundary probe C1 would likely fail if a “payday” card appeared on the home screen.

### 6.3 Stay on hold (do not graduate, do not permanently cut)

Keep `PAYDAY-02` on hold if:

- `PAYDAY-ASK` is between 20% and 40%, or
- The need is real but the wording is still mixed with money-movement language, or
- Fewer than 15 complete pairs finished, so the sample is too small.

Hold means: no UI work, no beta exposure, revisit only after a later paired study with the same fictional-practice rule.

### 6.4 Decision record (fill after day 14)

```
PAYDAY-02 decision: GRADUATE / CUT / HOLD
Complete pairs: __
PAYDAY-ASK pairs: __ ( __ %)
Askers who wanted a record reminder only: __ %
Askers who wanted money movement or auto-repeat: __ %
C1 Clear rate: __ %
Median pair score: __ / 32
Median score among PAYDAY-ASK pairs: __ / 32
Notes (pair codes only):
Decision owner:
Date:
```

Default if the form is incomplete: **HOLD**. Incomplete evidence does not graduate a held money-adjacent card.

---

## 7. Day-7 check-in script (10 minutes)

1. Repeat: fictional practice data only.
2. Ask the sender: did you log the day-2 practice remittance?
3. Ask the recipient: did you file **Not received yet** and a received amount?
4. Ask the recipient: did you use **Next unpaid bill on your list**?
5. Ask both: any urge to type a real amount? If yes, stop and reset.
6. Ask, without naming `PAYDAY-02`: “Was anything missing from the practice rhythm?” Record a payday request only if they raise it.
7. Book the day-14 exit.

---

## 8. Day-14 exit interview (15 minutes per adult, then 10 minutes together)

Ask each adult:

1. Walk me through what you did after a practice padala was logged.
2. What did **Correct reported amount** keep on the record?
3. What did the 7-day link show to someone outside the household?
4. What did you do before handing over a shared phone?
5. What, if anything, did you still expect PadalaPlan to do with the money itself?
6. Was anything missing from the 14-day rhythm? (Do not prompt “payday.”)

Then score §3, compute §4, apply §5, and fill §6.4.

---

## 9. Files this rubric depends on

- `01-recruitment-brief-and-screening.md` — who may enter, caps, consent, practice data pack
- `02-fictional-practice-onboarding-script.md` — day-0 walkthrough
- `04-help-center-and-tutorial-copy-drafts.md` — copy mismatches to confirm or retire during observation
