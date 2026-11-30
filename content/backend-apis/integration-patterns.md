---
id: integration-patterns
title: "Integration Patterns"
group: backend-apis
tags: [integration, eip, ipaas, esb, saas, legacy, reconciliation]
level: Senior
estimatedMinutes: 75
related: [api-styles, messaging-event-streaming, architecture-patterns, data-engineering-basics, domain-driven-design, enterprise-architecture]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Integration** means getting separate systems (your services, bought software, partners, old mainframes) to share data and work together. **There are four basic integration styles**: file transfer, a shared database, **remote procedure calls** (one system calling another directly and waiting) and messaging. Each trades off **coupling** (how dependent the systems become), timeliness and reliability differently, and most organisations need all four somewhere.
- **The topology** (the overall shape of the connections) **matters as much as the style.** Connecting each pair of systems directly (**point-to-point**) is fine for a few connections and unmanageable at a few hundred. Central hubs (an **ESB**, enterprise service bus) and **iPaaS** (integration platforms as a service) centralise the work but can become bottlenecks of their own.
- **Protect your model from theirs.** An **anti-corruption layer** translates between an external system's way of describing things and your own, so a SaaS product's or a mainframe's quirks don't leak everywhere.
- **Integrations fail quietly.** Design for retries, duplicates, out-of-order data and partial failure, then **reconcile**: compare the systems regularly and repair differences, because something will eventually be missed.
- **SaaS integration is mostly about limits**: rate limits, bulk APIs, webhook reliability and data ownership. Plan the call budget before writing code.

## Core Concepts

### Why this matters

A company's order system must stay in step with its CRM, its ERP, a warehouse partner and a 30-year-old mainframe. Each speaks a different language, has different limits and fails in different ways. Integrations are where data quietly goes missing: a webhook is dropped, a file arrives half-written, an API limit is hit at 3 a.m. This topic covers the standard styles and patterns for connecting systems, and the habits that make integrations dependable: translation layers, retries and duplicates handled by design, and regular reconciliation.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Integration | Connecting separate systems so they exchange data or trigger each other's actions. |
| System of record | The system that holds the authoritative version of some data, such as the CRM for customers. |
| CRM / ERP | **Customer relationship management** software (customers, sales); **enterprise resource planning** software (finance, stock, orders). |
| Coupling | How much one system depends on another being available, or on its internal design. |
| Broker | Software that holds messages between systems, such as Kafka or RabbitMQ. |
| ESB / iPaaS | An **enterprise service bus** is a central hub that routes and transforms messages. **iPaaS** is a cloud service offering the same, with ready-made connectors. |
| Webhook | An HTTP call a system makes to yours when something happens. |
| CDC | Change data capture: reading a database's change log to stream every change elsewhere. |
| Idempotent | Safe to process twice: repeating it changes nothing. |
| Reconciliation | Regularly comparing two systems' data and fixing differences. |
| Anti-corruption layer | A translation layer that keeps another system's model out of yours. |

### The four integration styles

From the book *Enterprise Integration Patterns* (Hohpe and Woolf, 2003):

| Style | How it works | Strengths | Costs |
|---|---|---|---|
| **File transfer** | One system writes a file, another reads it later | Simple, works with anything, good for bulk | Latency (often a day), partial files, silent failures |
| **Shared database** | Systems read and write the same tables | Immediate consistency, no extra infrastructure | Tight coupling: nobody can change the schema |
| **Remote procedure call** (REST, gRPC, SOAP) | One system calls another and waits | Simple model, immediate answer | **Temporal coupling**: both must be up at the same moment, and failures **cascade** (spread to callers) |
| **Messaging** | Systems exchange messages through a broker | Decoupled in time, buffers load, retries | More moving parts, eventual consistency, duplicates |

### Topologies

- **Point-to-point**: each pair of systems connects directly. With *n* systems that can reach *n(n−1)/2* connections, each with its own format, error handling and monitoring.
- **Hub-and-spoke / ESB**: an enterprise service bus sits in the middle of everything and handles routing, transformation between formats, **protocol bridging** (for example turning a file into an API call) and orchestration. It reduces the number of connections, but a central team often becomes the bottleneck, and business logic accumulates in the bus.
- **iPaaS** (integration platform as a service, such as MuleSoft, Boomi, Workato or Azure Logic Apps): a managed platform with connectors for common SaaS products, visual mapping and monitoring. Fast for SaaS-to-SaaS work, with licence cost and some lock-in.
- **Event backbone**: systems publish business events to a broker such as Kafka, and others **subscribe** (register to receive them). The principle is "smart endpoints, dumb pipes": the logic stays in the services, and the broker only delivers.

### API-led connectivity

A layering popularised by the integration vendor MuleSoft:
- **System APIs** expose a system of record (ERP, CRM, a mainframe) in a stable, cleaned-up form, hiding its quirks.
- **Process APIs** combine system APIs into business operations, such as *create order* or *onboard customer*.
- **Experience APIs** shape data for a particular channel, such as the mobile app or a partner portal.

It helps reuse and change isolation when many consumers need the same systems. It costs latency and extra components when applied mechanically to every integration.

### Common Enterprise Integration Patterns

These are some of the named patterns from the book, now used across integration tools:

| Pattern | What it does |
|---|---|
| **Message translator** | Converts one format or model into another |
| **Content-based router** | Sends a message to different destinations based on its content |
| **Content enricher** | Adds data a message lacks by looking it up elsewhere |
| **Splitter / aggregator** | Breaks a batch into items, or collects related items into one |
| **Idempotent receiver** | Processes each message once, even if it arrives several times |
| **Dead letter channel** | Parks messages that can't be processed, for inspection and replay |
| **Claim check** | Stores a large payload and sends only a reference |
| **Correlation identifier** | Links replies and related messages to the original request |

### Canonical data models and their trap

A **canonical data model** is a shared, company-wide format (for example one `Customer` schema) that every integration translates into and out of. With *n* systems, it reduces the number of translations needed from about *n²* (every pair) towards *2n* (each system to and from the shared format).

**The trap:** a single company-wide model of a concept like *customer* tries to satisfy every department, grows huge and full of optional fields, changes slowly, and ties every team to one committee. Domain-driven design's view is that each **bounded context** (each area of the business with its own vocabulary) has its own model. A practical middle ground is a **small canonical model for the identifiers and the few fields that truly cross boundaries** (customer id, legal name, country), with each context free to model the rest.

### Moving data between operational systems

| Approach | Latency | Good for | Watch out for |
|---|---|---|---|
| Scheduled file or batch extract | Hours to a day | Bulk reference data, end-of-day financials, partners who only do files | Partial files, no record of what was skipped |
| **ETL / ELT** jobs (extract, transform, load: copying data and reshaping it before or after loading) | Minutes to hours | Feeding a data warehouse or a reporting copy | Running against live systems, transformation logic hidden in jobs |
| **Change data capture (CDC)** | Seconds | Keeping read copies in sync, migrating off a legacy database without changing it | Exposes the source's internal schema, so wrap it in a translation layer |
| **Business events** | Seconds | Telling other systems that something happened in business terms | Needs the source to publish them reliably (the **outbox** pattern: save the event in the same transaction as the data) |
| **API call** | Immediate | A consumer needs the current answer now | Couples availability, and rate limits |

### Anti-corruption layers

An **anti-corruption layer (ACL)** sits between your domain and an external system and translates in both directions: names, codes, units, status models and error semantics. Your services only ever see your own model. When the external system changes or is replaced, only the ACL changes.

### Worked example: syncing a CRM within its API budget

A company must keep **2 million customer records** in its order system in step with a SaaS CRM. About **40,000 records change each day**. The CRM allows **100,000 API calls per 24 hours** for the whole organisation, and three other integrations already use about 55,000.

**Option 1: poll each record.** Checking 2 million records needs 2 million calls a day. Impossible.

**Option 2: poll for changes.** Query "records modified since the last run" every 5 minutes, 200 records per page:
- 288 runs a day, each needing at least 1 call: **288 calls**.
- 40,000 changes ÷ 200 per page = **200 extra calls** for the pages.
- About **500 calls a day**, roughly 1% of the remaining 45,000. It works, with up to 5 minutes' delay.

**Option 3: webhooks or the CRM's change events** for near real time, plus option 2 as a safety net. Webhooks are delivered at least once, can arrive out of order, and are sometimes lost, so the poll catches anything missed.

**Initial load and repairs:** use the **bulk API** (an endpoint for large batch jobs), which typically counts as a handful of calls per job rather than one per record: 2 million records in perhaps 10–20 batch calls.

**Reconciliation:** each night, compare a **hash** (a short fingerprint) of the key fields of every record between the bulk export and the order system, and fix any differences. Expected differences: a few dozen a day, usually from updates that arrived out of order.

**The design:** webhooks for speed, a 5-minute change poll for completeness, bulk API for loads and the nightly reconciliation, and an alert if the daily call budget passes 70%.

## How It Works

The sequence follows one customer change from the CRM to the ERP through an integration layer, with translation, idempotency and error handling. The diagram compares point-to-point connections with a central integration platform.

### A SaaS change reaching the ERP safely

```mermaid
sequenceDiagram
  participant CRM as SaaS CRM
  participant IL as Integration layer
  participant Q as Queue
  participant ACL as ERP adapter (ACL)
  participant ERP as ERP
  %% step: A sales rep changes a customer's billing address in the CRM. The CRM sends a webhook to the integration layer, containing the record id and a version number but not the full record.
  %% step: The integration layer checks the webhook's signature, writes it to a durable queue and replies 200 straight away. Doing the real work later means a slow ERP can't make the CRM's webhook delivery time out and retry.
  %% step: A worker takes the message from the queue. Webhooks can be duplicated or arrive out of order, so it ignores any version older than the one it last processed for this record.
  %% step: The worker fetches the current record from the CRM API, rather than trusting the webhook payload. That always gets the latest state and keeps API use small.
  %% step: The ERP adapter translates the CRM's model into the ERP's: country names to ISO codes, address lines to the ERP's fixed fields, the CRM id to the ERP customer number through the cross-reference table.
  %% step: The adapter updates the ERP customer through its API. The ERP rejects it because the postcode fails its validation rules.
  %% step: The message goes to a dead-letter queue with the reason, and the integration support team is alerted with a link to the record in both systems.
  %% step: After the data is corrected in the CRM, the message is replayed and succeeds. The nightly reconciliation would also have found the difference if the alert had been missed.
  CRM->>IL: Webhook: account 0012 changed (version 7)
  IL->>Q: Verify signature, enqueue, reply 200
  Q->>IL: Worker takes message, checks version
  IL->>CRM: Fetch current account 0012
  IL->>ACL: Translate to the ERP model
  ACL->>ERP: Update customer C-88412
  ERP-->>ACL: Rejected: invalid postcode
  ACL->>Q: Dead-letter, alert, later replay
```

### Point-to-point versus mediated

```mermaid
flowchart LR
  subgraph P2P["Point-to-point"]
    A1[CRM] --- B1[ERP]
    A1 --- C1[Billing]
    B1 --- C1
    A1 --- D1[Support]
    B1 --- D1
    C1 --- D1
  end
  subgraph Hub["Mediated"]
    A2[CRM] --> H["Integration platform or event backbone"]
    B2[ERP] --> H
    C2[Billing] --> H
    D2[Support] --> H
  end
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| File transfer | Bulk data, partners and legacy systems that only support files, daily cycles | Anything that needs to be current within minutes | Simplicity vs latency and silent failure |
| Synchronous API call | The caller needs an answer now and can handle failure | Long chains of calls, or when the provider is often slow | Immediate answers vs coupled availability |
| Messaging and events | Many consumers, load spikes, work that can happen later | A user is waiting for a decision only the other system can make | Decoupling vs eventual consistency and duplicates |
| CDC from a database | You can't change the source, or need a low-latency copy | You can change the source to publish proper events | No source changes vs exposing internal schemas |
| iPaaS | Many SaaS-to-SaaS integrations, small integration team | High-volume, low-latency or complex domain logic | Speed and connectors vs licence cost and lock-in |
| ESB | Existing heavy investment, many legacy protocols | New greenfield work | Central mediation vs a central bottleneck |
| Canonical model | A few identifiers and shared reference data | A complete enterprise-wide model of every entity | Fewer mappings vs a slow, bloated shared schema |

## Common Pitfalls & Anti-patterns

- **The integration spaghetti** — hundreds of undocumented point-to-point links, so nobody knows what breaks when a system changes.
- **Business logic in the bus** — pricing or eligibility rules hidden in ESB mappings that only one team can change.
- **Trusting the happy path** — no handling for duplicates, out-of-order messages or partial failure, so data drifts silently.
- **No reconciliation** — assuming that if no errors were logged, the systems agree.
- **Sharing a database as an integration** — two applications writing the same tables, so neither can change its schema.
- **Leaking the vendor's model** — SaaS field names and status codes spread through every service, making replacement impossible.
- **Ignoring API limits** — an integration that works in testing, then exhausts the organisation's SaaS API quota on the first busy day.
- **The giant canonical model** — a 400-field `Customer` schema that every team must agree to change.

## Real-world Scenario

**Context:** A manufacturer ran about 220 integrations between an on-premises ERP, a SaaS CRM, a warehouse system, two e-commerce sites and 60 suppliers. Most were point-to-point scripts and file drops written over 15 years. Three or four failures a week were found by customers or the finance team, usually days later, and an ERP upgrade had been postponed twice because nobody could say which integrations it would break.

**Decision:**
1. **Inventory first:** an integration catalogue built from file servers, scheduled jobs, firewall rules and ERP interface logs, with an owner and business purpose for each.
2. **A small set of approved styles:** an iPaaS for SaaS-to-SaaS and supplier integrations, a message broker with an outbox for internal business events, and a managed file transfer service for partners who only support files.
3. **System APIs around the ERP and the warehouse system**, acting as anti-corruption layers, so the ERP upgrade only had to re-test two adapters.
4. **Reliability standards for every integration:** idempotent processing, dead-letter queues with replay, a correlation id from source to destination, and business-level monitoring, such as "orders created in the shop but not in the ERP after 15 minutes".
5. **Nightly reconciliation** for orders, stock and customer master data, with exceptions routed to the right business team.

**Outcome:** over 18 months, the 220 integrations were reduced to about 140, mostly by removing duplicates and dead jobs. Failures found by customers fell from several a week to about one a month, and the ERP upgrade went ahead with only the two adapters to change.

**What I'd do differently:** Start the reconciliation reports in the first month. They showed the real scale of the data drift and were the most convincing evidence for funding the rest of the programme.

## Interview Questions

### What are the four classic integration styles, and what does each cost you? {#integration-styles}

**Level:** Foundation

**Model answer:**
From *Enterprise Integration Patterns*:

- **File transfer**: one system exports a file, another imports it later. Works with almost anything and handles bulk well, but data is hours or a day old, and failures (missing, partial or duplicated files) are often silent.
- **Shared database**: systems use the same tables. Data is immediately consistent, but every system is coupled to the schema, so nobody can change it safely, and one system's load affects the others.
- **Remote procedure call** (REST, gRPC, SOAP): one system calls another and waits. Simple and immediate, but both must be available at the same time, latency adds up, and failures cascade.
- **Messaging**: systems exchange messages through a broker. Decoupled in time, absorbs spikes, supports retries and many consumers, but adds infrastructure, duplicates and eventual consistency.

**How to choose:** ask how fresh the data must be, whether the caller needs an answer to continue, how many consumers there are, the volume, and what the other system can support. A legacy partner that only accepts files decides the style for you.

**The general rule:** prefer messaging or APIs for new work, avoid shared databases between systems owned by different teams, and use files where volume or the partner requires it, with proper controls.

**What the interviewer is looking for:**
All four styles, with the specific coupling each creates (schema, time, availability), and choosing by freshness, interaction and capability rather than habit.

**Follow-ups:**
- When is a shared database acceptable?
- How would you make a file-based integration reliable?

**Red flags:**
- "Always use REST."
- Treating a shared database as a cheap, harmless integration.

### Point-to-point, hub-and-spoke (ESB) or iPaaS: what's the difference? {#p2p-vs-hub-vs-ipaas}

**Level:** Foundation

**Model answer:**
- **Point-to-point**: each pair of systems connects directly. Quick for a few links, but the number of possible connections grows with the square of the number of systems, and each link has its own formats, error handling and monitoring. Changing one system means finding and testing every link to it.
- **Hub-and-spoke / enterprise service bus (ESB)**: a central platform routes, transforms and bridges protocols. Fewer connections and central monitoring, but the central team and platform can become a bottleneck, and business logic tends to collect in the bus.
- **iPaaS**: a managed, usually cloud-hosted integration platform with prebuilt connectors for common SaaS products, visual mapping and built-in monitoring. Fast for SaaS-to-SaaS integration and small teams, at a licence cost per connection or volume, with some lock-in.

**A fourth option is an event backbone**: systems publish business events to a broker, and others subscribe. Logic stays in the services ("smart endpoints, dumb pipes"), and the broker only moves messages.

**Choosing:** a few integrations, point-to-point with good practices. Many SaaS applications and a small team, iPaaS. Many internal services exchanging business events, an event backbone. Many legacy protocols, an existing ESB may still earn its keep.

**What the interviewer is looking for:**
The scaling problem of point-to-point, the bottleneck and logic-creep risks of ESBs, what iPaaS adds and costs, and the event backbone as a modern alternative.

**Follow-ups:**
- What kind of logic is acceptable in an integration platform?
- How would you decide between an iPaaS and building on a message broker?

**Red flags:**
- "An ESB solves integration."
- No awareness of the cost and lock-in of iPaaS.

### What is an anti-corruption layer, and when do you need one? {#anti-corruption-layer}

**Level:** Foundation

**Model answer:**
An **anti-corruption layer (ACL)** is a translation boundary between your domain and an external or legacy system. It converts in both directions, so your code only ever sees your own model.

**What it translates:**
- **Names and structures**: `KUNNR` (SAP's field name for a customer number) to `customerNumber`, and flat address fields to an address object.
- **Codes and units**: country names to ISO codes, pence to a money type.
- **State models**: an ERP's 14 order statuses mapped to your 5.
- **Errors and behaviour**: vendor error codes to meaningful exceptions, retries and timeouts handled in one place.

**When you need one:**
- Integrating with a **legacy system** whose model you don't want spread through new services.
- Integrating with a **SaaS product** you might replace one day.
- During a **strangler migration**, so new services aren't shaped by the old system.

**How it's built:** an adapter library, a dedicated service ("system API"), or a mapping layer in an integration platform. Keep it thin: translation, not business logic.

**What it gives you:** when the external system changes or is replaced, only the ACL changes, and its model never leaks into the rest of the estate.

**What the interviewer is looking for:**
Two-way translation of names, codes, states and errors, the situations that need one, and the payoff when the external system changes.

**Follow-ups:**
- Where would you put an ACL in a microservices architecture?
- How is it different from an API gateway?

**Red flags:**
- Business rules living in the ACL.
- Letting vendor field names appear in domain code "to save time".

### What are Enterprise Integration Patterns, and which ones come up most often? {#eip-catalogue}

**Level:** Foundation

**Model answer:**
*Enterprise Integration Patterns* (Hohpe and Woolf, 2003) is a catalogue of 65 patterns for messaging-based integration. Its names are a shared vocabulary: Apache Camel and Spring Integration implement them directly, and most integration platforms support them.

**The ones that come up most:**
- **Message translator**: change format or model between systems.
- **Content-based router**: route a message by its content, such as orders over £10,000 to manual review.
- **Content enricher**: add missing data, such as looking up a customer's segment.
- **Splitter and aggregator**: split a batch into items and process them separately, then collect results.
- **Idempotent receiver**: handle duplicates safely, because most brokers deliver at least once.
- **Dead letter channel**: park messages that can't be processed, for inspection and replay.
- **Claim check**: store a large payload (a PDF, a big file) and pass a reference.
- **Correlation identifier**: link a reply or follow-up to the original request.
- **Guaranteed delivery**: persist messages so they survive crashes.
- **Polling consumer** and **event-driven consumer**: pull versus push consumption.

**Why they matter:** naming the pattern speeds up design discussions and makes hidden assumptions visible: "where's the idempotent receiver?" is a sharper review question than "is this reliable?"

**What the interviewer is looking for:**
Knowing the catalogue exists and why it's useful, several common patterns with practical examples, and idempotency and dead-lettering as everyday essentials.

**Follow-ups:**
- Which pattern would you use for a 200 MB file that needs processing?
- How do you implement an idempotent receiver?

**Red flags:**
- No awareness of the catalogue at all for a Senior integration role.
- Reciting pattern names with no examples.

### What is a canonical data model, and what's the trap? {#canonical-data-model}

**Level:** Foundation

**Model answer:**
A **canonical data model** is a common format that every integration translates to and from. Instead of mapping each system directly to each other system (up to *n²* mappings), each system maps once to the canonical model (about *2n*).

**Where it helps:**
- **Shared identifiers and reference data**: customer and product ids, country and currency codes, units.
- **A few cross-cutting entities** whose meaning genuinely is the same everywhere.

**The trap:**
- One enterprise-wide model of a rich concept (*customer*, *product*, *order*) tries to serve every context. Sales, billing, support and logistics each mean something different by *customer*.
- The model grows to hundreds of optional fields, nobody is sure which ones are populated, and every change needs agreement from every team.
- Integrations get slower to build because everything must fit the committee's model.

**A better approach:**
- Follow **bounded contexts**: each domain owns its model and publishes events or APIs in its own language, with clear contracts.
- Keep a **small shared core** of identifiers and a few genuinely common fields.
- Translate at the edges with anti-corruption layers where models differ.

**What the interviewer is looking for:**
The mapping arithmetic that motivates canonical models, why enterprise-wide models of rich concepts fail, and the bounded-context alternative with a small shared core.

**Follow-ups:**
- How do you agree the shared identifiers across systems?
- What would you do with an existing 400-field canonical model?

**Red flags:**
- "One canonical model for everything solves integration."
- Rejecting all shared models, including identifiers and codes.

### When does API-led connectivity help, and when is it overkill? {#api-led-connectivity}

**Level:** Senior

**Model answer:**
**API-led connectivity** organises integrations into three layers:
- **System APIs** wrap systems of record (ERP, CRM, mainframe), exposing clean, stable resources and hiding vendor quirks. They act as anti-corruption layers.
- **Process APIs** combine system APIs into business operations, such as *place order*, which checks stock, credit and pricing.
- **Experience APIs** shape responses for a specific consumer: the mobile app, a partner portal, a store system.

**Where it helps:**
- Many consumers need the **same systems of record**: the system API is built once and reused.
- A system of record will be **replaced**: only its system API changes.
- Several channels need **different shapes** of the same process.

**Where it's overkill:**
- One consumer and one system: three layers add latency, cost and deployments for no reuse.
- High-volume, low-latency paths, where each extra hop matters.
- When the "process" is really domain logic that belongs in a service owned by a domain team, not in an integration layer.

**Practical rules:**
- Build the layers you need, starting with system APIs around the systems many consumers use.
- Experience APIs often belong to the channel team (like a backend for frontend).
- Watch for business logic creeping into process APIs owned by a central integration team.

**What the interviewer is looking for:**
The three layers, the benefits (reuse, change isolation), the costs (latency, more components) and judgement about applying it selectively.

**Follow-ups:**
- Who should own each layer?
- How does this relate to the backend-for-frontend pattern?

**Red flags:**
- Three layers for every integration.
- A central team owning all process logic.

### How do you integrate with a SaaS platform that has strict API limits, webhooks and bulk APIs? {#saas-api-integration}

**Level:** Senior

**Model answer:**
**1. Budget the calls before building.** Find the limits: per-org daily call limits, concurrent request limits, per-endpoint rate limits, payload sizes and bulk job quotas. Estimate the calls each integration needs at peak, including retries and other integrations sharing the same org.

**2. Use the right channel for each job:**
- **Webhooks or change events** for near-real-time notification. Treat them as hints: verify signatures, accept quickly, queue, and expect duplicates, out-of-order delivery and occasional loss.
- **Incremental queries** ("modified since") on a schedule, as a safety net for missed webhooks.
- **Bulk APIs** for initial loads, large updates and reconciliation exports.
- **Composite or batch endpoints** to combine several operations into one call where offered.

**3. Respect limits at run time:**
- A **client-side rate limiter** shared by all workers using the same credentials.
- Back off on `429` and honour `Retry-After`.
- Alert when daily usage passes a threshold (say 70%), before integrations start failing.

**4. Design for data ownership.** Decide which system masters each field. Two-way sync of the same field causes update loops and conflicts, so prefer one owner per field, and suppress echoes (ignore changes your own integration user made).

**5. Isolate the vendor model** behind an adapter, so field names, picklists and status values don't spread through your systems.

**6. Plan for vendor events:** maintenance windows, API version retirements (watch release notes and deprecation dates), and sandbox refreshes that break test integrations.

**What the interviewer is looking for:**
A call budget, webhooks plus polling plus bulk used together, client-side rate limiting and backoff, field-level ownership and echo suppression, and an adapter layer.

**Follow-ups:**
- Two systems both need to edit the customer's phone number. What do you do?
- How do you test against a SaaS sandbox that's refreshed monthly?

**Red flags:**
- Trusting webhooks as the only mechanism.
- Discovering the API limit in production.

### How do you choose between file transfer, ETL, CDC, events and API calls to keep operational systems in sync? {#data-movement-choice}

**Level:** Senior

**Model answer:**
**Start with four questions:**
1. **How fresh** must the target be: seconds, minutes, or next day?
2. **Can the source change?** Can it publish events or expose an API, or must you integrate without touching it?
3. **What volume and shape** of data: individual business changes, or bulk snapshots?
4. **Does the target need the facts or the current state?** "Order placed" is a fact. "Customer's current address" is state.

**Typical choices:**

| Situation | Choice |
|---|---|
| End-of-day financial postings to a partner | **Scheduled file**, with control totals and a manifest |
| A reporting copy updated every hour | **ETL or ELT** job |
| Legacy database you can't modify, needs a near-real-time copy | **CDC**, translated into business events by an adapter |
| A service that owns its data and other systems need to react | **Business events** published through an outbox |
| A consumer needs the current answer to make a decision now | **API call**, with timeouts and a fallback |

**Important distinctions:**
- **CDC events are database changes**, not business events. A row update in `ORD_HDR` doesn't say "order cancelled". Translate CDC into meaningful events before exposing it to other teams.
- **Files need controls**: a manifest or trailer with record counts and checksums, atomic rename on completion, and idempotent loading.
- **Mixing approaches is normal**: events for timeliness plus a nightly reconciliation file for completeness.

**What the interviewer is looking for:**
Choosing by freshness, ability to change the source, volume and fact-versus-state, the CDC-is-not-business-events distinction, controls for files, and combining approaches.

**Follow-ups:**
- How do you handle a CDC stream when the source schema changes?
- When would you replace a nightly file with events?

**Red flags:**
- One mechanism for everything.
- Publishing raw CDC table changes as the integration contract.

### How do you reconcile two systems that should agree, and repair them when they don't? {#integration-reconciliation}

**Level:** Senior

**Model answer:**
**Why reconcile at all:** integrations eventually miss something: a lost webhook, a bug, a manual fix in one system, a failed replay. Without reconciliation, differences are found by customers or auditors.

**1. Decide what must agree, at which level:**
- **Counts and totals**: number of orders and total value per day, per status.
- **Record level**: every order in the shop exists in the ERP, with the same amount and status.
- **Field level**: key fields match, compared by hashing the fields that matter.

**2. Compare on a schedule** suited to the risk: hourly for payments, nightly for orders and customer data, monthly for reference data. Use extracts or bulk APIs, not millions of individual calls.

**3. Classify differences:**
- **In flight**: recent records still moving through the integration. Exclude a time window, such as the last 30 minutes.
- **Missing in target**: replay from the source.
- **Mismatched**: decide which system is the master for that field and correct the other.
- **Orphans**: records in the target that shouldn't exist.

**4. Repair safely:**
- Automatic repair for well-understood cases, using the same idempotent paths as normal processing.
- An **exceptions queue** for the rest, routed to the business team that owns the data, with ageing and escalation.

**5. Learn from the breaks:** each category of difference points to a defect, such as a missing retry, a mapping gap or an unhandled status. Fix the cause and watch the break rate fall.

**What the interviewer is looking for:**
Levels of comparison, scheduled bulk comparison, handling in-flight records, classification, safe automated repair plus an exceptions process, and using breaks to fix root causes.

**Follow-ups:**
- How do you reconcile systems with millions of records each night efficiently?
- Who should own an exceptions queue?

**Red flags:**
- "We log all errors, so we don't need reconciliation."
- Manual fixes in the target that aren't fed back into the source.

### How do you integrate with a mainframe or legacy system that only offers files, queues or screens? {#legacy-mainframe-integration}

**Level:** Senior

**Model answer:**
**Find the best interface that already exists, in roughly this order of preference:**
1. **Existing APIs or transactions**: **CICS** or **IMS** transactions (the mainframe's transaction-processing systems) exposed through a gateway such as z/OS Connect, or an existing web service.
2. **Message queues**: many mainframe estates already use IBM MQ, which is reliable and transactional.
3. **Files**: batch extracts and loads, usually fixed-width records described by **COBOL copybooks** (record-layout definitions).
4. **Database access or CDC** on the underlying database (Db2, or VSAM files through a tool), read-only.
5. **Screen scraping** (driving the old green-screen **3270 terminal** interface by software, or **RPA**, robotic process automation): a last resort, fragile and slow.

**Wrap it in an adapter (anti-corruption layer):**
- Translate **EBCDIC** (the mainframe's character encoding) to UTF-8, **packed decimal** numbers (COMP-3, two digits per byte) and implied decimal places into proper numbers, and fixed-width fields into structured data.
- Map cryptic codes and status values into your domain's terms.
- Expose a clean API or business events to the rest of the estate.

**Respect the platform's constraints:**
- **Batch windows**: overnight batches may lock data or make online transactions unavailable.
- **Capacity costs**: mainframe processing is often charged by usage (in **MIPS** or **MSUs**, units of processing capacity), so a chatty integration has a real bill.
- **Change cycles**: changes to mainframe programs may only ship quarterly, so design so you don't need them.

**Reliability:** files need control totals and checksums, queues need idempotent consumers, and everything needs reconciliation against the system of record.

**What the interviewer is looking for:**
A preference order of interfaces, an adapter handling encodings and data formats, awareness of batch windows and usage-based costs, and reliability controls.

**Follow-ups:**
- How would you test this integration without access to the mainframe in every environment?
- How does this fit into a strangler migration away from the mainframe?

**Red flags:**
- Jumping straight to screen scraping.
- Exposing COBOL field names and codes directly to new services.

### How do you test integrations with external systems you don't control? {#testing-third-party-integrations}

**Level:** Senior

**Model answer:**
**Layer the tests, so most run without the external system:**

1. **Adapter unit tests** against **recorded or hand-written responses**, covering the awkward cases: pagination, rate limiting (`429`), timeouts, malformed data, every status value and every error code the vendor documents.
2. **Simulators or stubs** (WireMock, a fake service) that behave like the external system, including failures and slow responses, used in CI and local development.
3. **Contract checks against the vendor's published specification**: validate requests and recorded responses against their OpenAPI schema, and re-run when the vendor publishes a new version. Consumer-driven contract testing works for internal providers, but external vendors rarely take part, so schema validation and recorded fixtures replace it.
4. **Sandbox integration tests** against the vendor's sandbox for the main flows, run nightly rather than on every commit, because sandboxes are slow, shared and sometimes down.
5. **Production checks**: **synthetic transactions** (a test record created and cleaned up every few minutes), plus business-level monitoring and reconciliation, because the real system will eventually behave differently from the sandbox.

**Vendor change management:** subscribe to the vendor's release notes and API deprecation notices, pin API versions where possible, and run the sandbox suite against preview releases before they reach production.

**What the interviewer is looking for:**
A testing pyramid where most tests use simulators and recorded responses, schema validation instead of consumer-driven contracts for vendors, nightly sandbox tests, synthetic monitoring in production, and tracking vendor changes.

**Follow-ups:**
- How do you keep recorded fixtures up to date?
- The vendor's sandbox behaves differently from production. What do you do?

**Red flags:**
- Only testing against the vendor sandbox, in every pipeline run.
- No monitoring of the integration in production.

### How do you manage identifiers and cross-references between systems? {#cross-reference-ids}

**Level:** Senior

**Model answer:**
**The problem:** every system has its own key for the same thing. The customer is `0012000001AbC` in the CRM, `C-88412` in the ERP and `98431` in billing. Integrations need to know they're the same customer, and must not create duplicates.

**Approaches:**
- **Cross-reference (xref) table**: a mapping of (system, local id) to a global id. Owned by the integration layer or a master data service, and updated whenever an integration creates a record in another system.
- **Store the external id in each system**: many SaaS products support external id fields and upsert by external id, which makes creates idempotent.
- **A master data management (MDM) hub** for critical entities, which matches and merges records from several sources into one **golden record** (the agreed best version) with its own id.

**Rules that avoid trouble:**
- **Upsert by external id, never blind create**: a retried "create customer" must not make a second customer.
- **One system masters each entity**, or a clear match-and-merge process decides.
- **Never reuse ids** after deletion.
- **Handle merges explicitly**: when two customer records are merged in the master, publish a merge event so other systems update their references.
- **Keep ids opaque**: don't encode meaning (region, type) in ids that cross system boundaries.

**What the interviewer is looking for:**
Cross-reference tables, external ids and upserts for idempotency, MDM for critical entities, explicit mastering, merge handling and opaque ids.

**Follow-ups:**
- How do you handle a duplicate customer discovered months later?
- Where should the cross-reference data live?

**Red flags:**
- Matching records across systems by name or email at run time.
- Creating records without an idempotency or external-id check.

### How do you monitor integrations so the business can trust them? {#integration-observability}

**Level:** Senior

**Model answer:**
**Technical monitoring is necessary but not enough.** An integration can be "up" with no errors and still be silently losing orders. Monitor at three levels:

1. **Technical health**: throughput, error rates, latency, queue depth and age of the oldest message, dead-letter counts, API limit usage and certificate expiry.
2. **Flow tracing**: a **correlation id** carried from the source through every hop, so one business record can be traced end to end, with structured logs per step.
3. **Business outcomes**, expressed in business terms:
   - "Orders placed in the shop but not in the ERP after 15 minutes."
   - "No file from the bank by 07:00."
   - "Stock updates from the warehouse have stopped for more than 10 minutes during working hours."
   - Daily reconciliation break counts and their age.

**Alert on what matters:** absence of expected traffic (silence is a common failure), growing backlogs and business-level gaps. Route alerts to the team that can fix them, and send business-facing alerts (like a missing bank file) to the operations team that deals with them.

**Make it visible:** a dashboard per business flow, showing status, volumes against normal, open exceptions and the last successful run, which business users can read without asking IT.

**What the interviewer is looking for:**
Technical, tracing and business-level monitoring, alerting on silence and backlogs, correlation ids, and dashboards business users can read.

**Follow-ups:**
- How do you detect a feed that stopped sending without sending an error?
- What would an SLO for an integration look like?

**Red flags:**
- Only monitoring whether the integration server is up.
- Business users finding failures before IT does.

### Your company has 300 point-to-point integrations, many undocumented. Plan the target integration architecture. {#integration-estate}

**Level:** Architect

**Model answer:**
**1. Discover what exists.** Build an integration catalogue from evidence: scheduled jobs, file transfer logs, firewall rules, API gateway logs, database links and the ERP's interface tables. For each one: source, target, data, frequency, owner, business purpose and criticality. Expect to find dead integrations and duplicates.

**2. Define a small set of approved styles and platforms:**
- An **event backbone** (broker with an outbox pattern) for internal business events.
- **System APIs** in front of the major systems of record, acting as anti-corruption layers.
- An **iPaaS** for SaaS-to-SaaS work, if there's a lot of it.
- **Managed file transfer** for partners and bulk, with controls and monitoring.
- Clear guidance on when each is used.

**3. Set reliability standards for every integration:** idempotency, retries with backoff, dead-letter queues and replay, correlation ids, business-level monitoring and reconciliation for critical flows.

**4. Migrate opportunistically, by value and risk:**
- Retire dead and duplicate integrations first: quick, free savings.
- Move the integrations around a system being replaced or upgraded onto the new patterns as part of that work.
- Prioritise flows with frequent failures or high business impact.
- Leave stable, low-risk legacy integrations alone until a change forces the issue.

**5. Governance:** the catalogue is the source of truth, new integrations must use the approved styles, and an integration's owner is the team owning the business flow, not a central integration team for everything.

**6. Measure:** the number of integrations, incidents per month, time to build a new integration, and the age of reconciliation breaks.

**What the interviewer is looking for:**
Evidence-based discovery, a small set of approved styles, reliability standards, opportunistic migration ordered by value and risk, ownership by business flow, and measures.

**Follow-ups:**
- How do you persuade a team to move a working integration to the new platform?
- What would make you keep the ESB?

**Red flags:**
- A big-bang replacement of all 300 integrations.
- One central team owning every integration forever.

### Should you buy an iPaaS or build integrations on your own platform? {#ipaas-build-vs-buy}

**Level:** Architect

**Model answer:**
**What an iPaaS gives you:** prebuilt connectors for common SaaS products (handling their authentication, pagination and limits), visual mapping, managed hosting, monitoring and retries, and the ability for a small team, sometimes including business technologists, to deliver quickly.

**What building on your own platform gives you:** code in your normal repositories and pipelines, full control, testing with your usual tools, no per-connector or per-volume licences, and integration logic owned by domain teams.

**Choose by the shape of the work:**

| Factor | Favours iPaaS | Favours building |
|---|---|---|
| Integration mix | Many SaaS-to-SaaS integrations with standard objects | Mostly internal services and custom systems |
| Team | Small integration team, few developers | Strong engineering teams with a platform |
| Volume and latency | Moderate volume, minutes are fine | High volume or low latency |
| Logic | Mapping and routing | Complex domain logic |
| Cost model | Predictable connection counts | Volumes that would make usage-based pricing expensive |

**Questions to answer before buying:**
- Total cost at your expected volume in three years, not just year one.
- Can flows be version-controlled, code-reviewed, tested and deployed through pipelines?
- Data residency, security certifications and network access to on-premises systems.
- Exit: can you export flows, or are they locked into a proprietary designer?

**Common outcome:** an iPaaS for the long tail of SaaS and back-office integrations, and an event backbone plus code for core, high-volume business flows.

**What the interviewer is looking for:**
What each option really offers, a decision based on integration mix, team, volume, logic and cost, the hidden questions (long-term cost, software practices, exit), and the common hybrid.

**Follow-ups:**
- How do you stop an iPaaS becoming a new ESB full of business logic?
- Who should be allowed to build iPaaS flows?

**Red flags:**
- Choosing on demo speed alone.
- Ignoring how flows will be tested and versioned.

### Design customer master data synchronisation across a CRM, billing and support system. {#customer-master-sync}

**Level:** Architect

**Model answer:**
**1. Decide who masters what, by field.** Typically:
- **CRM**: name, contacts, account ownership, segment.
- **Billing**: billing address, payment terms, tax status, credit status.
- **Support**: support entitlements and preferences.
One owner per field avoids update loops and conflicts.

**2. Choose a topology:**
- **Hub** (recommended with three or more systems): a customer service or MDM hub holds the cross-reference of ids and the golden record of shared fields, and publishes `CustomerChanged` events.
- **Point-to-point sync** between three systems means six directions of mapping, plus echo problems.

**3. Flow of a change:**
1. A change in the owning system (say, a billing address in billing) is captured: an event, a webhook or CDC through an adapter.
2. The hub validates it, updates the golden record and publishes `CustomerChanged` with the changed fields and a version.
3. Adapters for the other systems apply only the fields each system needs, upserting by external id.
4. Changes made by the integration's own user are ignored by its capture step, so updates don't echo back.

**4. Matching and duplicates:** new customers are matched against existing ones (email, company registration number, address) before creation. Likely duplicates go to a data steward queue, and merges publish `CustomerMerged` so every system updates its references.

**5. Reliability:** idempotent consumers, ordering per customer id (partition by customer), dead-letter queues and replay, and a **nightly reconciliation** comparing key fields across all three systems.

**6. Privacy:** erasure requests flow through the hub to every system, and the hub records consent and data lineage.

**What the interviewer is looking for:**
Field-level ownership, a hub with cross-references and events, echo suppression, upserts by external id, matching and merges, ordering per customer, reconciliation and privacy.

**Follow-ups:**
- Two systems are both legitimately updated by people for the same field. What do you do?
- How would you load the hub initially from three systems with overlapping, messy data?

**Red flags:**
- Two-way sync of every field between every pair of systems.
- No duplicate matching before creating customers.

### Design integration with a network of 60 B2B trading partners. {#b2b-partner-integration}

**Level:** Architect

**Model answer:**
**1. Segment the partners.** Large partners usually require **EDI** (electronic data interchange: standard business document formats, ANSI X12 in North America and EDIFACT internationally) over **AS2** (a secure transport protocol for EDI) or a **value-added network** (VAN, a third-party EDI service), or their own APIs. Mid-sized partners may use APIs or **SFTP** (secure file transfer) files. Small partners may only manage email, a portal, or a spreadsheet upload.

**2. Separate the layers:**
- **Transport**: AS2 (signed and encrypted, with signed receipts called **MDNs**, message disposition notifications), SFTP, HTTPS APIs, or a VAN.
- **Format**: EDI documents (orders, despatch advice, invoices), partner-specific CSV or XML, or JSON.
- **Business documents**: your internal canonical *purchase order*, *advance shipping notice* and *invoice*, which every partner format translates into and out of.

A B2B gateway or EDI platform (often bought or outsourced) handles transport and format translation, so internal systems only ever see the canonical documents.

**3. Partner onboarding as a repeatable process:** a partner profile (identifiers, transport, certificates, document versions), mapping from a template, testing with the partner, and go-live. Track onboarding time as a metric.

**4. Reliability and evidence:**
- Acknowledgements at each level: transport receipt (MDN), **functional acknowledgement** (the EDI 997 or CONTRL message, confirming the document was readable), and business response (order accepted or rejected).
- Duplicate detection on partner document numbers.
- Monitoring of expected documents: "no orders from partner X today" is often the first sign of a problem.
- Retention of documents for audit and disputes.

**5. Regional requirements:** e-invoicing mandates, such as **Peppol** in many European countries, may require a specific network and format.

**What the interviewer is looking for:**
Partner segmentation, separation of transport, format and business documents, a B2B gateway, a repeatable onboarding process, multi-level acknowledgements, and regulatory e-invoicing awareness.

**Follow-ups:**
- A partner sends malformed invoices once a week. How do you handle it?
- When would you outsource the EDI operation entirely?

**Red flags:**
- Building a custom integration per partner with no shared model.
- Treating a transport receipt as confirmation that the business document was accepted.

### Your ESB is a bottleneck and a single point of failure. How do you move off it? {#esb-exit}

**Level:** Architect

**Model answer:**
**1. Understand what the ESB actually does.** Inventory its flows and classify each:
- **Pure transport and routing**: easy to move to a broker or API gateway.
- **Format translation**: moves into adapters owned by the systems' teams.
- **Business logic** (pricing, validation, orchestration): the hard part. It belongs in domain services, not in a replacement bus.
- **Dead or duplicate flows**: retire them.

**2. Define the destination.** For example: an event backbone for business events, system APIs as anti-corruption layers in front of the main systems of record, an API gateway for synchronous access, and managed file transfer for files. Domain teams own their integrations.

**3. Strangle it gradually:**
- New integrations go on the new platforms from now on.
- Move flows **by business domain**, together with the team that owns the domain, so the logic finds its proper home.
- Where needed, bridge the two: the ESB publishes to the broker, or consumes from it, during the transition.
- Each flow moves with a parallel run or comparison of outputs where the risk justifies it.

**4. Reduce the risk of the ESB meanwhile:** high availability where missing, monitoring, and a freeze on new logic being added to it.

**5. Decommission:** licence and support contract dates are good milestones. Plan the last flows so the contract can end.

**What the interviewer is looking for:**
Classifying flows, moving business logic into domain services rather than another bus, a clear target, gradual strangling by domain, bridging, reducing risk in the meantime, and contract-driven decommissioning.

**Follow-ups:**
- How do you migrate a flow that orchestrates five systems with compensation logic?
- How would you justify the cost of this migration?

**Red flags:**
- Replacing the ESB with another product doing the same job.
- A big-bang cutover of all flows.

### How do you keep the business running when a critical SaaS or partner system is unavailable? {#integration-resilience}

**Level:** Architect

**Model answer:**
**1. Map the dependencies of important business flows.** For each flow (taking orders, shipping, invoicing, paying staff), list the external systems and integrations it depends on, and how long the business can tolerate each being unavailable.

**2. Decouple in time wherever possible:**
- **Store and forward**: queue outbound messages durably, so orders taken while the ERP is down are posted when it returns. The customer journey doesn't depend on the ERP being up.
- **Local copies of reference data** (prices, products, stock levels) refreshed regularly, so a synchronous lookup isn't needed for every request.
- **Asynchronous confirmation**: "your order is received" now, and "your order is confirmed" later.

**3. Define degraded modes explicitly**, agreed with the business:
- If the tax calculation service is down, use cached rates for low-value orders and queue high-value ones.
- If the payment provider is down, fail over to a second provider for card payments.
- If the carrier's label API is down, print labels in a batch when it returns.

**4. Prepare for recovery:** a backlog of hours of messages arriving at once can overwhelm a system that just recovered. Drain queues at a controlled rate, and reconcile afterwards.

**5. Contracts and exits:** SLAs and support terms for critical vendors, a status-page subscription, and for the most critical dependencies an exit or second-supplier plan.

**6. Test it:** game days that simulate a vendor outage for an hour, checking the degraded modes and the recovery.

**What the interviewer is looking for:**
Mapping critical flows to dependencies, store and forward, local reference data, explicitly designed degraded modes, controlled recovery, contracts, and testing.

**Follow-ups:**
- How long a backlog can you hold, and where?
- Which degraded modes need business sign-off, and why?

**Red flags:**
- Synchronous dependency on every external system in the customer journey.
- No plan for the backlog when the system comes back.

### A nightly batch interface between finance and the order system fails silently twice a month. Redesign it. {#batch-interface-redesign}

**Level:** Architect

**Model answer:**
**1. Find out how it fails.** Typical causes: a file picked up while still being written, a job that "succeeds" with zero records, a missed schedule after a server patch, a rejected record that stops the rest without an alert, or duplicate loads after a manual rerun.

**2. Quick fixes that make failure visible (week 1):**
- **Atomic delivery**: write to a temporary name, then rename when complete, and only pick up completed files.
- **A manifest or trailer** with the record count, control totals (sum of amounts) and a checksum. The loader rejects the file if they don't match.
- **Idempotent loading**: a batch id, and a record of loaded batches, so a rerun can't double-post.
- **Alert on absence**: if no file has arrived or been loaded by 06:00, page the on-call person.
- **Per-record error handling**: bad records go to an exceptions file and report, and the rest load.

**3. Reconcile every day:** control totals per day between the order system and the finance ledger (count and value by posting type), published as a report that finance signs off.

**4. Consider whether batch is still right.** If finance needs fresher data, or the batch window is under pressure, publish **order events** through an outbox and post to the ledger continuously, keeping the daily reconciliation. If daily is fine, a well-controlled batch is perfectly good: the problem was the missing controls, not batching itself.

**5. Ownership:** an owner for the interface, a runbook, and a monitored dashboard showing the last successful load, volumes against normal and open exceptions.

**What the interviewer is looking for:**
Diagnosing failure modes, atomic delivery, manifests and control totals, idempotent loading, alerting on absence, per-record exceptions, daily reconciliation, and a reasoned decision about moving to events.

**Follow-ups:**
- How do you recover the months where the interface failed silently?
- What would you change if the file came from an external partner?

**Red flags:**
- Rewriting it as a real-time integration without fixing the controls.
- No reconciliation of what was missed historically.

## Cheat Sheet

### Styles and topologies
- **Four integration styles** — file transfer, shared database, remote procedure call, messaging.
- **Point-to-point** — fine for a few links; up to n(n−1)/2 connections as systems grow.
- **ESB** — central routing and transformation; watch for bottlenecks and business logic in the bus.
- **iPaaS** — managed platform with SaaS connectors; fast, with licence cost and lock-in.
- **API-led connectivity** — system APIs wrap records systems, process APIs combine them, experience APIs serve channels.
- **Anti-corruption layer** — translates names, codes, states and errors so external models don't leak in.

### Reliability and data
- **Idempotent receiver** — process each message once even if it arrives several times.
- **Dead letter channel** — park unprocessable messages with the reason, alert, replay after fixing.
- **Canonical model trap** — one giant shared model fails; share identifiers and a few common fields only.
- **CDC is not business events** — translate row changes into meaningful events before others consume them.
- **File controls** — atomic rename, manifest with counts and totals, idempotent batch ids, alert on absence.
- **Reconciliation** — compare counts, records and key fields on a schedule; repair and fix root causes.

### Revisit
- **SaaS call budget** — estimate calls at peak before building; webhooks for speed, change polling for completeness, bulk for loads.
- **Field ownership** — one master per field, suppress echoes from the integration user.
- **Cross-references** — map each system's id to a global id; upsert by external id, never blind create.
- **Business monitoring** — alert on silence, backlogs and gaps like "orders not in the ERP after 15 minutes".
- **Mainframe adapters** — EBCDIC, packed decimal, copybooks, batch windows and usage-based cost.
- **B2B layers** — transport (AS2, SFTP, VAN), format (X12, EDIFACT), business documents; acknowledgements at each level.
- **ESB exit** — classify flows, move business logic into domain services, strangle by domain.

## Further Reading

- [Enterprise Integration Patterns](https://www.enterpriseintegrationpatterns.com/) — the pattern catalogue by Gregor Hohpe and Bobby Woolf.
- [Azure Architecture Center: Anti-corruption Layer pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer) — when and how to isolate a legacy or external model.
- [Debezium documentation](https://debezium.io/documentation/) — change data capture from common databases into Kafka.
- [Apache Camel: Enterprise Integration Patterns](https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html) — the patterns implemented in a widely used framework.
- [MuleSoft: What is API-led connectivity?](https://www.mulesoft.com/resources/api/what-is-api-led-connectivity) — the system, process and experience layers explained.
- [Peppol: what it is](https://peppol.org/about/) — the network used for e-invoicing in many countries.
