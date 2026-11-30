---
id: caching
title: "Caching"
group: data
tags: [performance, redis, cdn]
level: Senior
estimatedMinutes: 75
related: [databases-sql-nosql, system-design, web-performance]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- A **cache** is a fast store that keeps copies of data that's expensive to fetch or compute, so later requests can skip the slow work. It trades **freshness and complexity for speed and lower load**: a cached copy can be out of date. Decide how out of date is acceptable *for each kind of data* (a "staleness budget") before choosing a pattern, and get the product owner to agree to it.
- The sensible default is **cache-aside** (the application checks the cache first, and fills it from the database on a miss), plus a **TTL** (an expiry time) with a little randomness, plus deleting the cached copy whenever the data changes. Write-through, write-behind and refresh-ahead each solve a specific problem and bring a specific risk.
- The hard failures aren't ordinary cache misses. They are **stampedes** (thousands of requests missing at once), **hot keys** (one entry getting most of the traffic), **invalidation races** (stale data put back into the cache), **cold starts** (an empty cache) and **cache outages**. Design for them up front.
- Cache in layers: browser → CDN → in-process memory → shared cache (Redis) → database. The cheapest request is the one that never reaches you. The **hit ratio** (the share of reads the cache answers) matters more than it looks: going from 90% to 99% cuts the load on the database tenfold.
- The system must still be **correct with an empty cache**. If it breaks when the cache is empty, the cache has become your database, and you need to run it like one.

## Core Concepts

### Why cache, and what can go wrong

A product page needs the product's details, price, stock and reviews. Fetching them from the database takes 20 ms and costs database capacity. Ten thousand people view the same popular product every minute, and they all get the same answer. Fetching it once and keeping a copy in memory for a while turns ten thousand database queries into one.

That's the whole idea. The difficulty is the copy: when the real data changes, the copy is now wrong. Every caching design decides how long a copy may live, how it's removed when the data changes, and what happens when the cache is empty, overloaded or down.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Hit / miss | A **hit** means the cache had the data. A **miss** means it didn't, so the slower source (the **backing store**, usually the database) had to be asked. |
| Hit ratio | Hits ÷ all lookups. 95% means 95 of every 100 reads were served from the cache. |
| Key / value | Caches store data as **key-value pairs**: a name you look up (`product:123`) and the data stored under it. |
| TTL (time to live) | How long an entry may stay in the cache before it expires automatically. |
| Stale | Out of date: the cache still holds the old value after the real data changed. |
| Invalidation | Removing or replacing a cached entry because the underlying data changed. |
| Eviction | The cache removing entries to free memory when it's full. |
| Redis, Valkey, Memcached | Popular in-memory key-value servers used as shared caches. Valkey is an open-source fork of Redis. |
| CDN | Content delivery network: servers around the world that cache responses close to users. |
| L1 / L2 | Cache levels. **L1** here means a small cache inside each application process (fastest, but one copy per instance). **L2** means a shared cache server such as Redis. |
| Jitter | A small random variation added to a time (for example ±10% on a TTL), so many things don't happen at the same instant. |
| Origin | The server a CDN fetches from on a miss: your application. |

### Staleness budget: the decision before the design

**The problem:** "should we cache this?" usually turns into an argument about how up to date the data must be, and nobody wrote that down. A **staleness budget** is the maximum age a cached value may have, agreed for each kind of data. Agree it first, then pick the cheapest mechanism that meets it.

| Data | Typical staleness budget | Mechanism |
|---|---|---|
| Product description, images | Minutes to hours | Long TTL + CDN + purge on publish |
| Price | Seconds, or event-driven | Short TTL, plus invalidation triggered by change events or change data capture (CDC, reading the database's change log) |
| Stock level | Seconds for display, **zero** for reservation | Cache for display only, reserve against the DB |
| Account balance, payments | Zero | Don't cache, or cache only per-request |
| Feature flags, config | Seconds to a minute | In-process cache with push or polling refresh |

The architect's move is to split a single entity by **volatility** (how often each part changes): cache the static 95% of a product page for an hour, and fetch the volatile 5% (stock, price) separately.

### Read and write patterns

These patterns differ in who loads the cache and when, and in what happens to the cache when data is written.

| Pattern | Read path | Write path | Notes |
|---|---|---|---|
| Cache-aside (lazy loading) | App checks cache → on miss reads DB → populates cache | App writes DB → deletes cache key | Default choice; cache holds only what's read |
| Read-through | Cache library/provider loads from DB on miss | — | Same as cache-aside but encapsulated (e.g. a `LoadingCache`, a CDN in front of an origin) |
| Write-through | Reads hit cache | Write to cache and DB synchronously | Cache always warm for written data; write latency up; still needs a rule for which write wins if one side fails |
| Write-behind (write-back) | Reads hit cache | Write to cache; flush to DB asynchronously | Fast writes; **data loss risk** if cache fails before flush |
| Write-around | Cache-aside reads | Write DB only | Avoids caching write-once data |
| Refresh-ahead | Reads hit cache | — | Refreshes hot keys before expiry; wasted work if prediction is wrong |

### Hit ratio maths

The hit ratio's effect is not linear. With a cache that answers in 1 ms and a database that takes 20 ms:

- 90% hit ratio → average ≈ 0.9 × 1 + 0.1 × 21 = **3.0 ms**, and 10% of traffic reaches the DB.
- 99% hit ratio → average ≈ 0.99 × 1 + 0.01 × 21 = **1.2 ms**, and 1% reaches the DB.

The latency gain is modest, but the **load** on the database falls tenfold. That's why a cache that drops from 99% to 90% can take the database down even though "the cache is still working". A bad deploy that changes the key format, or a restart that empties the cache, can cause exactly that drop. Plan the database's capacity for the realistic *worst* hit ratio, not the average.

### Worked example: how big should the cache be?

A product catalogue serves **40,000 reads a second** across 6 million cacheable entries (2 million products in 3 locales). Each entry is about 4 KB of JSON plus roughly 100 bytes of key and per-entry overhead, so about **4.1 KB**. Caching everything would take about 25 GB. Is that needed?

Popularity in catalogues is usually heavily skewed: a few products get most of the views. A common model for this is a **Zipf distribution**, where the 2nd most popular item gets half the traffic of the 1st, the 3rd a third, and so on. With that model, a cache holding the N most popular entries has a hit ratio of roughly H(N) ÷ H(total), where H(n) = 1 + 1/2 + 1/3 + … + 1/n (the **harmonic number**):

| Entries cached | Share of all entries | Memory | Hit ratio | Reads reaching the database |
|---|---|---|---|---|
| 60,000 | 1% | 0.25 GB | ~72% | ~11,400 a second |
| 300,000 | 5% | 1.2 GB | ~82% | ~7,400 a second |
| 600,000 | 10% | 2.5 GB | ~86% | ~5,700 a second |
| 1,200,000 | 20% | 4.9 GB | ~90% | ~4,000 a second |
| 3,000,000 | 50% | 12.3 GB | ~96% | ~1,700 a second |

What it shows:
- **Diminishing returns.** The first 1% of entries gives 72% of the hits. Going from 20% to 50% of entries more than doubles memory for six more points of hit ratio.
- **The database decides the size, not the hit ratio.** If PostgreSQL can comfortably serve 5,000 reads a second at peak, about 1.2 million entries (5 GB) is the minimum. Size for the database's limit at the **worst realistic hit ratio** (after a deploy or failover), not the average.
- **Memory needs headroom** beyond the data. Allow about 25–50% extra for **fragmentation** (memory wasted between allocations), replication buffers, and the extra memory used while Redis writes a **snapshot** to disk (pages changed during the snapshot get copied).

The model is only a starting point. Real skew varies by product and season, and a TTL caps the hit ratio for entries read less often than once per TTL. Before buying memory, **measure**: sample real keys and replay them through a cache simulator to get a **hit-ratio curve** (hit ratio plotted against cache size) for your traffic. Then watch the eviction rate and the hit ratio in production after the change.

### Cache key design

**The problem:** the key decides what counts as "the same" data. Get it wrong and you either miss constantly (the same data stored under many keys) or, worse, serve one user's data to another.

A good key is:
- **deterministic**: the same input always produces the same key;
- **namespaced**: prefixed by service and entity type, so keys can't collide;
- **versioned by schema**: it includes the version of the cached data's shape;
- **bounded in cardinality**: there's a limited number of possible keys.

```ts
// <service>:<schemaVersion>:<entity>:<tenant>:<id>[:<variant>]
const SCHEMA_VERSION = 'v3'; // bump when the cached shape changes

export function productKey(tenantId: string, productId: string, locale: string): string {
  return `catalog:${SCHEMA_VERSION}:product:${tenantId}:${productId}:${locale.toLowerCase()}`;
}

// Normalise query-shaped keys, or every permutation becomes its own entry.
export function searchKey(params: Record<string, string>): string {
  const canonical = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k].trim().toLowerCase()}`)
    .join('&');
  return `catalog:${SCHEMA_VERSION}:search:${hash(canonical)}`;
}
```

- The **schema version** means a deploy that changes the **serialised** shape (the JSON stored in the cache) reads new keys, instead of failing to parse old ones. The cost is a cold cache for that entity, so roll it out gradually.
- **Tenant id in the key** is a security control in **multi-tenant** systems (one system serving many customer organisations), not a convenience. Without it, one customer could be served another's data.
- Keep values small: a 2 MB JSON blob costs more to serialise and move than the query it replaces. Above roughly 100 KB, look at compression (and measure CPU), a binary format, or splitting the value.

### Expiry and eviction

- **TTL** bounds staleness and cleans up keys nobody invalidates. Add **jitter** (for example ±10%), so keys written at the same time don't all expire at the same time.
- **Eviction** under memory pressure: Redis and Valkey offer approximate **LRU** (least recently used: remove what hasn't been read for longest) and **LFU** (least frequently used: remove what's read least often), set with `maxmemory-policy` (for example `allkeys-lru`, `allkeys-lfu`, `volatile-lfu`). The default is `noeviction`, which makes writes fail when memory is full. Choose `allkeys-*` for a pure cache. Choose `volatile-*` (evict only keys that have a TTL) only if the same instance also holds keys that must never be evicted, and then question why it does.
- **TTL and eviction are different tools.** TTL is a freshness decision, and eviction is a capacity decision. If eviction is doing your expiry for you, the cache is too small or you're caching the wrong things.
- **Negative caching:** cache "not found" briefly (seconds, not minutes), so repeated lookups for missing ids don't hammer the database. That includes bots **enumerating** ids (trying them one after another).
- Since Redis 7.4 (2024), individual fields of a **hash** (a Redis value holding several named fields) can have their own TTL (`HEXPIRE`). That helps when one hash mixes fast-changing and stable fields. Valkey added the same in Valkey 9.0 (2025).

### Invalidation

**The problem:** when data changes in the database, the cached copy must go. It sounds simple, but concurrent requests make it tricky.

Prefer **deleting** the cached entry over **updating** it when data is written. Updating the cache from the writer races with concurrent readers and writers: two writers can apply their database updates in one order and their cache updates in the other, leaving the older value cached. Even delete has a race: a slow reader loads old data, the writer deletes the key, then the reader writes the old data back (shown step by step in How It Works). Mitigations:

- Short TTLs as a backstop.
- **Versioned keys** (`product:123:v42`) or versioned values, where the version comes from the database row.
- **Delayed double-delete**: delete again a moment later, to catch a late write-back.
- **CDC-driven invalidation**: a tool such as Debezium reads the database's change log and triggers the deletes, so invalidation follows the order of commits and works across services.
- **Leases**, as in Facebook's memcache design. The cache gives a token to the first request that misses, and rejects that request's later `SET` if the key was deleted after the token was issued.

A **versioned compare-and-set** (write only if your version isn't older than what's there) closes the stale write-back race, without needing a transaction that spans the cache and the database. It runs as a Lua script, which Redis executes as one uninterruptible step:

```ts
// Store { v, data } in a hash. Only write if our version is not older than what's there.
// On writes, store a tombstone with the new version instead of a plain DEL,
// so a delayed reader holding an older version can't resurrect stale data.
const SET_IF_NOT_OLDER = `
local cur = redis.call('HGET', KEYS[1], 'v')
if cur and tonumber(cur) > tonumber(ARGV[1]) then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[1], 'data', ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1
`;

export async function cacheRow(key: string, row: { version: number }, ttlSeconds: number) {
  return redis.eval(SET_IF_NOT_OLDER, 1, key, String(row.version), JSON.stringify(row), String(ttlSeconds));
}

export async function invalidate(key: string, newVersion: number) {
  // Tombstone: empty data, newer version, short TTL. Readers treat empty data as a miss.
  return redis.eval(SET_IF_NOT_OLDER, 1, key, String(newVersion), '', '30');
}
```

### Stampede protection

**The problem:** when a popular key expires, thousands of concurrent requests miss at the same moment, and all of them query the database for the same thing. That's a **cache stampede**, also called a thundering herd.

The first defence is **single-flight** (also called request coalescing): only one request per key fetches from the database, and the others wait for its result.

```ts
// Single-flight: collapse concurrent misses for the same key into one DB call (per process).
const inFlight = new Map<string, Promise<unknown>>();

export async function getOrLoad<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const cached = await redis.get(key);
  if (cached !== null) return JSON.parse(cached) as T;

  const existing = inFlight.get(key) as Promise<T> | undefined;
  if (existing) return existing;

  const promise = (async () => {
    try {
      const value = await load();
      const jitter = Math.floor(ttlSeconds * 0.1 * Math.random());
      await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds + jitter);
      return value;
    } finally {
      inFlight.delete(key);
    }
  })();
  inFlight.set(key, promise);
  return promise;
}
```

Single-flight works within one process. 200 **pods** (application instances) still means up to 200 database calls per expiry. Across many instances, you can:
- add a short **distributed lock** in Redis (`SET lock:key token NX PX 5000`: set only if absent, expiring after 5 s), released by deleting it only if it still holds your token;
- **serve the stale value while one caller refreshes** it;
- or use **probabilistic early refresh** (the XFetch algorithm, from Vattani et al., VLDB 2015). Each reader may recompute the value early, with a probability that rises as expiry approaches and with how expensive the recompute is, so one reader usually refreshes it before it expires.

```ts
// XFetch: deltaMs = how long the last recompute took, expiresAt = absolute expiry in ms.
// beta > 1 favours earlier refresh. Math.log(Math.random()) is negative, so this adds headroom.
export function shouldRefreshEarly(deltaMs: number, expiresAt: number, beta = 1): boolean {
  return Date.now() - deltaMs * beta * Math.log(Math.random()) >= expiresAt;
}
```

### Two-level caching (L1 in-process + L2 distributed)

**The problem:** even a Redis lookup costs a network round trip (about 0.5–1 ms), and a very hot key can overload the one Redis server holding it.

An **in-process L1 cache** (a small map in each application instance's own memory) removes the network hop: lookups take nanoseconds to microseconds. It also absorbs hot keys before they reach Redis. But every instance holds its own copy, so a change must reach all of them. Keep L1 TTLs short (seconds), and **broadcast** invalidations to every instance through Redis **pub/sub** (publish/subscribe messaging).

```ts
import { LRUCache } from 'lru-cache';

const l1 = new LRUCache<string, unknown>({ max: 10_000, ttl: 2_000 });

// Every instance subscribes. Writers publish after their DB commit and L2 delete.
subscriber.subscribe('cache-invalidate', (key) => l1.delete(key));

export async function get<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
  const local = l1.get(key) as T | undefined;
  if (local !== undefined) return local;
  const value = await getOrLoad(key, ttlSeconds, load); // L2 + single-flight from above
  l1.set(key, value);
  return value;
}
```

Pub/sub is fire-and-forget: an instance that's disconnected at the time misses the invalidation, which is why the short L1 TTL is non-negotiable. Redis 6 and later also offer **server-assisted client-side caching** (`CLIENT TRACKING`). The server remembers which keys each connection has read, and pushes an invalidation message when one changes, either per key (the default) or per key prefix (broadcasting mode). It works best with **RESP3**, version 3 of the Redis wire protocol. The node-redis v5 client exposes this as a built-in client-side cache option that requires RESP3.

### HTTP and CDN caching

**The problem:** the cheapest request is one that never reaches your servers. HTTP has standard headers that tell browsers and CDNs what they may cache and for how long.

- `Cache-Control: public, max-age=60, stale-while-revalidate=300` lets browsers and CDNs serve instantly while refreshing in the background. `stale-if-error=86400` serves stale content if the origin fails (both are defined in RFC 5861).
- `s-maxage` overrides `max-age` for shared caches only, so you can give the CDN 5 minutes and browsers 30 seconds. `CDN-Cache-Control` (RFC 9213, 2022) targets CDNs specifically.
- An `ETag` (a version identifier for a response) with `If-None-Match` gives cheap **revalidation**: the server answers "304 Not Modified" with no body if nothing changed.
- `private` for per-user responses, so only the user's browser caches them. `no-store` for sensitive data, so nothing caches it.
- **Fingerprinted** static assets, whose file name includes a hash of their content (`app.3f9a1c.js`), get `max-age=31536000, immutable`: cache for a year, because a new version gets a new name.
- `Vary` lists the request headers that change the response, which makes them part of the cache key (for example `Accept-Encoding`). A careless `Vary: Cookie` creates one cached copy per user and destroys the hit rate.
- **Purge by tag**, or by **surrogate key** (Fastly's `Surrogate-Key`, Cloudflare's `Cache-Tag`), lets one product update purge every page that shows that product, without knowing their URLs.
- Security: two real attack classes target caches. In **web cache poisoning**, a header the CDN doesn't include in its key (such as `X-Forwarded-Host`) changes the response, so an attacker gets a malicious version cached for everyone. In **web cache deception**, an attacker tricks a CDN into caching a URL such as `/account/profile.css` that actually returns a user's private profile. Any header the origin uses must be in the cache key, or stripped at the edge.

### Platform notes

- In March 2024, starting with Redis 7.4, Redis moved from the permissive BSD open-source licence to **source-available** licences (RSALv2 and SSPL), which restrict offering it as a service. The Linux Foundation responded with **Valkey**, a fork of Redis 7.2.4, backed by AWS, Google, Oracle and others. Redis 8 (2025) added **AGPLv3**, an open-source licence with strong sharing obligations, as a third option, and folded the former Redis Stack modules (JSON, search, time series, probabilistic structures) into the core distribution.
- Managed services have followed: AWS ElastiCache and MemoryDB and Google Cloud Memorystore offer Valkey. AWS prices ElastiCache for Valkey roughly 20% lower (node-based) and 33% lower (serverless) than the Redis OSS engine.
- Azure is steering new workloads from Azure Cache for Redis to **Azure Managed Redis** (built on Redis Enterprise). Retirement dates are 31 March 2027 for the Enterprise/Enterprise Flash tiers and 30 September 2028 for Basic/Standard/Premium, and new Basic/Standard/Premium caches can no longer be created from October 2026.
- Other options worth knowing: **Memcached** (simple, multi-threaded, no persistence, still excellent for pure key-value), and **Dragonfly** and Microsoft's **Garnet** (multi-threaded servers that speak the Redis protocol). Protocol compatibility is rarely 100%, so test your commands, Lua scripts and cluster behaviour.

## How It Works

### Layers of caching on a request path

A request can be answered at any of these layers. Each one that answers saves every layer behind it.

```mermaid
flowchart LR
  B["Browser cache"] --> CDN["CDN / edge"]
  CDN --> GW["API gateway"]
  GW --> L1["In-process L1 (LRU, seconds)"]
  L1 --> L2["Distributed L2 (Redis / Valkey)"]
  L2 --> DB[("Database")]
```

Each layer further left is cheaper per hit but harder to invalidate and less shared. Freshness budgets usually get shorter as you move left (browser) and right (L1), because those are the layers you can't purge centrally.

### Cache-aside read and write paths

The default pattern in full. On a read, the service checks Redis first and only queries the database on a miss, storing the result with a TTL. On a write, it updates the database and then deletes the cached entry, so the next read reloads it.

```mermaid
sequenceDiagram
  participant C as Client
  participant App as Service
  participant R as Redis
  participant DB as Database

  C->>App: GET /products/123
  App->>R: GET product:123
  alt hit
    R-->>App: cached JSON
  else miss
    R-->>App: nil
    App->>DB: SELECT ... WHERE id = 123
    DB-->>App: row
    App->>R: SET product:123 EX 300 (+jitter)
  end
  App-->>C: 200 + Cache-Control

  Note over App,DB: Write path
  C->>App: PUT /products/123
  App->>DB: UPDATE products ...
  App->>R: DEL product:123
```

### The stale write-back race

Why "delete on write" isn't quite enough. A slow reader can put old data back into the cache after the writer has deleted it.

```mermaid
sequenceDiagram
  participant A as Reader A

  %% step: Reader A asks Redis for product 123.
  %% step: It's a miss: the key expired or was never loaded.
  %% step: Reader A reads the row from the database and gets version 1. Then it pauses, perhaps for a garbage-collection pause or a slow network hop.
  %% step: Meanwhile, writer B updates the row to version 2 and commits.
  %% step: Writer B deletes the cache key, as cache-aside says it should.
  %% step: Reader A resumes and writes what it read, version 1, into the cache. The delete has already happened, so nothing removes it.
  %% step: Every reader now gets stale version 1 until the TTL expires. Versioned writes, tombstones, leases or a short TTL close this gap.
  participant B as Writer B
  participant R as Redis
  participant DB as Database

  A->>R: GET product:123
  R-->>A: nil (miss)
  A->>DB: SELECT (reads v1)
  B->>DB: UPDATE to v2
  B->>R: DEL product:123
  A->>R: SET product:123 = v1
  Note over R: Stale v1 served until TTL expires
```

### Event-driven invalidation across services

When many services cache data owned by one service, invalidation can be driven from the owner's database itself. Change data capture (Debezium) reads every committed change and publishes it to Kafka. An invalidator then clears every layer: Redis, the CDN and the in-process caches.

```mermaid
flowchart LR
  W["Writer service"] --> DB[("Primary DB")]
  DB -->|"commit log"| CDC["Debezium (CDC)"]
  CDC --> K["Kafka topic, keyed by entity id"]
  K --> INV["Invalidator"]
  INV -->|"DEL or versioned tombstone"| R["Redis / Valkey"]
  INV -->|"purge by tag"| E["CDN"]
  INV -->|"broadcast"| L1["L1 caches"]
```

Keying the Kafka topic by entity id keeps each entity's changes in order. Making invalidations **idempotent** (safe to apply twice) means replays and duplicate messages are harmless.

## When to Use / Trade-offs

**QPS** in the table means queries per second.

| Option | Use when | Avoid when | Cost |
|---|---|---|---|
| In-process (LRU map) | Small, hot, rarely-changing data (config, feature flags) | Data must be consistent across instances | Memory per instance; N copies to invalidate |
| Distributed (Redis/Valkey) | Shared cache across instances, sessions, rate limits | Sub-millisecond needs at extreme QPS where a network hop matters | Another stateful system to run |
| L1 + L2 (two-level) | Hot keys, very high read QPS, tolerance of seconds of staleness | Strict read-after-write across instances | Two invalidation paths; harder to reason about |
| CDN / edge | Public or semi-public GETs, static assets, API responses keyed by URL | Personalised, highly dynamic data | Invalidation latency, cache-key design, poisoning risk |
| Write-through | Read-after-write consistency for cached data | Write-heavy data rarely read | Higher write latency |
| Write-behind | Absorbing write bursts (counters, analytics) | Money, orders: anything you can't lose | Durability risk, complex recovery |
| Refresh-ahead | Predictably hot keys with expensive recomputation | Long-tail keys | Wasted recomputation |
| **Materialised view** / read model (a precomputed query result stored as a table) | Expensive queries needing consistency guarantees | Simple key lookups | Storage, refresh pipeline |
| Read replica | Read scaling with query flexibility | You need sub-millisecond reads | Replication lag, cost of another DB node |

### Invalidation strategies

| Strategy | Staleness | Complexity | Good for |
|---|---|---|---|
| TTL only | Up to TTL | Lowest | Data with a generous staleness budget |
| Delete on write (in the writer) | Small, with races | Low | Single service owning its data |
| Versioned values / tombstones | Near zero for the cached entity | Medium | Hot entities where stale write-back hurts |
| CDC-driven | Commit-ordered, seconds of lag | High (pipeline to run) | Many services, many caches, CDN purge |
| Leases | Near zero, with stampede protection | Medium to high (needs cache support) | Very high-scale memcache-style tiers |

## Common Pitfalls & Anti-patterns

- **No TTL** — keys live forever, invalidation bugs become permanent, memory grows until eviction kicks in unpredictably.
- **Synchronized expiry** — loading 1M keys with the same TTL creates a **thundering herd** (a mass of simultaneous misses) exactly one TTL later.
- **Caching errors or partial results** — a timeout cached as "empty" for 10 minutes. Cache only successful, complete responses, and give negative results a much shorter TTL.
- **Hot keys** — one key (a homepage, a celebrity) saturates a single Redis **shard** (one of the servers the data is split across). Sharding never spreads a single key.
- **Big keys** — a 50 MB list or hash blocks Redis's single command-processing thread while it's read, deleted or moved. Use `UNLINK` (which frees memory in the background) and split the value.
- **Unbounded key cardinality** — caching every search query permutation evicts everything useful.
- **Cache as source of truth** — sessions or carts only in a non-persistent cache, lost on failover.
- **Ignoring serialisation cost** — 2 MB JSON blobs make the cache slower than the DB.
- **Caching personalised responses as public** — one user's data served to others. Steam's December 2015 CDN misconfiguration exposed account pages to other users. Valve reported about 34,000 affected users.
- **Unkeyed inputs at the CDN** — a header the origin reflects but the CDN doesn't key on enables cache poisoning.
- **No timeout on cache calls** — a slow Redis with a default multi-second client timeout turns a cache problem into a full outage. Cache calls need tight timeouts (tens of milliseconds) and a circuit breaker.
- **`KEYS *` in production** — lists every key in one blocking command, freezing the server. Use `SCAN`, which iterates in small batches.
- **Not measuring** — no hit ratio, latency or eviction metrics, so nobody knows if the cache helps.

## Real-world Scenario

**Context:** A product catalogue served 40,000 requests per second at peak, behind a CDN, with a 6-shard Redis cluster in front of PostgreSQL. Each product page called separate price, stock and reviews services. A flash sale drove a single product to 30% of all traffic. Its Redis shard hit 100% CPU, because Redis executes commands on one thread per shard. The p99 latency (the time within which 99% of requests finish) went from 15 ms to 2 s. And because the cache client had a 1-second timeout and no **circuit breaker** (a switch that stops calling a failing dependency), the slow shard also tied up application threads serving unrelated products.

**Constraints:** The sale was still running, so changes had to be safe to ship within hours. Prices had to be accurate within seconds (legal and trust requirement); stock display could lag by a few seconds as long as checkout reserved against the database.

**Options considered:**
- Scale the shard vertically: doesn't help, because the bottleneck was one CPU thread on one key.
- Add more shards: doesn't help, because one key lives on one shard.
- Absorb the reads before they reach Redis: chosen.

**Decision:**
1. Added a 2-second **in-process L1 cache** in front of Redis for the top-N hot keys, found by sampling key counts in the application.
2. **Replicated** hot keys under suffixed names (`product:123#0` to `#7`), which land on different shards, so reads spread out. Writers update all copies, and the short TTL limits how long any copy that misses an update stays wrong.
3. **Single-flight plus stale-while-revalidate** on the price service, so the expiry of the hot price key caused one recompute rather than thousands.
4. CDN caching for the anonymous product page with `stale-while-revalidate`, with stock loaded by a separate small, uncached call.
5. Cut the Redis client timeout to 50 ms and added a circuit breaker that falls back to the DB behind a concurrency limit.

**Outcome:** Redis CPU dropped below 40% during the next sale, p99 returned to ~20 ms, and DB load stayed flat despite 3x traffic. The circuit breaker fired twice in the following quarter during Redis maintenance, and the site stayed up both times.

**What I'd do differently:** Load-test with a skewed (Zipfian) key distribution, where a few keys get most of the traffic. Uniform load tests hid the hot-key problem. I'd also make hot-key promotion automatic from day one instead of a manually maintained list, and write the staleness budget per field into the design doc before the first sale rather than after the incident.

## Interview Questions

### Compare cache-aside and write-through. When would you choose each? {#cache-aside-vs-write-through}

**Level:** Foundation

**Model answer:**
Both are ways of keeping a cache in front of a database.

**Cache-aside** loads data into the cache on a miss, and the code that writes data invalidates (deletes) the key. Only data that is actually read gets cached, and if the cache goes down, reads simply fall back to the database.

**Write-through** writes to the cache and the database together. Recently written data is therefore always **warm** (already cached), and a read straight after a write sees the new value. The costs are slower writes, and caching data that may never be read. Write-through also needs a rule for partial failure: if the database write succeeds and the cache write fails, you must delete the key, or you'll serve stale data.

Choose cache-aside by default; choose write-through when reads immediately follow writes and staleness is unacceptable. Many real systems combine them: write-through for the entity just written, cache-aside for everything else.

**What the interviewer is looking for:**
Understanding both paths (read and write), failure behaviour, and a sensible default. A great answer mentions the partial-failure case and that the two are often combined.

**Follow-ups:**
- Why delete the key on write instead of updating it?
- Where does write-behind fit, and what's the risk?
- What happens to each pattern when the cache is unavailable?

**Red flags:**
- No mention of invalidation or TTLs.
- Not knowing what happens when the cache is down.
- Assuming write-through gives atomicity across the cache and the DB.

### Where can you cache along a typical web request path, and what decides which layer to use? {#cache-layers}

**Level:** Foundation

**Model answer:**
From the client inwards:
- **Browser**: controlled by the `Cache-Control` header. It's free, but you can't purge it, so keep TTLs short for anything that changes, and fingerprint static assets (put a content hash in the file name).
- **CDN / edge**: absorbs traffic before it reaches you, and cuts latency for distant users. It's keyed by URL plus any `Vary` headers. You can purge it, but purges take seconds, and caching personalised content there is risky.
- **API gateway / reverse proxy** (the server in front of your services): response caching for shared GET requests.
- **In-process (L1)**: the fastest, with no network hop, but there's one copy per instance, so TTLs must be short.
- **Distributed (L2: Redis, Valkey, Memcached)**: shared across instances, answering in under a millisecond to about 1 ms.
- **Database**: its own **buffer pool** (recently used data pages kept in memory), and materialised views.

The deciding factors are who can share the result (public vs per-user), how stale it can be, whether you can invalidate that layer, and where the load or latency problem actually is.

**What the interviewer is looking for:**
A layered mental model and the trade-off between proximity to the user and controllability. Great answers note that the layers you can't purge (browser, L1) need the shortest TTLs.

**Follow-ups:**
- How do you cache a page that is 90% public and 10% personalised?
- What happens to staleness when you stack three layers, each with a 60-second TTL?

**Red flags:**
- Thinking "caching" only means Redis.
- Caching per-user responses at a shared layer without discussing the key.

### What's the difference between TTL expiry and eviction, and how do you pick an eviction policy? {#ttl-vs-eviction}

**Level:** Foundation

**Model answer:**
**TTL** is a freshness decision: the key is removed after a set time, whatever the memory situation. **Eviction** is a capacity decision: when memory reaches the configured `maxmemory` limit, the server removes keys according to a policy.

In Redis/Valkey:
- `noeviction` (the default) rejects writes when full. Fine for a primary datastore, wrong for a cache.
- `allkeys-lru` evicts the least recently used key: good general default for a pure cache.
- `allkeys-lfu` evicts the least frequently used: better when a stable set of popular keys must survive a one-off scan or batch job.
- `volatile-*` evicts only keys with a TTL: only for a mixed instance that also stores keys that must persist.

Both LRU and LFU are approximations: Redis checks a small random sample of keys rather than tracking every key exactly. The sample size is set by `maxmemory-samples`.

**What the interviewer is looking for:**
Clear separation of the two concepts and knowing that the default policy is wrong for a cache. A great answer links rising evictions to either under-provisioning or caching low-value data.

**Follow-ups:**
- What metric tells you eviction is hurting you?
- Why might a nightly batch job wreck the hit ratio under LRU?

**Red flags:**
- Treating eviction as the expiry mechanism.
- Not knowing the default policy, or not knowing a policy exists.

### What is the cache hit ratio, and why can it mislead you? {#hit-ratio}

**Level:** Foundation

**Model answer:**
Hit ratio = hits ÷ (hits + misses): the share of lookups the cache answered. It's the headline metric, but:
- **Its effect on load is non-linear**: 99% → 90% means 10x more traffic to the database, even though the number "only" fell by 9 points.
- **An average hides the distribution**: a 95% overall ratio can mean the hot keys hit 99.9% and an important endpoint hits 40%. Measure per key prefix or per endpoint.
- **A high ratio can hide staleness bugs**: you are serving wrong data very efficiently.
- **It ignores cost per miss**: a 1% miss rate on a 2-second query matters more than 20% on a 2 ms lookup.

Alongside it, watch evictions, memory, the p99 latency of cache calls, the key count, and the load on the backing store (the database behind the cache).

**What the interviewer is looking for:**
Understanding that the metric should be read with the cost of misses and the DB's headroom. Great answers do the 90% vs 99% arithmetic unprompted.

**Follow-ups:**
- What hit ratio would you need for the DB to survive peak traffic?
- How would you alert on a cache problem before users notice?

**Red flags:**
- "Higher is always better" with no mention of freshness.
- Only measuring hit ratio, with no DB-side view.

### What is a cache stampede and how do you prevent it? {#cache-stampede}

**Level:** Senior

**Model answer:**
When a popular key expires (or the whole cache restarts), many concurrent requests miss at the same moment and all hit the backing store. That often overloads it and causes further timeouts. Prevention:
- **Request coalescing, or single-flight**, per process: one request loads the value and the others wait for it.
- **A distributed lock**, so one caller across all instances recomputes while the others wait briefly or serve the stale value.
- **Stale-while-revalidate**: keep serving the old value while refreshing it in the background. Store a "soft" expiry time inside the value, and a longer "hard" TTL on the key.
- **Probabilistic early expiration** (the XFetch algorithm): readers occasionally refresh a value before it expires, more often as expiry approaches.
- **TTL jitter** to avoid synchronised expiry.
- **Pre-warming** after deploys or failovers, and ramping traffic gradually onto a cold cache.

**What the interviewer is looking for:**
Multiple complementary techniques and awareness of the cold-start case (whole cache empty), not just single-key expiry. Great answers note single-flight is per process and that locks need timeouts and a fallback.

**Follow-ups:**
- How do you warm a cache after a regional failover?
- What timeout should waiters use when another caller holds the lock?
- What happens if the lock holder crashes?

**Red flags:**
- "Make the TTL longer."
- No awareness that this can take down the database.

### Can you walk me through a race condition that can leave stale data in a cache-aside setup, and how you'd mitigate it? {#invalidation-race}

**Level:** Senior

**Model answer:**
The classic race, in cache-aside (where readers fill the cache and writers delete from it): reader A misses and reads value v1 from the database. Writer B updates the database to v2 and deletes the key. Reader A, delayed, now writes v1 into the cache. The cache holds stale v1 until the TTL expires.

Mitigations:
- A short TTL bounds the damage.
- **Versioned values**: write only if your version isn't older than the cached one (a compare-and-set on a version field, in a Lua script), and have writers leave a versioned **tombstone** (an empty marker carrying the new version) rather than a plain delete.
- **Delayed double delete**: delete again after a short delay. It's cheap, but it only makes the race less likely.
- **Leases** (from Facebook's memcache design): a `SET` is rejected if the key was invalidated after the lease was issued.
- Invalidate from **change data capture** on the database's commit log, so invalidations follow the order of commits.
- For critical reads, bypass the cache, so the user who just wrote sees their own write.

**What the interviewer is looking for:**
The ability to reason about interleavings, and choosing mitigation by business impact rather than chasing perfect consistency.

**Follow-ups:**
- How would you detect this happening in production?
- Why is "update cache on write" worse than "delete on write"?

**Red flags:**
- Believing cache-aside is strongly consistent.
- Distributed transactions across Redis and the DB as the first answer.

### How do HTTP caching headers let you cache API responses safely? {#http-caching}

**Level:** Senior

**Model answer:**
HTTP responses carry headers that tell browsers and CDNs whether, and for how long, they may cache them.

- `Cache-Control` sets freshness and audience: `max-age` (how long anyone may cache it), `s-maxage` (overrides `max-age` for shared caches such as CDNs), `public` or `private` (whether shared caches may store it at all), and `no-store` for sensitive data.
- `stale-while-revalidate` serves stale content while revalidating in the background. `stale-if-error` serves stale content when the origin fails.
- **Validators** (`ETag` with `If-None-Match`, or `Last-Modified`) let the server reply with a cheap "304 Not Modified" and no body.
- `Vary` lists which request headers change the response.

Personalised responses must be `private`, or keyed very carefully at the CDN, or you risk serving one user's data to another. Any request header the origin uses to build the response must be part of the cache key, or an attacker can **poison** the cache (get a malicious response cached for everyone).

**What the interviewer is looking for:**
Practical header knowledge, the security risk of caching personalised data, and edge caching as an architecture lever.

**Follow-ups:**
- How do you purge a CDN when a product price changes?
- What's the difference between `no-cache` and `no-store`?
- What is web cache deception and how do you prevent it?

**Red flags:**
- Thinking `no-cache` means "don't cache".
- Caching authenticated responses as `public`.

### How do you design cache keys, and what goes wrong when you get them wrong? {#cache-key-design}

**Level:** Senior

**Model answer:**
A key should be deterministic, namespaced and bounded: `service:schemaVersion:entity:tenant:id[:variant]`.
- **Namespace and schema version**: lets you change the cached shape on deploy without deserialisation errors, and lets you drop a whole namespace.
- **Tenant/user scope**: in multi-tenant systems a missing tenant id is a data leak, not a bug.
- **Normalisation**: sort and lower-case query parameters, strip tracking parameters (`utm_*`), or every permutation is a new entry.
- **Bounded cardinality**: don't key on free text or timestamps; if you must cache search, cache only popular queries or the first page.
- **Cluster hash tags** (`{user:42}:cart`, `{user:42}:prefs`): in Redis Cluster, only the part in braces decides the shard, so related keys land together. Use them when multi-key operations must run on one shard, but watch that they don't create hot shards.

Failure modes: low hit ratio from fragmented keys, memory pressure evicting valuable keys, cross-tenant leaks, and a "big bang" cold cache when a key format changes everywhere at once.

**What the interviewer is looking for:**
Treating the key as a contract with security and capacity implications. Great answers mention schema versioning and gradual rollout of key changes.

**Follow-ups:**
- How would you change a key format for 100M existing entries without a stampede?
- How do hash tags interact with hot keys in Redis Cluster?

**Red flags:**
- Using raw serialised request objects as keys.
- No mention of tenant isolation in a multi-tenant system.

### When would you add an in-process L1 cache in front of Redis, and how do you keep it consistent? {#two-level-cache}

**Level:** Senior

**Model answer:**
An **L1** cache lives inside each application instance's memory, in front of the shared Redis (**L2**). Add one when the network hop or Redis CPU is the bottleneck: hot keys, a very high read rate per instance, or reference data read on every request (config, feature flags, permissions). L1 reads take nanoseconds to microseconds, compared with about 0.5–1 ms for Redis, and L1 also shields Redis from hot keys.

The cost is N copies. Consistency options, cheapest first:
- **Short TTL** (1–5 s) as the backstop, always.
- **Pub/sub broadcast** of invalidations after the DB commit. It's fire-and-forget, so a reconnecting instance should flush L1.
- **Redis server-assisted client-side caching** (`CLIENT TRACKING`, Redis 6+), where the server pushes invalidations for keys the client read.
- Bound L1 by entry count and by memory, so it can't cause **GC pressure** (heavy garbage-collection work that slows the service) or an **OOM** (out-of-memory) crash.

Don't use L1 where a user must see their own write immediately across instances, unless you route that user's reads around L1.

**What the interviewer is looking for:**
Knowing the latency numbers, the multiplied-copies problem, and that broadcast invalidation is lossy. Great answers bring up memory/GC impact on the service.

**Follow-ups:**
- How would you handle an instance that missed invalidations during a network blip?
- How does L1 change your capacity planning for Redis?

**Red flags:**
- Long L1 TTLs with no invalidation.
- Not realising each instance has its own copy.

### Your team is facing a Redis outage during peak traffic. How should the application behave, and how would you design for it in advance? {#cache-outage-degradation}

**Level:** Senior

**Model answer:**
First, the cache must not take the service down with it:
- **Tight client timeouts** (tens of ms) and a **circuit breaker**, so a slow cache fails fast instead of exhausting threads or connections.
- **Fall back to the database behind a concurrency limit, with load shedding** (rejecting some requests quickly), because the database was sized for, say, 5% of reads, not 100%. Shed low-priority traffic (recommendations, reviews) before core paths (checkout).
- **Serve from other layers**: the L1 cache, and the CDN's `stale-if-error`.
- **Decide fail-open or fail-closed per use case.** **Fail-open** means carrying on without the cache's function; **fail-closed** means refusing. A rate limiter usually fails open. A distributed lock guarding a payment must fail closed.

Recovery is the dangerous part: a cold cache plus full traffic is a stampede. Warm the top-N keys first, ramp traffic back gradually, and rely on single-flight. In advance: run **game days** (planned exercises) that kill Redis in staging, document a degradation mode, and plan the database's capacity for a realistic worst-case hit ratio. Facebook's "gutter" pool (a small standby cache that takes over failed servers' keys with short TTLs) is a reference design.

**What the interviewer is looking for:**
Recognising that cache failure becomes DB overload, and that recovery causes a second incident if unmanaged. Great answers distinguish caches used for performance from caches used for coordination (locks, rate limits, sessions).

**Follow-ups:**
- How would you test this before it happens?
- What would you change if sessions are stored in that Redis?

**Red flags:**
- "Fall back to the database" with no consideration of DB capacity.
- No timeouts or circuit breaker.
- "Redis doesn't go down, it's managed."

### A single product key receives 30% of traffic during a sale and saturates one Redis shard. What do you do, immediately and long term? {#hot-key}

**Level:** Architect

**Model answer:**
**Immediately:** add a short-TTL in-process L1 cache for that key (seconds), enable CDN caching for the page with `stale-while-revalidate`, and if needed, rate-limit non-critical calls that fetch it. Check that cache client timeouts are short so the hot shard doesn't drag down unrelated requests.

**Long term:**
- **Hot-key detection** (`redis-cli --hotkeys` with an LFU eviction policy, sampling in the application, or proxy metrics) that automatically promotes hot keys into the L1 cache.
- **Key replication**: write N copies (`key#0..N`) on different shards and read a random one.
- Use read replicas and spread reads across them (accepting replication lag).
- Separate rapidly changing fields (stock count) from static ones (description) so the static part can be cached longer.
- Capacity planning and load tests with skewed distributions.

**What the interviewer is looking for:**
Calm incident triage first, then a structural fix; layered caching; understanding of sharding limits.

**Follow-ups:**
- How do you keep N replicated copies consistent on update?
- How would you show stock levels accurately if the page is cached at the CDN?

**Red flags:**
- "Scale Redis vertically" as the only answer.
- Not recognising that sharding doesn't spread a single key.

### When would you decide *not* to add a cache? {#when-not-to-cache}

**Level:** Architect

**Model answer:**
- When the real bottleneck is elsewhere: a missing index, **N+1 queries** (one query per item in a list instead of one for all), or a chatty API design. Caching hides the problem and adds another system to run.
- When data must be strongly consistent (balances, inventory reservation) and the invalidation complexity outweighs the gain.
- When the hit ratio would be low (high-cardinality, rarely repeated reads).
- When the team can't operate another stateful component.
- When cheaper options exist: HTTP caching, a read replica (a read-only copy of the database), a materialised view, or **denormalisation** (storing data pre-joined so reads are cheaper).

I'd require a measured latency/load problem, an expected hit ratio, a staleness budget agreed with the product owner, and a degradation plan for when the cache is down.

**What the interviewer is looking for:**
Judgement and cost awareness; treating a cache as an architectural decision with operational cost (an ADR-worthy choice).

**Follow-ups:**
- How would you justify the cache in an ADR?
- What metrics prove the cache is worth keeping a year later?

**Red flags:**
- "Always cache everything."
- No mention of measuring first.

### How would you design caching for a multi-region, active-active service? {#multi-region-caching}

**Level:** Architect

**Model answer:**
In an **active-active** setup, the service runs in several regions at once, and each serves live traffic. Principles: **keep cache reads within the region** (a cross-region read costs 50–150 ms and defeats the point), and **treat invalidation as the cross-region problem**.

Design:
- One cache cluster per region, populated from the region's own DB replica.
- **Invalidate from each region's own replication stream** (region-local CDC). If you broadcast invalidations from the writer's region, they can arrive before the local DB replica has applied the change, and a local reader repopulates the old value. Invalidating from the local commit log ties invalidation to local visibility.
- Staleness budget = replication lag + invalidation lag + TTL. Make it explicit and monitor it.
- For data that must be read-your-writes, route the user to their write region for a short window, or carry a version/timestamp token the reader can check.
- Managed options: ElastiCache Global Datastore (one primary region, read replicas elsewhere), or active-active replication based on **CRDTs** (conflict-free replicated data types, data structures whose copies always merge) in Redis Enterprise or Azure Managed Redis. CRDTs resolve concurrent writes predictably, but "predictably" isn't "correctly" for every business rule.
- Plan failover warm-up: a region that takes over another's traffic sees a cold working set.

**What the interviewer is looking for:**
Understanding that the hard part is the interaction between DB replication and invalidation ordering. Great answers spot the "invalidation arrives before the replica" race and give an explicit staleness budget.

**Follow-ups:**
- How would you monitor end-to-end staleness?
- What changes if one region is write-primary and others are read-only?
- How do you handle the CDN layer in this design?

**Red flags:**
- A single global Redis read from all regions.
- Assuming invalidation messages and DB replication arrive in order.

### Your team is facing stale data bugs because a dozen services cache data owned by other services. How would you fix invalidation across the organisation? {#cross-service-invalidation}

**Level:** Architect

**Model answer:**
The root cause is usually that each consumer invents its own TTLs and nobody tells it when data changes. Fixes, from structural to tactical:

1. **Ownership**: the owning service publishes change events; consumers never infer changes. Make it part of the service's contract.
2. **Reliable change events**: change data capture (Debezium reading the database's commit log), or the **transactional outbox** pattern (the event is saved in the same transaction as the data and published afterwards), so events can't be lost between the database commit and publishing. **Dual writes** (commit, then publish separately) lose events on crashes.
3. **Ordering and idempotency**: partition the topic by entity id, include the entity version, make invalidations idempotent (delete or versioned tombstone), so replays are safe.
4. **Consumer standards**: a shared caching library with key conventions, jittered TTLs as a backstop, metrics, and a documented staleness budget per consumed entity.
5. **Reduce the number of caches**: sometimes the right answer is for the owner to expose a cached read API or a replicated read model instead of a dozen bespoke caches.
6. **Observability**: sample-compare cache vs source of truth in production to measure the actual stale rate.

**What the interviewer is looking for:**
Socio-technical thinking: ownership and contracts, not just a technology. Great answers name the dual-write problem and the outbox/CDC fix, and measure staleness rather than assert it.

**Follow-ups:**
- How do you migrate twelve teams onto this without a big bang?
- What happens if the CDC pipeline lags by ten minutes?
- When is a shared read model better than per-service caches?

**Red flags:**
- "Just lower all the TTLs."
- Publishing invalidations from application code after commit with no outbox, without acknowledging lost events.
- A central team owning everyone's caches.

### How would you choose between Redis, Valkey, Memcached and a managed service for a new platform in 2026? {#cache-platform-choice}

**Level:** Architect

**Model answer:**
Start from requirements, then licensing and operations:
- **Workload**: pure key-value at high throughput → Memcached is still a strong, simple choice (multi-threaded, no persistence). Data structures, Lua scripts, streams, pub/sub, rate limiting, leaderboards built on **sorted sets** → Redis or Valkey.
- **Licensing**: since 2024, Redis is **source-available** (RSALv2/SSPL, which restrict offering it as a service), with the open-source AGPLv3 added in Redis 8. That matters if you embed it or offer it as a service, and some legal teams reject AGPL outright. Valkey stays under the permissive BSD licence and is backed by the Linux Foundation and major clouds.
- **Features**: Redis 8 bundles JSON, search and vector features; Valkey has its own feature roadmap. Check the specific commands you rely on.
- **Managed vs self-hosted**: managed (ElastiCache/Memorystore for Valkey, Azure Managed Redis, Redis Cloud) moves patching, failover and scaling to the provider. Self-hosting rarely pays off below significant scale.
- **Cloud direction**: on Azure, new work should target Azure Managed Redis, since older Azure Cache for Redis tiers have announced retirements.
- **Exit cost**: stick to the common command subset and wrap the client behind your own interface, so switching engines is a configuration and test exercise, not a rewrite.

I'd capture the decision in an ADR with cost per GB and per million ops, licence review, the failure model, and a migration path.

**What the interviewer is looking for:**
Up-to-date platform awareness, licensing literacy and reversibility. Great answers connect a technical choice to legal, cost and vendor-strategy concerns.

**Follow-ups:**
- How would you migrate a live Redis cluster to Valkey with no downtime?
- What would make you choose a Redis-compatible engine like Dragonfly or Garnet?

**Red flags:**
- Unaware of the 2024 licence change.
- Choosing purely on benchmark numbers.
- Tight coupling to engine-specific modules without acknowledging lock-in.

### What is negative caching, and when is it dangerous? {#negative-caching}

**Level:** Foundation

**Model answer:**
**Negative caching** stores the fact that something *doesn't exist* or *failed*, so repeated requests don't hit the database or a downstream service again. Examples: "user 999 not found", "no recommendations for this product", or DNS caching an NXDOMAIN answer.

Why it's useful:
- **Bots and scanners** requesting ids that don't exist would otherwise send every request to the database.
- **Popular empty results** (a search with no matches, a product with no reviews) are as cacheable as full ones.
- It stops a **failing dependency** from being hammered by retries during an outage.

Why it's dangerous:
- **Create-then-read**: a user signs up, the cache still says "not found" for their profile, and they see an error. Keep negative TTLs short (seconds), and **invalidate the negative entry on create**, just as you would on update.
- **Caching errors as answers**: a timeout cached as "empty" for 10 minutes turns a 2-second blip into a 10-minute outage for that key. Cache *confirmed* absence, never an error, unless it's a deliberately short circuit-breaker style entry.
- **Memory from attackers**: random ids create endless negative entries that evict useful data. Cap them with a separate small TTL and prefix, or put a **Bloom filter** of existing ids in front. A Bloom filter is a compact structure that can say "definitely not present" or "probably present".

**What the interviewer is looking for:**
The purpose, short TTLs with invalidation on create, never caching transient errors as absence, and protection against key-flooding.

**Follow-ups:**
- How would a Bloom filter help here, and what's its failure mode?
- How does DNS handle negative caching?

**Red flags:**
- Same TTL for "not found" as for real data.
- Caching timeouts as empty results.

### How do you size a cache, and how do you tell it's too small? {#cache-sizing}

**Level:** Senior

**Model answer:**
**Start from what the cache must protect.**
1. **Database or backend capacity**: the read rate it can serve safely at peak. The cache's job is to keep misses below that.
2. **Hit ratio needed** = 1 − (safe backend reads ÷ peak reads). For 40,000 reads a second and a database good for 5,000, that's at least 87.5%.
3. **Working set**: how many distinct entries make up that share of traffic. Measure it by sampling keys from real traffic and building a hit-ratio curve (hit ratio against cache size), using a cache simulator or a replay of logged keys.
4. **Memory** = entries × (value + key + per-entry overhead), plus headroom for fragmentation, replication buffers and snapshots.

**Signs it's too small:**
- **Evictions** of keys that are still being read: a high `evicted_keys` rate alongside many misses for recently evicted keys.
- **Hit ratio falling as traffic grows**, while the TTL hasn't changed.
- **Database load tracking cache misses** at peak, close to its limit.
- Memory at the `maxmemory` limit constantly.

**Signs it's too big:** memory never close to the limit, almost no evictions, and most keys expiring by TTL without ever being read again. That's money spent on cold data.

Other levers before adding memory: smaller values (compression, fewer fields, a binary format), shorter TTLs for long-tail keys, not caching one-off queries, and an L1 for the very hottest keys.

**What the interviewer is looking for:**
Sizing from backend capacity and the working set, hit-ratio curves from real keys, memory overheads, and the eviction signals.

**Follow-ups:**
- How would you build a hit-ratio curve without a production experiment?
- The hit ratio is fine but p99 latency is high. What might be wrong?

**Red flags:**
- "Make it as big as the database."
- Sizing from the average hit ratio rather than the worst case.

### How do you warm a cache after a deploy, failover or cold start without overloading the database? {#cache-warming}

**Level:** Senior

**Model answer:**
A cold cache sends almost every read to the database. At a 99% normal hit ratio, an empty cache can mean 100 times the usual database load.

**Avoid going cold in the first place:**
- **Don't change key formats** in a deploy unless you have to. A schema-version bump in the key is a deliberate cold start for that entity, so roll it out gradually: a percentage of instances, or old and new keys read side by side.
- **Replicas and persistence**: a Redis or Valkey replica that's promoted to primary keeps its data. Snapshots saved to disk can reload a restarted node.
- Roll restarts **one node at a time**, so most of the cache stays warm.

**Warm deliberately when you must:**
- **Pre-load the hot set** from a list of the most-read keys (from key sampling or yesterday's logs), at a rate limit the database can absorb, before switching traffic.
- **Shadow traffic**: mirror a share of reads to the new cache cluster before cutting over.
- **Gradual traffic shift**: move 5%, then 25%, then 100% of traffic to the new cache, watching database load.

**Protect the database while it's cold:**
- **Single-flight and request coalescing**, so a thousand concurrent misses for the same key make one query.
- **A concurrency limit** on cache-miss loads, with stale or degraded responses when it's reached.
- **Serve stale** content (stale-while-revalidate, and the CDN's `stale-if-error`) where the staleness budget allows.
- Capacity-plan the database for the realistic cold-start load, or for the warm-up period at least.

**What the interviewer is looking for:**
The size of the cold-start effect, avoiding unnecessary cold starts, rate-limited pre-loading and gradual shifts, and miss-path protection.

**Follow-ups:**
- How would you migrate from one Redis cluster to another with no cold start?
- What metric tells you warm-up is complete?

**Red flags:**
- Flushing the whole cache as part of a routine deploy.
- No limit on how many misses can hit the database at once.

### How do you cache pages and API responses that are partly personalised? {#personalised-caching}

**Level:** Architect

**Model answer:**
Most "personalised" pages are mostly shared content with a small personal part: a product page is the same for everyone apart from the basket count, the price for a logged-in business customer, and recommendations. **Split the response by who it varies for**, then cache each part at the right layer.

**Techniques:**
- **Shell plus personal calls**: the shared page (HTML or JSON) is cached at the CDN for everyone. The browser makes small, uncached or privately cached calls for the personal parts (`/me/basket`, `/me/prices`).
- **Vary by segment, not by user**: if prices differ by country or customer tier, cache one version per segment. Put the segment in the cache key explicitly (a normalised header or path parameter set at the edge), never `Vary: Cookie`, which creates one copy per user.
- **Edge composition**: **edge functions** (code running on the CDN's servers) or **ESI** (Edge Side Includes, a markup standard for assembling pages from fragments) fill personal fragments into a cached page at the CDN.
- **Server-side fragment caching**: cache the shared components of a response in Redis, and assemble them with the personal parts per request.
- **Per-user caching** where reuse is real: the user's own dashboard, cached privately with a short TTL, keyed by user id, and invalidated on their writes.

**Safety first:**
- Personal responses get `Cache-Control: private` (or `no-store` for sensitive data), so shared caches never store them.
- Never let a personalised response be cached under a shared key. Test this explicitly, because it's how data leaks between users.
- Authentication tokens and cookies must not change a cached shared response unless they're part of the key.

**Measure** the hit ratio per fragment and per segment. Too many segments (every country × tier × language × A/B variant) can fragment the cache into uselessness, so keep the number of variants deliberate.

**What the interviewer is looking for:**
Splitting shared from personal content, segment keys instead of per-user variation, edge and fragment composition, cache-control safety, and managing variant counts.

**Follow-ups:**
- How would you run an A/B test on a cached page?
- A customer reports seeing another customer's name in the header. Where do you look?

**Red flags:**
- `Vary: Cookie` on a high-traffic page.
- Disabling caching for the whole page because one element is personal.

### When is it reasonable to use Redis or Valkey as a primary data store rather than a cache, and how must you run it then? {#redis-as-primary-store}

**Level:** Architect

**Model answer:**
Redis-compatible stores are often used for data that **isn't** in any other database: sessions, rate-limit counters, leaderboards, queues (Streams), feature flag state and distributed locks. That's reasonable when you're honest about its durability and consistency, and you run it to that standard.

**What you must understand:**
- **Persistence is optional and asynchronous by default.** **RDB** snapshots (periodic full copies on disk) lose everything since the last snapshot. The **AOF** (append-only file, a log of every write) with `appendfsync everysec` can lose about a second of writes. `always` is safer but much slower.
- **Replication is asynchronous.** A write acknowledged by the primary can be lost if the primary fails before copying it to a replica. The `WAIT` command reduces that risk, but doesn't make it strongly consistent.
- **Memory is the limit.** The dataset must fit in RAM with headroom, and a full instance under `noeviction` rejects writes.

**Fits well:** data where a small loss is tolerable or recoverable. Sessions (users sign in again), rate limits (a brief reset is acceptable), leaderboards that can be rebuilt from the source, and caches of course.

**Fits badly:** money, orders, or anything that must never be lost or must be strictly consistent, unless you use a service built for durability. **Amazon MemoryDB**, for example, writes to a durable transaction log spread across several availability zones (separate data centres) before acknowledging.

**Distributed locks:** a lock in Redis can be lost on failover, or outlive a paused client. Use them for efficiency (avoiding duplicate work), not correctness. For correctness, combine them with **fencing tokens** (an increasing number that the protected resource checks, rejecting stale holders), or use a consensus-based store such as etcd.

**If you run it as a store:**
- Replication across zones with automatic failover, persistence configured deliberately, and **tested backups and restores**.
- `noeviction`, or a separate instance from your caches, so eviction can't delete primary data.
- Monitoring of memory, replication lag, persistence errors and latency, with alerts. Capacity planning like any database.

**What the interviewer is looking for:**
Honest durability and consistency limits, matching data to tolerance for loss, durable alternatives, lock caveats with fencing tokens, and operating it like a database.

**Follow-ups:**
- How would you make a rate limiter tolerate a Redis failover?
- Why shouldn't caches and primary data share one instance?

**Red flags:**
- Storing orders only in Redis with default persistence.
- Using Redis locks to guarantee mutual exclusion for payments.

## Cheat Sheet

### Patterns

- **Cache-aside** — read miss → DB → populate; write → DB → delete key. The default.
- **Write-through** — write cache + DB synchronously; warm and consistent, slower writes.
- **Write-behind** — write cache, flush DB later; fast but can lose data.
- **Delete, don't update** — updating the cache on write races with readers.
- **Versioned keys** — store the DB row version with the value and reject older writes, closing the stale write-back race.

### Failure modes

- **TTL jitter** — randomise expiry to avoid synchronised mass misses.
- **Stampede** — many concurrent misses on one key; use single-flight, locks, serve-stale, early refresh.
- **Hot key** — one key overloads one shard; use L1 cache, key replication, CDN.
- **Negative caching** — briefly cache "not found" to protect the DB.
- **Probabilistic early expiration** — XFetch: refresh before expiry with rising probability, so one caller recomputes instead of all.

### HTTP

- **`stale-while-revalidate`** — serve stale instantly, refresh in the background.
- **`no-cache` vs `no-store`** — `no-cache` = revalidate before use; `no-store` = never store.
- **`s-maxage`** — freshness for shared caches (CDN) only; overrides `max-age` there.

### Operations

- **Hit ratio** — the key cache metric; also watch evictions, memory and latency.
- **Valkey** — Linux Foundation fork of Redis after the 2024 licence change.

### Revisit

- **Cache sizing** — size from the database's safe read rate at the worst realistic hit ratio. Skewed popularity means the first 1% of entries can carry most hits.
- **Stale write-back race** — a slow reader writes old data after the writer's delete. Close it with versions, tombstones, leases or a short TTL.
- **Negative caching** — short TTLs, invalidate on create, never cache errors as absence, and cap attacker-driven keys.
- **Signs a cache is too small** — evictions of keys still being read, hit ratio falling as traffic grows, database load tracking misses.
- **Warming** — avoid cold starts (stable keys, rolling restarts, replicas), pre-load hot keys at a rate limit, and coalesce misses.
- **Personalised pages** — cache the shared shell, vary by segment not by user, keep personal parts `private`.
- **Redis as a store** — asynchronous replication and optional persistence. Fine for sessions and rate limits, not for money without a durable service.

## Further Reading

- [Redis documentation](https://redis.io/docs/latest/) — data types, eviction policies and client-side caching.
- [Redis: client-side caching reference](https://redis.io/docs/latest/develop/reference/client-side-caching/) — how `CLIENT TRACKING` and server-pushed invalidation work.
- [Redis: key eviction](https://redis.io/docs/latest/develop/reference/eviction/) — every `maxmemory-policy` and how the LRU/LFU approximations behave.
- [Valkey documentation](https://valkey.io/docs/) — the open-source Redis fork.
- [MDN: HTTP caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching) — headers, freshness and validation explained.
- [RFC 9111: HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111) — the specification.
- [RFC 5861: HTTP Cache-Control Extensions for Stale Content](https://www.rfc-editor.org/rfc/rfc5861) — the source of `stale-while-revalidate` and `stale-if-error`.
- [RFC 9213: Targeted HTTP Cache Control](https://www.rfc-editor.org/rfc/rfc9213) — `CDN-Cache-Control` and CDN-specific directives.
- [Cache-Aside pattern (Azure Architecture Center)](https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside) — pattern guidance and considerations.
- [Cloudflare Cache documentation](https://developers.cloudflare.com/cache/) — cache keys, purge by tag and edge caching rules in a major CDN.
- [Azure Managed Redis documentation](https://learn.microsoft.com/en-us/azure/redis/) — the successor to Azure Cache for Redis, including migration guidance.
- [Amazon ElastiCache caching strategies](https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html) — lazy loading, write-through and TTL guidance from AWS.
