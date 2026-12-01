---
id: fintech-mobile-threat-model
title: Threat-model a mobile banking app
summary: Threat-model a mobile money app with person-to-person payments and open-banking links before it raises its payment limits tenfold.
area: security
level: Staff
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [owasp-threat-modelling, applied-cryptography, authentication-authorisation, data-privacy]
relatedQuestions:
  - owasp-threat-modelling#threat-model-payments
  - owasp-threat-modelling#stride
  - owasp-threat-modelling#business-logic-abuse
  - applied-cryptography#key-hierarchy
  - applied-cryptography#kms-vs-hsm
  - applied-cryptography#signing-service-design
  - authentication-authorisation#sender-constrained-tokens
  - authentication-authorisation#step-up-auth
  - authentication-authorisation#account-recovery
paths: [senior-to-solution-architect, senior-to-staff]
lastReviewed: 2026-11-30
---

## Scenario

Copperleaf Money is a UK e-money company (licensed to hold customers' money but not a bank) with an app-only current account and 1.2 million customers on iOS and Android. Its account numbers and Faster Payments (the UK's instant bank-transfer system) come through a **sponsor bank**, a licensed bank that provides them on Copperleaf's behalf and which Copperleaf calls over an API. Cards are issued through a card processor and are out of scope here.

Features:

- **Pay a contact**: customers pay someone by choosing them from their phone contacts. If the payee is a Copperleaf customer, the money moves instantly inside Copperleaf. If not, the payee gets an SMS (text message) link to enter bank details, and the payment goes out by Faster Payments.
- **Pay anyone**: normal bank transfers by sort code and account number, through the sponsor bank.
- **Open banking** (UK rules that let customers give one app regulated access to their accounts at other banks): through a regulated **aggregator**, a company that connects to many banks on an app's behalf, customers see balances from their other banks in the app (account information) and top up Copperleaf from them (payment initiation). The aggregator returns access tokens that Copperleaf stores for each customer.

How the system works today:

- **Sign-up and sign-in**: a phone number and SMS one-time code, then identity checks with a selfie and ID document through a KYC (know your customer, the legally required identity checks) vendor. After that, the app is unlocked with a 6-digit passcode or biometrics. The app holds a 1-hour access token (a JWT, a signed token the server can check without a database lookup) and a 90-day refresh token (used to get new access tokens) in the device keychain (the phone's protected storage for secrets).
- **Back end**: Amazon Web Services (AWS). An API gateway with a web application firewall (WAF, which blocks common web attacks) in front of about 30 services on EKS (Amazon's managed Kubernetes). Aurora PostgreSQL for accounts and the ledger, and Kafka for events. A fraud-scoring SaaS (software-as-a-service product) is called on every payment.
- **Other parties**: an SMS provider, Apple and Google push notifications, the KYC vendor, the aggregator and the sponsor bank. The sponsor bank and the aggregator send Copperleaf webhooks (HTTP calls to Copperleaf when something happens) for incoming payments and consent changes.
- **Support console**: 60 agents in a web console that can see customer data, change a customer's phone number and reset their device.

What happened in the last 6 months:

- **140 account takeovers through SIM swaps** (persuading a mobile network to move someone's number to a new SIM card). Attackers moved a customer's number to their own SIM, signed in on a new phone with the SMS code, and sent the balance out. Losses were £310k.
- **Authorised push payment (APP) fraud** is rising: customers are talked into paying scammers themselves. Under the UK reimbursement rules, Copperleaf as the sending firm pays half of each reimbursed claim, up to £85k per claim.
- **A security researcher reported** that the contact-lookup API returns the full name of any Copperleaf customer for any phone number, with no rate limit.

In 6 months Copperleaf wants to raise the daily payment limit from £2,500 to **£25,000** and launch business accounts. The board wants a threat model before it agrees. You're the staff engineer leading it.

## Requirements

**Functional**

- Cover sign-up, sign-in, new devices, both payment types, open banking, the contact lookup, the support console and the incoming webhooks.
- Say what must be in place before the limit rises, and what can follow.

**Non-functional**

- Strong customer authentication (a UK and EU legal requirement): payments need two independent factors (from something you know, something you have and something you are), and the authorisation must be tied to the exact amount and payee (dynamic linking).
- Latency: a payment reaches the sponsor bank within 5 seconds of the customer confirming. The fraud check has 300 ms of that.
- Friction: no more than 2% of payments may get an extra challenge, because the product team has seen conversion fall above that.
- Availability: 99.95% for payments.
- Fraud: halve account-takeover losses within 6 months, and bring APP fraud losses per £1M sent below the industry median.
- Data: UK GDPR (the UK General Data Protection Regulation). Open-banking tokens, ID documents and transaction history are the most sensitive data.

## Constraints

- The security team is 3 people: a head of security, an application security engineer and a cloud security engineer. There are 40 product engineers.
- The app must support iOS 15+ and Android 9+. About 6% of active Android devices have no hardware-backed key storage.
- The aggregator requires mutual TLS (mTLS: an encrypted connection where both sides prove their identity with a certificate, not only the server) with a client certificate. The sponsor bank requires mutual TLS and a signature on every payment request.
- The regulator expects Copperleaf to treat customers fairly, so blocking all payments to new payees, or making every customer wait, isn't acceptable.
- The deadline for the limit increase is 6 months away, but it can move if the board is told why.

## Deliverables

### 1. Data-flow diagram

Draw the system with its trust boundaries (lines where data passes between parts that trust each other differently, such as the phone and the back end), assets (what an attacker wants) and entry points.

### 2. STRIDE threats

List the most important threats for each element, using STRIDE (a checklist of threat types: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege), with a likelihood and impact.

### 3. Prioritised mitigations

Rank the mitigations by risk reduced, and say which must ship before the limit increase.

### 4. Cryptography and key design

Design device keys, transaction signing, token handling, encryption of sensitive data, and key storage and rotation (replacing keys on a schedule).

### 5. Residual risk statement

Say what risk remains after the mitigations, who accepts it, and how it's monitored.

## Rubric

### Scope and system model

Does the model show where the real risk is?

- **1:** A box diagram with no trust boundaries or assets.
- **2:** Trust boundaries, but third parties, webhooks or the support console are missing.
- **3:** Every entry point and third party, with the assets named (money movement, device credentials, open-banking tokens, personal data).
- **4:** As 3, plus account recovery and new-device registration modelled as their own flows, because that's where the takeovers happen.

### Threat coverage

Are the threats specific to this product, not a generic list?

- **1:** The OWASP Top 10 (a generic list of the most common web application risks) copied in.
- **2:** STRIDE applied, but generic ("attacker steals data").
- **3:** Specific threats: SIM swap, social engineering of support agents, the contact enumeration, broken object-level authorisation, forged webhooks, tampered payment details.
- **4:** As 3, plus APP fraud and remote-access scams through the genuine app, limit bypass through concurrent requests or across payment types, and the difference between unauthorised and authorised fraud for who pays.

### Prioritisation and mitigations

Are the mitigations ranked by risk and fit for the deadline?

- **1:** An unranked list.
- **2:** Ranked, with no link to the limit increase.
- **3:** Ranked by likelihood and impact, with a clear set that must ship before the limit rises.
- **4:** As 3, plus risk-based friction that stays inside the 2% budget, metrics that show each mitigation works, and a staged rollout of the higher limit.

### Cryptography and key management

Is the crypto design correct and practical on real devices?

- **1:** "Use encryption" or "use HTTPS".
- **2:** Encryption at rest and TLS, with no device keys or signing.
- **3:** Non-exportable device keys in the Secure Enclave or Android Keystore (the phones' hardware-protected key stores), payments signed over amount and payee, and envelope encryption for tokens with KMS (AWS Key Management Service). Envelope encryption encrypts each record with its own data key and stores that key encrypted by a master key.
- **4:** As 3, plus device-bound access tokens, server challenges against replay, a key hierarchy with rotation, keys for the sponsor bank kept in HSMs (hardware security modules: tamper-resistant devices that use keys without ever revealing them), and a plan for devices without hardware keys.

### Trade-offs

Does the answer weigh security against friction, cost and availability?

- **1:** No trade-offs.
- **2:** Mentions friction in general.
- **3:** Weighs new-device checks, payment holds and certificate pinning against friction, cost and outage risk.
- **4:** As 3, plus says which device signals are used to score risk rather than to block, and why.

### Residual risk and delivery

Is the remaining risk honest, owned and monitored?

- **1:** Claims the risk is eliminated.
- **2:** Lists remaining risks with no owner.
- **3:** Residual risks with ratings, owners and review dates, and a delivery sequence.
- **4:** As 3, plus a recommendation to the board on the limit increase (go, go with conditions or wait), and triggers that make the model be revisited.

## Hints

1. Account takeovers came through sign-in on a new phone. What is the new-device flow trusting, and how could it trust something stronger?
2. With APP fraud, the customer really is using their own phone. Which controls still help when authentication works perfectly?
3. What exactly should a payment signature cover, so that a tampered amount or payee is caught?
4. Hashing phone numbers doesn't hide them: there are only about 100 million UK mobile numbers. What actually stops enumeration?
5. Who in your company can change a customer's phone number? Treat that as an attack path too.

## Reference Solution

The highest risks are not in cryptography or the network. They're in **how a new device becomes trusted**, **what a customer can be talked into doing**, and **what support agents can change**. The design binds every account to hardware-backed device keys, signs each payment over its amount and payee, adds risk-based friction for scams, and closes the contact enumeration. The recommendation to the board is **go with conditions**: raise the limit only after the must-ship controls are in place, and in stages.

```mermaid
flowchart TB
  subgraph device[Customer device]
    app[Copperleaf app]
    ks[Secure Enclave or<br/>Android Keystore]
    app --- ks
  end
  subgraph edge[Copperleaf edge]
    gw[API gateway + WAF]
  end
  subgraph core[Copperleaf AWS account]
    idn[Identity and<br/>device service]
    pay[Payments and<br/>limits]
    con[Contacts lookup]
    ob[Open banking<br/>service]
    led[(Ledger and<br/>accounts)]
    tok[(Encrypted<br/>OB tokens)]
    kms[KMS and<br/>CloudHSM]
    audit[(Signed audit log)]
  end
  subgraph staff[Staff zone]
    sup[Support console]
  end
  subgraph third[Third parties]
    sb[Sponsor bank<br/>Faster Payments]
    agg[Open-banking<br/>aggregator]
    sms[SMS provider]
    kyc[KYC vendor]
    fr[Fraud scoring]
  end
  app -- TLS, device-bound token --> gw
  gw --> idn
  gw --> pay
  gw --> con
  gw --> ob
  pay --> fr
  pay --> led
  pay -- mTLS + signed request --> sb
  sb -- signed webhooks --> pay
  ob -- mTLS --> agg
  agg -- signed webhooks --> ob
  ob --> tok
  idn --> sms
  idn --> kyc
  sup -- SSO + FIDO2 --> idn
  pay --> audit
  tok -.-> kms
```

### Data-flow diagram

**Trust boundaries**: the customer's device (which may be compromised, or in a scammer's hands through a remote-access app), the internet edge, Copperleaf's AWS account, the staff zone, and each third party.

**Assets**

| Asset | Why it matters |
|---|---|
| Ability to move money | The goal of almost every attacker. With £25k limits, one takeover is worth ten times more. |
| Device credentials (the key that makes a phone "trusted") | Whoever controls device registration controls the account. |
| Open-banking tokens | Let the holder read a customer's accounts at other banks. |
| Personal data: identity documents, names behind phone numbers, transaction history | GDPR exposure, and the raw material for impersonation scams. |
| Sponsor-bank signing and TLS keys | Could send payments as Copperleaf. |
| Audit evidence | Decides who pays when a customer disputes a payment. |

**Entry points**: the app API, **sign-up and new-device registration** (modelled as their own flow), the contact lookup, the support console, the sponsor bank's and aggregator's webhooks, the SMS links sent to non-customers, and the build pipeline and third-party SDKs that ship inside the app.

### STRIDE threats

Likelihood (L) and impact (I) are rated 1–5. Risk is L × I.

| # | Element | STRIDE | Threat | L | I | Risk |
|---|---|---|---|---|---|---|
| T1 | New-device registration | Spoofing | **SIM swap**: the attacker takes the number, passes the SMS check on a new phone and empties the account. | 5 | 5 | 25 |
| T2 | Genuine app, genuine device | Spoofing (by proxy) | **APP fraud**: a scammer talks the customer into paying, sometimes driving the app through a remote-access tool. Authentication works perfectly. | 5 | 4 | 20 |
| T3 | Support console | Elevation of privilege | An agent, or a caller who socially engineers one, changes the phone number or resets the device, then takes over the account. | 4 | 5 | 20 |
| T4 | Payments and limits | Elevation of privilege | **Limit bypass**: parallel requests, or splitting across internal transfers and Faster Payments, beat a non-atomic daily limit. | 3 | 5 | 15 |
| T5 | Contacts lookup | Information disclosure | **Enumeration**: any phone number returns the customer's full name, which helps scammers impersonate them convincingly. | 5 | 3 | 15 |
| T6 | Accounts API | Information disclosure | **Broken object-level authorisation**: changing an account id in the URL returns someone else's transactions. | 3 | 4 | 12 |
| T7 | Webhooks | Spoofing | A forged "incoming payment" or "consent granted" webhook creates money or links that don't exist. | 2 | 5 | 10 |
| T8 | Payment request | Tampering | Malware on the device, or a man in the middle, changes the amount or payee after the customer approves. | 2 | 5 | 10 |
| T9 | Disputes | Repudiation | A customer says "I didn't make this payment". Without strong evidence, Copperleaf can't show it was authorised and must refund in full as unauthorised fraud. | 3 | 3 | 9 |
| T10 | Open-banking token store | Information disclosure | A database dump or SQL injection exposes tokens for customers' other bank accounts. | 2 | 4 | 8 |
| T11 | Payment request | Tampering | **Replay** of a captured payment request. | 2 | 4 | 8 |
| T12 | SMS sending | Denial of service | **SMS pumping**: bots trigger one-time codes to premium numbers, running up costs and flooding customers. | 4 | 2 | 8 |
| T13 | Device and logs | Information disclosure | Balances on the lock screen, personal data in logs or crash reports, sensitive screens in the app switcher. | 3 | 2 | 6 |
| T14 | App supply chain | Tampering | A compromised SDK (a third-party library built into the app) or build step ships code that steals data or tokens. | 1 | 5 | 5 |
| T15 | Support console | Repudiation | Agent actions can't be traced to a person. | 2 | 2 | 4 |

**Who pays matters to the model.** Unauthorised payments (T1, T3, T8) must normally be refunded in full by Copperleaf. Authorised payments (T2) fall under the APP reimbursement rules, where Copperleaf pays half. Strong evidence of what the customer approved (T9) decides which case applies.

### Prioritised mitigations

**Must ship before the limit increase**

| # | Mitigation | Threats | How it's measured |
|---|---|---|---|
| M1 | **Device binding**: each device has a non-exportable key, and every session and payment proves possession of it. SMS alone never registers a device. | T1, T8, T11 | Takeovers per month |
| M2 | **Stronger new-device flow**: approve on the old device, or, if it's lost, repeat the selfie and liveness check against the original KYC. A new device then gets **72 hours of reduced limits** (£500 a day, no new payees). Mobile network **SIM-swap checks** add risk. | T1 | Takeovers, and the share of genuine phone changes completed without a support call |
| M3 | **Support console controls**: phishing-resistant MFA (FIDO2) for agents, **no phone or device change without the customer's in-app confirmation or a second agent's approval**, just-in-time access, masked data and a full audit trail. | T3, T15 | Changes made without in-app confirmation (target 0) |
| M4 | **Payment signing with dynamic linking** over amount, payee and a server challenge (see the crypto design). | T8, T9, T11 | Signature failures, disputes won with evidence |
| M5 | **Atomic limits across every payment type**: one daily-limit counter per customer, decremented in the same database transaction that creates the payment, with a conditional update so parallel requests can't overspend. | T4 | Concurrency tests in CI, limit breaches (target 0) |
| M6 | **Fix the contact lookup**: authenticated, device-bound calls only, a rate limit per device and account (for example 50 new numbers a day), anomaly alerts, and only a "this is a Copperleaf customer" flag plus the payee's chosen display name, shown at confirmation. | T5 | Lookups per account, enumeration alerts |
| M7 | **Risk-based scam friction**: the fraud score uses the amount, a new payee, account age, an active phone call, remote-access apps (on Android), and Confirmation of Payee mismatches. High scores get a scam warning specific to the payment's purpose, a question about it, or a hold with a call back. UK rules since October 2025 allow a suspicious payment to be held for up to 4 business days. | T2 | APP losses per £1M sent, challenge rate (cap 2%) |

**Before business accounts, or soon after the increase**

| # | Mitigation | Threats |
|---|---|---|
| M8 | Object-level authorisation enforced in each service from the token's customer id, never the URL, with automated authorisation tests in CI | T6 |
| M9 | Webhooks verified by mutual TLS and a signature (JWS), with idempotency and a check back to the sponsor bank's API for large credits | T7 |
| M10 | Field-level encryption of open-banking tokens and ID documents with KMS | T10 |
| M11 | SMS controls: UK numbers only, rate limits per device and number, cost alerts, and passkeys or in-app approval instead of SMS where possible | T12 |
| M12 | Hidden lock-screen notifications by default, `FLAG_SECURE` on sensitive Android screens, log and crash-report scrubbing | T13 |
| M13 | SDK inventory, software bill of materials, pinned dependencies and signed builds | T14 |

**Staged rollout of the higher limit**: once M1–M7 are live, raise the limit first to £10k for customers with an account over 6 months old and a trusted device, watch fraud metrics for 4 weeks, then go to £25k. Customers on devices without hardware-backed keys stay at £2,500.

### Cryptography and key design

**Device keys**

- On registration the app creates an **ECDSA P-256 key pair** (a public and private key for the standard elliptic-curve signature algorithm) in the iOS Secure Enclave, or in the Android Keystore (backed by StrongBox, a separate security chip, where the phone has it, otherwise the TEE). The private key can't be exported.
- Using the key requires the user to be present: biometrics, or the device passcode as a fallback. On iOS the key is tied to the current biometric enrolment, so if someone adds a new fingerprint or face the key stops working and the device must be registered again. That blocks an attacker who learns the phone's passcode and enrols their own face.
- The public key is sent with **attestation** (Android key attestation, iOS App Attest), which shows it was made in genuine hardware by the genuine app. The server stores it against the device record.
- On the 6% of Android devices with no hardware-backed storage, the key lives in software. Those devices are marked lower assurance and keep the £2,500 limit.

**Sign-in and tokens**

- The app signs a fresh server challenge to sign in. The server returns a **10-minute access token bound to the device key** (DPoP, Demonstrating Proof of Possession, defined in the internet standard RFC 9449): every request carries a proof signed by the device key, so a stolen token can't be used from anywhere else.
- Refresh tokens are also device-bound, and rotate on every use, so reuse of an old one is detected and ends every session.

**Payment signing (dynamic linking)**

1. The app asks for a payment. The server checks the payee (Confirmation of Payee where it applies), scores the risk, and returns a single-use **challenge** and the exact details to approve.
2. The app shows the amount and payee name, and the customer approves with biometrics.
3. The Secure Enclave signs a canonical payload: `{paymentId, amount, currency, payee sort code and account (or Copperleaf customer id), challenge, timestamp, algorithm}`, using ES256 (ECDSA with SHA-256) over JSON canonicalised with RFC 8785, so the same payment always produces the same bytes to sign.
4. The server checks the signature with the registered public key, checks the challenge is unused and less than 2 minutes old, and checks the payload matches the payment it's about to send exactly. Then it sends the payment.
5. The payload and signature are stored in the **audit log** as evidence of what the customer approved. The log is append-only, each entry includes a hash of the previous one, and it's written to S3 with Object Lock in compliance mode.

The algorithm field makes it possible to change algorithms later without breaking stored evidence.

**Server-side keys (KMS key hierarchy)**

| Data or use | Key | How |
|---|---|---|
| Everything at rest (Aurora, S3, Kafka, backups) | KMS keys per environment | Storage encryption, the baseline |
| Open-banking tokens, ID documents | **Separate KMS keys per data domain** | **Envelope encryption at field level**: a data key per record, wrapped by the domain key. Only the open-banking service's role may decrypt tokens, and every decrypt is logged in CloudTrail. A database dump or SQL injection returns only ciphertext. |
| Phone numbers for contact matching | An HMAC (a keyed hash: only someone with the key can compute it) key held in KMS | Numbers are stored as HMACs, so a leaked table can't be reversed by hashing all 100 million UK mobile numbers without the key. Rate limits are still the main control against enumeration through the API. |
| Sponsor-bank request signing | **KMS asymmetric key** (held in HSMs, never exported) | The payments service asks KMS to sign each request. |
| Sponsor-bank and aggregator mutual TLS | Private keys in **CloudHSM**, used by an egress proxy through PKCS#11 (the standard interface for using keys inside an HSM) | One place makes outbound mTLS calls, and the keys never sit on disk. |
| Webhook verification | The sponsor bank's and aggregator's public keys from their JWKS (JSON Web Key Set) endpoints, where each publishes its current public keys | Key ids (`kid`) make their key changes routine. |

**Rotation**: KMS keys rotate automatically every year. Old versions stay available for decryption, so nothing has to be re-encrypted in bulk. Data keys are per record. Mutual TLS certificates are renewed yearly with an overlap period. Device keys change when a device is re-registered, and are revoked when a customer removes a device or reports it lost.

### Residual risk statement

After M1–M7 the risks that remain are:

| Risk | Rating after | Why it's accepted | Owner | Monitored by | Review |
|---|---|---|---|---|---|
| APP fraud where a customer, fully convinced, approves a payment | **High** (was very high) | No technology stops a customer who believes the scammer. Friction and holds reduce it, but more friction would breach the 2% budget and fair treatment. | Chief Risk Officer | APP losses per £1M sent, reimbursement claims | Monthly |
| Fully compromised device: rooted, with malware using accessibility services | Medium | Attestation and signing make it much harder. Blocking all rooted devices would lock out genuine customers. | Head of Security | Attestation failures, fraud on flagged devices | Quarterly |
| Devices without hardware-backed keys | Medium | Kept at the lower limit. Excluding them isn't fair to those customers. | Product owner | Share of such devices, their fraud rate | Quarterly |
| A third party is compromised (aggregator, SMS provider, KYC vendor, fraud vendor) | Medium | Covered by contracts, signed webhooks and monitoring. Copperleaf can't control their security. | Head of Security | Supplier assurance, anomaly alerts | Yearly, and on incidents |
| SIM swap | **Low** (was critical) | SMS no longer registers a device on its own. | Head of Security | Takeovers per month | Monthly |
| Two support agents colluding | Low | Four-eyes approval, in-app confirmation and audit make it rare and traceable. | Head of Operations | Audit review of phone and device changes | Monthly |

**Statement to the board**: "After the must-ship controls, account takeover and payment tampering are reduced to low. The main remaining risk is authorised push payment fraud, which no technology fully prevents. Our exposure is limited by risk-based friction and holds, and by the reimbursement cap. **We recommend raising the limit in two stages, starting once M1–M7 are live and the penetration test has no open high findings, and going to £25k after 4 weeks with fraud metrics within target.** The Chief Risk Officer accepts the residual APP fraud risk, reviewed monthly."

**When to revisit the model**: before launching business accounts, after any new payment type or third party, after a fraud loss above £50k, and at least once a year.

### Delivery sequence

| Month | Work |
|---|---|
| 1 | Contact lookup fix (M6), support console controls (M3), SMS controls (M11), authorisation tests (M8). These are small and close active holes. |
| 1–3 | Device binding and device-bound tokens (M1), the new-device flow with the 72-hour restrictions and SIM-swap checks (M2), atomic limits (M5). |
| 3–5 | Payment signing (M4), scam friction and the fraud signals (M7), webhook verification (M9), field-level encryption (M10). |
| 5–6 | External penetration test and a red-team exercise on account takeover. Board decision. Stage 1 of the limit increase. |

With 3 security people, the security team owns the threat model, the reviews and the testing, and the product squads build the controls. Every mitigation gets a security test in CI so it doesn't quietly regress.

### Trade-offs taken

- **Old-device approval or a repeated selfie check, instead of SMS, for a new device**: a genuine customer changing phones meets more friction, and each liveness check costs about £1. The old-device path keeps most genuine phone changes quick.
- **72 hours of reduced limits on a new device**: slows down a genuine customer who needs to make a large payment from a new phone, and stops most takeover losses.
- **Root, jailbreak and remote-access detection feed the risk score rather than block**: blocking causes false positives and pushes customers to other apps, while attackers learn to hide. As a score input they raise friction only when combined with other signals.
- **Certificate pinning**: pin to Copperleaf's own intermediate CA (certificate authority, the issuer of its server certificates) plus a backup key, with a remote switch to turn pinning off. Stops interception on most devices without risking an outage when a certificate changes. Device binding and DPoP carry most of the protection anyway.
- **Payment holds for high-risk payments**: they protect customers from scams, but delay genuine payments. They're used only above a high score, to stay within the 2% budget and treat customers fairly.

## Common Mistakes

- Copying the OWASP Top 10 instead of modelling this product's flows.
- Treating authentication as the whole problem and missing APP fraud, where the real customer approves the payment.
- Leaving out account recovery, new devices and the support console, which is where most takeovers happen.
- "Hashing phone numbers" as the fix for enumeration. The number space is small enough to hash entirely.
- Signing the payment request without the amount and payee, which doesn't meet dynamic linking and doesn't catch tampering.
- Client-side limits, or a daily limit checked separately from creating the payment.
- Blocking rooted devices outright, or adding friction to every payment, breaking the 2% budget.
- A residual risk section that says "risk eliminated", or has no owner.
