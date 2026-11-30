---
id: architecture-patterns
title: "Architecture Patterns"
group: architecture-design
tags: [microservices, event-driven, modular-monolith]
level: Architect
estimatedMinutes: 90
related: [system-design, domain-driven-design, messaging-event-streaming, adrs-nfrs]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- An **architecture pattern** is a proven way of dividing a system into parts and connecting them, such as "one application", "many small services" or "components reacting to events". Each pattern is a **trade-off package**: it buys some qualities (deploying parts independently, scaling, simplicity) by paying with others (operating cost, consistency, latency). Name the qualities you need before naming a pattern.
- The **modular monolith** is the right default for most new products. It is one application, split internally into modules with strict, *automatically checked* boundaries. You get most of the design benefit of microservices without the cost of running a distributed system, and splitting a module out later stays cheap.
- **Microservices** (many small, independently deployed services, each owning its data) mainly solve an *organisational* problem: letting many teams release independently. They are not a performance optimisation, and every network call between services adds latency and a new way to fail.
- **Hexagonal architecture** is about *which code depends on which*: business logic depends on nothing, and databases, web frameworks and external APIs plug into it. When a process spans several services, use the **outbox** (to publish events reliably) and **sagas** (a chain of steps with "undo" actions), not distributed transactions.
- Replace an old system gradually with the **strangler fig** pattern, moving one feature at a time. **Big-bang rewrites** (rebuilding everything and switching over at once) fail far more often than they succeed, because the old system keeps changing while you rebuild it.

## Core Concepts

### Why patterns matter: one shop, five shapes

Imagine an online shop with a catalogue, a basket, checkout, payments and shipping. You could build it as:

- **one application with one database**, which is simple to build, test and deploy;
- **one application with strictly separated internal modules**, so the catalogue code can't reach into the payments code;
- **a dozen separate services**, each run by a different team and each with its own database;
- **components that announce events** ("OrderPlaced") and others that react to them, without knowing who sent them;
- **cloud functions** that run only when triggered and cost nothing while idle.

All five can work. They differ in how easy the shop is to change, how many teams can work on it at once, how it scales, how it fails and what it costs to run. Choosing among them, and knowing what each choice costs, is what this topic is about.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Deployable / deploy | A unit of software you release to production on its own. "Independently deployable" means you can release it without releasing anything else. |
| Monolith | A system built and deployed as a single application. |
| Service | A separately deployed program that does one area of the business's work and that others call over the network. |
| Module | A self-contained part of the code with a public interface and private internals. |
| Coupling | How much one part depends on another. Tightly coupled parts must change, deploy or fail together. |
| Domain / domain logic | The business area the software serves, and the rules of that business (pricing, eligibility, refunds), as opposed to technical plumbing. |
| Bounded context | A part of the business with its own consistent vocabulary and model, a term from Domain-Driven Design. "Customer" means something different to billing than to shipping. |
| Synchronous / asynchronous | **Synchronous**: the caller waits for the answer (an HTTP call). **Asynchronous**: the caller sends a message and carries on; the work happens later. |
| Event | A record that something happened, such as `OrderPlaced`, published so that other parts can react. |
| Broker | Software that receives events or messages and delivers them to consumers, such as Kafka, RabbitMQ or Azure Service Bus. |
| Eventual consistency | Different parts of the system may disagree briefly, but they catch up. |
| NFR | Non-functional requirement: how well the system must work (speed, availability, security), as opposed to what it does. |
| ADR | Architecture decision record: a short document recording a decision, the options considered and why. |
| Blast radius | How much of the system, or how many customers, one failure can affect. |

### The main styles

| Style | Core idea | Primary benefit | Primary cost |
|---|---|---|---|
| **Layered (n-tier)** | Code stacked in layers: presentation → business → data access. Each layer calls the one below | Familiar, simple | Business logic leaks across layers. Objects become plain data holders (an **anaemic domain**), and the database schema tends to drive the design |
| **Hexagonal (ports and adapters)** | Business logic at the centre. All input and output (databases, APIs, web requests) goes through interfaces that it defines | Easy to test, infrastructure can be swapped | More indirection |
| **Modular monolith** | One deployable, with enforced internal module boundaries | Simplicity plus clear boundaries | Everything scales and deploys as one unit |
| **Microservices** | Independently deployable services, each owning its data | Team autonomy, scaling parts independently | Distributed-systems complexity, eventual consistency |
| **Event-driven** | Components react to events delivered by a broker | Loose coupling, easy to add new consumers | Flows are harder to follow and debug |
| **Serverless** | Code runs as cloud functions or managed services, billed per use | No servers to manage, scales to zero | **Cold starts** (a delay when a function hasn't run recently), dependence on one cloud vendor, hard limits |
| **Space-based** | Processing units share data through a replicated **in-memory data grid** (a cluster of machines holding data in RAM). The database is updated in the background | Extreme, elastic throughput (ticket sales, auctions) | Data consistency, complex operations |
| **Cell-based** | Many identical, isolated copies ("cells") of the whole stack, each serving a slice of the customers | Limits the blast radius, predictable units of scale | A routing layer, splitting customers between cells, features that span cells |

Space-based and cell-based are often confused. Space-based architecture removes the database as a bottleneck. Cell-based architecture limits how many customers one failure can affect.

### Architecture characteristics drive the choice

A pattern is a means, not a goal. Start from the few **quality attributes** (also called architecture characteristics or "-ilities") that genuinely matter for this system. Pick three to five, not twenty, and record them as NFRs:

- **Deployability and team autonomy** → pushes towards services.
- **Simplicity, cost and speed of change** → pushes towards a monolith.
- **Elastic scaling of one part** → pushes towards extracting that part.
- **Fault isolation** → pushes towards cells, **bulkheads** (separate resource pools so one failure can't drain everything) and asynchronous integration.
- **Auditability** → may justify event sourcing for one area of the business.

The architect's job is to make the trade-off explicit in an ADR, not to find a pattern without costs.

### Hexagonal architecture in code

**The problem:** in many codebases, business rules are tangled with database queries and HTTP handling. Testing a pricing rule then needs a database, and switching payment provider means editing business code.

Hexagonal architecture (Alistair Cockburn, 2005) separates them. The business code defines **ports**: interfaces describing what it needs, such as "charge a payment" or "load an order". **Adapters** are the concrete implementations, such as a Stripe client or a PostgreSQL repository. Dependencies point *inward*: adapters import the business code's interfaces, never the other way round.

```ts
// domain/ports.ts — owned by the domain, no infrastructure imports
export interface PaymentGateway {
  charge(orderId: string, amountMinor: number): Promise<{ reference: string }>;
}
export interface OrderRepository {
  get(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}

// application/pay-order.ts — pure use case, trivially unit-testable with fakes
export function makePayOrder(deps: { orders: OrderRepository; payments: PaymentGateway }) {
  return async (orderId: string) => {
    const order = await deps.orders.get(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    const { reference } = await deps.payments.charge(order.id, order.totalMinor);
    await deps.orders.save(order.markPaid(reference));
  };
}

// adapters/stripe-gateway.ts — infrastructure depends on the domain port
export class StripeGateway implements PaymentGateway {
  async charge(orderId: string, amountMinor: number) { /* call Stripe SDK */ return { reference: 'pi_...' }; }
}

// composition root (main.ts) — the only place that knows about concrete adapters
const payOrder = makePayOrder({ orders: new PostgresOrderRepository(pool), payments: new StripeGateway() });
```

(`amountMinor` means the amount in the smallest currency unit, such as pence, which avoids floating-point rounding errors. The **composition root** is the one place at startup where concrete adapters are plugged into the ports.)

**Clean Architecture** (Robert C. Martin, 2012) and **Onion Architecture** (Jeffrey Palermo, 2008) are variations on the same dependency rule, with more prescribed rings. The test for all three is the same: can you run the use cases with no database, framework or network?

### Modular monolith

**The problem:** microservices promise clean boundaries, but they bring network calls, separate deployments and distributed data. A modular monolith gets the boundaries without the distribution.

It is one deployable, with three rules:

- Modules interact only through **public APIs**: in-process function calls or internal events.
- Each module owns its own tables, or its own database **schema** (a named group of tables).
- Boundaries are **enforced by tooling**, not by good intentions: lint rules on imports, architecture tests, separate packages.

Done well, extracting a module into its own service later is a mechanical change.

```ts
// src/modules/billing/index.ts — the ONLY file other modules may import
export { createInvoice } from './application/create-invoice';
export type { InvoiceId, InvoiceSummary } from './domain/invoice';
// Nothing from ./infrastructure or ./domain internals is exported.
```

```js
// .dependency-cruiser.js — fail the build when a module reaches into another module's internals
module.exports = {
  forbidden: [
    {
      name: 'no-cross-module-internals',
      severity: 'error',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/[^/]+/',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/index\\.ts$'],
      },
    },
  ],
};
```

Equivalent tools in other ecosystems:
- Nx `enforce-module-boundaries` (TypeScript **monorepos**, single repositories holding many projects);
- ArchUnit (Java) and NetArchTest (.NET);
- Packwerk (Shopify's Ruby tool for its modular monolith);
- Spring Modulith (Spring, 1.0 released 2023), which also verifies module structure and supports internal events between modules.

Data boundaries matter as much as code boundaries: one schema per module, and no **joins** (SQL queries combining tables) across module schemas. A module that needs another's data asks through that module's API, or keeps a local read-only copy updated by internal events.

### Microservices essentials

**Microservices** split a system into small services that are developed, deployed and scaled independently, usually each by one team. The essentials:

- **Own your data:** no database shared between services. Otherwise a schema change in one service breaks another.
- **Independent deployability** is the litmus test. If services must be deployed together, you have a **distributed monolith**: all the costs of distribution, none of the benefits.
- **Communication:** synchronous calls (REST or **gRPC**, Google's fast binary RPC protocol) for queries, and asynchronous events for state changes that cross boundaries.
- **Cross-cutting needs:**
  - **service discovery**, so services can find each other's network addresses;
  - **observability** (logs, metrics, traces across services);
  - resilience features (timeouts, retries, circuit breakers);
  - an **API gateway**, a single entry point for outside clients;
  - and usually a **platform team** to provide all of this.
- **The "microservice premium"** (Martin Fowler, 2015) is the productivity cost you pay before you get any benefit. It's only worth paying when the system is complex enough that a monolith is slowing teams down.

The availability maths is unforgiving. If a request passes through five services in a row, each 99.9% available, the chain is available at most 0.999⁵ ≈ **99.5%** of the time. That's roughly 3.6 hours of downtime a month instead of 43 minutes.

### Reliable integration: the transactional outbox

**The problem:** a service updates its database and then publishes an event to a broker. That's a **dual write**, two separate steps that can't be committed together. If the service crashes between them, the event is lost. If it publishes first and the database update then fails, it has announced a change that never happened.

The **transactional outbox** turns both into one local transaction. The service writes the event into an `outbox` table in the same database transaction as the business change. A separate **relay** then reads the outbox table and publishes the events.

```ts
await db.transaction(async (tx) => {
  await tx.query('UPDATE orders SET status = $1 WHERE id = $2', ['PAID', orderId]);
  await tx.query(
    'INSERT INTO outbox (id, aggregate_id, type, payload, occurred_at) VALUES ($1, $2, $3, $4, now())',
    [randomUUID(), orderId, 'OrderPaid', JSON.stringify({ orderId, amountMinor })],
  );
});
// A relay publishes outbox rows to the broker: either CDC on the outbox table
// (e.g. Debezium's outbox event router) or a poller. Delivery is at-least-once,
// so consumers must be idempotent (dedupe on the event id).
```

**CDC (change data capture)** means reading the database's own change log to see new rows, instead of querying the table repeatedly. Debezium is a popular open-source CDC tool. **At-least-once** means every event is delivered, but possibly more than once, so consumers must be **idempotent**: processing the same event twice has no extra effect.

### Worked example: the relay and the idempotent consumer

The outbox only works with its two partners: a **relay** that publishes rows at least once, and **consumers** that tolerate duplicates. A polling relay in PostgreSQL can run as several instances safely using `SKIP LOCKED`, which makes each instance skip rows another instance has already locked:

```ts
// Relay: several instances can run; each claims a different batch.
async function relayOnce(db: Db, broker: Broker) {
  await db.transaction(async (tx) => {
    const rows = await tx.query(
      `SELECT id, aggregate_id, type, payload FROM outbox
       WHERE published_at IS NULL ORDER BY occurred_at LIMIT 100
       FOR UPDATE SKIP LOCKED`,
    );
    for (const r of rows) {
      // Key by aggregate id: events for one order stay ordered within a partition.
      await broker.publish(r.type, { key: r.aggregate_id, id: r.id, payload: r.payload });
    }
    await tx.query('UPDATE outbox SET published_at = now() WHERE id = ANY($1)', [rows.map((r) => r.id)]);
  });
  // Crash after publish, before commit: rows are re-sent next time. That's at-least-once, by design.
}

// Consumer: the "inbox" makes processing idempotent.
async function onOrderPaid(db: Db, event: { id: string; payload: { orderId: string; amountMinor: number } }) {
  await db.transaction(async (tx) => {
    const fresh = await tx.query(
      'INSERT INTO inbox (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
      [event.id],
    );
    if (fresh.length === 0) return; // duplicate delivery, already handled
    await tx.query('INSERT INTO invoices (order_id, amount_minor) VALUES ($1, $2)', [
      event.payload.orderId,
      event.payload.amountMinor,
    ]);
  });
}
```

The **aggregate id** is the id of the business object the event is about (here, the order). Using it as the message key keeps all events for one order in order. The consumer's **inbox** table records which event ids it has already processed, inside the same transaction as its own change.

A scheduled job deletes published outbox rows, and inbox rows older than the broker's maximum redelivery window, so neither table grows without bound.

### Sagas: choreography vs orchestration

**The problem:** placing an order touches three services. Inventory reserves stock, Payments charges the card and Shipping books a courier. Each has its own database, so there's no single transaction to roll back if shipping fails after the card was charged.

A **saga** models the process as a sequence of local transactions, one per service. Each step has a **compensating action**, a business operation that undoes it (refund the payment, release the stock). If a later step fails, the saga runs the compensations for the steps already done. There are two ways to coordinate it:

- **Choreography:** each service reacts to the previous service's events and emits its own. There's no central coordinator, so it's loosely coupled, but the overall flow is implicit and hard to see.
- **Orchestration:** a coordinator tells each participant what to do and runs the compensations. This is usually a **workflow engine** such as Temporal, Azure Durable Functions or AWS Step Functions. The flow is explicit, observable and testable, but the coordinator is one more dependency.

```ts
// Temporal workflow (TypeScript SDK): durable orchestration with compensation.
import { proxyActivities } from '@temporalio/workflow';
import type * as activities from './activities';

const { reserveStock, releaseStock, chargePayment, refundPayment, scheduleShipment } =
  proxyActivities<typeof activities>({
    startToCloseTimeout: '30 seconds',
    retry: { maximumAttempts: 5 },
  });

export async function placeOrder(order: OrderInput): Promise<void> {
  const compensations: Array<() => Promise<void>> = [];
  try {
    await reserveStock(order);
    compensations.unshift(() => releaseStock(order));

    const payment = await chargePayment(order);
    compensations.unshift(() => refundPayment(payment.reference));

    await scheduleShipment(order);
  } catch (err) {
    for (const compensate of compensations) await compensate();
    throw err;
  }
}
```

The workflow's state survives crashes, because the engine saves a history of every completed step. "Step 2 succeeded, step 3 is pending" is never lost. Compensations are business operations (a refund, a cancellation notice), not database rollbacks, and they must themselves be idempotent and safe to retry.

### CQRS and event sourcing

These two are often mentioned together, but they are separate ideas.

- **CQRS (command query responsibility segregation)** uses one model for *changing* data and different models for *reading* it. The write model handles **commands** ("place order") and enforces the business rules. The read models are **projections**: copies of the data reshaped for particular screens or queries, often **denormalised** (pre-joined, with data duplicated for fast reads). CQRS is useful when reads and writes differ greatly in shape or scale. It does **not** require event sourcing.
- **Event sourcing** stores an object's history as an append-only list of events (`AccountOpened`, `MoneyDeposited`, `MoneyWithdrawn`) instead of just its current state. The current state is worked out by replaying the events. You get a perfect audit trail, and you can answer "what did this look like last Tuesday?". The costs:
  - evolving the format of events that are stored forever;
  - building and rebuilding projections;
  - a steep learning curve.

  **Snapshots** (saved states at a point in the history) keep replay times short. **Upcasters** translate old event versions into the current shape when they're read.

Use event sourcing for one bounded context where history matters (a ledger, an insurance claims history), never as a system-wide default.

### Event-driven: three different things

"Event-driven" is used for three different patterns. Martin Fowler's 2017 distinction is worth using precisely in interviews:

- **Event notification:** a minimal "something happened" message ("Order 123 was paid"). Consumers call back to the source for details. Low coupling on the event's format, but the callbacks add load and runtime dependency.
- **Event-carried state transfer:** the event includes the data consumers need, so they keep local copies and never call back. More resilient, but data is duplicated and eventually consistent.
- **Event sourcing:** events are the **system of record**, the authoritative store (see above).

### Strangler fig

**The problem:** a large legacy system must be replaced, but the business can't stop for a multi-year rewrite. The **strangler fig** pattern is named after a vine that grows around a tree until it replaces it.

1. Put a routing layer in front of the legacy system. This could be an API gateway, a **reverse proxy** (a server that forwards requests to other servers) or a **BFF** (backend for frontend, an API built for one client app).
2. Rebuild one capability at a time and route its traffic to the new implementation.
3. Repeat until the legacy system serves nothing and can be switched off.

Supporting techniques:
- an **anti-corruption layer**, a translation layer so the old system's confusing data model doesn't leak into the new code;
- **parallel run**: call both old and new, compare their results, and serve the legacy answer until they agree;
- **feature flags**: switches that move traffic gradually from old to new.

## How It Works

### Strangler fig migration in progress

A snapshot partway through a migration. The façade sends catalogue, search and checkout requests to new services, and everything else still goes to the old monolith. Events through a broker keep both sides' data in sync during the transition.

```mermaid
flowchart LR
  U["Clients"] --> GW["API gateway / façade"]
  GW -->|"/catalogue, /search"| NEW1["Catalogue service"]
  GW -->|"/checkout"| NEW2["Checkout service"]
  GW -->|"everything else"| LEG["Legacy monolith"]
  NEW2 -- "OrderPlaced" --> BUS[("Event broker")]
  LEG -- "CustomerUpdated" --> BUS
  BUS --> NEW1
  BUS --> LEG
  NEW1 --- DB1[("Catalogue DB")]
  NEW2 --- DB2[("Orders DB")]
  LEG --- DBL[("Legacy DB")]
```

Each new service owns its own data store. Nothing new is allowed to read the legacy database directly.

### Hexagonal dependency direction

**Driving adapters** start work in the application: an HTTP controller receiving a web request, or a consumer receiving a message. **Driven adapters** are called *by* the application: a database repository, or a payment provider's client. Both depend on the application and its ports, never the reverse.

```mermaid
flowchart LR
  HTTP["HTTP controller (driving adapter)"] --> APP["Application use cases"]
  MQ["Message consumer (driving adapter)"] --> APP
  APP --> DOM["Domain model"]
  APP --> PORTS["Ports (interfaces)"]
  PG["Postgres repository (driven adapter)"] -. implements .-> PORTS
  STRIPE["Stripe gateway (driven adapter)"] -. implements .-> PORTS
```

Every arrow points towards the domain. Adapters know about ports, but the domain never knows about adapters.

### Orchestrated saga with compensation

The order saga from Core Concepts, when the last step fails. The workflow has reserved stock and charged the card, then shipping fails. It undoes the completed steps in reverse order.

```mermaid
sequenceDiagram
  participant O as Order workflow
  participant I as Inventory
  participant P as Payments
  participant S as Shipping
  %% step: The workflow starts the saga by reserving stock: a local transaction inside Inventory.
  %% step: Inventory confirms. The workflow records a compensation (release stock) before moving on.
  %% step: Next it charges the card through Payments.
  %% step: The charge succeeds. The compensation "refund pi_123" goes to the front of the list.
  %% step: Then it asks Shipping to schedule the shipment.
  %% step: Shipping fails: no carrier capacity. There is no distributed rollback, so the saga must compensate.
  %% step: Compensations run in reverse order, newest first, and each is a business action, not a database rollback.
  %% step: Refund the payment. This must be idempotent (safe to repeat), because the engine may retry it after a crash.
  %% step: Payments confirms the refund.
  %% step: Release the reserved stock.
  %% step: Inventory confirms. The saga ends in a consistent, compensated state, and the order is marked failed.

  O->>I: Reserve stock
  I-->>O: Reserved
  O->>P: Charge card
  P-->>O: Charged (ref pi_123)
  O->>S: Schedule shipment
  S-->>O: Failed (no carrier capacity)
  Note over O: Run compensations in reverse order
  O->>P: Refund pi_123
  P-->>O: Refunded
  O->>I: Release stock
  I-->>O: Released
```

### Transactional outbox

The outbox flow at a glance. The order service commits its change and the event together. The relay, using CDC or polling, publishes the event. Each consumer deduplicates, because it may receive the same event more than once.

```mermaid
flowchart LR
  SVC["Order service"] -->|"one local transaction"| DB[("orders + outbox tables")]
  DB -->|"CDC or poller"| RELAY["Outbox relay"]
  RELAY --> BROKER[("Broker: Kafka / Service Bus")]
  BROKER --> C1["Billing (idempotent consumer)"]
  BROKER --> C2["Analytics (idempotent consumer)"]
```

## When to Use / Trade-offs

Each pattern from Core Concepts, with the situations it suits and the price you pay for it. "CRUD" means simple create, read, update and delete screens with little business logic.

| Pattern | Use when | Avoid when | Cost |
|---|---|---|---|
| Layered | Simple line-of-business apps, small teams | Rich domain logic that must stay independent of the DB | Anaemic domain, schema-driven design |
| Hexagonal | Rich domain logic, long-lived systems, many integrations | Thin CRUD services | Indirection, more files |
| Modular monolith | Up to a few teams, domain still being discovered, startup or new product | Parts need radically different scaling or tech stacks | Discipline to keep boundaries |
| Microservices | Many teams need independent release cadence, clear domain boundaries | Small team, unclear domain, no platform maturity | Ops, observability, consistency, latency |
| Event-driven integration | Many consumers of state changes, need decoupling and extensibility | Simple request/response, need immediate consistency | Debuggability, eventual consistency |
| Orchestrated saga | Complex multi-step processes, need visibility and timeouts | Two-step flows | Workflow engine dependency |
| CQRS | Read/write asymmetry, complex queries over a rich domain | CRUD apps | Two models, sync lag |
| Event sourcing | Audit/temporal requirements are core (ledgers, compliance) | Most business apps | Event versioning, rebuilds, team skills |
| Serverless | Spiky or event-triggered workloads, small teams | Long-running, latency-critical, steady high load | Cold starts, limits, cost at scale |
| Cell-based | Large multi-tenant SaaS where one failure must not affect all customers | Early-stage products, small customer base | Cell router, tooling to deploy and observe N cells |
| Space-based | Extreme bursty concurrency (ticket sales, auctions) | Strong consistency needs, modest load | In-memory grid operations, data-loss risk |

### Signals for extracting a service from a modular monolith

**Extracting** a module means moving it out of the monolith into its own separately deployed service. Do it only when there's a concrete reason:

| Signal | Why it justifies extraction |
|---|---|
| Very different scaling profile (50x spikes in one module) | Scale it without scaling everything |
| Different availability or security requirements, such as **PCI scope** (the systems that handle card data and must meet the PCI DSS card-security standard) | Shrink the blast radius or compliance scope |
| A team blocked by shared **release trains** (fixed, scheduled releases that bundle everyone's changes) | Independent deployability is the benefit you are buying |
| Different technology needs (ML inference in Python) | One runtime can't serve both well |
| **Not** a signal: "the code is messy" | Fix the module boundaries first; a network won't help |

## Common Pitfalls & Anti-patterns

- **Distributed monolith** — services that share a database or must be deployed together: all the cost of distribution, none of the benefit.
- **Microservices first** — splitting before the domain is understood creates wrong boundaries that are expensive to move. Fowler's "MonolithFirst" (2015) argues the same.
- **Entity services** — services such as `CustomerService` and `OrderService` that are just create/read/update/delete wrappers around one table each. The real business logic ends up in other services that make many "chatty" calls to them.
- **Nanoservices** — one function per service; the network and deployment overhead dwarfs the logic.
- **Synchronous call chains** — A → B → C → D over HTTP multiplies latency and failure probability.
- **Shared libraries with domain logic** — couple every service's release to a common package.
- **Dual writes** — "update the DB, then publish the event" with no outbox; events silently go missing on crashes and deploys.
- **Event soup** — dozens of event types with no owner, schema or versioning policy, so nobody knows who consumes what. Use a **schema registry** (a service that stores and checks event formats) or **AsyncAPI** contracts (a standard way to document event-based APIs).
- **Event sourcing everywhere** — applied to CRUD domains for "flexibility", then crippled by event versioning.
- **Unenforced modular monolith** — boundaries drawn on a diagram but not checked in **CI** (the automated build and test pipeline) erode within months into a **big ball of mud**: code where everything depends on everything.
- **Serverless orchestration for heavy data flows** — Amazon Prime Video's 2023 write-up described moving a video-quality monitoring service from Step Functions and Lambda (AWS's serverless workflow and function services) to a single application on ECS (AWS's container service). That cut the service's infrastructure cost by about 90%. The lesson is "match the pattern to the workload", not "serverless is bad".
- **Big-bang rewrite** — years without delivering value while the old system keeps changing.
- **Microservices without a platform** — every team re-inventing **CI/CD** (automated build, test and deployment), logging and service templates, so productivity drops for a year.

## Real-world Scenario

**Context:** An insurance company had a 15-year-old .NET monolith (about 1.2M lines of code), 6 teams, quarterly releases, and a policy-quoting module that needed 50x capacity during marketing-campaign spikes. Every release needed a weekend **change window** (an approved period for making changes) and about three weeks of **regression testing** (re-testing everything to check nothing old broke).

**Constraints:** Regulatory audit of policy decisions, no appetite for a multi-year freeze on features, and a platform team of only two people.

**Options considered:**
- Full rewrite to microservices: rejected; estimated at 3+ years with no value delivered until the end.
- **Lift-and-shift** (moving the application unchanged) to bigger virtual machines: solved nothing except the campaign spikes, at a very high cost.
- Modularise, then extract only where the signals justified it: chosen.

**Decision:** Not a full microservices rewrite. Instead:
1. Restructured the monolith into a **modular monolith** with enforced module boundaries (separate projects, NetArchTest rules in CI, no cross-module DB access), over 6 months.
2. **Strangled** the quoting module into its own service behind the existing API gateway, because it had a genuinely different scaling profile. Ran it in **parallel** with the legacy quoting engine for four weeks, comparing results, before switching traffic.
3. Integrated via events (`PolicyIssued`, `CustomerUpdated`) through Azure Service Bus with an outbox.
4. Recorded each decision in ADRs, including the decision *not* to extract claims and billing.

**Outcome:** Releases went from quarterly to weekly for the monolith and daily for quoting. Quoting scaled independently through campaigns (automatically from 4 to 120 instances) while the rest of the system stayed flat. Two other modules were later extracted in weeks, because the boundaries were already clean. The **change failure rate** (the share of releases that cause an incident) fell, because most changes now touched one module.

**What I'd do differently:** Invest earlier in **contract tests**, automated checks that two sides of an integration agree on the message format. Our first two incidents were mismatches in the integration schema. I'd also have put a versioning policy for events in place on day one, and staffed the platform team before the first extraction rather than after it.

## Interview Questions

### When would you choose a monolith over microservices? {#monolith-vs-microservices}

**Level:** Foundation

**Model answer:**
A **monolith** is one application deployed as a unit. **Microservices** are many small services deployed independently.

Choose a (modular) monolith when the team is small to medium, the business domain is still evolving, or **operational maturity** isn't there yet: automated deployment (CI/CD), good monitoring and a working **on-call** rota. A monolith is simpler to develop, test, deploy and debug, and moving boundaries inside it is cheap.

Choose microservices when several teams need to deploy independently, when parts of the system have very different scaling, availability or technology needs, and when the organisation can absorb the complexity of a distributed system.

Many successful systems start as a modular monolith and extract services only where there's a clear reason. Shopify, for example, runs a very large modular monolith, and Segment publicly moved over 100 microservices back into a monolith in 2018.

**What the interviewer is looking for:**
Context-driven reasoning (team size, domain clarity, ops maturity) and awareness of the modular-monolith middle ground.

**Follow-ups:**
- How would you enforce module boundaries inside a monolith?
- What signals tell you it's time to extract a service?

**Red flags:**
- "Microservices are always better / more modern."
- Equating monolith with "big ball of mud".

### What is a layered architecture, and why does it often lead to an anaemic domain model? {#layered-architecture}

**Level:** Foundation

**Model answer:**
A layered architecture stacks the code in layers: presentation (UI or API), business (service classes) and data access. Each layer calls only the one below. It's familiar and easy to start with.

The problem is that the bottom layer is the database, so everything is designed around it. **Entities** (the classes representing business objects) mirror database tables. The "business layer" becomes service classes full of step-by-step procedural code. The domain objects themselves become bags of properties with getters and setters but no behaviour, which Martin Fowler called an **anaemic domain model**. Business rules then scatter across many services, and every schema change ripples upwards.

Hexagonal architecture fixes the dependency direction: the domain sits at the centre and persistence becomes an adapter, so behaviour can live with the data it protects.

**What the interviewer is looking for:**
Knowing that the issue is dependency direction and where logic ends up, not layering itself. Great answers say layered is fine for simple CRUD.

**Follow-ups:**
- Is an anaemic domain model always wrong?
- How would you refactor a layered service towards hexagonal without a rewrite?

**Red flags:**
- Treating "layered" and "hexagonal" as the same thing with different names.
- Saying layered architecture is never appropriate.

### What does Conway's law mean for software architecture? {#conways-law}

**Level:** Foundation

**Model answer:**
Melvin Conway observed in 1968 that organisations design systems that mirror their communication structures. In practice: if three teams build a compiler, you get a three-pass compiler. Architecture and team structure are therefore one decision, not two. If two teams must coordinate on every change to a component, the boundary between them is in the wrong place.

The **inverse Conway manoeuvre** uses this deliberately: shape the teams around the architecture you want, and the system tends to follow. For example, give each bounded context (business area) one **stream-aligned team**, a team that owns a whole slice of the product end to end, as described in the book *Team Topologies* (2019).

**What the interviewer is looking for:**
Understanding that microservices are an organisational choice, and that changing the architecture without changing the teams usually fails.

**Follow-ups:**
- How would you organise teams for a platform of 30 services?
- What happens when one team owns ten services?

**Red flags:**
- Treating it as trivia with no practical implication.
- Designing service boundaries without asking who will own them.

### What are the different kinds of event-driven architecture, and why does the distinction matter? {#event-driven-styles}

**Level:** Foundation

**Model answer:**
"Event-driven" means components communicate by publishing events (records that something happened) rather than calling each other directly. It covers at least three distinct patterns:
- **Event notification**: a thin event ("Order 123 was paid"). Consumers call back to the source for details. Low coupling on the event's format, but the callbacks recreate runtime coupling and add load.
- **Event-carried state transfer**: the event carries the data consumers need, so they keep local copies. More resilient and faster, but data is duplicated and eventually consistent, and the event schema becomes a public contract.
- **Event sourcing**: events are the system of record (the authoritative data) for an **aggregate**, a business object such as an account, and its current state is worked out by replaying them.

They differ in coupling, consistency and how hard they are to change. Mixing them up leads to designs where, for example, a "notification" event quietly becomes a contract every consumer depends on.

**What the interviewer is looking for:**
Precise vocabulary and the coupling trade-off between thin and fat events. Great answers mention schema ownership and versioning.

**Follow-ups:**
- How do you version an event that ten consumers depend on?
- When would you prefer a thin event?

**Red flags:**
- "Event-driven means using Kafka."
- Treating event sourcing as required for event-driven integration.

### What problem does hexagonal (ports and adapters) architecture solve? {#hexagonal}

**Level:** Senior

**Model answer:**
It solves business rules being tangled up with databases, frameworks and external APIs. Hexagonal architecture isolates the business (domain) logic by **inverting the dependencies**: instead of business code calling a database library directly, it defines the interfaces it needs, and the infrastructure implements them.

- **Ports** are those interfaces, such as `PaymentGateway` or `OrderRepository`.
- **Adapters** implement them: a Stripe client, a PostgreSQL repository, an HTTP controller.

The benefits: the domain can be tested with fast in-memory **fakes** (simple stand-in implementations), infrastructure can be swapped or upgraded without touching business rules, and the code's structure reflects the business.

**Driving adapters** (HTTP controllers, command-line tools, message consumers) call into the application. **Driven adapters** (databases, external APIs) are called by it. A **composition root** wires the concrete adapters to the ports at startup.

**What the interviewer is looking for:**
Dependency direction as the core idea; practical benefits; awareness of the cost (indirection) for simple CRUD.

**Follow-ups:**
- How does this relate to Clean Architecture and Onion Architecture?
- Would you use it for a small CRUD admin service?

**Red flags:**
- Describing it only as "folders named ports and adapters".
- Domain code importing ORM entities or HTTP types.

### Compare choreography and orchestration for a multi-service order process. Which would you choose? {#saga-choreography-orchestration}

**Level:** Senior

**Model answer:**
Both coordinate a **saga**: a multi-step business process across services, where each step is a local transaction and failures are undone with **compensating actions**.

In **choreography**, services publish and react to each other's events: `OrderPlaced` → Payments charges → `PaymentCaptured` → Inventory reserves, and so on. It's loosely coupled and easy to extend with new subscribers. But the end-to-end flow exists only implicitly, spread across services, so it's hard to see, change, put a time limit on, or debug.

In **orchestration**, a coordinator calls each step in turn and handles compensation, for example issuing a refund if the stock reservation fails. The flow is explicit and testable, with timeouts and retries in one place. The cost is a central component and somewhat tighter coupling.

I use choreography for simple fan-out notifications and orchestration (Temporal, Durable Functions) for business-critical multi-step processes with compensation.

**What the interviewer is looking for:**
Concrete trade-offs, compensation handling, and a pragmatic mixed approach.

**Follow-ups:**
- How do you implement compensation when a step is not reversible (an email was sent)?
- How do you observe a choreographed flow end to end?

**Red flags:**
- Suggesting 2PC across services.
- Not mentioning compensating actions.

### Does CQRS require event sourcing? When is CQRS worth it? {#cqrs}

**Level:** Senior

**Model answer:**
No. **CQRS** (command query responsibility segregation) just separates the model used to *change* state from the models used to *read* it. The write model processes commands and enforces **invariants** (business rules that must always hold). The read models are **projections**, copies of the data shaped for particular queries. The read side can be updated in the same transaction, through change data capture (reading the database's change log), or from domain events. **Event sourcing** is a separate choice: *storing* state as a history of events.

CQRS is worth it when reads and writes differ a lot in shape or scale (complex dashboards over a transactional domain, search), or when different teams own read experiences. It's overkill for CRUD, where the same model serves both well.

**What the interviewer is looking for:**
Separating the two concepts and articulating when the complexity pays off.

**Follow-ups:**
- How do you handle a user who doesn't see their change because the read model lags?
- What are the operational costs of event sourcing?

**Red flags:**
- Treating CQRS and event sourcing as inseparable.
- Recommending CQRS for every service.

### How do you enforce module boundaries in a modular monolith so they don't erode? {#enforce-module-boundaries}

**Level:** Senior

**Model answer:**
Boundaries that are only on a diagram erode within months. Enforce them at several levels:
- **Code**: each module exposes one public entry point (an `index.ts` or a public package), and its internals can't be imported. Check this in CI with dependency-cruiser or Nx `enforce-module-boundaries` (TypeScript), ArchUnit (Java), NetArchTest (.NET), Packwerk (Ruby) or Spring Modulith.
- **Data**: one schema per module, separate database users or permissions where possible, and no cross-module joins or **foreign keys** (database links between tables).
- **Communication**: synchronous calls through the public API, and in-process **domain events** (notifications such as "invoice created") for side effects, so modules never call each other's internals.
- **Ownership**: a **CODEOWNERS** file mapping folders to teams, so cross-module changes need the owning team's review.
- **Measurement**: track cross-module dependency counts over time and treat increases as design debt.

**What the interviewer is looking for:**
Automated enforcement for both code and data, not just good intentions. Great answers mention data ownership and the path to extraction.

**Follow-ups:**
- How do you handle a module that genuinely needs another module's data for a report?
- What would you do with an existing codebase that has thousands of violations?

**Red flags:**
- "We rely on code review."
- Shared tables across modules treated as acceptable.

### How do you reliably publish an event when a service updates its database? {#outbox-pattern}

**Level:** Senior

**Model answer:**
The naïve approach (commit, then publish) is a **dual write**: a crash, timeout or deploy between the two steps loses the event, and publishing first can announce a change that then rolls back. **Distributed transactions** (XA or two-phase commit, protocols that commit across several systems at once) between the database and the broker are usually unavailable or too costly.

The **transactional outbox** writes the business change and an outbox row in the same local transaction. A **relay** then publishes the rows, either using change data capture on the outbox table (Debezium's outbox event router) or a poller using `SELECT ... FOR UPDATE SKIP LOCKED`. Delivery is **at-least-once** (possibly duplicated), so consumers must be **idempotent**. Typically each consumer records processed event ids in an "inbox" table, in the same transaction as its own change. Ordering is guaranteed per aggregate (per order, per account): partition the broker topic by aggregate id.

Alternatives: **listen to yourself** (publish only, and update your own state when you receive your own event), or **event sourcing**, where the event store *is* the outbox.

**What the interviewer is looking for:**
Clear statement of the failure mode, the outbox, and the consumer-side idempotency that makes it correct. Great answers address ordering and outbox table clean-up.

**Follow-ups:**
- How do you keep the outbox table from growing without bound?
- What ordering guarantees can you give, and to whom?

**Red flags:**
- "Wrap the DB write and the publish in a try/catch."
- Assuming the broker delivers exactly once end to end.

### Your team is facing cascading failures: one slow downstream service takes out five others through synchronous call chains. What do you do? {#sync-call-chains}

**Level:** Senior

**Model answer:**
A **cascading failure** happens when one slow service makes its callers wait. Their threads and connections fill up, so they become slow too, and the slowness spreads up the chain.

**Immediately (resilience):**
- **Timeouts** on every call, set from the downstream service's p99 latency (the time within which 99% of its calls finish) and the caller's own latency budget. Don't rely on library defaults, which are often 30–100 s.
- **Circuit breakers**, so callers fail fast instead of piling up waiting on a dead dependency. After repeated failures, the breaker stops calling it for a while.
- **Bulkheads**: separate connection pools or concurrency limits per dependency, so one slow dependency can't exhaust everything.
- **Retries with exponential backoff and jitter** (increasing, randomised waits), **with a budget** that caps total retries, and only for idempotent operations. Uncontrolled retries amplify the outage.
- **Fallbacks**: cached or default responses for non-critical data (recommendations, reviews).

**Structurally:**
- Map the **call graph** (which service calls which) using **distributed tracing**, which follows each request across services, and find the chains on the critical path.
- Replace queries across services with **local read models**: copies of the other service's data, kept up to date by its events (event-carried state transfer). The request path then doesn't need the other service at all.
- Move state changes to **asynchronous commands/events** where the user doesn't need the result immediately.
- Reconsider boundaries: if two services are always called together, they may belong in one service.

**What the interviewer is looking for:**
Stabilise first, then remove the coupling. Great answers do the availability maths (chains multiply failure) and question the service boundaries.

**Follow-ups:**
- How do you choose timeout values across a chain of four calls?
- What's the risk of adding retries at every layer?

**Red flags:**
- "Add more instances of the slow service" as the only answer.
- Retries everywhere with no backoff or budget.

### You're asked to move a 12-year-old monolith to a cloud-native architecture. How do you approach it? {#strangler-migration}

**Level:** Architect

**Model answer:**
"Cloud-native" means built to run well on cloud infrastructure: automated deployment, elastic scaling, managed services and resilience to individual machines failing.

1. **Clarify goals and constraints**: why migrate (release speed, scaling, cost, an unsupported platform)? Turn the reasons into measurable outcomes and NFRs.
2. **Understand the domain**: use **event storming** (a workshop mapping business events on sticky notes) or **context mapping** to find bounded contexts. Analyse which modules change together in version control, because they're coupled.
3. **Modularise first** where possible. Enforcing boundaries inside the monolith is cheap and reduces risk.
4. **Strangler fig**: put a façade in front. Extract first the capability with the best ratio of value to risk: different scaling needs, a high change rate, a clear boundary. Use an anti-corruption layer and parallel runs.
5. **Data**: give each extracted service its own store, keep the copies in sync through events or change data capture during the transition, and decide who owns which data.
6. **Platform enablers**: CI/CD, observability, **infrastructure as code** (servers and networks defined in version-controlled files) and a **paved road** (a supported, ready-made way to build and run a service), before scaling out to many services.
7. **Govern with ADRs and metrics**: **DORA metrics** (deployment frequency, lead time for changes, change failure rate, time to restore), incident rates and cost. Review and adjust quarterly.

Avoid the big-bang rewrite. Deliver value with every extraction and keep the option to stop.

**What the interviewer is looking for:**
Goal-driven, incremental, data-aware migration; organisational alignment (team topology mirrors the target architecture); risk management.

**Follow-ups:**
- How do you pick the first capability to extract?
- How do you handle shared tables used by five modules?
- How do you keep the business on board during a multi-year migration?

**Red flags:**
- "Rewrite it in microservices."
- Ignoring data migration and ownership.

### What are the symptoms of a distributed monolith, and how would you fix one? {#distributed-monolith}

**Level:** Architect

**Model answer:**
Symptoms:
- Services must be released together (lockstep versions).
- A shared database or schema.
- Long synchronous call chains, where one service's outage takes many down.
- Shared libraries containing domain logic.
- Changes routinely touch multiple services.
- A single team owns many services, or many teams must coordinate every change.

Fixes:
- **Re-draw boundaries** around business capabilities (bounded contexts from Domain-Driven Design), merging services that always change together.
- **Split shared data** by ownership, using events or change data capture to keep read-only copies elsewhere.
- **Replace sync chains** with async events or local read models.
- **Version APIs**, and use **contract tests** (automated checks that a service still meets what its consumers expect).
- **Align team ownership** to services (inverse Conway manoeuvre).

Sometimes the right move is to *merge* services back into a modular monolith.

**What the interviewer is looking for:**
Diagnosis from observable signals, willingness to merge services, and treating it as a socio-technical issue.

**Follow-ups:**
- How would you measure coupling between services?
- How do you convince leadership that merging services is progress?

**Red flags:**
- "Add an API gateway" as the fix.
- Unwillingness to consider consolidation.

### How do you decide where service or module boundaries should go? {#service-boundaries}

**Level:** Architect

**Model answer:**
Boundaries should follow **business capabilities and language**, not technical layers or database tables:
- **Domain discovery**: event storming and context mapping to find bounded contexts, the places where the same word ("policy", "customer") means different things to different parts of the business.
- **Change coupling**: mine version control history to see which files change together. Things that change together belong together.
- **Data ownership and invariants**: a business rule that must hold within one transaction ("stock can't go negative on reservation") should sit inside one boundary.
- **Team cognitive load** (how much a team must hold in its head): choose boundaries one team can own end to end.
- **Volatility and NFRs**: separate fast-changing or differently-scaled parts from stable ones.

Heuristics: prefer fewer, larger services early; a boundary that requires a synchronous call for most requests is probably wrong; and validate with "can this team ship a typical feature without coordinating with anyone?". Boundaries are hypotheses, so record them in ADRs and revisit them.

**What the interviewer is looking for:**
A method combining domain analysis, data invariants, change data from real code and team structure. Great answers accept that boundaries will be wrong at first and design to make moving them cheap (start in a modular monolith).

**Follow-ups:**
- Two teams both claim "Customer". How do you resolve it?
- What evidence would make you merge two services?

**Red flags:**
- One service per database table or per noun.
- Boundaries chosen by technology ("the Java service" and "the Node service").

### How would you design a cell-based architecture to limit the blast radius of failures for a multi-tenant SaaS? {#cell-based-architecture}

**Level:** Architect

**Model answer:**
A **cell** is a complete, independent copy of the stack (services, data stores, queues) serving a subset of tenants. A failure, bad deploy or noisy tenant affects one cell, not everyone. AWS uses this widely and published guidance on it in 2023, and Slack described migrating to a cellular architecture the same year.

Design:
A **tenant** is one customer organisation in a **multi-tenant SaaS** (software sold as an online service, with many customers sharing the same system).

- **Partition key**: usually the tenant id. Assign tenants to cells with a mapping table, not a hash, so you can move large tenants and rebalance.
- **Cell router**: a thin, highly available layer that looks up the tenant's cell and forwards the request. Keep it as simple as possible, because it's the shared component that can still take everything down.
- **Cell size**: a fixed maximum capacity (for example N tenants, or X requests per second), tested to that limit. Grow by adding cells, not by making cells bigger.
- **No cross-cell calls** on the request path. Global data (billing, identity, the map of which tenant lives where) lives in a small **control plane** (the shared management layer) that cells can survive without for a while.
- **Deployment**: roll out cell by cell, starting with a **canary** cell (a small first group that gets the change before everyone else), so a bad release reaches only a few percent of customers.
- **Migration**: tooling to move a tenant between cells (copy, dual-write or replay, cut over).

Costs: duplicated infrastructure (efficiency drops), cross-tenant features (global search, analytics) need a separate aggregation path, and you need strong automation to operate tens of cells.

**What the interviewer is looking for:**
Clear statement of the goal (blast radius, not raw scale), the router and control plane as the remaining shared risks, and the operational cost. Great answers discuss cell sizing, tenant placement and cell-by-cell deploys.

**Follow-ups:**
- How do you handle a single tenant too large for one cell?
- How do you deliver features that need data from every cell?
- What would make you decide cells are too early for this company?

**Red flags:**
- Confusing cells with ordinary horizontal scaling or availability zones.
- A router that calls into cells for business logic.

### When is serverless the right architecture, and when does it become a liability? {#serverless-fit}

**Level:** Architect

**Model answer:**
**Serverless** means running code as cloud functions (AWS Lambda, Azure Functions, Google Cloud Functions) or using fully managed services, without managing servers. You pay per request or per unit of execution time.

**Good fit:** spiky or unpredictable load, event-driven glue (file uploads, **webhooks**, which are HTTP callbacks from other systems, and queue consumers), scheduled jobs, low-traffic APIs, and small teams that want minimal operations. Scaling to zero and paying per use make the economics excellent when the load is low or bursty.

**Liability when:**
- **Load is steady and high**: per-invocation pricing overtakes reserved containers or VMs. Amazon Prime Video's 2023 write-up reported a ~90% cost cut after moving one monitoring workload from Step Functions and Lambda to ECS.
- **Latency-critical paths**: **cold starts**, the delay while a new function instance starts up. They take hundreds of milliseconds to seconds, and are worse for Java and .NET. You can reduce them with **provisioned concurrency** (paying to keep instances warm) or Lambda SnapStart, which AWS introduced for Java in 2022 and extended to Python and .NET in 2024.
- **Hard limits**: Lambda caps execution at 15 minutes, along with payload and concurrency limits.
- **Fine-grained functions** turn a simple flow into a distributed system that's hard to test locally and debug.
- **Downstream protection**: thousands of concurrent functions can exhaust a relational database's connection limit. Use a connection proxy (such as RDS Proxy) and concurrency limits.

The architect's answer is usually hybrid: serverless at the edges and for event glue, containers for steady core services, with the decision revisited as the load profile changes.

**What the interviewer is looking for:**
Workload-driven reasoning with cost maths, awareness of limits, and no ideology. Great answers mention downstream effects (DB connections) and that the right answer changes over time.

**Follow-ups:**
- How would you estimate the break-even point between Lambda and containers?
- How do you keep serverless code portable?

**Red flags:**
- "Serverless is always cheaper."
- Citing the Prime Video case as proof that serverless or microservices are bad.

### What is a Backend for Frontend (BFF), and when is it worth having one? {#bff-pattern}

**Level:** Foundation

**Model answer:**
A **BFF** is a server-side API built for **one client experience**: the web app, the iOS app, or a partner integration. It aggregates calls to downstream services, shapes responses to exactly what that UI needs, and handles client-specific concerns such as session cookies for the web, payload size for mobile, and API versions that old app releases still call.

Worth it when:
- different clients need very different data shapes or call patterns (a mobile screen needs one round-trip, not six);
- you'd otherwise push aggregation logic into a general-purpose API, bloating it for everyone;
- the frontend team can own the BFF, so UI changes don't wait on backend teams;
- you want login tokens kept on the server for the web app. The BFF holds them, and the browser only gets an **HttpOnly session cookie**, which JavaScript can't read, so a script injected into the page can't steal it.

Not worth it with a single client and a simple API, or when BFFs start duplicating business logic. Keep them to composition and presentation; domain rules stay in the services.

**What the interviewer is looking for:**
Client-specific composition, team ownership, and the boundary that keeps business logic out of BFFs.

**Follow-ups:**
- How does a BFF differ from a general API gateway?
- Would GraphQL replace the need for BFFs?

**Red flags:**
- One BFF shared by all clients (that's just a gateway), or BFFs containing pricing rules.

### What belongs in an API gateway, and what belongs in a service mesh? {#gateway-vs-mesh}

**Level:** Senior

**Model answer:**
An **API gateway** is a single entry point in front of your services. A **service mesh** is a networking layer (usually a small proxy beside each service, called a **sidecar**) that handles traffic between services.

- **API gateway (north–south traffic: from outside clients into the system):**
  - external authentication and token validation, and coarse authorisation;
  - rate limiting and quotas per client or API key;
  - request routing and API versioning, **TLS termination** (decrypting HTTPS), and **WAF** (web application firewall) integration;
  - reshaping requests and responses for external contracts, and developer-portal concerns.
- **Service mesh (east–west traffic: between services inside the system):**
  - **mutual TLS** (both sides prove their identity with certificates) and workload identity, with policies on which service may call which;
  - retries, timeouts and circuit breaking at the network layer;
  - **traffic splitting** for canary releases, and uniform **telemetry** (metrics and traces) without code changes.

They overlap: both can do retries and routing. The usual guidance is to keep **business logic out of both**, because a gateway that orchestrates domain calls becomes a monolith in the wrong place. A mesh is a serious operational investment, only justified once you have many services, or **zero-trust** requirements (every call authenticated, even inside your own network). Many systems need a gateway long before they need a mesh.

**What the interviewer is looking for:**
North–south versus east–west, clear responsibilities, no business logic, and a cost-aware view of the mesh.

**Follow-ups:**
- Should retries live in the mesh or in application code? What if both retry?
- What did "ambient" or sidecar-less meshes change?

**Red flags:**
- Putting orchestration or business rules in the gateway, or adopting a mesh for five services.

### Ten consumers depend on your `OrderPlaced` event. How do you evolve its schema safely? {#event-versioning}

**Level:** Senior

**Model answer:**
Treat the event as a **public API** with a compatibility policy:
- **Additive changes only** within a version: add optional fields. Never remove fields, rename them, or change their meaning or type.
- **Tolerant readers:** consumers ignore unknown fields and don't fail on missing optional ones.
- **A schema registry** (Confluent, Apicurio, Azure Schema Registry) stores each event's format. It checks compatibility at publish time and in CI, so a breaking change fails the build. **Backward compatible** means new consumers can read old events. **Full** means both old and new consumers can read both.
- **Breaking changes become a new event type or version** (`OrderPlaced.v2`). Publish both during a migration window, and track which consumers have moved. **Consumer lag** on v1 (how far behind a consumer group is) or the registry's consumer metadata shows this. Then retire v1.
- **Document it** in AsyncAPI, with an owner and a changelog.
- **Semantic changes are breaking too:** changing `amount` from pounds to pence with the same type is the most dangerous change of all, because nothing fails loudly.

In event-sourced stores, old events are immutable, so use **upcasters**: code that translates old event versions into the current shape when they're read.

**What the interviewer is looking for:**
A compatibility policy, tolerant readers, registry enforcement, a dual-publish migration, and awareness of semantic breaks.

**Follow-ups:**
- How do you find out who consumes an event?
- Backward versus forward compatibility: which do you need when consumers upgrade first?

**Red flags:**
- "We'll tell everyone on Slack and change it on Friday."

### You're extracting a module from a monolith, but five other modules read and write its tables. How do you split the data? {#splitting-shared-data}

**Level:** Architect

**Model answer:**
Do it in stages, and make each one reversible:
1. **Map the access:** query logs and code search to list every read and write of those tables, by module.
2. **Establish ownership in the monolith first:** route all writes through the owning module's API (in-process). Other modules stop writing directly. This is the hardest step and needs no new infrastructure.
3. **Replace foreign reads:** for each reader, choose between an API call (when it needs fresh data and can tolerate the coupling) and a **local read model**, a copy updated by events or change data capture (for reporting or high-volume reads). Remove cross-module joins.
4. **Move the tables:** give the extracted service its own schema or database. During the transition, copy changes from old to new with change data capture or by writing to both. Verify with **reconciliation** jobs that compare the two, then switch the reads, and finally the writes.
5. **Break foreign keys** across the boundary and replace them with ids plus validation through events. Some invariants become eventually consistent, so agree with the business what that means (for example, an order may briefly reference a just-deleted product).
6. **Decommission** the old tables once the reconciliation runs clean and nothing reads them (prove it with database audit logs).

Expect step 2 to take longest. The network split is the easy part once ownership is real.

**What the interviewer is looking for:**
Ownership before distribution, a choice of read strategies, CDC with reconciliation, explicit handling of lost transactional invariants, and evidence-based decommissioning.

**Follow-ups:**
- A report joins across six of these tables. Where does it live afterwards?
- How do you keep IDs consistent during dual-running?

**Red flags:**
- Copying the tables to a new database on day one and pointing the service at them.

### What platform capabilities must exist before an organisation scales to dozens of microservices? {#platform-prerequisites}

**Level:** Architect

**Model answer:**
Without these, every team re-solves them badly and productivity drops:
- **A paved-road service template:** a ready-made repository with build, tests, linting, container image, health checks and standard libraries for logging and tracing.
- **CI/CD per service:** independent pipelines, **progressive delivery** (releasing to a small share of traffic first, through canary or **blue-green** deployments, where a new copy runs beside the old and traffic switches over), and automated rollback.
- **Observability by default:** structured logs, **RED metrics** (request rate, errors, duration), distributed tracing that passes a trace id between services, and dashboards and alerts generated from the template.
- **Infrastructure as code**, and self-service creation of databases, queues and secrets within guardrails.
- **A service catalogue** recording ownership, dependencies, docs, quality scorecards and on-call contacts (Backstage or similar).
- **Communication standards:** API guidelines, an event schema registry, contract testing, and resilience defaults (timeouts, retries).
- **A security baseline:** **workload identity** (services get identities and credentials automatically, with no stored passwords), secret management, container image scanning, and **policy as code** (rules checked automatically).
- **Operational practice:** on-call per team, an incident process, and **SLOs** (service level objectives, measured reliability targets) per service.

Sequencing matters: extract the first two or three services *while* building these, but don't go wider until the template and pipeline make a new service cheap (hours, not weeks). Measure it: time to first deploy for a new service, and the DORA metrics per team.

**What the interviewer is looking for:**
A concrete capability list, a platform-as-product mindset, sequencing with the migration, and measurable readiness.

**Follow-ups:**
- Who builds this if there's no platform team yet?
- How do you stop the template from becoming outdated after a year?

**Red flags:**
- Splitting into microservices first and planning to "add observability later".

## Cheat Sheet

### Styles

- **Modular monolith** — one deployable with enforced module boundaries; the default starting point.
- **Microservices** — independently deployable services owning their data; an org-scaling pattern.
- **Distributed monolith** — services that must deploy together or share a DB; the worst of both worlds.
- **Hexagonal** — domain defines ports; adapters implement them; dependencies point inward.
- **Cell-based architecture** — isolated copies of the full stack, each serving a subset of tenants, to limit blast radius.

### Integration and consistency

- **Saga** — a sequence of local transactions with compensating actions on failure.
- **Choreography** — services react to each other's events; implicit flow.
- **Orchestration** — a coordinator drives the steps; explicit flow, central dependency.
- **Outbox pattern** — write the change and the event in one local transaction, then relay; fixes dual writes.
- **CQRS** — separate write and read models; doesn't require event sourcing.
- **Event sourcing** — store events as the source of truth; derive state by replay.

### Migration and organisation

- **Strangler fig** — route capabilities one by one from legacy to new behind a façade.
- **Conway's law** — systems mirror the communication structure of the organisations that build them.
- **Inverse Conway manoeuvre** — shape teams around the architecture you want, so the system follows.
- **BFF** — Backend for Frontend: an API tailored to one client type.

### Revisit
- **BFF** — an API per client experience, owned by the frontend team; composition only, no domain rules.
- **Gateway vs mesh** — north–south edge concerns vs east–west service-to-service concerns; no business logic in either.
- **Event evolution** — additive changes, tolerant readers, a registry with compatibility checks, a new version for breaking changes.
- **Inbox pattern** — record processed event ids in the consumer's transaction to make at-least-once delivery idempotent.
- **SKIP LOCKED relay** — multiple outbox pollers claim different rows without blocking each other.
- **Parallel run** — send traffic to legacy and new, compare results, serve legacy until they agree.
- **Ownership before distribution** — route all writes through the owning module in-process before moving its tables.

## Further Reading

- [Azure Architecture Center: architecture styles](https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/) — styles, constraints and when to use each.
- [Azure Architecture Center: cloud design patterns](https://learn.microsoft.com/en-us/azure/architecture/patterns/) — strangler fig, saga, CQRS, event sourcing and more.
- [Martin Fowler: Microservices](https://martinfowler.com/articles/microservices.html) — the original characteristics article.
- [Martin Fowler: What do you mean by "Event-Driven"?](https://martinfowler.com/articles/201701-event-driven.html) — the distinction between notification, state transfer and event sourcing.
- [Alistair Cockburn: Hexagonal Architecture](https://alistair.cockburn.us/hexagonal-architecture/) — the pattern from its author.
- [microservices.io patterns](https://microservices.io/patterns/) — Chris Richardson's pattern language for microservices, including the transactional outbox.
- [Spring Modulith documentation](https://spring.io/projects/spring-modulith) — verifiable module boundaries and internal events in a modular monolith.
- [Temporal documentation](https://docs.temporal.io/) — durable workflow orchestration for sagas.
- [Debezium: outbox event router](https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html) — CDC-based relay for the outbox pattern.
- [AWS Well-Architected: Reducing the scope of impact with cell-based architecture](https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html) — AWS guidance on cell design, routing and sizing.
- [Melvin Conway: How Do Committees Invent?](http://www.melconway.com/Home/Committees_Paper.html) — the 1968 paper behind Conway's law.
