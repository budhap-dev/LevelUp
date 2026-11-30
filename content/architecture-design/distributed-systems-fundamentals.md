---
id: distributed-systems-fundamentals
title: "Distributed Systems Fundamentals"
group: architecture-design
tags: [distributed-systems, consensus, clocks, replication]
level: Architect
estimatedMinutes: 90
related: [system-design, resilience-patterns, databases-sql-nosql, messaging-event-streaming]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- A **distributed system** is a set of computers (**nodes**) that work together over a network, such as a replicated database or a cluster of services. On a network, **partial failure** is normal: some nodes or links fail while others carry on, and from the outside you often can't tell a slow node from a dead one. Almost every technique in this topic exists because of that uncertainty.
- **Machines don't share a clock.** Each server's clock drifts and gets corrected, sometimes jumping backwards, so never use clock times from different machines to decide which event happened first. Use **logical clocks** (counters passed along with messages) instead, or a system like Google Spanner that measures its clock error and waits it out.
- **Consensus** is how a group of nodes agrees on one sequence of decisions even when some of them crash. Algorithms such as **Raft** and **Paxos** need a **majority** to agree, so 3 nodes survive 1 failure and 5 survive 2. They power etcd (the store behind Kubernetes), ZooKeeper and most strongly consistent databases. Use one of these; never write your own.
- **A lock with an expiry time isn't safe on its own.** The holder can freeze (for example, during garbage collection), lose the lock without knowing it, and then write anyway. Protect writes with a **fencing token**, a number that increases each time the lock is granted and that storage checks before accepting a write.
- **Exactly-once delivery is impossible** over an unreliable network. What you can build is an **effect that happens once**: deliver at least once, and make processing safe to repeat (idempotent). Be precise about which guarantee you mean (linearizable, serializable, eventual), because vendors often aren't.

## Core Concepts

### Why this topic matters

The System Design topic tells you to "add replicas", "elect a leader" and "use a lock". This topic explains what makes those things hard, and what tools like etcd, ZooKeeper, Kafka and CockroachDB actually do underneath. You need it when you:

- choose between databases that promise different kinds of consistency;
- run a job that must only ever execute on one server at a time;
- debug duplicate or out-of-order events after a network outage;
- operate infrastructure such as Kubernetes, whose control plane depends on a small consensus cluster.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Node | One machine or process taking part in the system. |
| Replica | A node that holds a copy of the same data as other nodes. |
| Leader / follower | In many systems, one node (the **leader**) decides the order of writes and the others (**followers**) copy it. |
| Network partition | A network failure that splits nodes into groups that can't talk to each other, while each group keeps running. |
| Quorum, majority | The minimum number of nodes that must agree for a decision to count. Usually a majority: more than half. |
| Consensus | A protocol that lets nodes agree on one value, or one ordered list of values, despite failures. |
| Log (replicated log) | An ordered, append-only list of commands. If every replica applies the same log in the same order, they end up in the same state. |
| Lease | A lock that expires automatically after a set time unless the holder renews it. |
| GC pause | **Garbage collection**: a language runtime (Java, .NET, Node.js) stopping your program briefly, occasionally for seconds, to free unused memory. Your code doesn't notice it was frozen. |
| NTP | Network Time Protocol: how servers keep their clocks roughly in sync with a reference time source. |
| Idempotent | Safe to repeat: doing it twice has the same effect as doing it once. |
| Split brain | Two nodes both believe they're the leader and both accept writes, so the data diverges. |

### Partial failure and the system model

On one machine, a function call either returns or crashes the whole program. Across a network, a request can be lost, delayed, duplicated or reordered, and so can its reply. When a call times out, there are three possibilities:

1. The request never arrived.
2. The remote node processed it, and the reply was lost.
3. The remote node is still processing it.

The caller can't tell which one happened. Imagine a payment request that times out: retrying might charge the customer twice, and not retrying might mean they were never charged. That is why retries need idempotency, and why "did my write happen?" must be answered by the protocol (for example, by looking up a request id), not by the network.

Algorithms are designed and proven against a **system model**, a stated set of assumptions about what can go wrong. When you evaluate an algorithm or a database's claims, check which model it assumes:

| Assumption | Options | What real systems assume |
|---|---|---|
| Timing | **Synchronous** (messages always arrive within a known time) · **partially synchronous** · **asynchronous** (no time limit at all) | Partially synchronous: usually fast, but occasionally very slow (GC pauses, network congestion) |
| Node faults | **Crash-stop** (a failed node never returns) · **crash-recovery** (it restarts with what was on disk) · **Byzantine** (a node may behave arbitrarily, even lie) | Crash-recovery |
| Network | Reliable · **fair-loss** · arbitrary | Fair-loss: messages may be dropped, duplicated or reordered, but retries eventually get through |

A famous result shows why timing matters. The **FLP result** (named after Fischer, Lynch and Paterson, 1985) proves that in a fully asynchronous system, no algorithm can *guarantee* that nodes will reach agreement if even one node might crash. You simply can't tell a crashed node from a slow one. Practical algorithms such as Raft get around this by using timeouts. They are always **safe** (they never decide two conflicting things), but they are only **live** (they actually make progress) while the network behaves well enough to elect a leader.

### The eight fallacies of distributed computing

In the 1990s, Peter Deutsch and colleagues at Sun Microsystems listed eight assumptions that developers new to networked systems wrongly make (James Gosling added the eighth):

1. The network is reliable.
2. Latency (delay) is zero.
3. Bandwidth is infinite.
4. The network is secure.
5. The topology (which machines exist and where) doesn't change.
6. There is one administrator.
7. Transport cost is zero.
8. The network is **homogeneous** (all one kind of hardware and software).

Three cause most production incidents: reliability, latency and changing topology. They lead to retries without idempotency, "chatty" designs that make dozens of network calls per request, and hard-coded IP addresses.

### Time and ordering

**The problem:** two users edit the same document on different servers, and you want to keep the later edit. Which one was later?

**Physical clocks can't answer reliably.** NTP keeps servers within a few milliseconds of each other on a good day, and tens or hundreds of milliseconds on a bad one. A clock can also jump *backwards* after an NTP correction or when a virtual machine is moved to another host. Two rules follow:

- Measure durations with a **monotonic clock**: one that only ever moves forward, such as `performance.now()` or `process.hrtime.bigint()` in Node.js. Never subtract two `Date.now()` values.
- Never use timestamps from different machines to decide which write came last. **Last-write-wins** (keep whichever version has the latest timestamp) silently drops data when clocks disagree.

**Logical clocks** order events without trusting physical time. They are counters that travel with messages.

A **Lamport clock** (Leslie Lamport, 1978) is one counter per node. The node increments it on every event, attaches it to every message, and on receiving a message jumps its own counter past the sender's. That guarantees: if event `a` could have influenced event `b` (it **happened before** `b`, also called being **causally before** it), then `L(a) < L(b)`. The converse isn't true: a smaller number doesn't prove that `a` happened first, because the two events might be unrelated.

```ts
// Lamport clock: a counter per node, updated on every local event, send and receive.
class LamportClock {
  private time = 0;
  tick(): number { return ++this.time; }                  // local event or send
  receive(remote: number): number {                        // on message receipt
    this.time = Math.max(this.time, remote) + 1;
    return this.time;
  }
}
// Tie-break equal timestamps with the node id to get a deterministic total order.
```

A **vector clock** keeps one counter *per node* (a small map such as `{A: 3, B: 1}`). Comparing two vectors tells you whether one event came before the other, or whether they are **concurrent**: neither node had seen the other's event. Concurrent writes to the same data are genuine conflicts that need a merge rule, and only a vector clock can detect them.

```ts
type VClock = Record<string, number>;

type Order = 'before' | 'after' | 'equal' | 'concurrent';

function compare(a: VClock, b: VClock): Order {
  let aLess = false, bLess = false;
  for (const node of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[node] ?? 0, y = b[node] ?? 0;
    if (x < y) aLess = true;
    if (y < x) bLess = true;
  }
  if (aLess && bLess) return 'concurrent';   // neither saw the other: a real conflict
  if (aLess) return 'before';
  if (bLess) return 'after';
  return 'equal';
}
```

A **hybrid logical clock (HLC)** combines a physical timestamp with a logical counter. It stays close to real time, so it's human-readable and works for queries such as "writes between 10:00 and 10:05", but it still respects causality. CockroachDB and YugabyteDB use HLCs.

**Google Spanner's TrueTime** takes a different route. GPS receivers and atomic clocks in every data centre let it report the current time as an interval, `[earliest, latest]`, that is guaranteed to contain the true time. Before a commit becomes visible, Spanner *waits out* that uncertainty, typically a few milliseconds. As a result, the order of commits matches real-time order everywhere in the world, a guarantee called **external consistency**.

### Worked example: a hybrid logical clock

An HLC timestamp is a pair `(wall, logical)`. `wall` is the largest physical time the node has seen, from its own clock or from any message it received. `logical` is a counter that breaks ties while physical time hasn't moved past `wall`. The rules come from Kulkarni et al. (2014):

```ts
// Hybrid logical clock. Timestamps compare by wall first, then logical.
type HLC = { wall: number; logical: number };

class HybridClock {
  private last: HLC = { wall: 0, logical: 0 };
  constructor(private physicalNow: () => number = Date.now) {}

  /** Local event or send. */
  now(): HLC {
    const pt = this.physicalNow();
    this.last = pt > this.last.wall
      ? { wall: pt, logical: 0 }                                  // physical time moved on
      : { wall: this.last.wall, logical: this.last.logical + 1 }; // it hasn't: count
    return { ...this.last };
  }

  /** On receiving a message stamped `remote`. Production code also rejects a `remote.wall` too far ahead (the maximum offset). */
  receive(remote: HLC): HLC {
    const pt = this.physicalNow();
    const wall = Math.max(this.last.wall, remote.wall, pt);
    let logical = 0;                                                // physical time is ahead of everything seen
    if (wall === this.last.wall && wall === remote.wall) logical = Math.max(this.last.logical, remote.logical) + 1;
    else if (wall === this.last.wall) logical = this.last.logical + 1;
    else if (wall === remote.wall) logical = remote.logical + 1;
    this.last = { wall, logical };
    return { ...this.last };
  }
}
```

Trace it with node B's clock running 2 ms behind node A's:

| Step | Node | Physical clock | Event | HLC |
|---|---|---|---|---|
| 1 | A | 100 | Writes `x`, sends it to B | `(100, 0)` |
| 2 | B | 98 | Receives A's message | `(100, 1)`: the remote wall time wins, so the counter continues from A's |
| 3 | B | 99 | Overwrites `x` | `(100, 2)`: physical time is still behind, so only the counter moves |
| 4 | B | 101 | Writes `y` | `(101, 0)`: physical time has caught up, so the counter resets |

B's overwrite in step 3 is correctly ordered after A's write. Last-write-wins on raw clock times would have compared 99 with 100 and silently kept A's *older* value. A Lamport clock would also order the two correctly, but its numbers have no relation to real time. An HLC stays within the clock offset of real time, so its timestamps stay readable and usable in time-range queries.

### Consistency models, precisely

**The problem:** vendors and colleagues say "strongly consistent" to mean very different things. These are the precise terms. The key distinction is between guarantees about *single objects* (one key or row) and guarantees about *transactions* (groups of reads and writes over many objects).

| Model | Guarantee | Example |
|---|---|---|
| **Linearizability** | Each operation on a *single object* appears to happen instantly at one moment between when it starts and when it finishes. Once a write completes, every later read sees it | etcd reads (default), a ZooKeeper `sync` then read, a single-leader database reading from the leader |
| **Serializability** | *Transactions* over many objects behave as if they ran one at a time, in *some* order. That order needn't match real time | PostgreSQL `SERIALIZABLE` isolation level |
| **Strict serializability** | Serializable, and the order matches real time | Spanner, FoundationDB. CockroachDB is serializable with linearizable single-key operations, but not strictly serializable across keys |
| **Causal** | Operations that are causally related (one could have influenced the other) are seen in the same order everywhere. Unrelated ones may appear in different orders | Collaboration tools, social feeds with comment threads |
| **Eventual** | If writes stop, all replicas end up the same | DNS, Dynamo-style stores at low quorum settings |

Linearizability is a *recency* guarantee about single objects: you never read old data. Serializability is an *isolation* guarantee about transactions: concurrent transactions don't interfere. People confuse the two constantly.

### Quorums

**The problem:** with data copied to several nodes, how many must confirm a write before it counts? And how many must you ask when reading, to be sure you see it?

With **majority quorums**, a cluster of `n = 2f + 1` nodes tolerates `f` failures. Any two majorities overlap in at least one node: in a 5-node cluster, any two groups of 3 share at least one member. So a newly elected leader always meets at least one node that saw the last committed write.

| Nodes | Majority | Failures tolerated |
|---|---|---|
| 3 | 2 | 1 |
| 4 | 3 | 1 (no gain over 3, and one more machine to fail) |
| 5 | 3 | 2 |
| 7 | 4 | 3 (each write waits for more acknowledgements, so latency rises) |

**Leaderless replication** works differently. Used by Amazon's Dynamo design, Cassandra and Riak, it lets the client talk to the replicas directly, with no leader. With `N` replicas, a write succeeds once `W` of them confirm it, and a read asks `R` of them. If `W + R > N`, the replicas read always overlap the replicas written. The guarantee is weaker than it looks, though, for reasons covered in the interview questions: substitute nodes during failures (**sloppy quorums**), concurrent writes, writes that failed after partly succeeding, and clock-based conflict resolution can all return stale or lost data.

### Consensus and replicated logs

**The problem:** you want several replicas to behave like one reliable machine. If they all start in the same state and apply the same commands in the same order, they stay identical. This is called **state-machine replication**. Consensus algorithms agree on that *ordered log of commands*, even while some nodes crash and restart.

- **Paxos** (by Leslie Lamport) is proven and widely implemented, for example in Google's Chubby lock service and in Spanner. It is notoriously hard to understand and to implement correctly from the paper.
- **Raft** (Ongaro and Ousterhout, 2014) was designed to be understandable. It splits the problem into three parts: electing a leader, replicating the log, and the safety rules that tie them together. etcd, Consul, CockroachDB, TiKV and Kafka's KRaft mode use it. Kafka 4.0 (2025) removed its old dependency on ZooKeeper entirely.
- **ZAB** (ZooKeeper Atomic Broadcast) is ZooKeeper's own protocol, similar in spirit to Raft.

**Byzantine fault tolerance** handles nodes that may lie or act maliciously. It needs `3f + 1` nodes to survive `f` faulty ones, and it belongs to blockchains and some aerospace systems. Inside a company's data centre you normally assume nodes crash rather than lie, and keep malicious nodes out with authentication.

### Leases, locks and fencing

**The problem:** a nightly billing job runs on three servers for redundancy, but only one may bill customers at a time. You need a distributed lock.

A **lease** is a lock with an expiry, so if the holder crashes, the lock frees itself instead of blocking everyone forever. The danger is that the holder can be **paused** for longer than the lease without knowing it, for example by a long GC pause, a frozen virtual machine or a stalled disk. Meanwhile the lease expires and another server takes it. When the first server wakes up, it still believes it holds the lock, carries on writing, and corrupts data.

The fix is a **fencing token**: a number that increases every time the lock is granted (etcd calls it the *revision*, ZooKeeper the `zxid`). Every write carries its token, and the *storage* layer rejects any write carrying a lower token than one it has already seen. The paused server's old token is now too low, so its writes bounce.

```ts
// Storage side: reject writes from a stale lock holder.
async function writeWithFence(key: string, value: string, fencingToken: bigint) {
  const result = await db.query(
    `UPDATE resources
        SET value = $2, last_token = $3
      WHERE key = $1 AND last_token < $3`,
    [key, value, fencingToken],
  );
  if (result.rowCount === 0) throw new Error('Stale fencing token: lock was lost');
}
```

This is the core of Martin Kleppmann's 2016 critique of **Redlock**, a popular algorithm for building locks out of Redis keys with expiry times (TTLs). It provides no fencing token. So it's fine for *efficiency*, where an occasional duplicate only wastes work, but unsafe for *correctness*, where a duplicate corrupts data.

### Failure detection

**The problem:** a leader must be replaced when it dies. But how do the other nodes know it's dead, rather than just slow?

They can't know for certain. Every failure detector is a timeout in disguise. A short timeout gives fast failover but **false positives**: you declare a slow node dead, the old leader is in fact still running, and you get split brain. A long timeout means slow recovery. Better options:

- **Phi accrual detectors**, used by Cassandra and Akka, output a *level of suspicion* rather than a yes/no answer. It's based on how unusual the current silence is, compared with the node's normal heartbeat timing.
- **Gossip and SWIM protocols** spread membership information from node to node, the way gossip spreads. Before declaring a node dead, they use **indirect probes**: asking other nodes "can *you* reach node C?". That way, one bad network link doesn't get a healthy node evicted.
- **Split brain** is prevented by requiring a quorum before any node may act as leader. For shared resources such as a disk, it's also prevented by fencing. The old leader is cut off forcibly, sometimes called **STONITH** ("shoot the other node in the head"), which means powering it off.

## How It Works

### Raft roles

In Raft, every node is in one of three roles. A **follower** passively copies the leader. A **candidate** is asking for votes to become leader. The **leader** handles all client writes. Time is divided into numbered **terms**, and each term has at most one leader. The leader sends regular **heartbeats** (small "I'm alive" messages). A follower that stops hearing them starts an election.

```mermaid
stateDiagram-v2
  [*] --> Follower
  Follower --> Candidate: election timeout, no heartbeat
  Candidate --> Leader: votes from a majority
  Candidate --> Follower: sees a leader or a higher term
  Candidate --> Candidate: split vote, new term after random timeout
  Leader --> Follower: sees a higher term
```

### Raft log replication

How one write travels through a three-node Raft cluster. The leader adds the command to its log and sends it to the followers with `AppendEntries` (Raft's replication message). The write counts as **committed**, and safe to acknowledge, once a majority has stored it.

```mermaid
sequenceDiagram
  participant C as Client
  participant L as Leader (term 7)
  participant F1 as Follower 1
  participant F2 as Follower 2
  C->>L: SET x=5
  L->>L: Append entry at index 42, term 7
  par Replicate
    L->>F1: AppendEntries(index 42, prevIndex 41, prevTerm 7)
    L->>F2: AppendEntries(index 42, prevIndex 41, prevTerm 7)
  end
  F1-->>L: Success
  Note over L: Majority (leader + F1) has index 42, so it is committed
  L->>L: Apply x=5 to the state machine
  L-->>C: OK
  F2-->>L: Success (late, still fine)
  L->>F1: Next heartbeat carries commitIndex 42
  L->>F2: Next heartbeat carries commitIndex 42
```

The key safety rules:

1. **Terms** are numbered periods of leadership. Any message carrying a higher term makes the receiver step down to follower, which is how an outdated leader is removed.
2. **Randomised election timeouts** (the paper suggests 150–300 ms) mean followers rarely all start elections at the same moment, so split votes are rare.
3. **The election restriction:** a node only votes for a candidate whose log is at least as up to date as its own. That guarantees a new leader already has every committed entry.
4. **Log matching:** a follower accepts a new entry only if its previous entry matches the leader's (`prevIndex`, `prevTerm`). If it doesn't, the leader steps back through the log until they agree, then overwrites the follower's mismatched entries.

### Linearizable read with ReadIndex

Reads have a trap. A leader that has been cut off from the others may not know that a new leader has been elected, and could answer with stale data. **ReadIndex** is Raft's cheap way for a leader to prove it is still the leader before answering a read.

```mermaid
sequenceDiagram
  participant C as Client
  participant L as Leader (term 7)
  participant F1 as Follower 1
  participant F2 as Follower 2
  %% step: A client asks the leader for x. The leader can't simply answer from memory, because a newer leader may already exist on the other side of a network partition.
  %% step: It notes its commit index (42) as the read index. It has already committed an entry in term 7 (every new leader writes an empty "no-op" entry for this reason), so index 42 covers every acknowledged write.
  %% step: To prove it is still the leader, it sends a round of heartbeats in term 7.
  %% step: The same heartbeat goes to the second follower. Nothing is written to disk.
  %% step: Follower 1 accepts term 7. Together with the leader that is a majority, so no newer leader can have been elected before this point.
  %% step: The leader waits until it has applied everything up to index 42, then reads x locally.
  %% step: The reply is linearizable (guaranteed up to date) for the cost of one network round trip and no log write. A lease read skips even the round trip, by trusting that clocks drift only a bounded amount.
  C->>L: GET x
  Note over L: readIndex = commitIndex = 42
  par Confirm leadership
    L->>F1: Heartbeat (term 7)
    L->>F2: Heartbeat (term 7)
  end
  F1-->>L: Ack (term 7)
  Note over L: Majority confirmed. Wait until applied index ≥ 42
  L-->>C: x = 5
```

A follower can serve the same kind of read. It asks the leader for the read index, waits until it has applied that index itself, and answers locally. That spreads read load across the cluster without giving up linearizability.

### Fencing a paused lock holder

The fencing-token idea from Core Concepts, step by step. Worker A pauses and loses its lease. Worker B takes over with a higher token. When A wakes up and tries to write, storage rejects it.

```mermaid
sequenceDiagram
  participant A as Worker A
  participant B as Worker B
  participant Lock as Lock service
  participant S as Storage
  A->>Lock: Acquire lease
  Lock-->>A: Granted, token 33
  Note over A: Long GC pause, lease expires
  B->>Lock: Acquire lease
  Lock-->>B: Granted, token 34
  B->>S: Write with token 34
  S-->>B: OK, highest token is now 34
  Note over A: Wakes up, still thinks it holds the lock
  A->>S: Write with token 33
  S-->>A: Rejected, 33 is lower than 34
```

## When to Use / Trade-offs

Some products in the table may be unfamiliar. **etcd**, **ZooKeeper** and **Consul** are small consensus-based stores for coordination data (configuration, leader election, service discovery). **Distributed SQL** databases (Spanner, CockroachDB, YugabyteDB) look like a normal SQL database but spread data across many nodes and regions. **CRDTs** (conflict-free replicated data types) are data structures whose copies can be updated independently and always merge cleanly; they're explained in the interview questions.

| Approach | Use when | Avoid when | Cost |
|---|---|---|---|
| Single leader + synchronous replica | You need linearizable writes in one region | Writers are spread across continents | Failover time, and write latency to the leader |
| Consensus store (etcd, ZooKeeper, Consul) | Leader election, config, membership, small critical metadata | Bulk data or high write throughput (etcd's default size limit is 2 GiB) | 3–5 nodes to run, and every write waits for a quorum round trip |
| Distributed SQL (Spanner, CockroachDB, YugabyteDB) | Strict serializability across regions | Single-region apps a Postgres primary can handle | Cross-region commit latency, higher price, less operational experience in the industry |
| Leaderless quorum store (Cassandra, DynamoDB global tables) | Very high write availability, multi-region writes | You need multi-object transactions or read-after-write everywhere | Conflict resolution (often last-write-wins), tuning `N/W/R` |
| CRDTs | Collaborative editing, offline-first apps, counters and sets | Rules that need coordination ("balance never below zero") | Growing metadata, limited data types |
| Lamport / vector / hybrid logical clocks | Ordering events or detecting conflicts without trusting wall clocks | You need real-time ordering guarantees (needs TrueTime-style bounds) | Vector clocks grow with the number of writers |

## Common Pitfalls & Anti-patterns

- **Last-write-wins on wall clocks** — a node whose clock is 2 seconds fast wins every conflict, and the other writes vanish without any error. Use version vectors (vector clocks per replica), or make the conflict explicit.
- **TTL locks guarding correctness** — a Redis `SET NX PX` lock ("set this key only if it doesn't exist, expiring after N ms") protects against duplicate *work*, not against concurrent *writes*. Without a fencing token, a paused holder will eventually corrupt data.
- **Even-sized clusters** — 4 or 6 consensus nodes tolerate no more failures than 3 or 5. And if a network split cuts a 4-node cluster 2/2, neither side has a majority.
- **Stretching a consensus cluster across two regions** — with 3 nodes in two regions, losing the region that holds two of them takes the whole cluster down. Use three separate failure domains, or accept that one region is primary.
- **"Exactly-once" taken at face value** — Kafka's exactly-once semantics cover read-process-write pipelines *within Kafka*. As soon as you call an external API or database, you need your own idempotency.
- **Timeouts as truth** — treating "no heartbeat for 3 s" as "dead" without fencing creates split brain during GC pauses or network blips.
- **Reading from followers and assuming fresh data** — follower reads are stale unless the system uses read indexes or leases (for example, etcd's linearizable vs serializable reads).
- **Building your own consensus** — production Raft implementations have taken years to harden. **Jepsen**, an independent testing project, has found bugs in many of them. Use a proven library or service.

## Real-world Scenario

**Context:** A logistics company ran a nightly billing job on three virtual machines (VMs). To make sure only one instance ran at a time, the job took a Redis lock with a 60-second expiry and renewed it every 20 seconds. Twice a year, customers were invoiced twice.

**Investigation:** Logs showed that during one run, the active instance froze for 75 seconds. It was a JVM **stop-the-world** garbage collection (the Java runtime pausing every thread), triggered because it held a 40 GB batch in memory. The lock expired, a second instance acquired it and started billing. The first woke up, renewed nothing (the renewal thread had been frozen too), and carried on writing invoices. The VMs' clocks disagreed by 1.8 seconds, so the log timestamps had hidden the overlap during earlier investigations.

**Decision:**
1. Replaced the Redis lock with an etcd lease. Every billing write carries the lease's revision as a fencing token. The invoices table keeps a `last_token` per billing run and rejects lower tokens.
2. Made invoice creation idempotent with a **natural key** (a key made of business fields, here `customer_id` and `billing_period`) and a unique constraint. A duplicate attempt now fails safely, even if fencing were bypassed.
3. Switched log correlation from wall-clock timestamps to a run id plus sequence numbers.
4. Split the batch into 5,000-customer chunks with **checkpoints** (saved progress, so a restart resumes where it stopped). That removed the giant in-memory batch, and with it the long pause.

**Outcome:** Zero duplicate invoices in the following 18 months. The unique constraint caught one more attempted duplicate in a later bug, which became an alert instead of a customer complaint.

**What I'd do differently:** Start with the idempotency key. It is the cheapest and most robust layer, and it would have contained the problem from the first incident while we fixed the locking.

## Interview Questions

### What are the fallacies of distributed computing, and which ones bite hardest in practice? {#fallacies}

**Level:** Foundation

**Model answer:**
The fallacies are eight false assumptions developers tend to make about networks, first listed at Sun Microsystems: the network is reliable, latency is zero, bandwidth is infinite, the network is secure, topology doesn't change, there is one administrator, transport cost is zero, and the network is homogeneous.

In practice the costliest are:
- **Reliability.** Code that assumes a remote call either succeeds or fails cleanly, so it retries without idempotency or has no timeout.
- **Zero latency.** "Chatty" designs that make 30 sequential service calls per request, or **N+1 queries** (one query per item in a list) across a network boundary.
- **Static topology.** Hard-coded hosts, long-lived connections that don't notice a **failover** (traffic moving to a replacement server), and cached DNS results that outlive a change.

The underlying point is that remote calls fail in different ways from local calls. Abstractions that make remote calls look local invite these bugs, such as classic **RPC** frameworks (remote procedure calls) and ORMs over remote stores.

**What the interviewer is looking for:**
Concrete failure modes tied to each fallacy rather than a recited list, and the insight that remote calls need different failure handling, not just more of it.

**Follow-ups:**
- How would you make a code review catch these?
- Which fallacies does a service mesh (a networking layer that handles retries, timeouts and encryption between services) help with, and which does it not?

**Red flags:**
- "Modern cloud networks are reliable enough."
- Being able to list the fallacies without connecting any of them to real incidents.

### Why can't you use wall-clock timestamps to order events across machines? {#wall-clock-ordering}

**Level:** Foundation

**Model answer:**
A **wall clock** is a machine's idea of the current date and time. Each machine's clock drifts and is corrected by NTP, typically to within a few milliseconds but sometimes far worse, and a correction can make it jump backwards. Moving a virtual machine to another host and handling **leap seconds** (occasional one-second adjustments to official time) add further jumps. So two events on different machines a millisecond apart can easily get timestamps in the wrong order.

The consequences:
- **Last-write-wins** conflict resolution silently discards the genuinely later write if the earlier one came from a machine whose clock runs fast.
- **Durations** computed by subtracting `Date.now()` values can be negative or wildly wrong. Use a **monotonic clock** (one that only moves forward) for elapsed time.
- **Log correlation** across services misleads you during incidents.

Alternatives: logical clocks (Lamport, vector, hybrid logical clocks), a single **sequencer** that hands out increasing numbers (a database sequence, or the position, called the **offset**, of a message within a Kafka partition), or bounded-uncertainty clocks like Spanner's TrueTime, where the system waits out the uncertainty.

**What the interviewer is looking for:**
Knowing the difference between wall-clock and monotonic clocks, and naming a concrete alternative for ordering.

**Follow-ups:**
- How would you order events within one Kafka partition versus across partitions?
- What does a hybrid logical clock give you that a Lamport clock doesn't?

**Red flags:**
- "We sync all servers with NTP, so timestamps are fine."
- Using `Date.now()` differences for timeouts or rate limiting.

### What is a quorum, and why do consensus clusters usually have an odd number of nodes? {#quorum-odd-nodes}

**Level:** Foundation

**Model answer:**
A **quorum** is the minimum number of nodes that must agree for an operation to count. With **majority** quorums, any two quorums share at least one node, so a decision made by one majority is always visible to the next. That overlap is what makes leader election and committed writes safe.

A cluster of `2f + 1` nodes tolerates `f` failures: 3 nodes tolerate 1, and 5 tolerate 2. Adding a fourth node raises the majority to 3, so the cluster still tolerates only 1 failure. You've added another machine that can fail and another node every write must wait for, for no gain. Even sizes also risk a symmetric split (2 and 2) where neither side has a majority, so nothing can make progress.

Bigger isn't always better: 7 nodes tolerate 3 failures, but every write waits for 4 acknowledgements, so write latency and throughput get worse.

**What the interviewer is looking for:**
The overlap argument, the `2f + 1` formula, and the trade-off between fault tolerance and write latency.

**Follow-ups:**
- How would you place 5 nodes across 3 availability zones (separate data centres within a cloud region)?
- What happens to a 3-node cluster when two nodes are down?

**Red flags:**
- "More nodes always means more availability."
- Not knowing that a minority partition must stop accepting writes.

### What is the difference between linearizability and serializability? {#linearizability-vs-serializability}

**Level:** Foundation

**Model answer:**
They sound alike but answer different questions.

- **Linearizability** is about *single objects and real time*. Each read or write appears to take effect instantly at some point between when it starts and finishes. So once a write has completed, every later read anywhere returns it (or something newer). It is a *recency* guarantee. Examples: etcd's default reads, and a **compare-and-set** register (update a value only if it still equals what you expect).
- **Serializability** is about *transactions over many objects*. The outcome equals running the transactions one at a time in *some* order, but that order doesn't have to match real time. A read-only transaction may legally see a snapshot from before a write that has already committed. It is an *isolation* guarantee: concurrent transactions don't interfere.
- **Strict serializability** is both: serializable, and the order respects real time. Spanner calls this **external consistency**.

This matters because a database can be serializable and still let a user write a value, refresh the page and not see it, for instance when the read goes to a lagging replica.

**What the interviewer is looking for:**
Separating recency from isolation, and knowing that strict serializability combines them.

**Follow-ups:**
- Which of these does PostgreSQL's `SERIALIZABLE` level give you, and what about reads from a replica?
- Where would you need linearizability in an e-commerce system?

**Red flags:**
- Treating the terms as synonyms.
- Saying "strong consistency" without saying which guarantee is meant.

### Explain Lamport clocks and vector clocks. When do you need vector clocks? {#logical-clocks}

**Level:** Senior

**Model answer:**
Both are **logical clocks**: counters that order events without trusting physical time.

A **Lamport clock** is one counter per node. You increment it on every event, attach it to messages, and on receiving a message set it to `max(local, received) + 1`. That guarantees: if `a` **causally precedes** `b` (`a` could have influenced `b`, for example because `b` happened after receiving a message sent after `a`), then `L(a) < L(b)`. Ties are broken by node id to get a single total order. The limitation: `L(a) < L(b)` does *not* mean `a` happened before `b`. The events may be **concurrent** (neither knew about the other), and you can't tell.

A **vector clock** keeps a counter for every node. Comparing two vectors tells you whether one event follows the other or neither does, in which case they're concurrent. That's what you need to **detect conflicts**: two replicas accepted writes to the same key without seeing each other's, so you must merge them rather than overwrite one. Riak and the original Dynamo design used **version vectors** (vector clocks kept per replica) this way.

The cost is size: vectors grow with the number of writers. Systems limit this by counting per replica rather than per client, or with **dotted version vectors**, a more compact variant.

Use Lamport clocks when you need one consistent total order, for example for a replicated log or a tie-break. Use vector clocks when concurrent updates are legal and must be surfaced or merged.

**What the interviewer is looking for:**
That a Lamport clock's guarantee only works in one direction, and that vector clocks exist to detect concurrency.

**Follow-ups:**
- How would you show concurrent edits to a user, or merge them automatically?
- How do hybrid logical clocks fit between these and physical time?

**Red flags:**
- "Lamport timestamps tell you which event happened first."
- Not knowing what to do when two versions are concurrent.

### How does Raft elect a leader and replicate a log? {#raft-overview}

**Level:** Senior

**Model answer:**
Raft is a consensus algorithm: it keeps a replicated log identical across a cluster, as long as a majority of nodes is up. Each node is a follower, candidate or leader, and time is divided into numbered **terms**, each with at most one leader.

- **Election.** The leader sends regular heartbeats. A follower that hears none within its randomised **election timeout** becomes a candidate. It increments the term, votes for itself and asks the others for votes. A node grants at most one vote per term, and only to a candidate whose log is at least as up to date as its own. A candidate with votes from a majority becomes leader and starts sending heartbeats. Randomised timeouts make **split votes** (no one reaching a majority) rare, and a split vote just triggers another election in a new term.
- **Replication.** The leader appends each client command to its log and sends `AppendEntries` to the followers, including the previous entry's index and term. A follower rejects the entry if its own log doesn't match at that point. The leader then steps back until they agree, and overwrites any mismatched entries on the follower. Once a majority stores an entry from the current term, it is **committed**, and the leader applies it and replies to the client.
- **Safety.** The election restriction guarantees that any new leader has all committed entries. Higher terms always win, so a deposed leader steps down as soon as it hears from the new term.

The practical consequences: every write needs a round trip to a majority, a minority partition can't commit anything, and guaranteed-fresh (linearizable) reads need either a round of heartbeats (ReadIndex) or a leader lease that relies on clocks drifting only a bounded amount.

**What the interviewer is looking for:**
Terms, majority commit, the election restriction, and an awareness of the read path, not only the write path.

**Follow-ups:**
- What happens to a leader isolated in a minority partition that is still receiving client requests?
- How does Raft change cluster membership safely?

**Red flags:**
- Thinking an entry is committed as soon as the leader writes it.
- Not knowing that a minority partition must stop serving writes.

### Why is a distributed lock with a TTL unsafe on its own, and how do fencing tokens fix it? {#fencing-tokens}

**Level:** Senior

**Model answer:**
A **TTL** (time to live) makes the lock expire if the holder dies, so a crashed holder can't block everyone forever. But the holder can also be *paused* for longer than the TTL, by a GC pause, a frozen VM, **page faults** (waiting for memory swapped to disk) or a slow network to the lock store. Meanwhile the lock expires and another client acquires it. When the first client resumes, it doesn't know it has lost the lock and carries on writing, so now two clients write at once. Checking "do I still hold the lock?" before each write doesn't help, because the pause can happen between the check and the write.

A **fencing token** closes the gap. The lock service returns a number that increases with every grant (etcd's revision, ZooKeeper's `zxid`). The client sends it with every write, and the **resource itself** rejects any write with a token lower than the highest it has seen. Safety no longer depends on timing, only on the storage layer enforcing the check.

If the resource can't check tokens (a third-party API, for example), use idempotency keys or **conditional writes** (writes that only succeed if the data is still in an expected state) instead. A Redis lock without fencing is still fine when an occasional duplicate only wastes some work.

**What the interviewer is looking for:**
The pause scenario, why check-then-act doesn't help, and that the resource must enforce the token.

**Follow-ups:**
- How would you fence writes to S3 or a third-party payment API?
- What does Kleppmann's critique of Redlock (a Redis-based locking algorithm) argue?

**Red flags:**
- "Set a long TTL and renew it often."
- Assuming a lock service alone gives **mutual exclusion** (a guarantee that only one holder acts at a time).

### Explain W + R > N in leaderless replication, and where the guarantee breaks down. {#leaderless-quorums}

**Level:** Senior

**Model answer:**
In **leaderless replication** (Cassandra, DynamoDB, Riak), there's no leader: clients send reads and writes to several replicas directly. With `N` replicas, a write goes to all of them but succeeds once `W` acknowledge it, and a read asks `R` of them. If `W + R > N`, every set of replicas you read from overlaps every set that acknowledged the write in at least one replica, so the read sees the latest write (the client picks the newest version among the responses). A common choice is `N = 3, W = 2, R = 2`. Lower values trade consistency for speed and availability, for example `W = 1` for fast writes.

Where it breaks down:
- **Sloppy quorums and hinted handoff.** When a key's normal replicas are unreachable, writes may land on substitute nodes, which keep a "hint" to pass the data back later. Until they do, the overlap argument doesn't hold.
- **Concurrent writes.** Two writers can each reach a quorum with different values. Resolving by timestamp (last-write-wins) loses one silently.
- **Partial failure.** A write that reached only one replica reports failure but isn't rolled back, so a later read may or may not return it.
- **Read repair timing.** **Read repair** fixes stale replicas when a read notices them. But a read that runs at the same time as a write can return either value, so the system isn't linearizable even with strict quorums.

So quorums give you a read that is probably fresh, not linearizability.

**What the interviewer is looking for:**
The overlap logic, and specific ways it fails in real systems such as Cassandra and DynamoDB.

**Follow-ups:**
- How would you choose consistency levels for a shopping cart versus a payment ledger in Cassandra?
- What do anti-entropy repair and Merkle trees (hash trees that let two replicas find their differences quickly) do?

**Red flags:**
- "W + R > N means strong consistency."
- Not mentioning conflict resolution.

### Is exactly-once delivery possible? What do systems that claim it actually do? {#exactly-once}

**Level:** Senior

**Model answer:**
Exactly-once *delivery* over an unreliable network isn't possible. If an acknowledgement is lost, the sender must either retry (risking a duplicate) or give up (risking loss). This is the **Two Generals problem**: two parties communicating over a link that can lose messages can never be certain they agree. So you choose **at-most-once** delivery (never retry, may lose) or **at-least-once** (retry, may duplicate).

What you *can* build is **effectively-once processing**: at-least-once delivery, plus making the effect happen only once. That needs either:
- **Idempotent handlers**, keyed by a message or business id, with a deduplication store or a unique constraint, or
- **An atomic commit of the effect and the progress marker**, for example writing the result and the consumer's position (the **offset** of the last message read) in the same database transaction.

Kafka's "exactly-once semantics" combine **idempotent producers** (the broker uses per-partition sequence numbers to discard duplicate sends) with transactions that atomically write output messages and record consumer offsets. That holds for read-process-write pipelines *inside Kafka*. Once a consumer calls an external system, such as sending an email or charging a card, you need your own idempotency key for that system.

**What the interviewer is looking for:**
A clear separation between delivery and processing, and knowing where vendor exactly-once guarantees stop.

**Follow-ups:**
- How long do you keep deduplication keys, and what happens when they expire?
- How would you make "send an email" effectively-once?

**Red flags:**
- "We turned on exactly-once in Kafka, so duplicates can't happen."
- Deduplicating only in memory.

### How do you detect that a node has failed, and why is it hard? {#failure-detection}

**Level:** Senior

**Model answer:**
Over a network, a dead node and a slow node look identical: both just stop answering. Every failure detector is therefore a timeout, and you choose where to sit on the trade-off between detection speed and false alarms.

Techniques:
- **Heartbeats with timeouts.** Simple. Tune the timeout to observed latency (for example, the p99.9 heartbeat delay plus a margin), not a guess.
- **Phi accrual detectors** (Cassandra, Akka) compute a suspicion level from the history of heartbeat intervals, so the threshold adapts to a noisy network.
- **SWIM and gossip.** Each node probes random peers. If a probe times out, it asks other nodes to probe the suspect indirectly. That separates "my link is bad" from "the node is down", and news of membership changes spreads node to node, like an epidemic.
- **Lease-based leadership.** The leader must keep renewing a lease to go on acting. A paused leader loses its authority even if nobody notices the pause.

Because false alarms are unavoidable, the *system* must stay safe when one happens: quorum-based leadership, terms (or **epochs**, numbered generations of leadership), and fencing tokens, so a node wrongly declared dead can't corrupt data when it comes back.

**What the interviewer is looking for:**
The insight that detection is inherently uncertain, so safety has to come from fencing and quorums, not from a perfect detector.

**Follow-ups:**
- What causes long pauses in a JVM or Node.js process, and how would you detect them?
- How does Kubernetes decide that a node is not ready, and what happens to its pods?

**Red flags:**
- "Just ping it every second."
- Failover designs that assume detection is always correct.

### You need leader election for a job scheduler running as 3 instances. How would you design it? {#design-leader-election}

**Level:** Architect

**Model answer:**
The scenario: a scheduler runs as three instances for redundancy, but only one should actually start jobs at any time. That one is the **leader**, and the others stand by to take over.

First, clarify what happens if two instances act as leader at once. If jobs are idempotent and a duplicate run only wastes money, a simple approach is fine. If a duplicate run corrupts data, design for fencing.

Design:
1. **Don't write consensus yourself.** Use an existing building block:
   - an etcd lease with its `election` APIs;
   - a Kubernetes `Lease` object, which is how Kubernetes' own controllers elect leaders;
   - ZooKeeper **ephemeral sequential nodes**: entries that vanish when their creator's session ends, numbered in order, where the lowest number leads;
   - a database lock, such as a PostgreSQL **advisory lock** (an application-defined lock held by a session), if the scheduler already depends on Postgres.
2. **Leases.** The leader renews its lease every few seconds, and the lease lasts 3–5 renewal intervals. Followers watch the lease and try to take it when it lapses.
3. **Fencing.** Every job execution records the leader's **epoch** (the lease revision, a number that rises with each new leader). Writes that matter go through a conditional update that rejects older epochs. Downstream calls get an idempotency key of `job_id + scheduled_time`.
4. **Self-demotion.** The leader stops starting new work if it can't renew before its own deadline. It measures that deadline with a monotonic clock and a safety margin.
5. **Observability.** Expose `is_leader`, leader changes and lease renewal latency, and alert on **flapping** (leadership changing back and forth repeatedly).

Trade-offs to discuss: fast failover (short leases) versus needless elections during GC pauses, and whether a single leader is a throughput bottleneck. If it is, split the jobs between instances instead of electing one global leader. For example, use consistent hashing so each instance owns a share of the jobs.

**What the interviewer is looking for:**
Reuse of a proven building block, leases plus fencing, and a clear statement of what correctness depends on.

**Follow-ups:**
- How does the design change if instances run in two regions?
- How would you test it, for example with process pauses or network partitions?

**Red flags:**
- A homegrown "whoever writes the timestamp row first" election with no fencing.
- Not considering what a paused leader does when it wakes up.

### After a network partition between two data centres, your team sees duplicate and out-of-order events. How do you diagnose and fix it? {#partition-duplicates}

**Level:** Architect

**Model answer:**
The setting: two data centres each run producers, consumers and a message broker such as Kafka, with data replicated between them. The link between the data centres failed for a while. Afterwards, some events were processed twice and some in the wrong order.

**Diagnose.**
- Rebuild the timeline with *logical* identifiers: message ids, producer sequence numbers, partition offsets and **leader epochs** (the number of the leadership period in which each message was written). Don't trust wall-clock timestamps from both sides.
- Find where duplicates entered:
  - Producers retrying after a lost acknowledgement?
  - Consumers reprocessing after a **rebalance** (partitions reassigned between consumers) because they recorded their progress late?
  - A failover to the other data centre's cluster? That cluster was replicated asynchronously, so consumers re-read from approximately translated positions.
- Find where ordering broke. Typical causes: keys moved between partitions or clusters, producers in both data centres wrote the same key during the split, or consumers in both data centres were active at once (split brain).

**Fix, in layers.**
1. **Idempotent consumers.** Deduplicate by event id or business key, using a unique constraint or a processed-events table written in the same transaction as the effect.
2. **Order per key, not globally.** Partition by entity id, and carry a version number per entity. Reject or set aside any event whose version is lower than or equal to the last applied one. Buffer gaps briefly, then **reconcile** (compare and repair).
3. **A single writer per key during partitions.** Either one data centre owns each key (its **home region**), or writers on both sides use conflict-free merges (CRDTs) or explicit conflict handling.
4. **Producer settings.** Turn on idempotent producers. Set `acks=all` with `min.insync.replicas`, so a write must reach enough replicas and a minority side can't accept writes.
5. **A failover runbook** (a step-by-step procedure). Explicitly fence the old primary, for example by disabling its producers, before promoting the other side.

Then rehearse it: a **game day** (a planned failure exercise) that cuts the link and checks that your invariants hold.

**What the interviewer is looking for:**
A structured diagnosis using logical ordering, recognising split brain, and layered fixes that accept at-least-once delivery rather than trying to eliminate it.

**Follow-ups:**
- How would you reconcile state that diverged during the split?
- What business metrics would tell you the fix works?

**Red flags:**
- "Increase the timeouts so the partition doesn't happen."
- Trying to restore global ordering across all events.

### How does Spanner provide external consistency with TrueTime, and what would you do without atomic clocks? {#truetime-hlc}

**Level:** Architect

**Model answer:**
**External consistency** means that if transaction A finishes before transaction B starts, anywhere in the world, B is guaranteed to see A's effects, and their timestamps are in the same order. That's hard when every data centre has its own slightly wrong clock.

Spanner's **TrueTime** API doesn't return a single time. It returns an interval `[earliest, latest]` that is guaranteed to contain the true time. GPS receivers and atomic clocks in every data centre keep that interval narrow (single-digit milliseconds). When a transaction commits, it picks a timestamp `s ≥ latest` and then **commit-waits** until `earliest > s` before releasing its locks and confirming. Any transaction that starts after the confirmation therefore gets a later timestamp, so timestamp order matches real-time order across the globe. A side benefit is that reads of a consistent snapshot at a given timestamp need no locks.

Without specialised clocks:
- **Hybrid logical clocks** (CockroachDB, YugabyteDB) combine NTP time with a logical counter and assume a maximum clock offset (CockroachDB's default is 500 ms). If a read finds a value whose timestamp falls inside its uncertainty window, it can't tell whether that write came first, so it restarts at a higher timestamp. That costs occasional retries. A node whose clock drifts beyond the bound shuts itself down to protect correctness.
- **A central timestamp oracle** hands out ever-increasing timestamps from one service. Examples are TiDB's Placement Driver and Google's Percolator. Simple and correct, but every transaction pays a round trip to the oracle, and the oracle must be highly available.
- **Cloud clock services** such as AWS's Time Sync Service and Google's public NTP with **leap smearing** (spreading a leap second over hours instead of jumping) reduce uncertainty, but you still have to bound it explicitly.

The architectural lesson: strong ordering across regions always costs latency, whether through commit wait, retries or an oracle round trip. Use it only where a business rule needs it.

**What the interviewer is looking for:**
Understanding of commit wait, the alternatives with their costs, and the fact that clock assumptions become correctness assumptions.

**Follow-ups:**
- What happens in CockroachDB if a node's clock drifts beyond the maximum offset?
- When would you accept weaker consistency to avoid these costs?

**Red flags:**
- "Spanner beats CAP."
- Believing NTP alone gives global ordering.

### When would you use a consensus-backed coordination service (etcd, ZooKeeper, Consul) versus doing coordination in your application database? {#coordination-service-choice}

**Level:** Architect

**Model answer:**
**Coordination** is the small amount of shared state that keeps distributed processes in step: who is the leader, who owns which shard, which instances are alive, what the current configuration is.

**A coordination service** (etcd, ZooKeeper, Consul) fits when:
- You need its special features for many services: **watches** (being notified when a key changes), ephemeral nodes or leases, leader election and membership.
- The data is small, critical and read often: configuration, **service discovery** (finding where a service is running), shard ownership maps.
- Your platform already runs one. Kubernetes ships with etcd, so its `Lease` and `ConfigMap` APIs are available.

Costs: another **stateful system** (one that stores data) to operate and secure, size limits (etcd is meant for a few GB at most), write throughput limited by quorum round trips, and a dependency that must be more available than everything relying on it.

**The application database** fits when:
- The coordination is local to one service that already depends on that database. PostgreSQL advisory locks, `SELECT … FOR UPDATE SKIP LOCKED` for work queues (each worker locks the next row that nobody else has locked), or a conditional update on a version column are simple, and they're transactional with your data.
- You want the lock and the data change to commit atomically, which gives you fencing for free.

Rules of thumb: put coordination where the data it protects lives. Don't introduce ZooKeeper for one leader election. Don't put high-volume business data in etcd. Whichever you choose, make it the single source of truth: mixing a Redis lock with a database write is where the subtle bugs live.

**What the interviewer is looking for:**
A pragmatic choice based on operational cost and where the protected data lives, not a default to "add ZooKeeper".

**Follow-ups:**
- How would you implement a reliable work queue in Postgres?
- What happens to your services if etcd loses quorum?

**Red flags:**
- Storing large or high-churn business data in a coordination service.
- Combining several coordination mechanisms for one invariant.

### Design the replication strategy for a global shopping cart that must accept writes during a partition. {#design-partition-tolerant-cart}

**Level:** Architect

**Model answer:**
This is the scenario from Amazon's famous Dynamo paper. A shopping cart must always accept "add to cart", even if a network failure splits the regions, because a refused add is lost revenue.

**Requirements.** Users in several regions must always be able to add items, even when regions can't reach each other. Losing an "add" is worse than a removed item reappearing. Checkout needs a correct, final cart.

That points to an **AP design for the cart** (stay available during a partition, and accept that copies may briefly disagree) and a **CP step at checkout** (consistent, even if that means refusing during a partition):

1. **Multi-region, multi-writer storage**: each region accepts writes locally. For example DynamoDB global tables, Cassandra across data centres, or Cosmos DB with multi-region writes.
2. **A mergeable data structure.** Model the cart as a **CRDT** (conflict-free replicated data type: a structure whose copies always merge without conflicts), rather than a single blob where the last write wins:
   - An **OR-Set** (observed-remove set) of line items. Each add gets a unique tag, and a remove deletes only the tags it has seen. If an add and a remove happen concurrently, the item stays, which matches the business preference.
   - Quantities as a **PN-counter** (a counter that supports both increments and decrements) per item, or simply a separate line per add.

   Amazon's Dynamo paper describes exactly this "merge carts, deleted items may reappear" behaviour, using version vectors and merges in the application.
3. **Surfacing conflicts.** If you can't use CRDTs, keep the conflicting versions (**siblings**) with version vectors and merge them in the application when reading.
4. **Checkout is a coordinated operation.** Route it to the user's home region, or to a strongly consistent store. Freeze a snapshot of the cart with a version number, recheck prices and stock, and create the order with an idempotency key. Stock reservations need coordination, so don't make stock levels a CRDT unless overselling is acceptable and you have a plan to compensate customers.
5. **Garbage collection.** OR-Sets keep **tombstones** (records of removed tags) that grow over time, so compact them once all replicas have acknowledged a version.

Trade-offs to name: occasional resurrected items (acceptable here), metadata overhead, and more complex code. Compare that with a single-region cart plus regional failover, which may be enough if the business can tolerate carts being read-only for a few minutes.

**What the interviewer is looking for:**
Choosing consistency per operation, a concrete merge rule that matches the business preference, and moving the rule-heavy steps (checkout, inventory) onto a coordinated path.

**Follow-ups:**
- How would you merge a cart built while anonymous with the signed-in user's cart?
- How would you test convergence?

**Red flags:**
- Last-write-wins on the whole cart, which loses items.
- Making checkout and inventory eventually consistent without compensation.

### What is a CRDT, and when is it the right tool? {#crdts}

**Level:** Foundation

**Model answer:**
A **conflict-free replicated data type** is a data structure that replicas can update independently, without coordinating, and that is guaranteed to **converge** (end up identical) once every replica has seen the same updates. Collaborative editors such as Figma-style multiplayer tools and offline-first notes apps rely on them.

- **State-based CRDTs** send their whole state and combine copies with a merge function that is **commutative** (order doesn't matter), **associative** (grouping doesn't matter) and **idempotent** (merging the same thing twice changes nothing). Updates can therefore arrive in any order, more than once, passed from node to node.
- **Operation-based CRDTs** broadcast the operations themselves, designed so they give the same result in any order. They're smaller to send, but every operation must be delivered reliably, and after any operation it depends on.

The simplest is a **grow-only counter**, where each replica counts its own increments:

```ts
// G-Counter: one slot per replica. Merge takes the max per slot; the value is the sum.
type GCounter = Record<string, number>;
const increment = (c: GCounter, replica: string): GCounter => ({ ...c, [replica]: (c[replica] ?? 0) + 1 });
const merge = (a: GCounter, b: GCounter): GCounter => {
  const out = { ...a };
  for (const [r, n] of Object.entries(b)) out[r] = Math.max(out[r] ?? 0, n);
  return out;
};
const value = (c: GCounter) => Object.values(c).reduce((s, n) => s + n, 0);
```

Others build on the same idea:
- **PN-counters:** one counter for increments and one for decrements.
- **OR-sets:** sets that support both add and remove.
- **Registers** and **maps**.
- **Sequence CRDTs** for collaborative text, as in the Yjs and Automerge libraries.

Use them for offline-first apps, collaborative editing, and multi-region counters or sets where availability matters more than coordination. Don't use them for rules such as "balance never below zero" or "usernames are unique". Each replica's update is valid on its own, but the merged result can still break the rule. Costs include metadata and tombstones that need garbage collection, and a merge rule fixed by the data type rather than chosen per conflict.

**What the interviewer is looking for:**
Convergence without coordination, the merge properties that make it work, and a clear sense of which rules CRDTs can't protect.

**Follow-ups:**
- Why can't you implement a bank balance that never goes negative as a CRDT?
- How does an OR-set decide what happens when an add and a remove are concurrent?

**Red flags:**
- "CRDTs give you strong consistency without the cost."
- Thinking last-write-wins on a whole object is a CRDT that preserves everyone's updates.

### How does a Raft cluster serve linearizable reads, and what changes if you read from a follower? {#raft-reads}

**Level:** Senior

**Model answer:**
Writes in Raft are safe because they go through a majority. Reads are trickier. A leader answering from its own memory isn't enough. A leader cut off in a minority partition may not know it has been replaced, and would return stale data. The options, from safest to fastest:

1. **Read through the log.** Append the read as a log entry and answer once it commits. Correct, but every read costs a disk write and a round trip to a majority.
2. **ReadIndex.** The leader notes its commit index. A new leader first commits an empty "no-op" entry in its own term, so that this index is known to include every acknowledged write. It sends a round of heartbeats and waits for a majority to confirm it is still leader. Then it waits until it has applied everything up to that index, and reads locally. Cost: one network round trip and no disk write. etcd's default linearizable reads work this way.
3. **Lease reads.** After a successful heartbeat round, the leader assumes nobody else can be elected within the election timeout, minus a margin for clock drift, and serves reads with no round trip. Fast, but correctness now depends on clocks drifting only a bounded amount and on no long pauses.

**Follower reads** can still be linearizable. The follower asks the leader for the current read index, waits until it has applied that index, and answers locally. That moves the read work off the leader, at the cost of extra latency.

A **serializable** or stale read (etcd's `--consistency=s`) serves whatever the replica has locally. It's fast and fine for caches or dashboards, but a client that switches replicas can see time go backwards.

**What the interviewer is looking for:**
Why a deposed leader is the danger, ReadIndex versus lease reads, and that a timing assumption in lease reads turns into a correctness assumption.

**Follow-ups:**
- Why must a new leader commit an entry in its own term before serving ReadIndex reads?
- Which reads in a Kubernetes control plane can tolerate staleness?

**Red flags:**
- "Reads always go to the leader, so they're always fresh."
- Not knowing what a lease read assumes about clocks.

### How does two-phase commit work, and why is it called a blocking protocol? {#two-phase-commit}

**Level:** Senior

**Model answer:**
**Two-phase commit (2PC)** lets one transaction change data in several places, such as two databases, a database and a queue, or several shards, so that either all of them commit or none do. A **coordinator** runs the protocol, and the others are **participants**:

1. **Prepare.** The coordinator asks every participant to prepare. Each one makes its changes durable, writes a "prepared" record, keeps its locks, and votes **yes** (a binding promise to commit if asked) or **no**.
2. **Commit or abort.** If every vote is yes, the coordinator durably records the commit decision and tells everyone to commit. Any no vote or timeout means abort.

It's called **blocking** because a participant that voted yes has given up the right to decide alone. If the coordinator crashes after collecting the votes but before announcing the decision, the participants are **in doubt**. They can't commit (someone else may have voted no) and they can't abort (the coordinator may already have recorded a commit). So they hold their locks until the coordinator recovers, and any other transaction touching those rows waits too.

Other costs: two round trips plus forced disk writes on every commit, and availability equal to the product of every participant's availability.

How real systems live with it:
- **Replicate the coordinator and participants with consensus.** Spanner runs 2PC across Paxos groups, so a crashed coordinator is replaced by another member of its group, and the decision isn't lost.
- **Optimise the commit path.** CockroachDB's **parallel commits** write the pending changes and the transaction record together, saving a round trip.
- **Avoid it across services.** Between services owned by different teams, use **sagas** (a chain of local transactions with compensating "undo" steps) and the outbox pattern instead of **XA transactions** (the standard interface for 2PC across databases and brokers).

**Three-phase commit** adds a "pre-commit" phase to avoid blocking. But it assumes network delays are bounded and becomes unsafe during partitions, so it is rarely used.

**What the interviewer is looking for:**
The in-doubt window, why votes are promises, and how consensus-replicated coordinators remove the single point of blocking.

**Follow-ups:**
- What does a database administrator do with an in-doubt XA transaction?
- When is 2PC inside one database cluster a good choice?

**Red flags:**
- "Three-phase commit solves the blocking problem."
- XA transactions spanning services owned by different teams.

### How would you test that a distributed system stays correct under failures? {#testing-distributed-systems}

**Level:** Architect

**Model answer:**
Unit tests and happy-path integration tests can't find these bugs. They hide in rare **interleavings**: particular orders of messages, crashes and timeouts that happen once in a million runs. I'd layer the approach:

1. **Write down the invariants first.** An **invariant** is a rule that must always hold. For example: at most one leader per term, no acknowledged write is lost, every order is billed exactly once, and the total of all balances never changes. Every later layer checks these.
2. **Model-check the protocol** when you design something new. **TLA+** and **P** are specification languages: you describe the protocol in a small model, and a tool explores every possible interleaving. AWS has used TLA+ on S3, DynamoDB and other services to find design bugs that testing missed.
3. **Deterministic simulation testing.** Run the real code in one process against a *simulated* network, disk and clock, driven by a seeded random-number generator. Inject dropped and reordered messages, crashes and slow disks. Any failure can be replayed exactly from its seed. FoundationDB was built this way, and TigerBeetle and Antithesis apply the same idea. It requires all I/O and time to go through interfaces from the start, so they can be swapped for simulations.
4. **Jepsen-style black-box tests.** Run a real cluster and inject partitions, clock skew, process pauses (`SIGSTOP`) and crashes. Record every client operation, then check the recorded history against the promised consistency model with a checker such as Knossos or Elle.
5. **Fault injection in shared environments.** Use Toxiproxy (a proxy that adds latency and drops connections) and **chaos experiments** and game days, each with a stated hypothesis about what should happen.
6. **Verify in production.** Run reconciliation jobs that check invariants on real data, and alert when they break.

Match the investment to the **blast radius**, meaning how much damage a bug could do. A consensus store or a financial ledger deserves simulation and model checking. A simple CRUD service with idempotent handlers mostly needs fault injection and reconciliation.

**What the interviewer is looking for:**
Invariants as the starting point, knowledge of simulation and history checking, and a sense of proportion about cost.

**Follow-ups:**
- What would you change in a codebase to make deterministic simulation possible?
- How would you check a recorded history for lost writes?

**Red flags:**
- "Our unit-test coverage is 90%, so we're covered."
- Chaos experiments with no hypothesis or invariant to check.

### Two of the three nodes in your etcd cluster are gone, and Kubernetes has stopped accepting changes. What do you do? {#etcd-quorum-loss}

**Level:** Architect

**Model answer:**
Background: Kubernetes stores all of its cluster state (deployments, pods, configuration) in **etcd**, a Raft-based key-value store, usually run as 3 or 5 members. The **API server**, which every `kubectl` command and controller talks to, reads and writes through etcd.

**Understand the state first.** One member out of three isn't a majority, so etcd refuses writes and guaranteed-fresh reads. The API server can't save anything, so there are no deploys, no scaling and no rescheduling. Running pods keep running, because the **kubelets** (the agents on each worker node) and the **data plane** (the workloads and their networking) don't need etcd for work that's already placed. So it's serious, but there's no need to rush into anything destructive.

**Recover in order of least data loss.**
1. **Bring the lost members back with their data.** Restart the VMs and reattach the disks. If one returns with its data directory intact, quorum is restored and nothing is lost.
2. **If they can't be recovered, rebuild from the survivor.** Start it with `--force-new-cluster`, so it becomes a one-member cluster with its existing data, then add fresh members one at a time. The risk is that the survivor may lack entries the other two had committed, so recent writes can be lost.
3. **Or restore a snapshot** (`etcdutl snapshot restore`) into a new cluster. You lose everything written since the snapshot. Compare the snapshot's **revision** (etcd's global change counter) with the survivor's to choose between options 2 and 3.

You can't fix this by adding a new member. `member add` is itself a write, so it needs the quorum you no longer have.

**Afterwards.** Restart the API servers, so their caches don't serve state from the old cluster. Expect **controllers** (the Kubernetes loops that make actual state match desired state) to recreate or delete objects that changed after the restore point. Check any workloads deployed in that window.

**Prevent the next one.** Spread members across three **failure domains** (zones or racks that fail independently), and use five members if you need to survive two failures. Automate snapshots and test restoring them. Alert on member health and on database size. Or use a managed control plane, so the cloud provider runs etcd.

**What the interviewer is looking for:**
Knowing what still works without quorum, recovery options ranked by data loss, and why you can't add a member to regain quorum.

**Follow-ups:**
- How would you place five etcd members across two data centres and a cloud region?
- How do you check that your etcd backups can actually be restored?

**Red flags:**
- Running `member add` to regain quorum.
- Deleting data directories before working out which member has the newest revision.

## Cheat Sheet

### Foundations

- **Partial failure** — some components fail while others work, and a timeout can't tell you whether the remote side acted.
- **FLP impossibility** — in a fully asynchronous system, no algorithm can guarantee agreement if even one node may crash, so real algorithms use timeouts to make progress.
- **Two Generals problem** — no protocol over a link that loses messages can guarantee both sides agree, which is why exactly-once delivery is impossible.
- **Majority quorum** — `2f + 1` nodes tolerate `f` failures, and any two majorities overlap.
- **W + R > N** — leaderless read and write sets overlap, but sloppy quorums and concurrent writes still return stale or lost data.

### Time and ordering

- **Monotonic clock** — use it for durations, because wall clocks jump. In Node.js, use `performance.now()` or `process.hrtime.bigint()`.
- **Lamport clock** — if a happened before b then L(a) < L(b), but not the reverse.
- **Vector clock** — a counter per node, which detects whether two events are causally ordered or concurrent, so it can surface conflicts.
- **Hybrid logical clock** — physical time plus a logical counter. CockroachDB uses it with a bounded maximum clock offset.
- **TrueTime commit wait** — Spanner waits out its known clock uncertainty so that commit order matches real time.

### Consistency and coordination

- **Linearizability** — single-object recency: a completed write is visible to every later read.
- **Serializability** — transactions equal some serial order, not necessarily real-time order.
- **Raft commit** — an entry is committed once a majority stores it in the leader's current term.
- **Fencing token** — a number that increases with each lock grant, checked by the resource to reject a stale holder's writes.
- **Effectively-once** — at-least-once delivery plus idempotent or transactional processing.

### Revisit

- **CRDT merge rules** — commutative, associative and idempotent, so replicas converge whatever the order or duplication of updates.
- **ReadIndex** — the leader confirms it is still leader with a heartbeat round, waits until it has applied its commit index, then reads locally.
- **Lease read** — skips the heartbeat round by trusting that clock drift is bounded. Faster, but timing becomes a safety assumption.
- **2PC in doubt** — a participant that voted yes must wait for the coordinator's decision while holding its locks. Replicate the coordinator to avoid blocking.
- **HLC receive rule** — wall = max(local, remote, physical). The counter breaks ties and resets once physical time moves ahead.
- **Deterministic simulation** — run the system on a simulated network, disk and clock with a seed, so every failure it finds can be replayed.
- **etcd quorum loss** — `member add` needs quorum. Recover the lost members' data, or rebuild with `--force-new-cluster` or from a snapshot and accept possible loss.

## Further Reading

- [The Raft consensus algorithm](https://raft.github.io/) — the paper, visualisations and a list of implementations.
- [Time, Clocks, and the Ordering of Events in a Distributed System](https://lamport.azurewebsites.net/pubs/time-clocks.pdf) — Lamport's 1978 paper that introduced logical clocks.
- [Spanner: Google's Globally-Distributed Database](https://research.google/pubs/spanner-googles-globally-distributed-database-2/) — TrueTime and commit wait from the source.
- [How to do distributed locking](https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html) — Kleppmann on leases, pauses and fencing tokens.
- [Dynamo: Amazon's Highly Available Key-value Store](https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf) — quorums, vector clocks and the shopping-cart merge.
- [Jepsen consistency models](https://jepsen.io/consistency) — precise definitions of each consistency model and how they relate.
- [etcd documentation](https://etcd.io/docs/) — leases, revisions and linearizable versus serializable reads in a production Raft store.
