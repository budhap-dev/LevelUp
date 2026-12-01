---
id: public-api-platform
title: A public API platform for partners and developers
summary: Turn an internal API into a public developer platform with keys, OAuth apps, quotas, rate limits, versioning, webhooks and a developer portal.
area: system-design
level: Staff
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [api-styles, resilience-patterns, authentication-authorisation, system-design, messaging-event-streaming]
relatedQuestions:
  - system-design#design-rate-limiter
  - authentication-authorisation#api-key-design
  - api-styles#webhook-design
  - api-styles#api-versioning
  - api-styles#public-api-design
  - api-styles#breaking-change-migration
  - api-styles#sdk-strategy
  - resilience-patterns#rate-limit-vs-load-shed
  - authentication-authorisation#auth-code-pkce
paths: [senior-to-staff, senior-to-solution-architect]
lastReviewed: 2026-11-30
---

## Scenario

Ledgerline makes invoicing and accounting software for 40,000 small businesses in the UK and Europe. Its web app talks to a modular monolith (one deployable application split into internal modules) through an internal API that was never meant for anyone else.

Other people use it anyway. About 60 partners (accounting firms, e-commerce connectors and payroll tools) call it with customers' own usernames and passwords, or scrape the web app. Last quarter one partner's sync script got stuck in a loop at 2,000 requests a second and took Ledgerline down for 40 minutes at month-end.

The board now wants a proper public API and an **app marketplace**. Three hundred partners have asked to join, and customers want to automate their own workflows. You're the staff engineer designing the platform.

## Requirements

**Functional**

- **Customers** create API keys for their own account, for server-to-server scripts.
- **Partner apps** act on behalf of customers who connect them, with the customer's consent and limited permissions. (OAuth is the standard way to do this: the customer approves the app, which gets a token instead of the customer's password.) Customers can see and revoke connected apps.
- **Quotas** by plan: Starter 10,000 calls a day, Growth 100,000, Enterprise by contract. **Rate limits** stop any one caller from hurting others.
- **Versioning** that lets Ledgerline evolve the API without breaking integrations.
- **Webhooks** (HTTP calls Ledgerline makes to the partner's server when something happens) for events such as `invoice.created`, `invoice.paid` and `contact.updated`.
- A **developer portal** with documentation, a sandbox (a test environment with fake data), key and app management, and request logs.
- **Abuse handling** for leaked keys, scraping, partners misusing data, and invoice spam sent through the API.

**Non-functional**

- Traffic after a year: 3,000 requests a second on average, 15,000 at the month-end peak.
- Latency added by the platform (gateway, authentication, rate limiting): p99 under 30 ms, meaning 99% of requests are slowed by less than that.
- Availability: 99.95% for the API.
- Webhooks: about 20 million events a day, 95% delivered within 1 minute, retried for up to 3 days.
- Rate limits accurate to within about 10%.
- Data: customer data stays in the UK and EU regions.

## Constraints

- A platform team of 6 engineers and an API product manager. Public beta in 6 months.
- Amazon Web Services (AWS), with the monolith on Kubernetes (EKS, Amazon's managed Kubernetes). The monolith can't be split up for this project.
- Infrastructure budget for the platform: £40k a month.
- Partners on the old credentials must be moved onto the new API within 12 months, after which password-based access is switched off.
- Ledgerline must follow UK GDPR (the UK General Data Protection Regulation) and support customers' data-access requests, including "which apps have accessed my data?".

## Deliverables

### 1. API gateway design

Describe the request path from caller to monolith, how callers are identified, and how the public API is kept separate from internal APIs.

### 2. Rate limiting and quotas

Design the limits: what's limited, by which key, with which algorithm, where the counters live, and what callers see.

### 3. Versioning policy

Define what counts as a breaking change, how versions are expressed, and how deprecations work.

### 4. Webhook delivery

Design reliable, secure webhook delivery at this volume.

### 5. Developer experience

Describe the portal, sandbox, documentation, SDKs (ready-made client libraries for popular languages) and the metrics that show developers succeed.

### 6. Abuse handling

Describe how you detect and stop leaked keys, scraping, data misuse and spam sent through the API.

## Rubric

### Requirements and assumptions

Does the answer separate the different callers and their needs?

- **1:** Treats all callers the same, with one API key type.
- **2:** Separates customers' keys from partner apps, but with no consent model.
- **3:** Customers' keys and OAuth apps with scopes (named permissions such as `invoices:read`) and consent, plan quotas, and the migration of the 60 existing partners.
- **4:** As 3, plus limits per app across all customers (the runaway-partner case), the data-access audit requirement, and estimates turned into numbers (requests, webhook rate, counter operations).

### Core design

Is the gateway, identity and rate-limit design sound at this scale?

- **1:** Calls go straight to the monolith, or limits are counted in the database.
- **2:** A gateway with per-key limits only.
- **3:** A gateway with authentication, scoped tokens, layered limits (per key, per app, per customer) in a fast shared store, and a public API layer separate from the internal API.
- **4:** As 3, plus a sensible algorithm (token bucket or similar) with standard headers, local caching to meet the latency budget, quotas counted asynchronously, and a defined behaviour when the limiter's store fails.

### Webhooks and versioning

Are webhooks reliable and secure, and can the API evolve safely?

- **1:** Webhooks sent in-line from the monolith, with no retries or signatures.
- **2:** Retries, but no signatures, deduplication ids or isolation between slow endpoints.
- **3:** An outbox-fed delivery service with signed payloads, event ids, backoff retries, per-endpoint isolation and a written versioning policy.
- **4:** As 3, plus SSRF protection (server-side request forgery: stopping a partner from registering a webhook URL that points at Ledgerline's own internal systems), endpoint auto-disable and replay, secret rotation, breaking-change detection in CI (the automated checks on every change), and deprecations with `Deprecation` and `Sunset` headers and usage-based outreach.

### Trade-offs

Are the main choices justified?

- **1:** No alternatives.
- **2:** Alternatives listed without choosing.
- **3:** Compares a managed gateway with a self-run one, URL versions with date-based versions, and thin with full webhook payloads.
- **4:** As 3, with cost and team capacity driving the choices, and what would change the decision.

### Operability and abuse

Can the team run it and protect customers?

- **1:** Not considered.
- **2:** Monitoring of errors and latency only.
- **3:** Per-app and per-customer usage dashboards, kill switches, leaked-key detection, and anomaly alerts on data access.
- **4:** As 3, plus spam controls for outgoing invoices, partner review before marketplace listing, a customer-facing audit of app access, and runbooks for a runaway partner.

### Delivery and developer experience

Will developers succeed, and can the team ship in 6 months?

- **1:** "Publish the docs" with no plan.
- **2:** A portal, but no sandbox, SDK or success metrics.
- **3:** Docs from the OpenAPI contract, a sandbox with test keys, generated SDKs, request logs, and a phased plan to beta.
- **4:** As 3, plus time to first successful call as the headline metric, a pilot with a few partners, the 12-month migration off password access, and a cost estimate within budget.

## Hints

1. A partner app connected to 5,000 customers makes requests under 5,000 different tokens. Which limit would have stopped last quarter's runaway script?
2. Checking a shared counter on every request adds a network round trip. How do you keep the platform's added latency under 30 ms at 15,000 requests a second?
3. What should a webhook receiver do if it gets the same event twice, or `invoice.paid` before `invoice.created`?
4. If someone registers `http://169.254.169.254/` as their webhook URL, what happens?
5. Invoices sent through the API are emailed to whatever address the caller supplies. How could that be abused?

## Reference Solution

The platform adds three layers in front of the monolith: an **edge** (CDN, WAF and DDoS protection: a content delivery network, a web application firewall, and defence against floods of traffic meant to knock the service over), a **self-run gateway** (Envoy, an open-source proxy) that authenticates callers and enforces layered rate limits, and a **public API service** that maps a stable, versioned public contract onto the monolith's internal endpoints. Webhooks are fed from an **outbox** into a separate delivery service. Customers use **API keys**, and partner apps use **OAuth 2.0** with scopes and consent.

```mermaid
flowchart TB
  c[Customers' scripts<br/>and partner apps] --> edge[CloudFront + WAF<br/>IP limits, DDoS]
  edge --> gw[Envoy gateway]
  gw --> authz[Auth service<br/>keys and OAuth tokens]
  gw --> rl[Rate limit service<br/>local buckets + Redis]
  gw --> pub[Public API service<br/>versioned contract]
  pub --> mono[Monolith<br/>internal API]
  mono --> ob[(Outbox)] --> k[[Kafka events]]
  k --> wh[Webhook delivery<br/>per-endpoint queues]
  wh --> eg[Egress proxy<br/>SSRF rules] --> ep[Partner endpoints]
  gw --> use[[Usage events]] --> q[Quota and analytics]
  portal[Developer portal<br/>docs, sandbox, logs] --> authz
```

### API gateway design

**Request path:** the edge applies IP-based limits and WAF rules (mainly for unauthenticated traffic and the OAuth login pages). The gateway then:

1. **Identifies the caller.**
   - **API keys** look like `ll_live_` followed by 32 random characters (`ll_test_` in the sandbox). Only a SHA-256 hash (a one-way fingerprint of the key) is stored. A fast hash is fine because keys are long random values, unlike passwords. The prefix makes leaked keys easy for secret scanners to recognise. Each key has an owner, scopes, an environment and a last-used time.
   - **OAuth apps** use the authorisation code flow with PKCE (Proof Key for Code Exchange, which stops a stolen authorisation code being used by someone else). The customer sees a consent screen listing the scopes (`invoices:read`, `invoices:write`, `contacts:read` …). Access tokens are short-lived (15 minutes) JWTs (JSON Web Tokens: signed tokens the gateway can verify without a database lookup) carrying the app id, the customer id and the scopes. Refresh tokens rotate on use.
2. **Validates** the key (looked up through a cache with a 60-second TTL, or time to live, so revocation takes effect within a minute) or the JWT signature. No database call on the hot path.
3. **Checks rate limits** (below).
4. **Forwards** the request to the public API service with a signed internal header carrying the caller's identity, app, customer and scopes.

**Public API service, not the internal API.** It owns the public contract (OpenAPI, contract-first), maps it to internal calls, enforces scopes per endpoint, removes internal-only fields, and keeps public versions stable while the monolith changes. Internal endpoints aren't reachable through the gateway at all.

**Why a self-run gateway:** at about 8 billion requests a month, per-request pricing on a managed gateway would cost a large share of the budget, and the layered limits (per key, per app, per customer) and custom authentication are easier to build with Envoy's external authorisation and global rate-limit services. The cost is running it: 6 engineers can, because it's stateless and runs on the existing EKS clusters. A managed gateway would be the better choice at a tenth of the traffic or with no Kubernetes skills in the team.

**Audit:** every request writes a usage event (caller, app, customer, endpoint, status, bytes) to Kafka. That feeds quotas, analytics, request logs in the portal and the customer's "which apps accessed my data" view.

### Rate limiting and quotas

**Layers, each with its own key:**

| Limit | Key | Example | Protects against |
|---|---|---|---|
| Edge IP limit | Source IP | 100/s on unauthenticated routes | Credential stuffing on login, floods |
| Per credential | API key or OAuth token | Starter 10/s, Growth 50/s, burst of twice that | One script hogging capacity |
| **Per app, across all customers** | App id | 2,000/s for a standard partner, more by agreement | **A runaway partner**, as last quarter |
| Per customer, across all callers | Customer id | Twice the plan's rate | One customer's many integrations together |
| Concurrency on expensive endpoints | Customer id and endpoint group | 4 concurrent exports or reports | Heavy requests starving others |
| Daily quota | Customer id (plan) | Starter 10,000 a day | Plan fairness and cost |

**Algorithm:** a **token bucket** per limit: each caller has a bucket that refills at the allowed rate, and each request takes a token. (GCRA, the generic cell rate algorithm, is equivalent and stores one timestamp per key.) Bursts are allowed up to the bucket size, and the average rate is enforced.

**Where counters live, within 30 ms:** each gateway node keeps **local buckets** and takes tokens from the shared **Redis** bucket in batches (for example 10% of the limit at a time) through a small Lua script, syncing every 100 ms. Most requests never wait on Redis, and accuracy stays within about 10%, which the requirement allows. At 15,000 requests a second this is a few thousand Redis operations a second, not 60,000.

**Quotas** are counted **asynchronously** from usage events: an aggregator updates daily totals every few seconds, sends warnings at 80% and 100% to the account owner, and flags the customer as over quota. The gateway reads that flag from its cache. A few seconds of lag on a daily quota doesn't matter.

**What callers see:** `429 Too Many Requests` with `Retry-After`, plus rate-limit headers on every response (the widely used `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset`, moving to the `RateLimit` and `RateLimit-Policy` fields being standardised by the IETF, the internet standards body, once they're final), and a stable error code saying which limit was hit (`rate_limit.app`, `quota.daily`). SDKs back off automatically.

**If Redis fails:** gateways fall back to **local limits only**, each node allowing its share of the global limit. Callers may get slightly more than their limit for a while, but the API stays up. The per-app limit is still enforced per node, so a runaway partner can't take down the monolith.

**Overload is separate:** when the monolith itself is struggling, the gateway **sheds load** by priority (writes and interactive calls before bulk syncs), whatever the callers' remaining limits.

### Versioning policy

**Expressed as a major version in the path** (`/v1/invoices`), with **additive changes made without a new version**. Date-based versions pinned per app (where every app is pinned to the API as it was on a date) give finer control, but need a translation layer for every change. That's a lot for a team of 6, and can come later.

**Non-breaking changes** (no new version): new endpoints, new optional request fields, new response fields, new event types, new enum values in responses, and relaxed validation. The documentation's **compatibility rules** tell integrators to ignore unknown fields and handle unknown enum values. SDKs are built to do that.

**Breaking changes** (new major version only): removing or renaming fields, changing types or formats, new required request fields, stricter validation, changed default behaviour, changed error codes, and changed webhook payload shapes.

**Process:**
- The OpenAPI contract is the source of truth. **Breaking-change detection runs in CI** (for example an OpenAPI diff tool), and a breaking change fails the build unless it's in a new major version.
- At most **one new major version a year**. The previous one is supported for **at least 12 months** after the new one is released.
- Deprecated endpoints return `Deprecation` and `Sunset` headers, and the changelog and portal show the dates.
- **Usage-based outreach:** usage events show exactly which apps still call deprecated endpoints. They're emailed at 6 months, 3 months and 1 month before sunset, and the biggest are contacted directly.
- Brownouts (short, announced periods where the old version returns errors) before the final shutdown flush out forgotten integrations.

### Webhook delivery

**Volume:** 20 million events a day is about 230 a second on average, and perhaps 2,000 a second at month-end.

**Pipeline:**
1. The monolith writes events to an **outbox table** in the same transaction as the change, and a relay publishes them to Kafka. No event is lost if the monolith crashes after committing.
2. The **delivery service** looks up subscriptions (which endpoints want which event types for which customer) and creates one delivery per endpoint.
3. Deliveries go into **per-endpoint queues** with a concurrency limit per endpoint (for example 10 in flight), so one slow or failing endpoint never delays anyone else.
4. Each request goes out through an **egress proxy** with SSRF rules, with a 10-second timeout.

**Payload and security:**
- Every event has a unique `id`, a `type`, a `created` time, and the object's `version` or `updated_at`. **Delivery is at least once and not ordered**, and the documentation says so: receivers deduplicate on `id` and use `version` to ignore stale updates.
- Payloads carry the object's data. A **thin** option (ids only, with a link to fetch the current state) is offered for partners who prefer always-fresh data.
- Each endpoint has its own **signing secret**. The signature header contains a timestamp and an HMAC-SHA256 (a keyed hash that only holders of the secret can produce) of `timestamp.body`. Receivers check it and reject old timestamps (replay protection). During **secret rotation**, two signatures are sent for 24 hours.

**Retries:** exponential backoff with jitter over 3 days (about 15 attempts). After 3 days of continuous failure the endpoint is **disabled**, and the owner is emailed. The portal shows each delivery's status and response, and lets developers **replay** events from the last 30 days.

**SSRF protection:** URLs must be HTTPS on port 443. The egress proxy resolves DNS itself and refuses private, loopback and link-local addresses (including the cloud metadata address `169.254.169.254`), re-checking after redirects. It doesn't follow redirects to other hosts.

### Developer experience

- **Portal:** sign up, create an app or key in under 2 minutes, and see docs generated from the OpenAPI contract with examples in several languages. Request logs per key for 30 days (with personal data redacted), webhook delivery logs, usage against limits, and a changelog.
- **Sandbox:** a separate environment with `ll_test_` keys, preloaded realistic data, test webhooks that can be triggered on demand, and no real emails sent. It's the default when a developer signs up.
- **SDKs:** generated from the contract for TypeScript, Python and C#, with retries, pagination and webhook signature checking built in, and hand-polished where it matters.
- **Quickstarts** for the top 3 tasks: create and send an invoice, sync contacts, receive `invoice.paid`.
- **Support:** a developer forum, a status page, and a partner tier with named contacts for marketplace partners.
- **Metrics:** **time to first successful call** (the headline metric), the share of sign-ups that make a call in their first day, the error rate by endpoint (high 4xx rates point to confusing docs), and partners active in production.

### Abuse handling

| Abuse | Controls |
|---|---|
| **Leaked keys** | The `ll_live_` prefix is registered with secret-scanning programmes (GitHub's partner programme, for example), so keys pushed to public repositories are reported, revoked automatically and the owner notified. Alerts on keys used from new countries or networks. |
| **Scraping and bulk extraction** | Per-app and per-customer limits, plus alerts when an app reads far more records than its usual pattern, or reads every customer's contacts. |
| **Partners misusing data** | Minimal scopes, review before a marketplace listing, a published data-use policy, a per-customer audit of which apps accessed what, and the right to suspend an app instantly. |
| **Invoice and email spam** | New accounts have low limits on invoices sent by email through the API, rising with account age and payment history. Bounce and complaint rates per account. Links in invoices checked against reputation lists. Sending suspended automatically on spikes. |
| **Account takeover through OAuth** | Multi-factor authentication (MFA) on the consent screen, notifications to the account owner when a new app is connected, and step-up authentication for high-risk scopes. |
| **Runaway or compromised apps** | A **kill switch** per key and per app in the gateway's config, which takes effect in seconds, and a runbook: throttle, contact the partner, suspend if needed. |

### Delivery and cost

**Plan to public beta (6 months):**

| Month | Work |
|---|---|
| 1 | OpenAPI contract for the first 25 endpoints, gateway with API keys and per-key limits in a test environment |
| 2 | Public API service, OAuth with consent and scopes, per-app and per-customer limits |
| 3 | Outbox, webhook delivery service, signing, retries, egress proxy |
| 4 | Portal, sandbox, docs, two SDKs. **Private pilot with 10 partners** from the existing 60 |
| 5 | Usage analytics, quotas, abuse controls, kill switches, load test at 2 times the month-end peak |
| 6 | Public beta. The remaining partners move over during the following 6 months, with the old credential access switched off at month 12 |

**Monthly cost estimate:** gateway and auth services on EKS (about £8k), Redis for limits and caches (£3k), public API service (£6k), webhook delivery and egress proxy (£5k), Kafka capacity and the usage pipeline (£5k), CloudFront, WAF and Shield (£5k), portal, sandbox and logs storage (£4k), observability (£3k). **About £39k**, just inside the £40k budget. The main levers are log retention, the sandbox's size, and WAF rule volume.

### Trade-offs taken

- **Self-run Envoy over a managed gateway:** lower cost at this volume and full control of layered limits, at the cost of operating it.
- **Path major versions with additive changes, over date-based versions:** far simpler for a small team, at the cost of coarser control. Date-based versions could be added for v2.
- **Approximate distributed limits over exact ones:** local buckets keep latency low, accepting about 10% inaccuracy.
- **Full webhook payloads by default, thin optional:** easier for most integrators, at the risk of receivers acting on stale data, which the `version` field addresses.
- **Fail open on limiter failure:** keeps the API up, accepting brief overuse, with per-node limits as a backstop.

## Common Mistakes

- Exposing the internal API directly, so every internal change can break partners.
- Only per-key limits, which can't stop one partner app spread across thousands of customers' tokens.
- Counting rate limits in the main database, or calling Redis synchronously several times per request.
- Sending webhooks from the monolith in-line, with no outbox, retries or isolation between endpoints.
- Unsigned webhooks, or no event ids, so receivers can't verify or deduplicate.
- Letting customers register any URL, so the webhook sender can reach internal addresses.
- No versioning policy, or versions released whenever convenient, with no deprecation process.
- Shared admin passwords for partners instead of OAuth with scopes and consent.
- Forgetting the abuse that the API enables: spam invoices, scraping and leaked keys.
