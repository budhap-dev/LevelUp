---
id: news-feed-50m
title: A ranked news feed for 50 million daily users
summary: Design a ranked, near-real-time home feed for a professional network with 50 million daily users and accounts followed by up to 20 million people.
area: system-design
level: Staff
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [system-design, caching, messaging-event-streaming, databases-sql-nosql, observability-sre]
relatedQuestions:
  - system-design#design-news-feed
  - system-design#back-of-envelope
  - system-design#hot-keys
  - caching#cache-stampede
  - caching#personalised-caching
  - caching#cache-outage-degradation
  - messaging-event-streaming#consumer-lag
  - resilience-patterns#graceful-degradation
paths: [senior-to-staff]
lastReviewed: 2026-11-30
---

## Scenario

Guildhall is a professional network with 120 million registered members and **50 million daily active users**. Members follow people, companies and groups. The home feed shows posts from them, plus some recommended posts, ranked by a model.

The current feed was built when Guildhall had 5 million users. Every feed request queries the posts of everyone a member follows from a sharded PostgreSQL cluster (the data is split across many database servers, called shards, here by author), merges them and sorts them by time, then calls the ranking service. At today's size:

- Feed p99 latency (the time 99% of requests beat) is 2.8 seconds at peak, and the database is the bottleneck.
- When a company with 20 million followers posts, the feeds of millions of people query the same shard at once, and that shard falls over every few weeks.
- Members complain that the feed is stale: new posts take minutes to appear, and reaction counts lag.

You're the staff engineer asked to design the new feed. The ML (machine learning) team owns the ranking model and will work with you on how it's served.

What exists today:

- **Posts**: sharded PostgreSQL by author id, about 4 TB. Media is in object storage behind a CDN (content delivery network: servers around the world that cache files close to users).
- **Social graph**: a graph service backed by a key-value store. It answers "who does X follow?" and "who follows X?".
- **Events**: Kafka, already carrying post, reaction and follow events.
- **Caching**: Redis clusters, used today for sessions and counters.
- **Ranking**: an ML model that scores a (member, post) pair from about 200 features (input signals such as how often the member reacts to this author). Today it takes 40 ms for 100 candidates, on CPUs.
- **Clients**: iOS, Android and web. The apps keep a connection open for notifications.

## Requirements

**Functional**

- The home feed shows posts from followed members, companies and groups, plus up to 20% recommended posts, ranked.
- Infinite scroll, with no duplicates or skipped posts while scrolling.
- A new post appears in followers' feeds quickly. Members with the app open see a "new posts" prompt rather than the feed jumping.
- Reaction and comment counts on visible posts update live.
- Deleted posts, posts from blocked members and posts that moderation removes disappear from every feed quickly.

**Non-functional**

- Feed loads: members open the feed about 8 times a day, so 400 million feed loads a day, with peaks at 3 times the average.
- Posting: 5 million posts a day, peaking at 3 times the average.
- Followers: median 150, 99th percentile 5,000, maximum 20 million.
- Reactions: 500 million a day.
- Latency: feed first page p99 under 400 ms on the server. Next pages p99 under 250 ms.
- Freshness: a new post is in 95% of followers' feeds within 10 seconds, except for accounts with very large followings, where 60 seconds is acceptable. Removals take effect within 30 seconds.
- Availability: 99.95% for feed loads. If ranking or personalisation fails, members still get a feed.
- Cost: the feed's infrastructure budget is £350k a month.

## Constraints

- Two teams (14 engineers) for the feed, plus the ML team for ranking. The new feed must be live within 9 months.
- The existing stores (PostgreSQL, Kafka, Redis, the graph service) are preferred. Adding a new database type needs a strong case.
- Ranking features must come from a shared feature store (a service that computes and serves model inputs) the ML team is building. It will serve online features with a p99 of 15 ms for batched lookups.
- Data stays in the EU and US regions it lives in today. Each member is homed in one region.
- The rollout must be gradual and reversible, with the old feed kept as a fallback.

## Deliverables

### 1. Capacity estimates

Estimate read and write rates, fan-out volume (how many feed entries get written when posts are copied to followers), storage and cache size, with the arithmetic shown.

### 2. Fan-out strategy

Choose how posts reach feeds and how very large accounts are handled. The options are fan-out on write (copy each new post into every follower's feed when it's posted), fan-out on read (gather posts from everyone a member follows when they open the feed) or a hybrid.

### 3. Storage

Describe where posts, feed entries, counts and the social graph live, and how they're partitioned.

### 4. Ranking pipeline

Describe how candidates are gathered, scored and ordered within the latency budget, and how pagination stays stable.

### 5. Caching

Describe what's cached at each layer, how it's invalidated, and how you avoid stampedes and hot keys.

### 6. Failure modes

Describe what happens when parts of the system fail or slow down, and how members still get a feed.

## Rubric

### Requirements and estimates

Are the numbers right, and do they drive the design?

- **1:** No estimates, or numbers that don't follow from the requirements.
- **2:** Read and write rates estimated, but not fan-out volume or cache size.
- **3:** Feed reads per second, posts per second, fan-out writes per second and cache memory estimated, with the arithmetic shown.
- **4:** As 3, plus the estimates are used to make decisions: the fan-out threshold, how many post ids to keep per member, and the cost of the ranking calls at peak.

### Core design

Is the fan-out and storage design right for this follower distribution?

- **1:** Pure fan-out on read from the posts database, as today.
- **2:** Pure fan-out on write, including the 20-million-follower accounts.
- **3:** A hybrid: push to ordinary followers' feed caches, pull for large accounts at read time, with feed entries stored as post ids.
- **4:** As 3, plus a reasoned threshold, fan-out only to recently active members, removals handled, and a clear source of truth from which feeds can be rebuilt.

### Ranking and freshness

Does the ranking fit the latency budget, and does the feed stay fresh and stable?

- **1:** Ranking not considered, or the model scores every post for every request.
- **2:** Ranking at request time with no budget or candidate limits.
- **3:** Candidate generation, a light first-pass ranker and the heavy model on a few hundred candidates, with a latency budget per stage.
- **4:** As 3, plus a stable pagination design (a snapshot of the ranked list, or a cursor: a marker the client sends back to say where the last page ended), a "new posts" prompt instead of re-ranking under the member, and live counts handled separately from the ranked list.

### Trade-offs

Are the alternatives and their costs explicit?

- **1:** No alternatives.
- **2:** Lists push and pull without choosing.
- **3:** Compares push, pull and hybrid on write volume, read latency and freshness, and chooses with reasons.
- **4:** As 3, plus the trade-offs in ranking (quality versus latency and cost) and in caching (memory versus recomputation), and what would change at 10 times the scale.

### Failure modes and operability

Does the design keep serving when things go wrong?

- **1:** Not considered.
- **2:** Generic retries and replicas.
- **3:** Fallbacks for ranking, the feature store and cache loss, and fan-out lag monitored.
- **4:** As 3, plus a degraded but complete feed path (chronological from the cache), protection against a cold-cache stampede, the large-account burst handled, and the metrics that show feed health.

### Delivery and cost

Can it be built by these teams in 9 months and run within budget?

- **1:** No plan or cost.
- **2:** A cost figure with no breakdown.
- **3:** A phased plan with a shadow and gradual rollout, and a cost estimate by component.
- **4:** As 3, plus the levers that move cost (active-member fan-out, cache size, ranking candidates) and how success is measured (latency, freshness, engagement).

## Hints

1. Work out the fan-out volume if every post is pushed to every follower. Then work it out without the largest 0.1% of accounts.
2. Most of the 120 million members don't open the app on a given day. Whose feeds need to be kept up to date?
3. The model takes 40 ms for 100 candidates. How many candidates can you afford to score in the latency budget, and how do you choose them?
4. If the ranked list changes every time a member scrolls, what happens to pagination?
5. When the ranking service is down, what's the simplest feed you can still serve?

## Reference Solution

The design is a **hybrid fan-out**. Posts from ordinary accounts are pushed into the feed lists of recently active followers. Posts from large accounts are pulled at read time from a small, heavily cached "recent posts" list. The read path gathers candidates from both, ranks them in **two stages** within a fixed budget, and stores the ranked result as a **per-session snapshot** so scrolling is stable. Feed lists hold only post ids and can be rebuilt from the posts store and the graph, so losing them degrades the feed rather than losing data.

```mermaid
flowchart TB
  subgraph write[Write path]
    app1[Member posts] --> ps[(Posts DB<br/>sharded by author)]
    ps --> k[[Kafka post events]]
    k --> fo[Fan-out workers]
    g[Graph service] --> fo
    fo -->|ordinary authors| fl[(Feed lists<br/>Redis, post ids)]
    k --> rp[(Recent posts per<br/>large author)]
  end
  subgraph read[Read path]
    app2[Member opens feed] --> fs[Feed service]
    fs --> fl
    fs --> rp
    fs --> rec[Recommended candidates]
    fs --> rk[Ranking: light ranker,<br/>then model on top 150]
    fst[(Feature store)] --> rk
    rk --> snap[(Session snapshot<br/>ranked ids)]
    fs --> pc[(Post cache)] --> ps
  end
  k --> cnt[Count aggregator] --> cc[(Live counts)]
  cc -.->|push or poll| app2
```

### Capacity estimates

| Quantity | Arithmetic | Result |
|---|---|---|
| Feed loads | 400M a day ÷ 86,400 s | about 4,600/s on average, **about 14,000/s at peak** |
| Next-page requests | about 1.5 per load | about 21,000/s at peak, served from snapshots |
| Posts | 5M a day ÷ 86,400 | about 60/s, **about 175/s at peak** |
| Naive fan-out on write | 5M posts × a mean of about 400 followers (heavy-tailed) | 2 billion feed inserts a day, and one large-account post alone means 20M writes |
| Fan-out after the hybrid rules | accounts above 10,000 followers pulled instead, which cuts the mean to about 180. Then only members active in the last 14 days, about 60% | 5M × about 105 = **about 525M inserts a day, 6,000/s average, 18,000/s peak** |
| Feed list memory | about 75M members active in 14 days × 300 entries × about 24 bytes (post id, author id, time, flags), about doubled by Redis overhead | about 1.1 TB, **about 2.2 TB with a replica** |
| Post cache | posts from the last 3 days: 15M × 2 KB | about 30 GB, plus hot older posts |
| Posts storage | 5M a day × 2 KB | 10 GB a day, about 3.6 TB a year, plus indexes |
| Ranking work | 14,000 first pages/s × 150 candidates on the heavy model | about 2.1M scores a second at peak. At about 2,500 scores per CPU core per second (40 ms per 100), **about 850 cores** at peak plus headroom |
| Counts | 500M reactions a day | about 6,000/s, aggregated before writing |

These numbers set the design: the 10,000-follower threshold and the 14-day activity window keep fan-out writes affordable, 300 entries is enough for several sessions of scrolling, and the ranking cost decides how many candidates reach the heavy model.

### Fan-out strategy

**Hybrid:**

- **Push for ordinary authors** (10,000 followers or fewer, about 99.9% of authors): a fan-out worker consumes the post event, pages through the author's followers from the graph service, skips members inactive for 14 days, and appends the post id to each follower's feed list (a capped sorted set of 300 entries).
- **Pull for large authors** (above 10,000 followers): their posts go only to a **recent-posts list** per author. At read time, the feed service fetches the recent lists of the large authors a member follows (typically a few dozen) and merges them in.
- **Inactive members** get no pushes. When one returns, their feed list is **rebuilt on read**: fetch recent posts from everyone they follow (from the author recent-post indexes), merge, and write the list. That first load is slower (about 1 second), which is acceptable for a returning member.

**Why the threshold is 10,000:** a post from a 10,000-follower account is about 6,000 writes after the activity filter, done in under a second by the worker pool. Above that, writes grow without limit while each large account is followed by many people, which makes pull efficient: one cached list serves millions of readers.

**Freshness:** fan-out runs in parallel workers per partition, with large follower lists split into chunks of 1,000 so one popular author doesn't block a partition. Kafka consumer lag is the freshness metric: the target is 95% of fan-outs complete within 10 seconds. Pulled posts are fresh by construction (read time), subject to a 30-second cache.

### Storage

| Data | Store | Partitioning | Source of truth? |
|---|---|---|---|
| Posts | Existing PostgreSQL, sharded by author id | Post ids are 64-bit, time-ordered ids with the shard number in them, so a batch of ids can be fetched from the right shards in parallel | **Yes** |
| Author recent-post index | `(author_id, created_at)` index in PostgreSQL, plus a Redis list of the latest 100 posts for large authors | By author | Derived |
| Feed lists | Redis Cluster sorted sets, key `feed:{memberId}` | Hash slots by member id | **No**: rebuildable from the graph and author indexes |
| Session snapshots | Redis, key `snap:{memberId}:{sessionId}`, TTL (time to live: the entry expires after) 30 minutes | By member id | No |
| Social graph | Existing graph service | As today | Yes |
| Counts | Aggregated by a stream processor, stored in Redis, written back to PostgreSQL every few minutes | By post id | Yes, after write-back |
| Removed posts and blocks | Post status in the posts store and post cache, block lists per member | | Yes |

Keeping feed lists out of the source of truth is what makes them cheap: no durable writes for 525M inserts a day, and a lost Redis node means rebuilding some members' lists, not losing data.

### Ranking pipeline

**Budget for the first page (p99 400 ms):** candidate gathering 60 ms, post hydration and filtering 40 ms, feature lookup 15 ms, light ranker 15 ms, heavy model 70 ms, snapshot write and response 30 ms, leaving about 170 ms of margin for tail latency.

1. **Candidate generation** (in parallel): the member's feed list (up to 300 ids), recent posts from followed large authors (up to 200), and recommended candidates from the recommendation service (up to 200). About 500–700 candidates.
2. **Filtering:** remove posts already seen (a per-member seen set, kept for 7 days), deleted or moderated posts, and posts from blocked members. This read-time filter is what makes removals take effect within seconds, without waiting to clean every feed list.
3. **Light ranker:** a cheap model (for example gradient-boosted trees on about 20 features) scores all candidates in about 10 ms and keeps the top 150.
4. **Heavy model:** batched feature lookups from the feature store, then the ML team's model scores 150 candidates. Run on a dedicated ranking service with batching across requests.
5. **Business rules:** diversity (no more than 2 posts in a row from one author), the 20% cap on recommended posts, and boosts for very fresh posts from close connections.
6. **Snapshot:** the ordered list of about 150–200 ids is stored as the session snapshot. The first 10 are hydrated and returned.

**Pagination:** next pages read the snapshot with an **offset cursor** (`snapshotId`, position). No re-ranking happens while the member scrolls, so nothing is duplicated or skipped. When the snapshot runs out, a new round of ranking excludes everything already shown.

**New posts while reading:** the app checks (or is told over its open connection) how many new candidates have arrived since the snapshot was taken, and shows a "new posts" prompt. Tapping it, or pulling to refresh, creates a new snapshot. The feed never re-orders under the member's thumb.

**Live counts** are separate from ranking: the client sends the ids of posts on screen, and gets counts every 10 seconds (or pushed over the existing connection for posts that are trending).

### Caching

| Layer | What | Invalidation | Hot-spot protection |
|---|---|---|---|
| CDN | Media, and nothing personalised | Versioned URLs | |
| Feed service, in process | Recent-post lists of the largest authors (top 10,000 by followers), 2–5 second TTL | Expiry. A 5-second delay on large-author posts is within the 60-second target | Stops millions of readers all hitting one Redis key, the hot-key problem that brings down today's shard |
| Post cache (Redis) | Post objects by id, for the last 3 days and hot older posts | Write-through on edit, delete marks a tombstone | Read replicas for very hot posts. Request coalescing in the feed service so concurrent misses for one post cause one database read |
| Feed lists (Redis) | Post ids per active member | Appended by fan-out, capped at 300. Not invalidated on delete: the read-time filter handles removals | Spread by member id, so no single hot key |
| Session snapshots (Redis) | Ranked ids per session | TTL 30 minutes | |
| Counts (Redis) | Reaction and comment counts | Updated by the aggregator every 1–2 seconds | Aggregating in the stream processor turns 50,000 reactions a second on a viral post into one write a second |

**Stampede protection:** on a cold start or a lost cache node, thousands of members can need rebuilds at once. The feed service limits concurrent rebuilds per node, serves a simpler feed while waiting (below), and uses a lock per member so the same member's list isn't rebuilt twice in parallel. Cache TTLs carry random jitter.

### Failure modes

| Failure | Effect | Response |
|---|---|---|
| Ranking service slow or down | First pages miss their budget | A **timeout at the end of its 70 ms budget** on the heavy model, then fall back to the light ranker's order. If that fails too, a **chronological** feed from the same candidates. Members always get a feed |
| Feature store slow | Heavy model has no features | Score with the features that arrived, or fall back to the light ranker, which uses only cheap features carried with the candidates |
| Fan-out lag (Kafka backlog after an incident) | Feeds go stale | Alert on consumer lag above 30 seconds. Scale workers. Temporarily raise the pull threshold so more authors are pulled at read time, which removes write load immediately |
| Redis node with feed lists lost | Some members' lists empty | Rebuild on read with a concurrency limit. Meanwhile serve recent posts from followed large authors plus recommendations |
| Posts database shard slow | Hydration misses | Post cache covers most reads. Drop candidates that can't be hydrated within the budget rather than waiting |
| A huge account posts | Millions of readers want one post | It's a pulled author, so no fan-out burst. In-process caching of its recent list protects Redis |
| Graph service down | Fan-out can't find followers, and rebuilds fail | Fan-out events wait in Kafka and catch up later. Existing feed lists keep serving |
| A bad model release | Engagement drops | Ranking models released behind flags with an online A/B comparison, and instant rollback to the previous model |

**Health metrics:** feed p99 by page, the share of feeds served by each fallback level, fan-out lag (p95 time from post to feed list), removal latency, empty-feed rate, and engagement per session.

### Delivery and cost

**Plan (9 months):**

| Months | Work |
|---|---|
| 1–2 | Post ids with shard bits, author recent-post indexes, fan-out workers writing feed lists **in shadow** (not read yet). Capacity tests of Redis |
| 3–4 | Feed service read path with chronological ordering, snapshots and the read-time filters. Internal staff use the new feed |
| 5–6 | Light ranker and heavy model integration with the feature store, latency tuning, fallbacks, counts aggregator |
| 7 | Shadow comparison against the old feed, then 1% of members, then 10%, comparing latency, freshness and engagement |
| 8–9 | Ramp to 100% by region, with the old feed path kept as a fallback until the end |

**Monthly cost estimate**

| Component | Per month |
|---|---|
| Redis for feed lists, snapshots and seen sets (about 2.5 TB with replicas) | £35k |
| Post cache and counts (Redis) | £15k |
| Fan-out workers and Kafka capacity | £20k |
| Feed service compute | £40k |
| Ranking service (about 1,000 cores at peak with autoscaling) | £45k |
| Feature store serving (shared with ML, the feed's share) | £30k |
| Posts PostgreSQL (existing, with read replicas) | £60k |
| Stream processing for counts | £15k |
| Cross-zone traffic, observability | £30k |
| **Total** | **about £290k**, inside £350k |

**Levers:** the activity window for fan-out (14 days versus 30 changes feed memory by about a third), entries per feed list, the number of candidates that reach the heavy model, and the pull threshold.

### Trade-offs taken

- **Hybrid over pure push or pure pull:** pure push can't handle 20-million-follower accounts, and pure pull is today's slow design. The hybrid costs some complexity at read time (merging two sources).
- **Fan-out only to active members:** saves about 40% of writes and memory, at the cost of a slower first feed for returning members.
- **Feed lists as a rebuildable cache:** much cheaper than durable storage, at the cost of rebuild load after failures, which needs a concurrency limit.
- **Two-stage ranking with a snapshot per session:** keeps ranking inside the budget and pagination stable, at the cost of not re-ranking mid-scroll.
- **Read-time filtering for removals:** removals take effect in seconds without rewriting feed lists, at the cost of a lookup per candidate.
- **At 10 times the scale:** precompute ranked candidates offline for the most active members, move heavy-model scoring to GPUs (graphics processors, much faster for model inference) with cross-request batching, and consider per-region graph replicas to keep fan-out local.

## Common Mistakes

- Pushing every post to every follower, including accounts with millions of followers.
- Pulling from the posts database on every feed load, which is today's design and today's problem.
- No numbers, or numbers that never influence the design.
- Running the heavy model on every candidate with no budget.
- Re-ranking on every page, so scrolling shows duplicates or skips posts.
- Treating the feed cache as the source of truth, so a lost node loses feeds.
- No fallback when ranking fails, so a model outage becomes a feed outage.
- Forgetting removals and blocks, which must take effect quickly in every feed.
- Hot keys: millions of readers on one large author's data, or counts on a viral post.
