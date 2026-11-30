---
id: transactions-concurrency-control
title: "Transactions and Concurrency Control"
group: data
tags: [transactions, concurrency, locking, postgresql, race-conditions, deadlocks]
level: Senior
estimatedMinutes: 75
related: [databases-sql-nosql, distributed-systems-fundamentals, architecture-patterns, messaging-event-streaming, zero-downtime-migrations, api-styles]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **A transaction doesn't make your code safe from races on its own.** At the default isolation level (read committed in PostgreSQL, SQL Server and Oracle), two requests can both read a value, both decide, and both write. That's a lost update, and it's the most common concurrency bug in web apps.
- **Prefer making the database enforce the rule.** An atomic conditional `UPDATE … WHERE`, a unique or exclusion constraint, or a check constraint is simpler and safer than locks spread through application code.
- **Choose optimistic or pessimistic control by contention.** Version columns and ETags suit rare conflicts and work across HTTP requests. `SELECT … FOR UPDATE` suits hot rows inside one short transaction. `SKIP LOCKED` turns a table into a work queue.
- **Keep transactions short, and never wait on the outside world inside one.** Calls to other services, user think-time and long batches inside a transaction hold locks and old row versions, and cause timeouts, deadlocks and bloat.
- **Plan for retries.** Serialisation failures and deadlocks are normal outcomes under real concurrency. Code must retry the whole transaction, and make the retry safe with idempotency.

## Core Concepts

### The anomalies that bite in practice

Isolation levels are defined by which anomalies they allow (see `isolation-levels` in Databases). In application code, four patterns cause most of the trouble:

| Anomaly | What happens | Typical bug |
|---|---|---|
| **Lost update** | Two transactions read the same row, both compute a new value from it, and the second write silently overwrites the first. | Two refunds both read a balance of £100 and both write £80, so one refund vanishes from the balance. |
| **Check-then-act race** | Code checks a condition with one query and acts on it with another. Something changes in between. | Two sign-ups with the same email both pass "does this email exist?" and both insert. |
| **Write skew** | Two transactions read an overlapping set of rows, each writes to a *different* row, and together they break a rule that each one checked. | Two doctors each check "someone else is on call" and both go off call. Snapshot isolation allows this. |
| **Phantom** | A query's result set changes because another transaction inserted a matching row. | "No booking overlaps 14:00–15:00" is true for both transactions, and both insert an overlapping booking. |

Dirty reads (seeing uncommitted data) aren't possible in PostgreSQL at any level, and are rare in practice elsewhere. The four above all happen at the default level.

### The toolbox

| Technique | How it works | Best for |
|---|---|---|
| **Atomic update** | `UPDATE stock SET qty = qty - 1 WHERE sku = $1 AND qty >= 1`. The read and the write are one statement, and the row lock serialises concurrent updates. | Counters, balances, stock: anything expressible as one statement |
| **Constraints** | Unique, foreign key, check and (in PostgreSQL) exclusion constraints. The database rejects the second conflicting write. | Uniqueness, "no overlap", "never negative" |
| **Pessimistic locking** | `SELECT … FOR UPDATE` locks the rows you read until commit, so others wait. | Hot rows, multi-step logic in one short transaction |
| **Optimistic locking** | Read a `version` number, then `UPDATE … WHERE id = $1 AND version = $2`. Zero rows updated means someone else won. | Rare conflicts, edits that span HTTP requests |
| **Serializable isolation** | The database detects dangerous patterns and aborts one transaction with a serialisation failure. | Complex invariants across many rows, if you can retry |
| **Advisory locks** | Locks on an application-chosen number, not on rows. | "Only one worker runs this job", per-tenant serialisation |
| **`SKIP LOCKED`** | `FOR UPDATE SKIP LOCKED` skips rows other transactions have locked instead of waiting. | Work queues in a table |

### Locks, MVCC and who waits for whom

In PostgreSQL and most modern engines, **readers don't block writers and writers don't block readers**, thanks to MVCC (see `mvcc-vacuum`). Plain `SELECT`s read a snapshot. Waiting only happens between **writers on the same row**, and between **locking reads** (`FOR UPDATE`, `FOR SHARE`) and writers.

That's why a plain read followed by an update doesn't protect anything: the read took no lock. It's also why `FOR UPDATE` works: it takes the same row lock an update would, at read time.

PostgreSQL has weaker row locks for common cases. `FOR NO KEY UPDATE` (what a normal `UPDATE` takes) doesn't conflict with `FOR KEY SHARE`, which foreign-key checks take, so inserting child rows doesn't wait on updates to the parent's non-key columns.

### Engine differences that matter

| | PostgreSQL | MySQL (InnoDB) | SQL Server | Oracle |
|---|---|---|---|---|
| Default level | Read committed | Repeatable read | Read committed (locking), or read committed snapshot if enabled. It's on by default in Azure SQL Database | Read committed |
| Repeatable read means | Snapshot isolation. A concurrent update to a row you then update raises a serialisation error | A snapshot for plain reads, but locking reads and updates see the latest data. **Lost updates aren't detected** | Holds shared locks until commit | Not offered |
| Serializable means | Serializable snapshot isolation (SSI): optimistic, aborts with SQLSTATE `40001` | Plain reads become locking reads | Range locks | Snapshot isolation (can still allow write skew) |
| Skip locked rows | `FOR UPDATE SKIP LOCKED` | `FOR UPDATE SKIP LOCKED` (8.0+) | `WITH (READPAST)` hint | `FOR UPDATE SKIP LOCKED` |

The practical rule: **know your engine's semantics and test the specific race**, rather than trusting an isolation level's name.

### Transactions across systems

A database transaction only covers that database. When a business operation also sends a message, calls a payment provider or writes to another service's store, you can't get one atomic commit without two-phase commit (see `two-phase-commit`), which most teams avoid. Instead:

- The **outbox pattern** (see `outbox-pattern`) writes the message in the same transaction as the data.
- **Idempotency keys** make a retried external call safe.
- **Sagas** (see Architecture Patterns) replace one big transaction with steps and compensations.
- **Reconciliation** finds and repairs anything that still drifts.

### Worked example: no overselling in a flash sale

A retailer sells 500 limited-edition trainers at 10:00. About 20,000 people press "buy" in the first minute. The first version did this:

```ts
// Broken: a check-then-act race. Every request reads 500 and decides to sell.
const { rows } = await db.query('SELECT available FROM inventory WHERE sku = $1', [sku]);
if (rows[0].available < qty) throw new SoldOut();
await db.query('UPDATE inventory SET available = $2 WHERE sku = $1', [sku, rows[0].available - qty]);
```

Under load, hundreds of requests read the same `available` value. Each writes `available - 1`, so most decrements are lost and far more than 500 orders succeed.

**Fixed version**: one atomic, conditional statement, plus a unique key so a retried request can't buy twice.

```ts
import type { PoolClient } from 'pg';

export class SoldOut extends Error {}

export async function reserve(tx: PoolClient, sku: string, qty: number, orderId: string) {
  // Idempotency: a retry with the same orderId does nothing the second time.
  const inserted = await tx.query(
    `INSERT INTO reservations (order_id, sku, qty) VALUES ($1, $2, $3)
     ON CONFLICT (order_id) DO NOTHING`,
    [orderId, sku, qty],
  );
  if (inserted.rowCount === 0) return 'already-reserved';

  // The read, the check and the write happen in one statement under the row lock.
  const updated = await tx.query(
    `UPDATE inventory SET available = available - $2
     WHERE sku = $1 AND available >= $2
     RETURNING available`,
    [sku, qty],
  );
  if (updated.rowCount === 0) throw new SoldOut(); // the caller rolls back, removing the reservation row
  return 'reserved';
}
```

**What the numbers show:**

- Every buyer updates the **same row**, so the updates queue behind its lock. If each transaction holds it for about 2 ms, one row handles roughly 500 updates a second. That's enough here because only 500 can ever succeed, and everyone after that fails fast on `available >= $2` with no wait for a sold-out answer.
- For a product with 50,000 units and the same rush, one row would become the bottleneck. The fix is to **split the stock into buckets** (for example 20 rows of 2,500, each buyer picking one at random and trying another if it's empty), or to take reservations through a queue.
- Keep the transaction to these two statements. Calling the payment provider inside it would hold the hot row's lock for hundreds of milliseconds and collapse throughput. Instead, reserve now and take payment afterwards, with an expiry that returns unpaid stock.

## How It Works

### A lost update, and the same race with a row lock

```mermaid
sequenceDiagram
  participant A as Request A
  participant DB as PostgreSQL
  participant B as Request B
  %% step: Without a lock: request A reads the stock level for the product. A plain SELECT takes no lock, so nothing stops anyone else.
  %% step: Request B reads the same row a moment later and also sees 5.
  %% step: A works out 5 minus 1 and writes 4.
  %% step: B also works out 5 minus 1 and writes 4. Two items were sold, but the stock only went down by one. A's update is lost, and no error was raised.
  %% step: With a lock: A reads the row with SELECT … FOR UPDATE, which takes the row lock that an UPDATE would take.
  %% step: B asks for the same row with FOR UPDATE and has to wait for A's transaction to finish.
  %% step: A writes 4 and commits, which releases the lock.
  %% step: B's read now returns the committed value, 4, not the stale 5.
  %% step: B writes 3 and commits. Both sales are counted. A single atomic UPDATE … WHERE qty >= 1 gives the same result with one statement and no explicit lock.
  A->>DB: SELECT qty (reads 5)
  B->>DB: SELECT qty (reads 5)
  A->>DB: UPDATE qty = 4, COMMIT
  B->>DB: UPDATE qty = 4, COMMIT
  A->>DB: SELECT qty FOR UPDATE (reads 5, locks row)
  B->>DB: SELECT qty FOR UPDATE (waits)
  A->>DB: UPDATE qty = 4, COMMIT (lock released)
  DB-->>B: Returns 4
  B->>DB: UPDATE qty = 3, COMMIT
```

### Choosing a technique

```mermaid
flowchart TD
  Q{"Can one statement or a constraint express the rule?"} -->|Yes| C["Atomic UPDATE … WHERE, or a unique, check or exclusion constraint"]
  Q -->|No| S{"Does the edit span requests or user think-time?"}
  S -->|Yes| O["Optimistic: version column or ETag with If-Match"]
  S -->|No| H{"Is the row hot, with frequent conflicts?"}
  H -->|Yes| P["Pessimistic: SELECT … FOR UPDATE in a short transaction"]
  H -->|No| M{"Does the rule span many rows or tables?"}
  M -->|Yes| Z["SERIALIZABLE with retries, or lock a parent row"]
  M -->|No| O
```

### Transaction retries

Serialisation failures (SQLSTATE `40001`) and deadlocks (`40P01` in PostgreSQL) mean "this transaction lost a race, try again". The right response is to **retry the whole transaction**, including the reads, because the decision it made was based on data that has changed:

1. Catch only the retryable error codes.
2. Roll back, wait a short random time (jittered backoff), and run the whole unit of work again.
3. Give up after a few attempts and return a clear error.
4. Make sure nothing outside the database happened inside the attempt, or that it's idempotent. Emails, payments and messages should go through an outbox, not be sent from inside a transaction that might be retried.

## When to Use / Trade-offs

| Approach | Use when | Avoid when | Trade-off |
|---|---|---|---|
| Atomic conditional update | The rule fits in one statement: counters, balances, stock | The decision needs data from several places, or external input | Simplest and fastest. Every writer still queues on a hot row |
| Unique, check or exclusion constraint | Uniqueness, no overlaps, never negative | The rule depends on aggregates across many rows | The database guarantees it for every writer. The app must handle the constraint error well |
| Optimistic locking (version, ETag) | Conflicts are rare, edits span HTTP requests or minutes | Hot rows: most attempts would fail and retry | No locks held. Losers must reload and redo their change |
| Pessimistic locking (`FOR UPDATE`) | Hot rows, multi-step logic in one short transaction | Long transactions, anything waiting on users or networks | Correct under heavy contention. Waits, deadlock risk, less throughput |
| `SERIALIZABLE` | Complex invariants across many rows, hard to lock precisely | Code that can't retry, very high contention | The database finds the anomalies. More aborts, every transaction needs retry handling |
| Advisory lock | Mutual exclusion for jobs, tenants or resources that aren't one row | As a substitute for constraints on data | Flexible. Easy to leak, and broken by transaction-mode connection poolers if session-level |
| `FOR UPDATE SKIP LOCKED` queue | Jobs or outbox rows processed by several workers, at moderate volume | Very high throughput or fan-out to many consumers | No extra infrastructure. Polling and table bloat at scale |
| Distributed transaction (2PC) | Rarely: within one vendor's platform that supports it well | Across microservices or SaaS APIs | Atomic across stores. Blocking, slow and fragile |

## Common Pitfalls & Anti-patterns

- **Read, decide in code, write back** — the classic lost update. Look for an `UPDATE` that sets a column to a value computed from an earlier `SELECT` in application code.
- **Check-then-insert without a constraint** — "does this email exist?" then `INSERT`. Two requests both pass. Add the unique constraint and handle the violation.
- **External calls inside a transaction** — calling a payment provider, an email service or another API while holding row locks. Latency becomes lock time, and a retry repeats the side effect.
- **Idle in transaction** — a request opens a transaction, then does slow work or waits on the user. Locks are held, autovacuum can't clean up, and other requests time out. Set `idle_in_transaction_session_timeout`.
- **Retrying only the failed statement** — after a serialisation failure or deadlock, the whole transaction must re-run from the first read.
- **Inconsistent lock order** — one code path locks the order then the customer, another the customer then the order. Under load they deadlock.
- **ORM read-modify-write by default** — loading an entity, changing a field and calling `save()` writes back every column, overwriting concurrent changes, unless the ORM's version column is turned on.
- **Assuming "repeatable read" means the same thing everywhere** — MySQL's repeatable read lets lost updates through, while PostgreSQL's raises an error.
- **Locks that outlive their owner** — session-level advisory locks taken through a connection pool can stay with a pooled connection after the request ends, or be released early.
- **No tests for races** — the bug only appears under concurrency, so ordinary tests pass and production loses data.

## Real-world Scenario

**Context:** a gym chain's booking app let members book classes with 20 places. After a marketing push, popular classes were regularly overbooked by 2–5 people, and staff turned members away at the door. The code counted bookings, compared with capacity, then inserted.

**Constraints:** PostgreSQL, about 300 bookings a second at 07:00 when the next week's classes opened, and an ORM-based codebase. Members must never be charged for a class they can't attend.

**Decision:**
- Add a `booked` counter to each class, updated atomically: `UPDATE classes SET booked = booked + 1 WHERE id = $1 AND booked < capacity RETURNING booked`. The booking row is inserted in the same transaction only if the update returned a row.
- Add a **unique constraint** on `(class_id, member_id)`, so double-taps and retries can't create two bookings.
- Move payment for paid classes **after** the booking transaction, with a 10-minute hold that a scheduled job releases if payment fails.
- Add a **concurrency test**: 50 parallel bookings for a class with 20 places, asserting exactly 20 succeed. It failed against the old code and passed against the new.

**Outcome:** no overbooking since the change. The 07:00 peak went from timeouts (the old version held locks while calling the payment provider) to p99 under 100 ms.

**What they'd do differently:** add the race test and the constraint when the feature was first built. A one-line constraint and a 30-line test would have prevented months of complaints.

## Interview Questions

### What is a check-then-act race, and why doesn't wrapping it in a transaction fix it? {#check-then-act}

**Level:** Foundation

**Model answer:**
A **check-then-act** race happens when code checks a condition with one query and then acts on it with another, assuming the condition still holds:

```ts
const exists = await db.query('SELECT 1 FROM users WHERE email = $1', [email]);
if (exists.rowCount === 0) await db.query('INSERT INTO users (email) VALUES ($1)', [email]);
```

Two requests for the same email can both run the `SELECT` before either inserts, so both see "no user" and both insert.

**Why a transaction doesn't help by default:** at read committed, the `SELECT` takes no lock and the other transaction's insert isn't visible until it commits. Each transaction is atomic, but they still interleave. Even at repeatable read, each transaction sees its own snapshot in which the email doesn't exist.

**Fixes, best first:**
- **Let the database enforce it:** a unique constraint on `email`, and handle the violation (`INSERT … ON CONFLICT DO NOTHING`, then check whether a row was inserted).
- **Combine check and act in one statement:** `UPDATE … WHERE condition`, `INSERT … SELECT … WHERE NOT EXISTS` backed by a constraint.
- **Lock what you check:** `SELECT … FOR UPDATE` on an existing row, or a parent row.
- **Serializable isolation** with retries, for rules no constraint can express.

**What the interviewer is looking for:**
Understanding that atomicity isn't isolation, that plain reads don't lock, and a preference for constraints and single statements over application checks.

**Follow-ups:**
- Why doesn't `INSERT … WHERE NOT EXISTS` alone prevent duplicates without a unique index?
- How would you return a friendly error when the constraint fires?

**Red flags:**
- "Put it in a transaction and it's safe."
- Fixing it with an in-process mutex, which doesn't help with more than one server.

### How do you prevent lost updates? {#lost-update-fixes}

**Level:** Foundation

**Model answer:**
A **lost update** happens when two transactions read the same value, each computes a new value from it, and the second write overwrites the first. There are four standard fixes:

1. **Atomic update:** do the arithmetic in the database. `UPDATE accounts SET balance = balance - 20 WHERE id = $1`. The row lock serialises concurrent updates, and each one sees the previous result.
2. **Pessimistic lock:** `SELECT balance FROM accounts WHERE id = $1 FOR UPDATE`, compute, then update, all in one short transaction. Others wait at the `SELECT`.
3. **Optimistic lock:** keep a `version` column. `UPDATE accounts SET balance = $2, version = version + 1 WHERE id = $1 AND version = $3`. If it updates zero rows, someone else changed the row: reload and try again, or tell the user.
4. **Higher isolation:** PostgreSQL's repeatable read or serializable detect the conflict and abort the second transaction with a serialisation failure, which the app retries.

**Choosing:** use the atomic update when the change fits in one statement. Use optimistic locking when edits are rare or span requests. Use pessimistic locking for hot rows where most attempts would conflict.

**What the interviewer is looking for:**
Recognising the read-modify-write pattern, and knowing all four fixes with when to use each.

**Follow-ups:**
- Which of these works when the user edits a form for five minutes before saving?
- What does MySQL's default isolation level do about lost updates?

**Red flags:**
- Not recognising the bug in a read-then-write code sample.
- "The ORM handles it" without knowing whether a version column is configured.

### When do you choose optimistic or pessimistic locking? {#optimistic-vs-pessimistic}

**Level:** Foundation

**Model answer:**
Both stop concurrent changes from overwriting each other. They differ in **when** the conflict is found:

| | Optimistic | Pessimistic |
|---|---|---|
| How | Read freely, then write only if the version hasn't changed | Lock the rows when reading, others wait |
| Conflict found | At write time: zero rows updated, or HTTP 412 | Never: the second transaction waits instead |
| Holds locks | No | Yes, until commit |
| Works across requests | Yes (version in the form or an ETag) | No: locks only last as long as a transaction |
| Best when | Conflicts are rare | Conflicts are frequent (hot rows) |
| Cost of a conflict | The loser redoes the work | Waiting, and possible deadlocks |

**Examples:**
- A CMS page edited by occasional authors, or a profile edited in a form: **optimistic**, with "someone else changed this, please review".
- Allocating the next invoice number, or moving money out of an account that many jobs touch at once: **pessimistic** (or an atomic update).

**What the interviewer is looking for:**
The trade-off between wasted work and waiting, that pessimistic locks can't span user think-time, and examples of each.

**Follow-ups:**
- What happens to optimistic locking on a row 200 requests update every second?
- How does an ETag carry the version through an HTTP API?

**Red flags:**
- Holding a database lock while a user edits a form.
- Choosing pessimistic locking everywhere "to be safe".

### Where should a transaction start and end, and what must never happen inside one? {#transaction-boundaries}

**Level:** Foundation

**Model answer:**
A transaction should wrap **one business unit of work that must be all or nothing**, and be **as short as possible**:

- **Start** just before the first read whose result the decision depends on.
- **End** as soon as the writes for that decision are done.
- One request often needs **no explicit transaction** (a single statement is already atomic), or exactly one.

**Never inside a transaction:**
- **Calls to other services or APIs** (payments, email, HTTP to another team). Their latency becomes lock time, they can't be rolled back, and a retried transaction repeats them.
- **Waiting for a user**, such as opening a transaction when a form loads and committing on save.
- **Long batch work** over millions of rows in one transaction. Commit in chunks instead.
- **Publishing messages** directly. Write them to an outbox table in the same transaction and publish after commit.

**Why it matters:** long transactions hold row locks (others queue), keep old row versions alive (MVCC bloat), delay replication on some setups, and increase the chance of deadlocks and serialisation failures.

**Safety nets in PostgreSQL:** `statement_timeout`, `lock_timeout` and `idle_in_transaction_session_timeout`.

**What the interviewer is looking for:**
Short, focused transactions, side effects moved out (outbox, idempotency), and awareness of what a long transaction costs.

**Follow-ups:**
- The payment must succeed before the order is confirmed. How do you structure that without calling the provider inside the transaction?
- How would you find long-running transactions in production?

**Red flags:**
- A framework setting that opens a transaction per HTTP request and holds it during downstream calls, without awareness of the cost.
- Sending emails from inside a transaction that might roll back.

### How can a constraint solve a concurrency problem? {#constraints-as-locks}

**Level:** Foundation

**Model answer:**
A constraint is checked by the database **at the moment of the write, with the necessary locking**, for every writer: every service, script and admin tool. That makes it the most reliable concurrency control there is.

| Rule | Constraint |
|---|---|
| One account per email | `UNIQUE (lower(email))` as a unique index |
| A member books a class at most once | `UNIQUE (class_id, member_id)` |
| An idempotency key is used once | `UNIQUE (idempotency_key)` |
| A balance never goes negative | `CHECK (balance >= 0)`, so a concurrent overdraw fails |
| Room bookings never overlap | PostgreSQL **exclusion constraint**: `EXCLUDE USING gist (room_id WITH =, during WITH &&)` (needs the `btree_gist` extension) |
| Only one active subscription per customer | A **partial unique index**: `UNIQUE (customer_id) WHERE status = 'active'` |

**How the app should behave:** expect the violation and turn it into a normal result: "this email is already registered", "you've already booked", or the stored response for a repeated idempotency key. Use `INSERT … ON CONFLICT` where it fits.

**Limits:** constraints work within one database. They can't express rules over aggregates ("no more than 20 bookings per class") without a counter row or a trigger, which then needs its own locking.

**What the interviewer is looking for:**
Using unique, check, partial and exclusion constraints as concurrency tools, and handling violations as expected outcomes.

**Follow-ups:**
- How would you enforce "at most 20 bookings per class"?
- Why is an exclusion constraint better than checking for overlaps in code?

**Red flags:**
- Enforcing uniqueness only in application code.
- Treating a constraint violation as a 500 error.

### Explain write skew with an example, and three ways to prevent it. {#write-skew}

**Level:** Senior

**Model answer:**
**Write skew** happens when two transactions read an overlapping set of rows, check a rule, then each **update a different row**. Neither overwrites the other, so row locks and snapshot isolation don't catch it, but together they break the rule.

**Example:** the rule is "at least one doctor is on call". Alice and Bob are both on call. Each starts a transaction, counts the on-call doctors (2), decides it's safe to leave, and sets *their own* row to off call. Both commit. Nobody is on call.

The same shape appears in "a user's total spend stays under the limit" with spend split across rows, "a meeting room has no overlapping bookings" where both inserts are new rows (a phantom), and "a username isn't taken" across two tables.

**Prevention:**
1. **Serializable isolation.** PostgreSQL's serializable snapshot isolation detects the read/write dependency cycle and aborts one transaction. You must retry.
2. **Lock the rows you read**: `SELECT … FROM doctors WHERE shift_id = $1 AND on_call FOR UPDATE`. The second transaction waits and then sees the first one's change. This doesn't work when the conflict is about rows that don't exist yet (phantoms).
3. **Materialise the conflict**: make both transactions touch one common row. Lock the parent `shift` row, or keep an `on_call_count` on it and update it with a check. Now it's an ordinary write conflict.
4. **A constraint**, when one exists for the rule: an exclusion constraint for overlapping bookings, a unique index for names.

**What the interviewer is looking for:**
Distinguishing write skew from lost update, knowing snapshot isolation allows it, and the materialise-the-conflict technique.

**Follow-ups:**
- Why doesn't `FOR UPDATE` prevent double-booking when both bookings are new rows?
- What does Oracle's "serializable" do here?

**Red flags:**
- "Repeatable read prevents this."
- Not seeing the problem because each transaction only wrote its own row.

### How do you build a job queue in PostgreSQL with SKIP LOCKED? {#skip-locked-queue}

**Level:** Senior

**Model answer:**
Several workers need to take jobs from a table without two workers taking the same job, and without all of them queuing on the first row.

```sql
-- Each worker, in a short transaction:
WITH next AS (
  SELECT id FROM jobs
  WHERE status = 'ready' AND run_at <= now()
  ORDER BY run_at
  LIMIT 10
  FOR UPDATE SKIP LOCKED
)
UPDATE jobs SET status = 'running', locked_by = $1, locked_at = now(), attempts = attempts + 1
FROM next WHERE jobs.id = next.id
RETURNING jobs.*;
```

`FOR UPDATE` locks the chosen rows. `SKIP LOCKED` makes other workers **skip** rows that are locked instead of waiting, so each gets a different batch.

**Two ways to hold the job:**
- **Claim and commit** (above): mark it `running`, commit, do the work, then mark it `done` in a new transaction. A reaper job puts back rows stuck in `running` past a timeout (the worker crashed). The work must be **idempotent**, because a slow worker may be reaped and the job run twice.
- **Hold the lock while working**: keep the transaction open until the job finishes. A crash releases the lock automatically, but the transaction stays open for the whole job, which only suits short jobs.

**Details that matter:** a partial index on `(run_at) WHERE status = 'ready'`, exponential backoff using `run_at`, a maximum attempts count with a dead-letter status, deleting or archiving finished rows to control bloat, and `LISTEN/NOTIFY` to wake workers instead of tight polling.

**When to move to a broker:** thousands of jobs a second, many independent consumers of the same event, or long retention for replay. Below that, a table queue gives transactional enqueue with your data for free. It's also how an outbox relay works.

**What the interviewer is looking for:**
Correct use of `SKIP LOCKED`, the claim-versus-hold choice, crash recovery and idempotency, and when a table stops being the right tool.

**Follow-ups:**
- How do you guarantee per-customer ordering with this queue?
- What happens to the table's indexes under heavy churn?

**Red flags:**
- `SELECT … LIMIT 1` without locking, so two workers take the same job.
- `FOR UPDATE` without `SKIP LOCKED`, so all workers queue behind one row.

### Why do deadlocks happen, how does the database resolve them, and how do you prevent them? {#deadlocks}

**Level:** Senior

**Model answer:**
A **deadlock** is a cycle of waiting: transaction A holds a lock B needs, while B holds a lock A needs. Neither can continue.

**How the database resolves it:** PostgreSQL checks for cycles after a transaction has waited `deadlock_timeout` (1 second by default), then aborts one of them with SQLSTATE `40P01`. The other continues. Other engines do the same with their own detection.

**Common causes:**
- **Different lock order:** one path updates the order then the customer, another the customer then the order.
- **Batch updates in random order:** two jobs update the same set of rows in different orders.
- **Foreign keys and lock upgrades:** both transactions take a shared lock on the same row, then both try to upgrade to an exclusive lock.
- **Long transactions** that touch many rows, raising the chance of overlap.

**Prevention:**
- **A consistent lock order:** always lock parents before children, and sort ids before updating a batch (`… WHERE id = ANY($1) ORDER BY id FOR UPDATE`).
- **Lock up front:** take the locks you'll need at the start (`FOR UPDATE` on the parent row) instead of upgrading later.
- **Shorter transactions, and smaller batches.**
- **Atomic statements** instead of read-then-write sequences.

**Handling the ones that still happen:** treat `40P01` as retryable and retry the whole transaction with jittered backoff. Monitor the deadlock count. `log_lock_waits` and the deadlock details in the log show which statements were involved.

**What the interviewer is looking for:**
The cycle explanation, the database aborting a victim, consistent ordering as the main prevention, and retry handling.

**Follow-ups:**
- How would you find which code paths caused yesterday's deadlocks?
- Can a single `UPDATE` statement deadlock with another?

**Red flags:**
- "Increase the timeout."
- Catching the deadlock error and returning success.

### You switched to SERIALIZABLE. How do you handle retries correctly? {#serialisation-retries}

**Level:** Senior

**Model answer:**
Under serializable isolation (and repeatable read in PostgreSQL), the database aborts a transaction with SQLSTATE `40001` (serialisation failure) when committing it could produce a result that no serial order would. That's expected behaviour, not a bug, so the application must **retry**.

**A correct retry wrapper:**

```ts
import type { Pool, PoolClient } from 'pg';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const RETRYABLE = new Set(['40001', '40P01']); // serialisation failure, deadlock

export async function inTransaction<T>(pool: Pool, work: (tx: PoolClient) => Promise<T>, attempts = 5): Promise<T> {
  for (let i = 1; ; i++) {
    const tx = await pool.connect();
    try {
      await tx.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
      const result = await work(tx);   // all reads and writes happen in here
      await tx.query('COMMIT');        // a 40001 can also arrive at commit
      return result;
    } catch (e: any) {
      await tx.query('ROLLBACK').catch(() => {});
      if (!RETRYABLE.has(e.code) || i >= attempts) throw e;
      await sleep(Math.random() * 20 * 2 ** i); // jittered exponential backoff
    } finally {
      tx.release();
    }
  }
}
```

**Rules:**
- **Retry the whole unit of work**, starting from the first read. Its decisions were based on data that changed.
- **No side effects inside `work`:** no emails, HTTP calls or message publishing. Write them to an outbox instead, so a retry can't repeat them.
- **Make reads part of the transaction**: with SSI, even read-only queries inside the transaction take part in conflict detection.
- **Bound the attempts** and surface a clear error.
- **Measure the abort rate.** A high rate means hot spots. Reduce contention or lock the hot row explicitly.

`SERIALIZABLE READ ONLY DEFERRABLE` in PostgreSQL lets long reports run without being aborted or causing aborts.

**What the interviewer is looking for:**
Whole-transaction retries, error codes, commit-time failures, no side effects, and monitoring the abort rate.

**Follow-ups:**
- Why might a transaction that only reads still be aborted?
- What would you do if 30% of transactions were aborting?

**Red flags:**
- Retrying only the statement that failed.
- An HTTP call inside the retried block.

### How do you implement optimistic concurrency across an HTTP API? {#etag-concurrency}

**Level:** Senior

**Model answer:**
A client reads a resource, a user edits it for a while, and the client saves. Without a check, the save overwrites anything another client changed in between. HTTP has a standard answer: **ETags and conditional requests**.

1. `GET /orders/42` returns the resource with an **`ETag`** header: a version identifier, such as the row's `version` number or a hash of its content.
2. The client sends the change with **`If-Match: "<etag>"`**.
3. The server updates **only if the version still matches**, in one statement:
   `UPDATE orders SET … , version = version + 1 WHERE id = $1 AND version = $2`.
4. If zero rows were updated, it returns **`412 Precondition Failed`**. The client reloads, shows the user what changed, and lets them reapply or merge.
5. To make clients use it, the server can return **`428 Precondition Required`** when `If-Match` is missing on an update.

**Design details:**
- Use a **strong ETag** from a version column rather than hashing the response body, which changes with formatting and field selection.
- `PATCH` with `If-Match` still needs it. A partial update can break an invariant that involves the fields it didn't touch.
- For collaborative editing with frequent conflicts, ETags become frustrating. Consider field-level merging, operational transforms or CRDTs.
- `If-None-Match: *` on `PUT` means "create only if it doesn't exist", which prevents two clients both creating the same resource.

**What the interviewer is looking for:**
The ETag/If-Match/412 flow, the atomic conditional update behind it, and a sensible user experience for conflicts.

**Follow-ups:**
- How do ETags interact with caching (`If-None-Match` and 304)?
- How would you handle conflicts in a mobile app that edits offline?

**Red flags:**
- Last write wins, silently, for important business data.
- Checking the version with a `SELECT` and then updating in a separate statement.

### What are advisory locks, and when would you use them? {#advisory-locks}

**Level:** Senior

**Model answer:**
An **advisory lock** is a lock on a number your application chooses, not on a row or table. The database enforces the mutual exclusion, but only between code that asks for the same lock. In PostgreSQL:

| Function | Scope |
|---|---|
| `pg_advisory_xact_lock(key)` | Held until the transaction ends. Released automatically. |
| `pg_advisory_lock(key)` / `pg_advisory_unlock(key)` | Held by the session until unlocked or the connection closes. |
| `pg_try_advisory_lock(key)` | Returns false immediately instead of waiting. |

MySQL has a similar `GET_LOCK(name, timeout)`.

**Good uses:**
- **Run a job once across many instances:** each instance's scheduler calls `pg_try_advisory_lock(hash('nightly-invoices'))`. Only one gets it, the rest skip.
- **Serialise work per tenant or per account** without a dedicated row to lock: `pg_advisory_xact_lock(hashtext('tenant:' || tenantId))`.
- **Migrations:** many migration tools take an advisory lock so two deployments don't run them at once.

**Pitfalls:**
- **Connection poolers in transaction mode** (PgBouncer) break session-level locks: the lock stays on a server connection that another client then uses, or the unlock runs on a different connection. Use transaction-level locks through poolers.
- **Leaks:** a session lock that's never unlocked lasts until the connection closes, and pooled connections live a long time.
- **Not a fence:** if the holder pauses (a long GC pause) and its connection drops, another process can take the lock while the first still thinks it holds it. For work outside the database, combine the lock with a fencing token (see `fencing-tokens`).
- **Hash collisions** between unrelated features using the same key space. Use the two-key form (`namespace`, `id`) to separate them.

**What the interviewer is looking for:**
Transaction versus session scope, realistic uses, and the pooler and fencing caveats.

**Follow-ups:**
- How would you make a scheduled job run on exactly one of 6 replicas?
- Why isn't an advisory lock enough to protect writes to S3?

**Red flags:**
- Using advisory locks where a unique constraint would do.
- Session-level advisory locks through PgBouncer in transaction mode.

### Why are long-running transactions dangerous, and how do you find and prevent them? {#long-transactions}

**Level:** Senior

**Model answer:**
A transaction that stays open for minutes, even one that's idle, harms the whole database:

- **Locks are held**, so other writers queue behind it, and a schema change waiting for its lock blocks everything behind it (see `lock-queue`).
- **MVCC can't clean up:** in PostgreSQL, rows deleted or updated after the transaction's snapshot can't be vacuumed, so tables and indexes bloat across the whole database. Very old snapshots can also push the database towards transaction-id wraparound protection.
- **Replication** can lag or cancel queries on replicas when cleanup conflicts with long reads (with `hot_standby_feedback`, the replica's long queries cause bloat on the primary instead).
- **Conflicts grow:** more rows touched for longer means more deadlocks and serialisation failures.

**Typical causes:** an HTTP request that opens a transaction and then calls slow services, a developer's SQL client left in `BEGIN`, a batch job processing millions of rows in one transaction, an analytics query on the primary, or a framework that opens a transaction per request by default.

**Finding them (PostgreSQL):**

```sql
SELECT pid, state, now() - xact_start AS age, left(query, 80)
FROM pg_stat_activity
WHERE xact_start IS NOT NULL
ORDER BY xact_start
LIMIT 10;
```

`state = 'idle in transaction'` is the worst case: holding everything and doing nothing.

**Prevention:**
- Timeouts: `idle_in_transaction_session_timeout`, `statement_timeout` and `lock_timeout`, set per role (stricter for the app, looser for reporting).
- Batch jobs commit in **chunks** of a few thousand rows.
- Reports run on a **replica** or a warehouse, not the primary.
- Alerts on the age of the oldest transaction.

**What the interviewer is looking for:**
Lock and MVCC consequences, practical detection with `pg_stat_activity`, and timeouts plus design changes as prevention.

**Follow-ups:**
- Why can a read-only report on the primary cause bloat?
- How would you update 50 million rows without a long transaction?

**Red flags:**
- "Reads don't hurt anyone."
- No timeouts configured at all.

### What concurrency bugs do ORMs commonly introduce? {#orm-concurrency-pitfalls}

**Level:** Senior

**Model answer:**
ORMs hide SQL, which hides where reads, writes and transactions happen:

- **Read-modify-write by default:** `order = repo.find(id); order.status = 'shipped'; repo.save(order)` is a lost update waiting to happen. Some ORMs also write back **every column**, overwriting fields another request changed. Fix: enable the ORM's **optimistic version column** (JPA `@Version`, Entity Framework concurrency tokens or `rowversion`, Rails `lock_version`), or use an explicit update query for counters.
- **Increments in code:** `product.stock -= 1; save()` instead of an atomic `UPDATE … SET stock = stock - 1`.
- **Implicit transaction scope:** a transaction opened per request or per service method can span remote calls. Or the opposite: each `save()` is its own transaction, so a multi-step change isn't atomic.
- **Lazy loading outside the transaction:** related data loaded later, from a different snapshot or after commit, so one response mixes data from two moments.
- **Unique checks in validation:** "validates uniqueness of email" runs a `SELECT` before insert. It's a check-then-act race. The database constraint is still required.
- **Locking that isn't what it seems:** an ORM's `lock` option may map to a different SQL lock than expected, or be ignored by some databases.
- **Batching and flush order:** the ORM decides when to flush, so the order of statements, and therefore lock order, can differ from the code's order, causing deadlocks.

**How to work safely:** know the SQL your ORM emits (log it in development), use version columns on entities edited by people, use explicit atomic queries for counters and balances, keep transaction boundaries explicit in a service layer, and add concurrency tests for critical paths.

**What the interviewer is looking for:**
Specific patterns (full-row writes, validation races, implicit transactions), the ORM features that fix them, and the habit of reading the generated SQL.

**Follow-ups:**
- How would you find lost updates in an existing ORM codebase?
- When would you drop to raw SQL inside an ORM-based service?

**Red flags:**
- Relying on ORM uniqueness validation without a database constraint.
- Not knowing whether their ORM uses a version column.

### A single row gets thousands of updates a second at peak. How do you handle the contention? {#hot-row-contention}

**Level:** Architect

**Model answer:**
Every update to one row takes that row's lock, so updates are **serialised**. If each transaction holds the lock for 2 ms, the row can't go above about 500 updates a second, however big the server is. Latency then climbs as requests queue. Typical hot rows: a flash-sale product's stock, a global counter (likes, views, API quota), a popular account's balance, a sequence-like "next number" row.

**Options, in roughly increasing complexity:**

1. **Shorten the lock hold time:** one atomic statement, no other work in the transaction, commit immediately. Often a 5–10× gain on its own.
2. **Don't count synchronously:** for views or likes, append an event row (or send to a stream) and aggregate every few seconds. Readers see a value a few seconds old.
3. **Split the row (sharded counters):** keep N rows per counter (`counter_id, shard, value`). Writers update a random shard, readers `SUM` them. For stock, give each bucket part of the quantity, and when a bucket runs out try another.
4. **Reserve in batches:** an app instance takes 100 units (or 100 invoice numbers) at once, then hands them out from memory. Unused units are returned or expire.
5. **Move the hot path out of the database:** an in-memory store with atomic operations (Redis `DECRBY`, or a Lua script that checks and decrements), with the database as the record. This needs reconciliation and a plan for Redis failure.
6. **Queue the writes:** put purchase requests on a queue partitioned by product, with a single consumer per partition deciding in order. Throughput is high and there's no lock contention, but the response becomes asynchronous.

**Choosing:** what consistency does the business need? "Never sell more than 500" needs one authoritative decision point (a bucketed row, Redis with a check, or a single consumer). "About 1.2M views" can be approximate and eventually consistent.

**What the interviewer is looking for:**
Why one row has a throughput ceiling, a range of techniques from shorter transactions to sharding and queues, and matching the technique to the consistency the business actually needs.

**Follow-ups:**
- How do you show "only 3 left" on the product page with sharded stock?
- What happens to Redis-held stock if Redis fails over and loses the last second of writes?

**Red flags:**
- "Use a bigger database."
- Moving stock to a cache without any reconciliation with the database of record.

### Design seat reservation for a concert where 50,000 fans arrive when sales open. {#seat-reservation-design}

**Level:** Architect

**Model answer:**
**Requirements to pin down:** 20,000 seats, 50,000 people in the first minutes, chosen seats or best available, a 10-minute hold while paying, no seat sold twice, fairness, and the payment provider's own limits.

**Core design:**

- **A virtual waiting room** in front: admit people at a rate the system can serve (for example 1,000 a minute), in random or arrival order. This protects everything behind it and makes fairness explicit.
- **Seat state in the database:** `seats(event_id, seat_id, status, hold_id, hold_expires_at, version)` with statuses `available`, `held` and `sold`.
- **Holding seats atomically:**

```sql
UPDATE seats SET status = 'held', hold_id = $3, hold_expires_at = now() + interval '10 minutes'
WHERE event_id = $1 AND seat_id = ANY($2)
  AND (status = 'available' OR (status = 'held' AND hold_expires_at < now()))
RETURNING seat_id;
```

  If fewer rows come back than seats requested, release the ones you got and tell the user which seats went. Because it's one statement with row locks, two buyers can't hold the same seat. Updating ids in sorted order avoids deadlocks when two buyers want overlapping seats.
- **Best available:** pick candidates with `FOR UPDATE SKIP LOCKED`, so concurrent buyers get different seats instead of fighting over the same "best" ones.
- **Payment outside the transaction:** create the payment with an idempotency key equal to the hold id. On success, `UPDATE … SET status = 'sold' WHERE hold_id = $1 AND status = 'held'`. If the hold had expired and the seat was resold, refund automatically.
- **Expiry:** expired holds are simply treated as available by the query above, and a job tidies them up.

**Scale:** 20,000 seats spread contention across many rows, so a single PostgreSQL primary handles it. Partition by event if there are many on-sales at once. The waiting room, not the database, is what absorbs 50,000 people.

**Failure modes:** payment succeeds after the hold expired (refund or honour by policy), a user double-clicks (idempotency), bots (waiting-room checks and per-account limits), and the payment provider slows down (holds expire, so set hold time with the provider's latency in mind).

**What the interviewer is looking for:**
Atomic conditional holds with expiry, payment kept outside the transaction with idempotency, `SKIP LOCKED` for best available, and admission control in front.

**Follow-ups:**
- How do you keep a group of 4 seats together?
- How would you show live seat availability to 50,000 people without overloading the database?

**Red flags:**
- Holding a database lock for the 10 minutes the user takes to pay.
- No answer for a payment that completes after the hold expired.

### How do you move money between two accounts that live on different database shards? {#cross-shard-transfer}

**Level:** Architect

**Model answer:**
On one database this is one transaction. Across shards (or services) there's no shared transaction, and two-phase commit is usually avoided because it blocks and couples availability (see `two-phase-commit`). The usual design is a **ledger with an intermediate state**:

1. **Debit with a hold, on shard A:** in one local transaction, check and reduce the available balance and write a ledger entry `transfer T: debit 50, pending`. Write an outbox row for "credit T to account B".
2. **Credit, on shard B:** a consumer processes the outbox message and, in one local transaction, writes `transfer T: credit 50` and increases B's balance. A **unique constraint on (transfer_id, leg)** makes this idempotent, so redelivery can't credit twice.
3. **Confirm on shard A:** a reply marks T complete. If the credit is impossible (B is closed), a compensating entry on A reverses the debit.
4. **Reconciliation:** a job finds transfers that stayed pending too long, and checks that money debited equals money credited plus money in flight.

**Properties:**
- Money is never created: the debit happens first and is durable.
- For a moment, money is **in flight**: it has left A and not yet reached B. The ledger shows that explicitly, rather than pretending the transfer is instant.
- Each step is a local ACID transaction, so you still get atomic updates and constraints within a shard.

**Alternatives:**
- **Co-locate** accounts that often transact on the same shard, so most transfers stay local.
- A **distributed SQL database** (Spanner, CockroachDB, YugabyteDB) gives cross-shard transactions with consensus underneath, at the cost of latency and a specialised platform.
- 2PC within one database product's sharding layer, where the vendor handles coordinator recovery.

**What the interviewer is looking for:**
A saga built from local transactions with an outbox, idempotent legs enforced by constraints, an explicit in-flight state, reconciliation, and awareness of distributed SQL as an alternative.

**Follow-ups:**
- How would you show the customer's balance while a transfer is in flight?
- How do you handle a transfer that's been pending for a day?

**Red flags:**
- Two separate commits with nothing linking them.
- XA transactions across microservices without discussing blocking and recovery.

### How do you control concurrency in a NoSQL database such as DynamoDB, Cosmos DB or MongoDB? {#nosql-concurrency}

**Level:** Architect

**Model answer:**
The patterns are the same as in SQL, but the tools are per item and the limits are different:

| Need | DynamoDB | Cosmos DB | MongoDB |
|---|---|---|---|
| Atomic single-item update | `UpdateItem` with `ADD` or `SET x = x - :n` | Patch operations (including increment) | `$inc`, `findOneAndUpdate` |
| Conditional write (check-and-set) | `ConditionExpression`, for example `stock >= :n` or `version = :v` | `If-Match` with the item's `_etag` | Filter on the current value or version in the update |
| Optimistic locking | A version attribute plus a condition | `_etag`, built in | A version field in the filter |
| Multi-item atomicity | `TransactWriteItems`, up to 100 items, more costly per item | Transactional batch, **within one logical partition key** | Multi-document transactions (replica sets and sharded clusters), with performance costs |
| Uniqueness on a non-key attribute | No secondary unique indexes: write a separate item keyed by the unique value, in the same transaction | Unique key policy, per logical partition | Unique indexes (on sharded collections they must include the shard key) |

**Design implications:**
- **Model the data so the invariant lives in one item or one partition.** Put the account's balance and its limit in one item, and a booking counter in the event item, so a conditional write is enough.
- **Use conditions on every write that depends on a previous read.** Unconditional `PutItem` is "last write wins".
- **Treat condition failures as normal results** (`ConditionalCheckFailedException`, HTTP 412), and retry or report them.
- **Hot partitions** have hard throughput limits per partition, so the hot-row techniques (sharded counters, batching) matter even more.
- Read consistency settings (eventually consistent reads by default in DynamoDB, consistency levels in Cosmos DB) decide whether a read-then-conditional-write sees the latest version. The condition still protects correctness.

**What the interviewer is looking for:**
Conditional writes as the core primitive, knowledge of each store's transaction limits, and modelling data so invariants fit in one item or partition.

**Follow-ups:**
- How do you enforce unique usernames in DynamoDB?
- What does a Cosmos DB transactional batch not let you do?

**Red flags:**
- Read, modify in code, then unconditional put.
- Assuming multi-document transactions are free in a document database.

### How do you test for race conditions? {#testing-races}

**Level:** Architect

**Model answer:**
Races depend on timing, so ordinary tests (one request at a time) pass while production loses data. You need tests that **force the interleaving** or **run enough concurrency** to hit it.

**1. Deterministic interleaving tests (the most valuable):** open two real database connections in the test and drive them step by step:

```ts
const a = await pool.connect(); const b = await pool.connect();
await a.query('BEGIN'); await b.query('BEGIN');
await bookSeat(a, 'A1');                    // A holds the seat but hasn't committed
const pending = bookSeat(b, 'A1');          // B should wait, or fail cleanly
await a.query('COMMIT');
await expect(pending).rejects.toThrow(SeatTaken);
```

These reproduce a specific race every time, and document it. PostgreSQL's own isolation tester works the same way.

**2. Concurrency stress tests:** fire 50 parallel requests at one resource and check the invariant: exactly 20 bookings for 20 places, a balance equal to the sum of its ledger entries, no duplicate ids. Run them against a real database (a container), never an in-memory fake that doesn't lock.

**3. Injected delays:** in test builds, add a hook that pauses between the read and the write, to widen the race window so it shows up reliably.

**4. Invariant checks in production:** scheduled queries that look for impossible states (overbooked classes, negative stock, ledger totals that don't match balances) and alert. They catch the races nobody thought to test.

**5. For distributed systems:** fault-injection and history-checking tools such as Jepsen-style tests, or deterministic simulation, for systems where node failures and message reordering matter.

**Make it part of the definition of done** for anything involving money, stock, bookings or uniqueness: one interleaving test for the known race, and one stress test for the invariant.

**What the interviewer is looking for:**
Deterministic two-connection tests, stress tests against a real database checking invariants, and production invariant monitoring.

**Follow-ups:**
- Why would a test using SQLite or an in-memory repository miss these bugs?
- How would you keep concurrency tests from being flaky in CI?

**Red flags:**
- "We'd find it in load testing."
- Testing with mocks that don't model locking or isolation.

### How does a connection pooler in transaction mode affect concurrency control? {#pooler-transaction-mode}

**Level:** Architect

**Model answer:**
PostgreSQL uses one process per connection, so large fleets put a pooler such as **PgBouncer** in front. In **transaction mode**, a client gets a server connection only for the duration of a transaction. The next transaction from the same client may run on a different server connection. That's efficient, but anything tied to a **session** breaks:

| Feature | Problem in transaction mode | What to do |
|---|---|---|
| Session advisory locks (`pg_advisory_lock`) | The lock stays on a server connection that other clients then use. The unlock may run on a different connection | Use `pg_advisory_xact_lock` |
| `SET` (search_path, timeouts, role) | Applies to a connection another client will reuse | Use `SET LOCAL` inside the transaction, or settings on the role |
| `LISTEN` | The notification arrives on a connection the client no longer holds | Use a dedicated session-mode connection |
| Prepared statements | Historically broke. Recent PgBouncer versions can track protocol-level prepared statements | Check your version and driver settings |
| Temporary tables, `WITH HOLD` cursors | Live in the session | Avoid, or use session mode |

**Concurrency effects:**
- **Pool size is a concurrency limit.** If 50 server connections serve 2,000 clients, a burst of slow transactions (lock waits) uses up the pool, and every other request waits for a connection. Lock contention turns into a pool-wide outage. Short transactions and `lock_timeout` matter even more.
- **Idle-in-transaction clients hold a server connection** for the whole time, so one bad code path can starve the pool.
- **Statement routing:** some proxies send reads to replicas. A read inside a transaction must go to the primary, or you lose read-your-writes and locking.

**What the interviewer is looking for:**
Knowing which session features break and their transaction-scoped alternatives, and seeing that pool size turns lock waits into system-wide queueing.

**Follow-ups:**
- How would you size the pool for a service with 200 instances?
- What would you check first if every request suddenly waited on the pooler?

**Red flags:**
- Using session advisory locks for job leadership through PgBouncer in transaction mode.
- Treating the pooler as invisible to application design.

### After a deploy, some customers are charged twice and some orders ship twice. How do you investigate and fix it? {#concurrency-incident}

**Level:** Architect

**Model answer:**
**Contain first:**
- Stop the damage: pause the affected consumer or feature flag, or roll back the deploy if the timing fits.
- Find affected customers with a query (duplicate charges per order id, duplicate shipments per order) and start refunds and shipment cancellations. Tell support.

**Investigate the mechanism.** Duplicates almost always come from one of these:
1. **Retries without idempotency:** the deploy added a retry (HTTP client, message consumer, job runner) around a call that isn't idempotent. A timeout after the provider charged leads to a second charge.
2. **At-least-once delivery:** a consumer now processes slower (or crashed during the deploy), messages were redelivered, and the handler has no deduplication.
3. **Two workers claiming the same job:** a queue query lost its `FOR UPDATE SKIP LOCKED`, or a reaper re-queues jobs that are still running.
4. **Check-then-act:** "has this order been charged?" followed by charging, now running in more parallel instances.
5. **Session or lock scope changes:** for example a new pooler setting broke a session-level advisory lock.

Compare logs for duplicate pairs: same message id (redelivery), same job id with two worker ids (double claim), or two different idempotency keys (the key is generated per attempt instead of per order).

**Fix the class of bug, not just the instance:**
- An **idempotency key per business operation** (the order id) sent to the payment provider, and stored with a unique constraint before calling out.
- **Deduplication in consumers:** a processed-messages table with a unique key, written in the same transaction as the effect.
- **State machines with conditional updates:** `UPDATE orders SET status = 'charging' WHERE id = $1 AND status = 'pending'`. Only one worker wins.
- **Reconciliation:** daily comparison of charges at the provider with orders, to catch anything that slips through.
- A **concurrency test** that reproduces this incident and stays in the suite.

**What the interviewer is looking for:**
Containment and customer remediation first, a systematic list of duplicate-causing mechanisms, evidence from logs, and structural fixes (idempotency, deduplication, conditional state transitions) plus reconciliation.

**Follow-ups:**
- The provider supports idempotency keys. Why might duplicates still happen?
- How would you prove to finance that every duplicate was found?

**Red flags:**
- Jumping to "add a lock" without understanding the mechanism.
- Fixing the code but not finding and refunding the affected customers.

## Cheat Sheet

### Anomalies
- **Lost update** — two read-modify-writes, the second overwrites the first. Fix: atomic update, `FOR UPDATE` or a version column.
- **Check-then-act** — the condition changes between the check and the write. Fix: a constraint or one conditional statement.
- **Write skew** — each transaction writes a different row, together they break a rule. Fix: serializable, lock a common row, or a constraint.
- **Phantom** — a new matching row appears. Row locks can't stop it. Fix: an exclusion or unique constraint, or serializable.

### Tools
- **Atomic update** — `UPDATE … SET x = x - 1 WHERE … AND x >= 1 RETURNING …`: read, check and write in one statement.
- **Optimistic locking** — `WHERE version = $v`. Zero rows updated means a conflict. In HTTP: ETag, `If-Match`, 412.
- **Pessimistic locking** — `SELECT … FOR UPDATE` in a short transaction. Never across user think-time.
- **SKIP LOCKED** — workers take different rows instead of queuing. The basis of table-backed job queues.
- **Advisory locks** — locks on app-chosen keys. Use transaction-scoped ones through poolers.
- **Exclusion constraint** — PostgreSQL `EXCLUDE USING gist (room WITH =, during WITH &&)` stops overlapping bookings.
- **Retryable errors** — `40001` serialisation failure, `40P01` deadlock. Retry the whole transaction with jitter.
- **Deadlock prevention** — the same lock order everywhere, sorted ids in batches, lock early, keep it short.

### Revisit
- **Why doesn't a transaction prevent check-then-act?** — plain reads take no locks, so two transactions both see "not there" and both act.
- **MySQL repeatable read and lost updates** — InnoDB doesn't detect them. Use `FOR UPDATE` or atomic updates.
- **PostgreSQL repeatable read** — snapshot isolation: raises `40001` on a concurrent update, still allows write skew.
- **Hot row ceiling** — about 1 / lock-hold time. At 2 ms, about 500 updates a second.
- **Side effects in a retried transaction** — none. Use an outbox or idempotency keys.
- **Idle in transaction** — holds locks and blocks vacuum. Set `idle_in_transaction_session_timeout`.
- **Cross-shard transfer** — local debit plus outbox, idempotent credit, compensation and reconciliation.

## Further Reading

- [PostgreSQL documentation: Concurrency Control](https://www.postgresql.org/docs/current/mvcc.html) — isolation levels, explicit locking, advisory locks and serialisation failures, precisely defined.
- [PostgreSQL documentation: The Locking Clause (FOR UPDATE, SKIP LOCKED)](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE) — row-lock strengths and the `NOWAIT` and `SKIP LOCKED` options.
- [A Critique of ANSI SQL Isolation Levels (Berenson et al., 1995)](https://arxiv.org/abs/cs/0701157) — the paper that named write skew and showed snapshot isolation isn't serializable.
- [Serializable Snapshot Isolation in PostgreSQL (Ports and Grittner, VLDB 2012)](https://drkp.net/papers/ssi-vldb12.pdf) — how PostgreSQL detects dangerous structures and why read-only transactions matter.
- [Hermitage: testing transaction isolation levels](https://github.com/ept/hermitage) — Martin Kleppmann's test suite showing what each database's isolation levels really prevent.
- [MySQL documentation: InnoDB Locking](https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html) — record, gap and next-key locks, and how locking reads differ from consistent reads.
- [PgBouncer features by pooling mode](https://www.pgbouncer.org/features.html) — which session features work in transaction mode.
- [RFC 9110: HTTP Semantics, conditional requests](https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests) — `ETag`, `If-Match` and `412 Precondition Failed`.
- [Amazon DynamoDB: condition expressions](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html) — conditional writes and optimistic locking in DynamoDB.
