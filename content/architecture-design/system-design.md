---
id: system-design
title: "System Design"
group: architecture-design
tags: [scalability, distributed-systems]
level: Architect
estimatedMinutes: 120
related: [architecture-patterns, caching, databases-sql-nosql, messaging-event-streaming]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **System design** means deciding which pieces a software system needs (servers, databases, caches, queues) and how they connect, so that it meets its goals for speed, uptime, data safety and cost. Every choice trades something away, so the skill is choosing *which* trade-off fits. Start from what the system must do and how well it must do it, not from boxes and arrows.
- Most systems grow through the same few moves. First, run several identical copies of the application behind a **load balancer** (a component that spreads incoming requests across them). Then add a **cache** (a fast copy of frequently read data), **read replicas** (extra copies of the database that serve reads), **sharding** (splitting the data across several databases) and **queues** (holding slow work to process later). Learn when each one stops being enough.
- Once a system runs on many machines, some part of it is always slow or broken. **Timeouts**, careful **retries**, **idempotency** (repeating an operation has no extra effect) and **graceful degradation** (switching off a feature instead of failing completely) are part of the design, not afterthoughts.
- **Consistency** is how up to date the data a user reads is. It is a spectrum: "always the latest value" is expensive, "the latest value eventually" is cheap. For each piece of data, pick the cheapest level the business can accept, and keep the expensive parts small.
- In a Staff or Architect interview, the interviewer is judging **how you reason**: clarifying what to build, estimating the load, naming the part that will break first, and explaining what you would deliberately *not* build yet.

## Core Concepts

### Why system design exists: a story of growth

Imagine you launch a small online shop. At first, one server runs both your application code and your database, and it copes easily. Then the shop becomes popular:

1. **The server's CPU maxes out at lunchtime.** You need more application servers, which means a way to share requests between them (load balancing) and code that doesn't care which server handles a request (stateless services).
2. **The database becomes the bottleneck.** Most traffic is people *browsing* products, which means reading data. You keep popular data in a cache and add read-only copies of the database (replicas).
3. **Checkout gets slow because it also sends emails and updates the warehouse.** You hand that slow work to a queue, so the customer gets a reply immediately and the rest happens in the background.
4. **One database can no longer hold all the orders or keep up with all the writes.** You split the data across several databases (sharding).
5. **A data centre outage takes the shop down for an hour.** You run copies in several locations and design for failure.

Each section below is one of these steps. The questions to ask every time are the same: *what is breaking, why, and what is the cheapest change that fixes it?*

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Client | Whatever sends a request: a browser, a mobile app or another service. |
| Server, instance, node | One running copy of a program, or one machine in a cluster. The words are often used interchangeably. |
| Request / response | A client asks for something (for example, "show product 42") and the server answers. |
| Latency | How long one request takes from the user's point of view, usually in milliseconds (ms). |
| Throughput, QPS, req/s | How many requests the system handles per second. **QPS** means queries per second. |
| p50, p95, p99 | **Percentiles** of latency. A p99 of 200 ms means 99 out of 100 requests finish within 200 ms, and the slowest 1% take longer. The p50 is the median, or typical, request. |
| Availability, "nines" | The share of time the system works. 99.9% ("three nines") allows about 43 minutes of downtime a month, and 99.99% about 4 minutes. |
| DAU | Daily active users: how many different people use the product on a given day. |
| Region, availability zone (AZ) | A **region** is a cloud provider's geographic location (for example, London). An **AZ** is one of several separate data centres inside a region, with its own power and network. "Multi-AZ" means running in at least two of them. |
| Stateless / stateful | A **stateless** server keeps nothing between requests, so any copy can handle any request. A **stateful** one remembers something (a logged-in session, an open connection), so the same client has to keep reaching it. |
| Primary / replica | The **primary** database accepts writes. A **replica** is a copy that follows it, usually only for reads. |
| Shard, partition | A slice of the data stored on its own node, chosen by a key such as the customer id. ("Partition" has a second meaning in the CAP section: a network failure. The text says which one it means.) |
| Cache | A small, fast store (usually in memory) that holds copies of frequently read data, so you avoid asking the slower database every time. |
| Queue, log, broker | Software that holds messages from a **producer** until a **consumer** processes them. A **broker** runs the queues, for example RabbitMQ, or Kafka, which stores messages as a log. |
| Idempotent | Safe to repeat. Doing it twice has the same effect as doing it once ("set status to SHIPPED" is idempotent, "add £10" is not). |
| Bottleneck | The one component that limits the whole system's capacity, so improving anything else doesn't help. |

### Requirements first: functional vs non-functional

Before drawing anything, agree on two kinds of requirement. **Functional requirements** say *what* the system does, for example "users can shorten a URL". **Non-functional requirements (NFRs)** say *how well* it must do it: how fast, how reliable, how cheap. NFRs are what shape the architecture. Two systems with identical features but different NFRs can look completely different.

| NFR | Typical target | What it forces |
|---|---|---|
| Latency | p99 under 200 ms for reads (99% of reads answer within 200 ms) | Caching, keeping data close to where it's used, fewer network calls per request |
| Availability | 99.9% (≈ 43 min/month downtime) vs 99.99% (≈ 4.3 min/month) | Redundancy (spare copies of every component), running in several AZs, and **automatic failover** (switching to a healthy copy without a human). 99.99% usually means the main request path can't depend on a single region. |
| Durability | "Never lose a paid order" | **Synchronous replication** (a write counts as done only once a second copy has it), the database's **write-ahead log** (it records each change on disk before applying it, so a crash can be recovered), and backups you have actually tested by restoring them |
| Throughput | 50,000 writes per second at peak | Sharding, **batching** (grouping many small writes into one), taking writes in asynchronously |
| Consistency | "A balance must never go negative" | A **strongly consistent** store (every read sees the latest write), or a **single writer per key**: only one process may change a given account, so two updates can't race |
| Cost | A budget per request or per user | **Tiered storage** (old data on cheaper, slower storage), correctly sized replicas, fewer components running all the time |

A design without stated NFRs can't be wrong, which is why it can't be right either.

### Back-of-envelope estimation

**Why:** before choosing technology, you need a rough idea of scale. Is it 10 requests per second or 100,000? 1 GB of data or 1 PB? The answer tells you which component will break first. "Back-of-envelope" means quick, rounded arithmetic, not precise figures. Being within a factor of 2–3 is good enough.

Useful anchors (orders of magnitude, not benchmarks):

- 1 day ≈ 86,400 seconds ≈ **10⁵ s**. So 1 million requests a day ≈ 12 requests per second on average. Traffic isn't flat, so plan for a **peak** of 2–10× the average.
- Time units: 1 ms (millisecond) = 1,000 µs (microseconds) = 1,000,000 ns (nanoseconds). Reading from main memory ≈ 100 ns; a random read from an SSD ≈ 100 µs; a network round trip inside one data centre ≈ 0.5 ms; a round trip between continents ≈ 100–150 ms. The lesson is that network hops and disk reads cost far more than memory, and distance costs most of all.
- A single well-tuned relational database primary (PostgreSQL, MySQL) handles roughly thousands to low tens of thousands of simple writes per second. The real figure depends heavily on hardware, row size, indexes and durability settings, so benchmark rather than quote.
- An in-memory cache node such as Redis serves on the order of 100,000 simple operations per second.

A worked example: how much storage does a URL shortener need over 5 years, and how many reads per second will it see?

```ts
// Storage for a URL shortener over 5 years
const writesPerDay = 1_000_000;            // 1M new short links a day
const bytesPerRecord = 500;                // short code, long URL, metadata, index overhead
const fiveYears = writesPerDay * 365 * 5;  // ≈ 1.8 billion records
const totalBytes = fiveYears * bytesPerRecord; // ≈ 0.9 TB, so a single store can hold it, but plan to partition
const readQps = (writesPerDay * 100) / 86_400; // each link is clicked ~100 times per creation (a 100:1 read/write ratio), ≈ 1,160 reads/s average
```

The conclusion matters more than the arithmetic: about 1 TB of data and about 1,000 reads per second is modest. One database plus a cache would cope, so there's no need to start with a complex distributed design.

### Scaling compute: stateless services

**The problem:** one application server can't handle all the traffic, so you run several identical copies (instances). A **load balancer** sits in front of them and sends each incoming request to one of them.

This only works if it doesn't matter *which* instance gets a request. Imagine instance A keeps a user's shopping basket in its memory and the next request goes to instance B: the basket has vanished. So keep request-handling services **stateless**. Anything that must survive between requests is stored outside the instance:

- in a **token** the client sends with every request (for example, a signed JWT holding the user's id), or
- in a **shared store** that every instance can reach (a database or Redis).

Then any instance can serve any request, and you scale by adding instances. That is **horizontal scaling**.

Some state can't move out of memory. A **WebSocket** is a connection that stays open so the server can push messages, for example in a chat app, and a multiplayer game room has to live on one machine. These need **sticky routing**, meaning the load balancer always sends a given user to the same instance, or a **consistent-hash ring** (explained below) that maps each user to an instance. Scaling stateful services is a harder problem of its own.

### Scaling data: replication and partitioning

**The problem:** you can add application servers easily, but they all talk to one database, which is now the bottleneck. There are two ways to spread a database's work, and they solve different problems.

**Replication** keeps *the same data* on several nodes. One node, the **primary**, accepts writes and streams every change to the others, the **replicas** (also called read replicas).

- *Use case:* a news site where 95% of traffic is reading articles. Send reads to replicas and keep the primary for writes. If the primary dies, a replica can be promoted to replace it, which also improves availability.
- *Catch:* replication is usually **asynchronous**: the primary confirms a write before the replicas have it. The delay is called **replica lag** (normally milliseconds, sometimes seconds). During that window, a user who just updated their profile and then reads from a replica may see the old version. They can't "read their own write".

**Partitioning**, or **sharding**, splits the data into slices (**shards**) and stores *different data* on each node, for example customers A–M on one database and N–Z on another.

- *Use case:* the data is too big for one machine, or there are too many *writes* for one primary. Replicas don't help with writes, because every replica must still apply every write.
- The **shard key** (the field used to decide where a row lives) decides everything. Three common ways to map a key to a shard:
  - **Hash:** run the key through a hash function, which turns it into a well-spread number, and pick a shard from that number. Load spreads evenly. But a **range query** such as "all orders from last week" now has to ask every shard and merge the results, which is called **scatter-gather**.
  - **Range:** each shard holds a continuous range of keys (A–F, G–M…). Range scans stay cheap, but you get **hot spots**: if the key is a timestamp, every new write goes to the shard holding "now" while the others sit idle.
  - **Consistent hashing** with virtual nodes: a hashing scheme that moves very little data when you add or remove a node (see the worked example below).
- The hidden costs are queries, transactions and **secondary indexes** (indexes on fields other than the shard key) that span several shards, because they become slow and complicated. Choose the key so that the **most frequent query only touches one shard**. In a multi-customer business app, that is usually the customer (tenant) id.

### Worked example: consistent hashing, measured

**The problem:** you have 3 cache or database nodes and pick a node for each key with `hash(key) % N`, the remainder after dividing the key's hash by the number of nodes. That's simple and even. But suppose a key hashes to 10: with 3 nodes, 10 % 3 = 1, so it lives on node 1. Add a fourth node and 10 % 4 = 2, so it now belongs on node 2. Changing N changes the answer for *most* keys at once. A cache suddenly misses on nearly everything, and a database has to move most of its data.

**Consistent hashing** fixes this. Picture the range of possible hash values as a circle (a **ring**). Each node is placed at several points on the ring by hashing its name; these points are called **virtual nodes**. A key goes to the first node point found by moving clockwise from the key's own hash. When a new node joins, it only takes over the keys that fall just before its own points, and every other key stays where it was.

```ts
import { createHash } from 'node:crypto';

// Fast and evenly spread; not used for security.
const hash = (s: string) => createHash('md5').update(s).digest().readUInt32BE(0);

class HashRing {
  private ring: { point: number; node: string }[] = [];
  constructor(nodes: string[], private vnodes = 100) {
    nodes.forEach((n) => this.add(n));
  }

  add(node: string) {
    for (let i = 0; i < this.vnodes; i++) this.ring.push({ point: hash(`${node}#${i}`), node });
    this.ring.sort((a, b) => a.point - b.point);
  }

  nodeFor(key: string): string {
    const h = hash(key);
    let lo = 0, hi = this.ring.length;          // binary search for the first point ≥ h
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.ring[mid].point < h) lo = mid + 1; else hi = mid;
    }
    return this.ring[lo % this.ring.length].node; // past the last point, wrap to the first
  }
}
```

Running it with 1,000,000 keys, growing from 3 nodes to 4:

| Scheme | Keys that moved | Where they went | Busiest node vs the average |
|---|---|---|---|
| `hash % N` | 75% | Everywhere | — |
| Ring, 1 point per node | 3.7% | All to the new node | 2.9× |
| Ring, 10 points per node | 22.6% | All to the new node | 1.36× |
| Ring, 100 points per node | 22.0% | All to the new node | 1.15× |
| Ring, 200 points per node | 21.9% | All to the new node | 1.10× |

Two lessons. First, a ring moves only about 1/N of the keys, and only onto the new node. A cache therefore keeps most of its **hit rate** (the share of reads it can answer without going to the database), and a database moves a quarter of its data instead of three quarters. Second, virtual nodes are what make the ring *balanced*. With one point per node, the new node received almost nothing and one old node held nearly three times its fair share.

Many systems go a step further and create a fixed number of **logical shards** (say 1,024) up front, then map them onto however many physical nodes they have. Rebalancing means moving whole logical shards from one node to another, which is easier to reason about, throttle and track than a ring.

### Caching

**The problem:** the same data is read over and over (the home page, a popular product, a user's profile), and every read costs a database query. A **cache** keeps a copy in memory, where a read takes well under a millisecond. A **cache hit** means the data was in the cache; a **cache miss** means it wasn't and you had to go to the database.

The default pattern is **cache-aside** (also called lazy loading):

1. The application asks the cache for the key.
2. On a hit, it returns the cached value.
3. On a miss, it reads from the database, stores the result in the cache, and returns it.

Every cache needs three decisions:

- **TTL (time to live):** how long an entry stays before it expires. This sets how stale the data may get.
- **Invalidation trigger:** what deletes or updates the entry when the real data changes, for example "delete the product's cache entry when its price is edited".
- **Stampede protection:** when a popular entry expires, thousands of requests miss at the same moment and all hit the database together. That is a **cache stampede**. Prevent it with **request coalescing** (only one request fetches from the database and the others wait for its result) or **early refresh** (renew the entry shortly before it expires).

See the Caching topic for depth.

### Asynchronous processing

**The problem:** when a customer places an order, you must save the order, but you also want to send a confirmation email, update the warehouse and notify analytics. If the user waits for all of that, checkout is slow, and an email provider outage breaks checkout entirely.

The fix is to do the essential part now and the rest **asynchronously**, meaning later and in the background. The request handler (the **producer**) puts a message such as "order 123 was placed" onto a **durable queue or log**, which is stored on disk so it survives crashes. Separate **workers** (the **consumers**) read the messages and do the slow work.

Use it when the work doesn't need to finish inside the user's request, when load arrives in bursts (the queue absorbs them), or when consumers should be able to fail without affecting the producer.

You gain buffering and isolation. You pay with:

- **eventual consistency:** for a short time, the order exists but the email hasn't been sent;
- **duplicate delivery:** brokers usually guarantee **at-least-once** delivery, so a message can arrive twice and consumers must be **idempotent**;
- **ordering:** messages may be processed out of order;
- **harder debugging:** a single user action is now spread across several processes and logs.

### Consistency models and CAP/PACELC

**The problem:** once data is copied to several nodes (replicas, regions), the copies can disagree for a while. You have to decide what users are allowed to see while they disagree.

- **CAP theorem:** "partition" here means a **network partition**, a network failure that cuts nodes off from each other while they keep running. During one, a replicated system must choose between:
  - **C**onsistency: every read returns the latest write. Nodes that can't confirm they're up to date refuse requests.
  - **A**vailability: every node keeps answering, possibly with stale data.

  CAP says nothing about normal operation, when there is no partition.
- **PACELC** extends it: if there's a **P**artition, choose **A** or **C**; **E**lse (normal operation), choose between low **L**atency and **C**onsistency. Waiting for other nodes to confirm every write keeps copies consistent but makes each request slower. This is the trade-off you face every day.
- **Consistency models**, from strongest (simplest to program against, most expensive) to weakest:
  - **Linearizable:** the system behaves as if there were one copy of the data. Once a write succeeds, everyone sees it.
  - **Sequential:** everyone sees operations in the same order, though that order may lag real time.
  - **Causal:** if one event caused another (a reply to a message), everyone sees them in that order. Unrelated events may appear in any order.
  - **Read-your-writes / monotonic reads:** you always see your *own* latest changes, and you never see data go back in time. Other users may still lag.
  - **Eventual:** if writes stop, all copies converge eventually, with no promise of how soon.

### Reliability patterns

**The problem:** a request often depends on several other services and databases. Any of them can be slow or down at any moment. Without protection, one slow dependency makes every caller wait, their threads and connections pile up, and the failure spreads through the system. That is a **cascading failure**.

The basic tool is a **retry**, but retries need care. Retry only operations that are idempotent. Wait longer after each failure (**exponential backoff**: 100 ms, 200 ms, 400 ms…). Add **jitter**, a random part of the wait, so that thousands of clients don't all retry at the same instant.

```ts
// Retry with capped exponential backoff and full jitter, but only for idempotent operations.
async function withRetry<T>(op: () => Promise<T>, attempts = 4, baseMs = 100, capMs = 2_000): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await op();
    } catch (err) {
      if (i >= attempts - 1 || !isRetryable(err)) throw err;  // give up, or don't retry e.g. a 400 Bad Request
      const backoff = Math.min(capMs, baseMs * 2 ** i);        // 100, 200, 400… capped at 2 s
      await new Promise((r) => setTimeout(r, Math.random() * backoff)); // full jitter: wait a random time up to the backoff
    }
  }
}
declare function isRetryable(err: unknown): boolean; // true for timeouts and 503s, false for validation errors
```

The full toolkit:

- **Timeout:** a maximum wait on every network call, so a hung dependency can't hold your resources forever.
- **Retry budget:** a cap on retries, for example no more than 10% extra requests, so retries can't multiply the load on a struggling service.
- **Circuit breaker:** after repeated failures, stop calling the dependency for a while and fail immediately, then let a few test calls through to see whether it has recovered. It's named after the electrical switch that cuts power to prevent a fire.
- **Bulkhead:** a separate pool of threads or connections for each dependency, so one slow dependency can only exhaust its own pool. It's named after the watertight compartments in a ship's hull.
- **Load shedding:** when overloaded, reject some requests straight away (for example with HTTP 503) rather than accepting everything and serving everyone slowly.
- **Fallback:** a simpler answer when a dependency fails, such as cached data, a default or hiding the feature.

Together these turn a dependency failure into a **degraded feature** ("recommendations are unavailable") rather than an outage.

## How It Works

The first diagram puts the pieces from Core Concepts together. It shows a typical **read-heavy** web system (one that serves far more reads than writes, like most consumer apps) and the path a request takes through it:

- **CDN (content delivery network):** a network of servers around the world that keep copies of static files (images, scripts) and cacheable responses close to users. Many requests are answered here and never reach your servers.
- **Load balancer (L7):** spreads requests across the API instances. "L7" means it understands HTTP (layer 7 of the network model), so it can route by URL path.
- **API instances:** stateless copies of your application.
- **Cache cluster:** in-memory copies of hot data.
- **Primary DB and read replica:** writes go to the primary, which copies them asynchronously to the replica that serves reads.
- **Queue / log and workers:** slow work is handed off and processed in the background.
- **Object storage:** cheap storage for large files such as images and exports (Amazon S3, Azure Blob Storage, Google Cloud Storage).

```mermaid
flowchart LR
  U["Users"] --> CDN["CDN (static + cacheable GETs)"]
  CDN --> LB["Load balancer (L7)"]
  LB --> API1["API instance"]
  LB --> API2["API instance"]
  API1 --> C[("Cache cluster")]
  API2 --> C
  API1 --> DBP[("Primary DB")]
  API2 --> DBR[("Read replica")]
  DBP -. "async replication" .-> DBR
  API1 --> Q[["Queue / log"]]
  Q --> W["Workers"]
  W --> DBP
  W --> S3[("Object storage")]
```

The second diagram shows a write that triggers background work: placing an order that must also announce "an order was placed" to other services.

**The problem it solves** is called a **dual write**. The obvious code saves the order to the database and then publishes a message to the broker, in two separate steps. If the process crashes between them, the order exists but nobody hears about it. If the publish succeeds but the database save fails, everyone hears about an order that doesn't exist.

The fix is the **transactional outbox**. The order and the message are saved together, in one database **transaction** (a group of changes that either all happen or none do). The message goes into an "outbox" table. A separate process, the **outbox relay**, then reads unsent rows and publishes them to the broker. Instead of polling the table, the relay can use **change data capture (CDC)**, which reads the database's own change log.

Two other terms appear in the diagram:

- **Idempotency-Key:** a unique id the client generates and sends with the request. If the client times out and retries, the server sees the same key and doesn't create a second order.
- **202 Accepted:** an HTTP status meaning "received, and it will be processed", as opposed to 200 OK, "done".

```mermaid
sequenceDiagram
  participant C as Client
  participant A as API
  participant D as Database
  participant R as Outbox relay
  participant Q as Message broker
  participant W as Worker
  %% step: The client sends the order with a unique Idempotency-Key. If the request times out and the client retries, the API recognises the key and won't create a second order.
  %% step: In one database transaction, the API saves the order and an outbox row describing the event. Either both are saved or neither is, so the two can never disagree.
  %% step: The API replies 202 Accepted straight away. The slow follow-up work happens off the user's request.
  %% step: Separately, the outbox relay checks for rows it hasn't published yet (or reads the database's change log, which is change data capture).
  %% step: It publishes an OrderPlaced event to the broker. If it crashes before marking the row as sent, it will publish the same event again later. This is at-least-once delivery.
  %% step: The broker delivers the event to a worker, possibly more than once.
  %% step: So the worker records the ids of events it has handled and skips repeats. At-least-once delivery plus idempotent processing gives an effect that happens exactly once.
  C->>A: POST /orders with Idempotency-Key
  A->>D: BEGIN, insert order and outbox row, COMMIT
  A-->>C: 202 Accepted (order id)
  R->>D: poll unsent outbox rows
  R->>Q: publish OrderPlaced
  Q->>W: deliver (at least once)
  W->>W: dedupe on event id, then process
```

### A repeatable interview structure

System design interviews are open-ended ("design Instagram"), usually 45–60 minutes long. This structure stops you from drawing boxes too early or running out of time before reaching the interesting parts:

1. **Clarify scope:** who the users are, the core use cases, and what is explicitly out of scope.
2. **NFRs and estimates:** requests per second, data size, the read/write ratio, and the latency and availability targets.
3. **API and data model:** the main endpoints and entities, and the **access patterns** (which queries run most often, since these drive the database and shard-key choices).
4. **High-level design:** the simplest architecture that meets the NFRs.
5. **Deep dives:** the bottleneck, the hardest consistency problem, and what happens when each component fails.
6. **Trade-offs and evolution:** what you'd change at 10× the scale, and what you deliberately left out.

## When to Use / Trade-offs

Each technique from Core Concepts solves one problem and creates others. Two terms appear here for the first time. **Vertical scaling** means moving to a bigger machine (more CPU and memory) instead of adding more machines. **Multi-region active-active** means running the full system in two or more regions at once, each serving live traffic, rather than keeping one region on standby.

| Technique | Use when | Avoid when | Cost |
|---|---|---|---|
| Vertical scaling | Early on; the state is hard to partition; you need simplicity | You're near the largest instance size or need fault tolerance | Rises steeply with size; single point of failure |
| Horizontal scaling (stateless) | Request-driven services | The service holds unshareable in-memory state | Load balancer, deployment tooling to roll out many instances, monitoring across them |
| Read replicas | Read-heavy work that tolerates a short lag | Users must see their own writes everywhere | Replica lag, more complex failover |
| Sharding | Writes or storage exceed one node | Queries and transactions that span many customers or entities dominate | Moving data when you reshard, cross-shard queries, more to operate |
| Cache | Hot, read-mostly data that can be a little stale | Data changes constantly or must be exact | Invalidation bugs, stampedes, memory cost |
| Queue / log | Spiky load, slow work, one event that many consumers need | The caller needs the result immediately | Eventual consistency, duplicates, more to operate |
| Multi-region active-active | Availability above ~99.99%, or users worldwide who need low latency | You need cheap strong consistency across regions | Resolving conflicting writes, 2× or more infrastructure, **data-residency** rules (laws on which country data may be stored in) |
| CDN / edge | Static assets, cacheable APIs, global users | Highly personalised responses that can't be cached | Designing **cache keys** (what makes two requests "the same"), and a **purge** strategy for removing outdated copies |

## Common Pitfalls & Anti-patterns

- **Designing before clarifying** — reaching for heavyweight tools such as Kafka (an event-streaming platform) and Kubernetes (a container orchestrator) before agreeing on the load and the NFRs. Spot it when nobody can say which requirement a component satisfies.
- **The distributed monolith** — the system has been split into services, but they must still be deployed together and they call each other synchronously in long chains. You get the costs of distribution without the independence. Availability multiplies down the chain: if each of five services is up 99.9% of the time and a request needs all five, the request succeeds only 0.999⁵ ≈ 99.5% of the time.
- **Retry storms** — each layer retries on its own. If three layers each make up to 3 attempts without jitter or a budget, one slow dependency at the bottom receives up to 3 × 3 × 3 = 27× the load, and it never gets the breathing room to recover.
- **No timeouts** — a hung dependency holds threads and connections until the caller runs out and falls over too. Every network call needs a deadline, and it must be shorter than the caller's own deadline.
- **Hot partitions** — one shard gets far more traffic than the rest: a celebrity user, a timestamp-ordered key where every new write goes to the newest shard, or a "global counter" row everyone updates. Spot it with per-partition metrics. Averages across all partitions hide it.
- **Cache as source of truth** — data that exists only in Redis, with persistence switched off, is lost when it's **evicted** (pushed out to make room) or when the node fails over.
- **Ignoring the tail** — designing for average latency. If one page calls 100 back-end services in parallel (**fan-out**), it is as slow as the slowest of them. Each service's rare slow request (its p99) then happens on almost every page load.
- **Dual writes** — saving to the database and then publishing to a broker in two separate steps. A crash between them loses events or invents them. Use a transactional outbox or change data capture (see How It Works).
- **Premature sharding** — splitting the data before you've used up the cheaper options: indexes, caching, replicas and a bigger machine. You pay the operational cost of shards for years.

## Real-world Scenario

**Context.** The company sells a **B2B SaaS** ticketing platform: software that other businesses use over the internet, by subscription. Each customer company is a **tenant**, and about 2,000 tenants share one PostgreSQL primary, two read replicas and a stateless Node.js API. A few big tenants grew until they made up 40% of the traffic. During their Monday-morning peaks, p99 latency climbed from 150 ms to 4 s and the primary's CPU reached 95%.

**Constraints.** No downtime windows (customers in many time zones), a team of eight engineers, a contractual requirement that any tenant's data could be moved to an EU-only region within a year, and a strict "no lost tickets" rule.

**Decision.**
1. **First, cheap wins.** The team fixed three **N+1 query** paths, where code ran one query to fetch a list and then one more query per item. They also added two **composite indexes** (indexes over several columns that match a common filter) and cached dashboard totals for 30 seconds. Primary CPU fell to 60%. This bought about six months.
2. **Isolate the noisy tenants.** A **noisy neighbour** is a tenant whose heavy use slows everyone else on shared infrastructure. The team added per-tenant rate limits and gave bulk imports their own worker pool (a bulkhead), so one tenant's import could no longer slow everyone down.
3. **Shard by tenant.** Tenant id was already on every table and in every query, so it became the shard key. A small **directory service** records which **cell** each tenant lives in, where a cell is a self-contained copy of the stack (a database plus an API pool). Large tenants get dedicated cells, and small tenants are packed together. The rare queries that span tenants moved to a read-only analytics warehouse, kept up to date by change data capture.
4. **Migrate one tenant at a time.** Each move used **logical replication** (PostgreSQL streaming one tenant's row changes to the new database), then a short write freeze for that tenant (under 30 s) while the switch happened. An automated comparison of row counts and **checksums** (fingerprints of the data) confirmed nothing was lost.

**Outcome.** p99 returned to under 200 ms at triple the traffic. An incident in one cell now affects only the tenants in it. EU data residency became "place the tenant's cell in the EU region."

**What I'd do differently.** Introduce the directory service and tenant-aware database connection routing on day one, even with a single database. That would have made the later split a data move rather than a code change. And build per-tenant latency dashboards earlier: the overall averages hid the problem for weeks.

## Interview Questions

### What is the difference between vertical and horizontal scaling, and when would you pick each? {#vertical-vs-horizontal}

**Level:** Foundation

**Model answer:**
When a system runs out of capacity, there are two ways to add more.

**Vertical scaling** (scaling up) gives one machine more CPU, memory or faster disks. It needs no code changes and keeps strong consistency easy, because all the data is still in one place. But there is a hard ceiling (the largest machine the cloud provider sells), the cost rises steeply near the top, and that one machine is still a **single point of failure**: if it goes down, everything does.

**Horizontal scaling** (scaling out) adds more machines and spreads the load across them. Growth can be close to linear and the system tolerates individual machine failures. But the work has to be divisible: stateless services behind a load balancer, or data partitioned by key. It also brings distributed-systems problems: coordinating machines, keeping copies consistent, and handling **partial failure** (some machines fail while others keep working).

In practice, scale **stateless compute horizontally from the start**, because it's cheap to do. Scale **stateful stores (databases) vertically for as long as is sensible**, adding read replicas, and partition only when writes or data size force you to.

**What the interviewer is looking for:**
That the candidate treats compute and stored data separately, knows vertical scaling is a legitimate choice rather than a failure, and can say when it stops working.

**Follow-ups:**
- What makes a service hard to scale horizontally?
- How does auto-scaling decide when to add instances, and what lags behind it?

**Red flags:**
- "Always scale horizontally" with no mention of the cost or of state.
- Not recognising that a bigger single database server is still a single point of failure.

### Why do we measure latency in percentiles rather than averages, and how does latency relate to throughput? {#latency-throughput-percentiles}

**Level:** Foundation

**Model answer:**
**Latency** is how long one request takes. **Throughput** is how many requests complete per second. They are linked through queueing. **Utilisation** is the share of time a server is busy. As it approaches 100%, requests have to wait in a queue for their turn, so latency rises sharply long before throughput reaches its maximum. **Little's Law** states the relationship: requests in flight = arrival rate × average time in the system. For example, 100 requests/s that each take 0.5 s means about 50 requests in progress at any moment.

Averages hide the experience of real users, because latency distributions have a **long tail**: most requests are fast and a few are very slow. A **percentile** answers "how slow is the slowest x%?". If the p50 (median) is 50 ms but the p99 is 2 s, 1 request in 100 takes 2 seconds or more. A page that makes 20 back-end calls hits one of those slow calls on most page loads. So set targets on **p95/p99 (sometimes p99.9)** and measure them over meaningful time windows.

Never average percentiles across servers: the average of five servers' p99s is not the p99 of all their requests. Combine the underlying **histograms** (counts of requests per latency bucket) and calculate the percentile from those.

**What the interviewer is looking for:**
An understanding of **tail latency** (the slowest requests) and of how fan-out makes it worse, and that utilisation targets (for example, keeping servers under ~70% busy) exist to protect latency.

**Follow-ups:**
- How would you reduce tail latency in a fan-out service? (Hedged requests, which send a second copy of a slow request to another server and use whichever answers first; timeouts; fewer hops.)
- Why is averaging p99 across instances wrong?

**Red flags:**
- Only quoting averages.
- Believing you can run at 100% utilisation without a latency cost.

### Explain the CAP theorem and why PACELC is more useful in practice. {#cap-pacelc}

**Level:** Foundation

**Model answer:**
Both describe what happens when data is copied to several nodes that talk over a network.

**CAP** says that when a **network partition** cuts replicas off from each other (they are running, but can't communicate), a system must choose between:

- **consistency**: every read sees the latest write, so nodes that can't confirm they're up to date refuse or delay requests; and
- **availability**: every request gets an answer, even if it may be stale.

Partitions aren't optional in a distributed system (networks do fail), so the real choice is **CP or AP during a partition**.

CAP says nothing about the normal case, which is where systems spend nearly all of their time. **PACELC** adds: *Else* (no partition), choose between **latency** and **consistency**. **Synchronous replication** across zones (waiting for another copy to confirm each write) gives consistency, but every write is slower. **Asynchronous replication** is fast, but recent writes can be lost if the primary fails, and reads from replicas can be stale.

Systems are labelled with both halves. "PC/EC" means "consistent during a partition, consistent otherwise". "PA/EL" means "available during a partition, low latency otherwise". Examples: a single-leader relational database with a synchronous standby is PC/EC. Amazon DynamoDB with its default eventually consistent reads leans PA/EL. You can request strongly consistent reads per request, but they cost twice as much read capacity and add latency.

**What the interviewer is looking for:**
That the candidate doesn't treat CAP as "pick two of three", knows its definitions are narrow, and can apply the latency-versus-consistency trade-off to a concrete design decision.

**Follow-ups:**
- Which parts of an e-commerce system need CP behaviour, and which can be AP?
- What does quorum (R + W > N) give you, and what doesn't it guarantee? (With N copies, a write waits for W of them to confirm and a read asks R of them, so every read overlaps at least one up-to-date copy.)

**Red flags:**
- "We chose CA." (Without partitions there is no trade-off to make; a distributed system can't opt out of them.)
- Treating "eventual consistency" as a fixed delay rather than an unbounded guarantee.

### What does a load balancer do, and what is the difference between L4 and L7 load balancing? {#load-balancing-l4-l7}

**Level:** Foundation

**Model answer:**
A load balancer sits between clients and a group of identical servers. It spreads requests across the healthy servers, stops sending traffic to failed ones by running regular **health checks** (small test requests), and gives clients one stable address, so servers can be added or removed without clients noticing.

"L4" and "L7" refer to layers of the **OSI network model**: layer 4 is the transport layer (TCP/UDP connections), and layer 7 is the application layer (HTTP).

- **L4 load balancers** route on IP address and port only. They are very fast and work with any protocol. They can pass encrypted TLS traffic straight through to the server without decrypting it. But they can't see URLs, headers or cookies. Examples include AWS Network Load Balancer and Azure Load Balancer.
- **L7 load balancers** understand HTTP. They can route by URL path or host name (`/api` to one group, `/images` to another), **terminate TLS** (decrypt HTTPS at the load balancer), retry failed requests, rewrite headers, apply **WAF** (web application firewall) rules that block malicious requests, and keep a user on the same server via a cookie (sticky sessions). This costs more CPU and adds a little latency. Examples include AWS Application Load Balancer, Azure Application Gateway, Envoy and NGINX.

Algorithms for choosing a server include round robin (take turns), least connections, weighted (send more to bigger servers), and consistent hashing (the same key always goes to the same server, useful for caches). **Least outstanding requests** often beats round robin when some requests are much more expensive than others.

Health checks should test that the server itself is ready. If every server's health check also calls a shared dependency such as the database, one database blip marks every server unhealthy at once, and the load balancer has nowhere to send traffic.

**What the interviewer is looking for:**
Practical knowledge of where TLS encryption ends, how health checks interact with failures, and when you'd use each layer (for example, L4 for long-lived TCP connections or gRPC streams, and L7 for HTTP routing).

**Follow-ups:**
- How do you balance long-lived WebSocket or gRPC connections fairly?
- What is connection draining and why does it matter during deploys? (Letting a server finish its in-flight requests before removing it.)

**Red flags:**
- Health checks that call every downstream dependency.
- No awareness that the load balancer itself must be redundant.

### Estimate the capacity needed for a photo-sharing service with 10 million daily active users. {#back-of-envelope}

**Level:** Senior

**Model answer:**
The point of the exercise is to find which part of the system will dominate cost and design, using rough numbers. State assumptions out loud, then calculate:

- **Assumptions:** 10M daily active users (DAU); each user views 50 photos and uploads 0.2 photos per day.
- **Reads:** 500M views/day ÷ 10⁵ s ≈ **5,000 requests/s average**, about 15–25k/s at peak. **Uploads:** 2M/day ≈ **23/s**, about 100/s at peak.
- **Storage:** 2M photos × (2 MB original + ~300 KB of resized versions) ≈ **4.6 TB/day**, or ≈ 1.7 PB/year before replication. That calls for **object storage** with **lifecycle tiering** (automatically moving old photos to cheaper storage classes), not a database.
- **Egress** (data sent out to users, which clouds charge for): if 80% of views are served from the CDN at ~200 KB each, the origin servers handle ~1,000 requests/s ≈ 200 MB/s. The CDN carries the remaining ~800 MB/s.
- **Metadata** (who uploaded what, captions, likes): 2M rows/day × ~1 KB ≈ 0.7 TB/year. A relational or wide-column database with read replicas is enough for years.

Conclusions: the hard parts are **storage cost and CDN egress**, not the metadata database. So the design focuses on:

- **direct uploads to object storage** using **pre-signed URLs**: short-lived upload links that let the app upload straight to storage without the file passing through your servers;
- **asynchronous thumbnail generation** by workers;
- a CDN with long cache lifetimes on **immutable URLs** (each version of a photo gets a new URL, so cached copies never need purging).

**What the interviewer is looking for:**
Assumptions stated clearly, round numbers, a peak factor, and most importantly a *conclusion* about which component dominates and how that shapes the design.

**Follow-ups:**
- How would the numbers change if you added short videos?
- Where would you cut cost first?

**Red flags:**
- Spending ten minutes on exact arithmetic with no conclusion.
- Storing images as database blobs at this scale.

### How would you scale the database layer of a growing application? {#scaling-the-database}

**Level:** Senior

**Model answer:**
The database is usually the first real bottleneck, because it holds state and is hard to copy. Work through the options in order of increasing cost and complexity:

1. **Measure and fix queries:** add missing indexes, remove **N+1 queries** (one query per item in a loop instead of one query for all of them), use **connection pooling** (reusing a small set of open database connections), and remove **hot-row contention** (many transactions waiting to update the same row).
2. **Scale vertically** to a larger instance with faster storage.
3. **Cache** hot reads (cache-aside), and precompute expensive totals as **materialised aggregates**, stored summaries refreshed periodically.
4. **Add read replicas** and send read traffic to them. Handle replica lag where users must see their own changes, for example by reading from the primary for a few seconds after that user writes.
5. **Split by function**, so each service owns its own database (**vertical partitioning**: different tables on different databases). Move reporting and analytics to a separate **data warehouse**.
6. **Shard** by a key that matches the most common access pattern (tenant id, user id). Add a routing layer or directory that knows which shard holds which key. Plan for **resharding** (changing the number of shards) with consistent hashing or many logical shards mapped onto fewer physical ones.
7. **Change the type of data store** to suit the access pattern: **wide-column** stores (such as Cassandra) for huge write volumes, search engines for text search, and time-series databases for metrics.

At each step, name the new failure modes it introduces: replica lag, cache invalidation, cross-shard queries, more complex operations.

**What the interviewer is looking for:**
A sense of order and cost, not a list of technologies. Strong candidates explain how they'd choose a shard key and handle hot keys and resharding.

**Follow-ups:**
- How do you handle a "celebrity" key that overloads one shard?
- How do you run a cross-shard report?

**Red flags:**
- Sharding as the first step.
- Ignoring replica lag in user-facing flows.

### How do you make an operation safe to retry in a distributed system? {#idempotency-retries}

**Level:** Senior

**Model answer:**
The situation: a client sends "charge £50" and the request times out. Did the charge happen? The client can't tell. The request may have failed before reaching the server, or succeeded with the reply lost on the way back. Clients therefore retry, which means networks effectively give you **at-least-once** delivery. The fix is to make operations **idempotent**, so that repeating them has the same effect as doing them once.

- **Natural idempotency:** design the operation so repeats are harmless. Examples are an HTTP `PUT` that sends the full new state, "set status to SHIPPED" rather than "advance status", and **upserts** (insert or update) keyed by a business id.
- **Idempotency keys:** the client generates a unique key per logical operation and sends it, typically in an `Idempotency-Key` header. The server stores the key and the result *in the same database transaction as the effect itself*. If the same key arrives again, the server returns the stored result instead of acting again. Keys expire after a sensible window (for example, 24 h).
- **Deduplication in consumers:** message consumers record the ids of messages they've processed and skip repeats. Alternatively, they make the effect conditional, for example `UPDATE ... WHERE version = n`, which does nothing if the row has already moved on.
- **Exactly-once effect = at-least-once delivery + idempotent processing.** "Exactly-once *delivery*" across arbitrary systems isn't achievable. Kafka's "exactly-once semantics" only hold within Kafka's own read-process-write transactions.

Retries also need **exponential backoff with jitter** (growing, randomised waits between attempts) and a **retry budget** (for example, retries no more than 10% of requests). Retry at **one layer only**, or the retries multiply.

**What the interviewer is looking for:**
That the key and the effect are committed atomically (together, or not at all), and an understanding of why retry storms happen and how budgets prevent them.

**Follow-ups:**
- What if two requests with the same key arrive at the same time?
- How long should idempotency keys be kept?

**Red flags:**
- "We use exactly-once delivery, so duplicates can't happen."
- Retrying non-idempotent payment calls blindly.

### Design a URL shortener like bit.ly. {#design-url-shortener}

**Level:** Senior

**Model answer:**
A URL shortener turns a long web address into a short one (for example `sho.rt/aB3xK9q`). When someone opens the short link, the service **redirects** their browser to the original address. It's a classic interview question because the feature set is tiny but the read volume is huge.

**Requirements:** create a short link, redirect, an optional custom alias and expiry date, and click analytics (which may lag). 100M new links/month, 100 reads for every write, redirect p99 under 50 ms, and high availability for redirects.

**Estimates:** ~40 writes/s and ~4,000 redirects/s on average (peak ~20k/s). Over 5 years that's ~6B links × ~500 bytes ≈ 3 TB.

**Key generation**, meaning how to create the short code. **Base62** uses the 62 characters a–z, A–Z and 0–9, so 7 characters give 62⁷ ≈ 3.5 trillion possible codes. Options:

- Hash the long URL and keep the first 7 characters. You must check for **collisions** (two URLs producing the same code), and the same URL always gets the same code, which may or may not be wanted.
- A **counter** (1, 2, 3…) converted to base62. To avoid every write contacting one central counter, hand each app server a **range** of numbers at a time (for example, 1,000 numbers) from a coordinator such as ZooKeeper or a database sequence. The downside is that sequential codes are guessable. If that matters, scramble them with a **bijective shuffle**: a reversible mapping that turns 1, 2, 3 into random-looking codes without ever producing duplicates.
- Random codes with an "insert only if this code isn't taken" check. This is simple, and collisions are rare while the code space is mostly empty.

**Storage:** the main query is "look up one code", so a **key-value** or **wide-column** store keyed by code (DynamoDB, Cassandra) fits at this scale. Custom aliases use the same table with a conditional insert that fails if the alias already exists.

**Read path:** CDN or edge cache → in-memory cache → store. The cache hit rate is very high because popularity follows a **power law**: a small number of links get most of the clicks. Return HTTP **301** (moved permanently), which browsers cache so repeat clicks never reach you, or **302** (found, temporary) if every click must reach you for analytics.

**Analytics:** emit a click event to a log (Kafka or Amazon Kinesis), aggregate the events asynchronously, and never make the redirect wait for analytics.

**Failure modes:** a cache stampede when a viral link's cache entry expires (coalesce requests), abuse and phishing (rate limits, scanning target URLs), and cleaning up expired links (a TTL set in the store).

**What the interviewer is looking for:**
Clear key-generation trade-offs, an explanation of 301 vs 302, analytics kept off the **hot path** (the code every redirect runs through), and estimates used to justify the storage choice.

**Follow-ups:**
- How would you prevent enumeration of private links (someone guessing codes one after another)?
- How would you serve redirects from multiple regions?

**Red flags:**
- A single auto-increment database row as the global counter with no batching.
- Writing analytics synchronously in the redirect path.

### Design a distributed rate limiter for a public API. {#design-rate-limiter}

**Level:** Senior

**Model answer:**
A **rate limiter** caps how many requests a client may make in a period, for example 1,000 per minute per API key. It protects your back end from overload and abuse, and enforces pricing tiers. It's "distributed" because the requests for one key arrive at many **API gateway** servers (the entry points that every API call passes through), so they must share one count.

**Requirements:** limits per API key (for example, 1,000 requests/min with short bursts allowed), enforced across hundreds of gateway instances, adding under 5 ms per request, and a clear policy for what happens if the limiter itself fails.

**Algorithms:**
- **Token bucket:** each key has a bucket holding up to *b* tokens, refilled at a steady rate. Each request spends one token, and a request finding the bucket empty is rejected. It allows short bursts (up to *b*) while capping the long-run rate, and it's the common choice.
- **Sliding-window counter:** keeps counts for the current and previous fixed windows (for example, minutes) and weights the previous one by how much of it still overlaps the last 60 seconds. It is accurate enough and cheap.
- **Sliding-window log:** stores a timestamp for every request and counts those in the last minute. It's exact, but it uses memory per request.
- **Fixed window:** counts requests per calendar minute and resets at :00. It's the simplest, but a client can send a full allowance at 12:00:59 and another at 12:01:00, which is 2× the limit in two seconds.

**Shared state:** keep the counters in a central Redis, sharded by key. The check and the increment must happen together (**atomically**), or two gateways could both read "999" and both allow a request. Use a Lua script, which Redis runs as one uninterruptible step, or `INCR` plus `EXPIRE` per window. To cut latency and load, keep **local token buckets on each gateway and sync them periodically** (limits become approximate), or route each key consistently to one limiter node.

**Responses:** `429 Too Many Requests` with a `Retry-After` header and rate-limit headers showing the remaining allowance, so clients know when to try again.

**Failure policy:** if Redis is down, you can **fail open** (allow requests, using local limits only, to protect availability) or **fail closed** (reject requests, to protect a fragile back end). This is a business decision, and you should state it.

**What the interviewer is looking for:**
Algorithm trade-offs, atomicity of the check-and-increment, the latency cost of central state, and an explicit failure policy.

**Follow-ups:**
- How do you rate-limit by user and by IP across regions?
- How is rate limiting different from load shedding? (Rate limiting enforces a per-client allowance even when the system is healthy. Load shedding rejects work because the system as a whole is overloaded.)

**Red flags:**
- A read-then-write counter without atomicity.
- No plan for when the limiter's own store fails.

### Compare strong consistency, read-your-writes and eventual consistency, with examples of where each is appropriate. {#consistency-models}

**Level:** Senior

**Model answer:**
When data has several copies (replicas, caches, regions), a **consistency model** is the promise the system makes about how fresh a read is. Stronger promises are easier to program against but cost latency and availability.

- **Strong (linearizable):** every read sees the latest successful write, as if there were only one copy. It's needed for moving money, reserving stock, unique usernames and **leader election** (choosing exactly one node to be in charge). It costs latency and coordination, and availability during network partitions.
- **Read-your-writes (session consistency):** a user always sees their *own* updates, while other users may see them a little later. This is what most user-facing features actually need, such as editing a profile or posting a comment. Implement it by reading from the primary for a short time after a user writes, by passing a **version token** (the client says "I need at least version 57"), or by merging the user's change into the page on the client.
- **Monotonic reads:** a user never sees data go backwards in time. Without it, bouncing between two replicas with different lag could show a comment and then hide it again.
- **Causal:** effects are seen after their causes, so a reply is never visible before the question it answers.
- **Eventual:** replicas converge if writes stop, with no promise of how soon. This suits like counts, view counts, recommendations and search indexes.

Design approach: classify each piece of data by the business impact of it being stale. Keep the strongly consistent parts small and partitioned, and make eventual consistency visible to users where it matters ("Processing…").

**What the interviewer is looking for:**
Matching the model to **business invariants** (rules that must never be broken, like "no overselling"), and knowing practical techniques for per-user guarantees on top of replicated stores.

**Follow-ups:**
- How would you implement read-your-writes with asynchronous replicas?
- What are CRDTs (conflict-free replicated data types, data structures that copies can update independently and always merge without conflicts), and when would you use them?

**Red flags:**
- Strong consistency everywhere "to be safe", with no cost discussion.
- Thinking eventual consistency means "consistent within a second".

### Design the home timeline for a social network with 300 million users. {#design-news-feed}

**Level:** Architect

**Model answer:**
The **home timeline** is the feed you see when you open an app such as X or Instagram: recent posts from the accounts you follow. The hard part is that each feed is different for every user, and must be assembled from thousands of other users' posts within a few hundred milliseconds.

**Requirements:** a home feed of posts from followed accounts, newest or ranked first, with p99 under 300 ms to load. ~100M daily active users, ~500M posts/day, far more reads than writes.

**The core choice is between fan-out on write and fan-out on read.** "Fan-out" means one action spreading to many recipients.
- **Fan-out on write (push):** when someone posts, immediately add the post's id to a precomputed timeline for each of their followers, stored as a capped list in a cache. Reading a feed is then very fast, because it's already built. But a celebrity with 50M followers causes 50M writes, and their post takes a long time to reach everyone.
- **Fan-out on read (pull):** build the feed when the user opens the app, by fetching recent posts from everyone they follow and merging them. Writes are cheap, but reads are expensive and the slowest requests are very slow.
- **Hybrid (the usual answer):** push for normal accounts, and **pull for high-follower accounts**, merging their posts in at read time. Only precompute timelines for users who have been active recently.

**Components:**
- a post service (a durable store, partitioned by post id);
- a social-graph service (who follows whom);
- a pool of fan-out workers fed by a log;
- a timeline cache (a list of post ids per user, capped at ~800);
- **hydration**: turning the list of post ids into full posts with authors and images, fetched in batches through a cache;
- a ranking service;
- a CDN for media.

**Scale concerns:**
- **Hot keys** for celebrity posts: replicate hot entries, and cache them in each server's own memory.
- **Backfilling** a timeline when a user follows someone new.
- Deletes and privacy changes that must take effect: keep **tombstones** (markers saying "this post was deleted") and check them during hydration.
- Timeline caches in several regions, rebuilt from the durable log.

**Trade-offs to state:** freshness vs cost, ranking quality vs latency, and how stale a timeline may be for inactive users.

**What the interviewer is looking for:**
Hybrid fan-out reasoning driven by how followers are distributed, separating post ids from hydration, and handling edge cases (deletes, privacy, celebrity posts) rather than only drawing boxes.

**Follow-ups:**
- How do you guarantee a deleted or privately reshared post never shows?
- How would you add ranking without blowing the latency budget?

**Red flags:**
- Pure fan-out on write, with no answer to the celebrity problem.
- Querying the posts table at read time with a giant `IN` list of followed ids, at this scale.

### When would you run a system active-active across multiple regions, and what changes in the design? {#multi-region}

**Level:** Architect

**Model answer:**
**Active-active** means the full system runs in two or more cloud regions at once, and every region serves live traffic. The alternative is **active-passive**: one region serves traffic while another waits on standby and takes over only if the first fails.

**Why do it:** availability targets one region can't meet (99.99% and above), low latency for users around the world, or laws that require data to stay in certain countries.

**Why not:** it typically more than doubles cost and complexity. Many systems are better served by running across several AZs in one region, plus a **warm standby** region (a scaled-down copy, ready to scale up), with two tested targets. The **RTO (recovery time objective)** is how long you may be down. The **RPO (recovery point objective)** is how much recent data you may lose, measured in time.

**What changes in active-active:**
- **Data:** if users can write in any region, two regions may change the same record at once. Either avoid that by giving each user or tenant a **home region** that all their writes go to, so conflicts can't happen. Or accept writes everywhere and resolve conflicts: **last-writer-wins** (the latest timestamp wins, silently losing the other change), **CRDTs** (data types that merge automatically), or merge logic in the application. Strong consistency across the globe is possible (Google Spanner does it), but every write then waits for a round trip between regions.
- **Routing:** decide which region a user reaches using latency-based or **geo DNS** (the DNS answer depends on where the user is) or **anycast** (several regions announce the same IP address and the network delivers to the nearest). Fail over based on health. Plan for **DNS TTL lag**: clients cache the old answer for minutes after you change it.
- **Capacity:** if one region fails, the others must absorb its traffic, so each needs spare **headroom**. Plan for N+1 regions: enough capacity to lose one.
- **Dependencies:** check for a hidden single-region **control plane**, the supporting services the system needs to operate (identity, secrets, feature flags, CI/CD). Test with **game days**: planned exercises where you deliberately take a region out.
- **Data residency:** pin regulated data to its jurisdiction, even in an "active-active" design.

**What the interviewer is looking for:**
Questioning the need first, explicit RTO/RPO reasoning, a concrete approach to write conflicts, and awareness of control-plane and capacity traps.

**Follow-ups:**
- How do you test that failover actually works?
- How do you handle a user who travels between regions?

**Red flags:**
- "Just replicate the database to both regions" with no conflict strategy.
- No mention of cost or of testing failover.

### Your service collapses every time traffic spikes, even though auto-scaling is enabled. What do you do? {#overload-protection}

**Level:** Architect

**Model answer:**
**Auto-scaling** adds servers automatically when a metric such as CPU goes over a threshold. The trap is timing.

**Diagnose:** auto-scaling reacts in minutes (detect, start servers, warm up), but spikes hit in seconds. Meanwhile, the overloaded servers slow down, clients time out and **retry**, and the retries add even more load. The system can get stuck in this state even after the original spike has passed. That is a **metastable failure**: the overload keeps itself going. Check retries at each layer, **queue depths** (how much work is waiting), connection pools, and the **cold start** time of new instances (how long before a new server can take traffic).

**Fix it in layers:**
1. **Admission control and load shedding:** cap how many requests each instance works on at once and reject the excess quickly with `503`/`429`, instead of queueing indefinitely. **Adaptive concurrency limits** adjust that cap automatically based on measured latency. Shed low-priority traffic first (prefetching, analytics, batch jobs).
2. **Bounded queues and deadlines:** give queues a maximum size. Pass each request's **deadline** along to downstream calls, and drop work whose caller has already given up.
3. **Retry discipline:** retry at one layer only, with jitter and a retry budget, and put circuit breakers in front of failing dependencies.
4. **Absorb bursts:** move non-interactive work to queues, and serve cacheable responses from the CDN. Use **static stability**: if a dependency fails, keep running on the last known good data instead of failing.
5. **Capacity:** scale up in advance for known events, keep spare warm capacity, and scale on **leading signals** (in-flight requests, queue depth) that rise before CPU does. Keep cold starts fast.
6. **Verify:** load-test beyond the expected peak, and run **chaos tests** (deliberately injected failures) that recreate the retry-storm scenario.

**What the interviewer is looking for:**
Recognising retry amplification and metastable failure, preferring fast rejection to slow failure, and treating which traffic to shed first as a product decision.

**Follow-ups:**
- How do you decide which traffic to shed first?
- How do client SDKs contribute to retry storms, and how would you fix that?

**Red flags:**
- "Add more instances" as the whole answer.
- Increasing timeouts and queue sizes to "absorb" overload.

### How do you keep data consistent across microservices without distributed transactions? {#distributed-transactions}

**Level:** Architect

**Model answer:**
The situation: placing an order touches three services, each with its own database. The order service creates the order, the payment service charges the card and the inventory service reserves the stock. Inside one database, a **transaction** would make all three steps succeed or fail together. Across services there is no shared transaction.

**Two-phase commit (2PC)** is the classic protocol for a transaction across several databases. A coordinator asks every participant to *prepare* (lock the data and promise it can commit), then tells them all to *commit*. Across services it's a poor fit: one slow or failed service blocks all the others, locks are held while messages cross the network, and many modern databases and message brokers don't support it. The usual alternatives:

- **Saga:** split the work into a sequence of local transactions, one per service. Give each step a **compensating action** that undoes it in business terms (refund the payment, release the stock), and run the compensations if a later step fails. A saga is coordinated in one of two ways:
  - *Choreography:* each service listens for the previous service's events and reacts. There's no central coordinator, but the overall flow is hard to see once there are more than a few steps.
  - *Orchestration:* a coordinator tells each service what to do and runs the compensations. This is usually a **workflow engine** such as Temporal, AWS Step Functions or Azure Durable Functions. The flow is explicit and observable.
- **Transactional outbox:** write the state change and the event to the same database in one transaction, and have a relay or change data capture publish the event (see How It Works). This removes the dual-write problem.
- **Idempotent consumers** that deduplicate, because events are delivered at least once.
- **Semantic locks and pending states:** an order stays `PENDING` until every step finishes, so other processes know not to act on it yet.
- **Reconciliation jobs** as a safety net: periodic comparisons between **systems of record** (the authoritative store for each kind of data) that detect and repair drift.

Sagas give up **isolation**: other transactions can see the in-between states, for example stock reserved for an order that's about to be cancelled. Design for that ("reserve" rather than "deduct"), and keep rules that must be truly atomic inside one service's database.

**What the interviewer is looking for:**
The outbox for dual writes, choosing between choreography and orchestration, compensation design, and admitting that isolation is lost.

**Follow-ups:**
- What happens if a compensating action fails?
- When would you redraw service boundaries instead of building a saga?

**Red flags:**
- "Use 2PC across all the services."
- Publishing events after the commit with no outbox or retry, and assuming that is reliable.

### How do you decide how much to build for future scale versus what the system needs now? {#designing-for-evolution}

**Level:** Architect

**Model answer:**
Building for huge scale too early wastes money and slows the team down. Building too little means a painful rewrite later. A practical rule: design for **roughly 10× the current load**, and make the expensive decisions **reversible** rather than building for 100× now.

- **Identify one-way doors:** decisions that are very expensive to undo once data and customers depend on them, such as the data model, the partition key, public APIs, the tenancy model and identity. Invest thought in these now, and record each one in an **ADR (architecture decision record)**: a short document of the decision, the options considered and why.
- **Two-way doors** are easy to reverse: the choice of queue, cache, framework or instance size. Pick the simplest option and change it later if needed.
- **Leave seams**, meaning places where a later change can be made in one spot. Route all data access through one repository or tenant router, version your APIs, and pass a tenant or partition id everywhere from day one, even while there is only one database.
- **Use evidence:** **fitness functions** (automated checks that an architectural property still holds, such as "p99 under 200 ms" or "no module imports another module's internals") and **SLO** dashboards (service level objectives: measured reliability targets) show when you're approaching a limit. Revisit capacity models every quarter.
- **Consider the organisation and its costs:** a **modular monolith** (one deployable application with strict internal boundaries) run by a small team often beats microservices that need a platform team the company doesn't have.

The architect's job is to make the next migration cheap, not to avoid ever migrating.

**What the interviewer is looking for:**
Judgement: distinguishing reversible from irreversible decisions, tying scale to evidence, and weighing team capacity and cost alongside technology.

**Follow-ups:**
- Give an example of a one-way door you got wrong, and how you recovered.
- How do you get leadership to fund headroom work before it becomes an incident?

**Red flags:**
- Defaulting to the most scalable architecture regardless of team size or load.
- Never revisiting capacity assumptions.

### How do you generate unique IDs in a distributed system? {#unique-ids}

**Level:** Foundation

**Model answer:**
With one database, the database hands out the next number (1, 2, 3…). With many servers creating records at once, you need ids that never clash, ideally without every server asking one central place, since that is a bottleneck and a single point of failure. The options trade **coordination** (do servers need to talk?), **ordering** (do ids sort by creation time?), size, and **guessability**.

| Scheme | How it works | Strengths | Weaknesses |
|---|---|---|---|
| Database sequence | `BIGSERIAL` or `IDENTITY` column: the database increments a counter | Compact, ordered, simple | One writer hands them out. Leaks volume ("we're order 1,042") |
| Sequence ranges (hi/lo) | Each server reserves a block of 1,000 ids at a time | Few round trips, compact | Gaps; ordering only roughly follows time |
| UUIDv4 | 122 random bits | No coordination, unguessable | 16 bytes; random values scatter inserts across the index |
| UUIDv7 (RFC 9562, 2024) | 48-bit millisecond timestamp plus random bits | No coordination, roughly time-ordered, index-friendly | Reveals the creation time; 16 bytes |
| ULID | A similar layout, written as 26 characters (Crockford base32, an alphabet that avoids look-alike letters) | Sorts correctly as text, readable | Not a standard UUID type |
| Snowflake-style | 41-bit millisecond timestamp, 10-bit worker id, 12-bit sequence, in 64 bits | Compact, time-ordered, 4,096 ids per millisecond per worker | Needs unique worker ids, and depends on the clock not going backwards |

Why ordering matters for performance: most databases store primary keys in a **B-tree index**, a sorted structure kept in fixed-size pages. Ids that increase over time are always added at the end, into the same few pages that are already in memory. Random ids land all over the index, so the database keeps loading and splitting old pages, and inserts slow down as the table grows.

A sensible default today is **UUIDv7** for primary keys (PostgreSQL 18 has a built-in `uuidv7()`). It needs no coordination and avoids UUIDv4's index fragmentation. Use a 64-bit Snowflake-style id when size matters at very large scale. Anywhere an id appears in a URL that mustn't be guessable, use random identifiers (or a separate random public token).

**What the interviewer is looking for:**
The trade-offs between coordination, ordering and index locality, and that ids exposed to users leak information.

**Follow-ups:**
- What happens to a Snowflake generator when NTP (the protocol that keeps server clocks in sync) moves the clock backwards?
- Why do random UUIDs hurt insert performance in a B-tree index?

**Red flags:**
- A single auto-increment row shared by every service.
- Using sequential ids in URLs for private resources.

### How do you deal with hot keys in caches and partitioned stores? {#hot-keys}

**Level:** Senior

**Model answer:**
A **hot key** is one key that gets far more traffic than the node holding it can serve: a viral post, a celebrity's profile, a flash-sale product or a global counter. Adding nodes doesn't help, because that one key still lives on one node.

**Find it first.** Use per-partition and per-key metrics, not cluster averages. Examples are **top-k sampling** (tracking the k most-requested keys), Redis's `--hotkeys` option (which needs an **LFU**, least-frequently-used, eviction policy so Redis counts how often each key is used), and DynamoDB's CloudWatch Contributor Insights.

**Hot reads:**
- **Cache closer to the caller:** an **in-process cache** (inside each application server's own memory) with a short TTL in front of the shared cache, or the CDN for public content.
- **Replicate the hot entry:** store copies under `key#1` … `key#n`, which land on different nodes, and read a random one.
- **Request coalescing:** each server fetches a missing key only once, and other requests for it wait for that result, so a cache miss doesn't become a stampede.

**Hot writes:**
- **Split the key:** store a counter as 16 sub-counters (`likes:post42:0` … `:15`), increment a random one each time, and add them up when reading (or periodically).
- **Buffer and batch:** collect increments in memory or in a stream and apply them once a second.
- **Make it someone else's job:** append each event to a log and aggregate asynchronously, instead of updating one contended row.

**Choose keys to avoid it:** use a partition key with **high cardinality** (many distinct values, such as user id rather than country). Don't make an always-increasing value (a timestamp, a sequence) the leading part of a range-partitioned key, or all new writes go to the same partition.

**What the interviewer is looking for:**
Detection by key rather than by average, and separate techniques for hot reads and hot writes.

**Follow-ups:**
- How would you show an exact like count if the counter is split?
- What does DynamoDB do automatically for hot partitions, and where does that stop?

**Red flags:**
- "Add more shards" for a single hot key.
- A global counter row updated on every request.

### Design a notification service that sends email, SMS and push notifications to millions of users. {#design-notification-service}

**Level:** Senior

**Model answer:**
Most companies end up with many teams that each need to message users. A shared notification service gives them one place that handles delivery, user preferences, retries and tracking, so each team doesn't build its own.

There are two very different kinds of traffic. **Transactional** notifications are triggered by something the user did (password resets, order updates), and they must arrive within seconds. **Marketing** notifications are campaigns sent to millions, and they can take hours.

**Requirements:** product teams send notifications through one API. Respect user preferences and **quiet hours** (no messages at night in the user's time zone), never send duplicates, and track whether each message was delivered.

**Design:**
1. **API** accepts `{ notificationId, userId, template, data, priority }`. `notificationId` is an idempotency key, so a retried call never sends twice.
2. **Preference and policy check:** which channels the user has opted into, unsubscribes, quiet hours, **frequency caps** (at most n messages per day), and legal requirements (for example, consent for marketing).
3. **Rendering:** fill in a template per channel and language with the event's data.
4. **Queues per channel and priority:** a password reset never waits behind a campaign. Separate worker pools act as bulkheads.
5. **Channel workers** call the external **providers**: an email service, an SMS gateway, and Apple's APNs and Google's FCM for mobile push. They respect each provider's rate limits, retry retryable errors with backoff, and fail over to a second provider for critical traffic.
6. **Delivery tracking:** store every attempt and its status. Providers report outcomes back through **webhooks** (HTTP calls to your service: delivered, bounced, marked as spam). Stop sending to addresses that **hard-bounce** (permanently undeliverable).
7. **Campaign fan-out:** expand the audience in batches from a snapshot of the target segment, throttled to provider limits and spread over time.

**Scale:** 10M marketing messages in 2 hours is about 1,400 per second, so the providers' rate limits matter more than your own throughput. Transactional volume is lower, but latency-sensitive.

**Failure modes to cover:**
- A provider outage: fail over, and queue messages rather than dropping them.
- Duplicate sends after a worker crashes mid-send: check the idempotency key before each send, keyed by notification and channel.
- A broken template sent to everyone: render previews, and **canary** sends to a small group first.

**What the interviewer is looking for:**
Idempotency, preferences as a first-class step, isolation between transactional and bulk traffic, provider limits and delivery feedback.

**Follow-ups:**
- How would you let a user see every notification you've sent them?
- How do you avoid waking users at 3 a.m. across time zones?

**Red flags:**
- One queue for password resets and marketing campaigns.
- No idempotency, so retries send the same SMS twice.

### Design a group chat service with delivery and read receipts. {#design-chat}

**Level:** Architect

**Model answer:**
Think of WhatsApp or Slack. Messages must appear almost instantly for people who are online, wait safely for people who are offline, and show ticks for "delivered" and "read". It's a good test of **stateful connections**, ordering and idempotency.

**Requirements:** one-to-one and group conversations (up to a few thousand members), delivery in under a second to online users, catch-up for offline users, message history, read receipts, and several devices per user. Say 50M daily users each send 40 messages: about 2 billion messages a day (≈ 23k per second on average, perhaps 100k at peak).

**Connections:** to receive messages instantly, each client keeps a **WebSocket** open (a connection that stays open, so the server can push messages) to a **gateway** tier. A presence and routing service records which gateway each user's devices are connected to. Gateways are stateful, so plan for **reconnect storms**: when a gateway restarts, all its clients reconnect at once. Drain gateways slowly during deploys, and have clients reconnect after a random delay.

**Write path:**
1. The client sends a message with an id it generated itself, so if the connection drops and it resends, the server recognises the duplicate.
2. The chat service gives the message the next **sequence number for that conversation** (1, 2, 3… per chat), and appends it to durable storage partitioned by conversation id. A wide-column store such as Cassandra or ScyllaDB suits this pattern of constant appends and reads of the latest messages.
3. It acknowledges to the sender (one tick: "sent").
4. It forwards the message to the recipients' gateways through a **pub/sub** layer (publish/subscribe messaging). For small groups, push the message itself. For very large channels, push only a "new messages" notification and let clients fetch them.

**Ordering and catch-up:** order only matters within a conversation, so use its sequence number, not a global order across all chats. Each device remembers the last sequence number it saw in each conversation, and on reconnecting asks for everything after it. That one mechanism handles offline users, new devices and missed pushes. Offline users also get a mobile push notification.

**Receipts:** "delivered" and "read" are themselves small messages sent back to the sender. For groups, store a **read watermark per member** (the highest sequence number they've read), not a receipt per member per message. Per-message receipts would grow as members × messages.

**Other concerns:** **end-to-end encryption** (only the devices can read messages) changes the server's role. It stores ciphertext it can't read, and each message is encrypted separately for every recipient device. Add rate limits, abuse reporting and retention policies per conversation.

**What the interviewer is looking for:**
Stateful connection handling, idempotent sends, per-conversation sequencing, a single catch-up mechanism, and receipts stored as watermarks.

**Follow-ups:**
- How would you implement "typing…" indicators without storing them?
- How does the design change for a 100,000-member broadcast channel?

**Red flags:**
- A global ordering of all messages.
- Storing one receipt row per member per message in large groups.

### Design ticket sales for a concert where 2 million fans compete for 60,000 seats at 10:00. {#design-ticket-booking}

**Level:** Architect

**Model answer:**
**The shape of the problem:** demand is 30 times the supply, almost all of it arrives in the first minute, and two people must never get the same seat. The goal isn't to serve everyone instantly, which is impossible. It is to **fail fairly** and **never oversell**.

**1. A waiting room in front of everything.** At 10:00, everyone already on the page gets a random position in a queue. Randomising means refreshing early or running bots gives no advantage. Admit users to the booking pages at the rate the back end can sustain, perhaps 2,000 a minute. The waiting page is static and served from the CDN (the **edge**, servers close to users), so 2 million waiting users cost almost nothing. Show users their position and an honest wait estimate.

**2. Seat holds, not instant purchases.** An admitted user picks seats and gets a **hold with a timeout** (say 8 minutes) while they pay:
- Reserve the seats with a **conditional write**, an update that only succeeds if the seats are still free:
  `UPDATE seats SET held_by = $user, held_until = now() + interval '8 minutes' WHERE seat_id = ANY($seats) AND (held_by IS NULL OR held_until < now())`.
  Then check that every requested seat was updated. If not, someone else got one first.
- Partition seat inventory by section, so concurrent holds touch different rows and partitions instead of all fighting over one "event" row.
- For **general-admission** tickets (no assigned seats), keep a counter per price tier with an atomic decrement that can't go below zero. Split it across several sub-counters if needed.

**3. Payment, with the hold as the guard.** Take payment with an idempotency key tied to the hold. Confirm the booking only if the hold is still yours. If payment fails or the hold expires, a background **sweeper** job releases the seats back to the pool, and the waiting room admits more people.

**4. Fairness and abuse.** Purchase limits per account and per card, bot detection at the waiting room, verified-fan programmes or pre-registration for the biggest events, and tickets linked to the buyer's identity to reduce **scalping** (bulk-buying to resell at a markup).

**5. Load and failure.** Scale everything up in advance for the known start time, load-test at the expected peak, and protect the payment provider with its own rate limit. Degrade gracefully: if the booking service struggles, slow the waiting room's admission rate instead of letting requests fail.

**What the interviewer is looking for:**
A waiting room that turns a spike into a controlled flow, expiring holds enforced by conditional writes, inventory partitioned to avoid contention, and fairness treated as a requirement.

**Follow-ups:**
- How would you show an accurate "seats left" count without hammering the inventory store?
- What happens if the payment provider slows down halfway through the sale?

**Red flags:**
- Letting 2 million users hit the booking API at once and relying on auto-scaling.
- Checking availability, then reserving in a separate step without a conditional write.

## Cheat Sheet

### Estimation

- **Seconds in a day** — ~86,400, so use 10⁵ for estimates (1M/day ≈ 12/s).
- **Peak factor** — plan for 2–10× the average load, depending on how spiky the traffic is.
- **99.9% vs 99.99% availability** — ~43 min vs ~4.3 min of downtime per month.
- **Serial availability** — when a request needs every dependency, multiply their availabilities: five 99.9% dependencies in series ≈ 99.5%.

### Data and consistency

- **CAP in one line** — during a network partition (nodes cut off from each other), choose between refusing requests (C) or serving possibly stale data (A).
- **PACELC** — else (no partition), trade latency against consistency.
- **Read replica downside** — replication lag means a user may not see their own write, unless you route recent writers to the primary.
- **Good shard key** — high cardinality (many distinct values), even load, and the most common query hits one shard.
- **Consistent hashing** — maps keys and nodes onto a ring, so adding a node moves only ~1/N of the keys.
- **Dual-write fix** — transactional outbox (save the event in the same transaction as the data) or change data capture.

### Reliability

- **Exactly-once effect** — at-least-once delivery plus idempotent processing.
- **Retry rules** — idempotent operations only, exponential backoff with jitter, one layer, with a budget.
- **Load shedding** — reject the excess quickly and by priority, rather than queueing until everything times out.
- **Metastable failure** — overload that persists after the trigger ends, usually sustained by retries.
- **Saga** — local transactions plus compensating actions that undo earlier steps, coordinated by choreography (events) or orchestration (a coordinator).

### Patterns

- **Fan-out on write vs read** — push for normal accounts, pull for celebrities (hybrid).
- **301 vs 302 redirect** — 301 is cached by browsers, 302 lets every click reach the server.
- **Token bucket** — rate limit that allows bursts up to the bucket size at a steady refill rate.

### Revisit

- **Hash ring with virtual nodes** — adding a 4th node moves about 22% of keys, all to the new node; `hash % N` moves 75%.
- **Logical shards** — a fixed number of shards mapped onto nodes, so rebalancing moves whole shards.
- **UUIDv7** — a time-ordered UUID that needs no coordination and keeps B-tree inserts local.
- **Hot write key** — split it into sub-keys chosen at random, and sum them on read.
- **Transactional vs bulk notifications** — separate queues and workers, so a campaign never delays a password reset.
- **Chat catch-up** — a per-conversation sequence number; each device asks for everything after the last one it saw.
- **Waiting room** — randomised queue positions and admission at the back end's sustainable rate, served from the edge.

## Further Reading

- [Designing Data-Intensive Applications (Martin Kleppmann)](https://dataintensive.net/) — the canonical book on replication, partitioning, consistency and stream processing.
- [Google SRE Book](https://sre.google/sre-book/table-of-contents/) — SLOs, handling overload and cascading failures, written from production experience.
- [AWS Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html) — a structured review of reliability, performance, cost and operational trade-offs.
- [Azure Architecture Center](https://learn.microsoft.com/en-us/azure/architecture/) — reference architectures and cloud design patterns (Saga, Outbox, Throttling, Bulkhead).
- [Amazon Builders' Library](https://aws.amazon.com/builders-library/) — first-hand articles on timeouts, retries with jitter, load shedding and static stability.
- [Jepsen: Consistency Models](https://jepsen.io/consistency) — a precise map of consistency models and how they relate.
- [Dynamo: Amazon's Highly Available Key-value Store (2007)](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf) — the original paper behind consistent hashing, quorums and leaderless replication in practice.
