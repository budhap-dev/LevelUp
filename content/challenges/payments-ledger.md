---
id: payments-ledger
title: Double-entry ledger for a wallet product
summary: Design the ledger behind a 50-million-account wallet, with exact balances, safe retries, reconciliation and a full audit trail.
area: system-design
level: Staff
timedMinutes: 60
takeHomeHours: 5
relatedTopics: [data-modelling, databases-sql-nosql, messaging-event-streaming]
relatedQuestions:
  - data-modelling#ledger-model
  - data-modelling#money-and-time
  - data-modelling#database-constraints
  - databases-sql-nosql#isolation-levels
  - databases-sql-nosql#shard-key-design
  - messaging-event-streaming#outbox-pattern
paths: [senior-to-staff, senior-to-solution-architect]
lastReviewed: 2026-11-29
---

## Scenario

Kitewallet is a European e-money company (licensed to hold customers' money for payments, but not a bank). Its app gives customers a wallet in euros, pounds or Polish złoty, a debit card, free transfers to other Kitewallet users, top-ups from bank accounts, and currency exchange between their own wallets. It has 12 million accounts today and plans for 50 million within three years.

The current balances live in a vendor's core banking system that the company is leaving, because it can't keep up and every change takes months. You're designing the new ledger: the system of record for every cent the company holds for customers. Ledgers are normally **double-entry**: every movement is recorded as a debit on one account and an equal credit on another, so the books always balance and money can't appear or vanish.

As an e-money institution, Kitewallet must **safeguard** customer money: it must hold the full total of customer balances in a separate bank account and prove every day that the two match. The auditors and the regulator will read the ledger's history, so every number must be explainable.

## Requirements

**Functional**

- Record every movement of money: card payments, transfers between users, top-ups, withdrawals, currency exchange, fees and refunds.
- Card payments arrive in two steps. An **authorisation** holds the money (the available balance drops), and a **settlement** one to three days later actually moves it, sometimes for a different amount (tips, currency changes, partial captures). Authorisations that are never settled expire after 7 days.
- A customer's available balance can never go below zero because of anything the customer starts. Card settlements must be accepted even if they push the balance below zero.
- Show the current balance and the last 50 transactions in the app, and answer "what was this account's balance at a given time?" for statements and disputes.
- Prove every day that total customer balances match the safeguarding bank account, and that card and bank movements match the external statements.
- Move the 12 million existing accounts across with their current balances.

**Non-functional**

- Volume: on average 30 transactions per account per month. At 50 million accounts, that's about 1.5 billion a month, or about 580 a second on average, with peaks of about **6,000 a second** (paydays and Saturday afternoons).
- Reads: up to 20,000 balance and history reads a second at peak.
- Latency: the ledger must answer a card authorisation in under **50 ms at p99** (99% of requests faster than this), because the card network's overall timeout is a few seconds and other checks (fraud scoring, limits) need time too.
- Correctness: balances are exact. No money is created or lost, and every change is traceable to a business event.
- Durability: no committed posting may be lost (a zero data-loss window within the region).
- Availability: 99.95% for posting and balance reads.
- Retention: 7 years of history.

## Constraints

- There are 8 engineers on the ledger team. They know PostgreSQL well and run on Amazon Web Services (AWS).
- Launch is in 9 months, with the 12 million accounts migrated before the vendor contract ends.
- Other teams (cards, transfers, FX for foreign exchange, top-ups) call the ledger. They retry on timeouts.
- Finance, risk and the regulator need reports, but they must not slow down the ledger.

## Deliverables

### 1. Data model

Sketch the main tables or entities, the chart of accounts (the list of the company's own accounts by type: assets, liabilities, income and so on) and the invariants (rules that must always hold, such as "every transaction's debits equal its credits") the ledger guarantees.

### 2. Write path and concurrency

Describe how a posting is written, how the no-negative rule is enforced, and how concurrent postings to the same account are handled.

### 3. Idempotency

Explain how callers' retries are made safe (idempotency: repeating a request has the same effect as sending it once), including card authorisations and settlements.

### 4. Reconciliation

Describe the internal and external reconciliations, and what happens when they find a difference.

### 5. Reporting and history

Explain how statements, balance-at-a-point-in-time and finance reporting work without loading the ledger.

### 6. Scaling

Explain how the design handles 50 million accounts and 6,000 transactions a second, including transfers between users whose data may live in different places.

## Rubric

### Requirements and assumptions

Does the answer work out the numbers and spot the hard requirements?

- **1:** Ignores the volumes, or treats a card payment as a single posting.
- **2:** Works out the write rate but misses the authorisation and settlement split or safeguarding.
- **3:** Derives peak writes, entry rows and storage growth, and designs for holds, settlement and safeguarding.
- **4:** As 3, plus notices that settlements can push a balance negative, that some house accounts (the company's own accounts, such as fees or card clearing) are touched by nearly every transaction, and that 7 years of history means tens of terabytes.

### Core design

Are the model and its invariants sound?

- **1:** A mutable balance column with no entries, or floating-point amounts.
- **2:** Entries and accounts, but debits and credits aren't guaranteed to balance, or history can be edited.
- **3:** Immutable, balanced entries in integer minor units (cents and pence, never floating-point amounts), one currency per account, a chart of accounts, and holds separate from posted entries.
- **4:** As 3, plus currency exchange through per-currency FX accounts so each currency balances on its own, reversals instead of edits, and opening-balance entries for the migration.

### Concurrency and correctness

Is the write path correct under concurrency and retries?

- **1:** Read-then-write balance checks with no locking or conditional update.
- **2:** Locks or transactions, but deadlocks or hot accounts (one account that almost every payment touches, so all of them queue for its lock) aren't considered.
- **3:** A single database transaction per posting, a conditional update or row lock for the no-negative rule, accounts locked in a consistent order, and idempotency keys stored in the same transaction.
- **4:** As 3, plus a fix for hot house accounts that doesn't serialise every payment, and request-hash checks so a reused key with a different payload is rejected.

### Trade-offs

Does the answer compare real options?

- **1:** No alternatives.
- **2:** Names alternatives without choosing.
- **3:** Compares sharded PostgreSQL with a distributed SQL database or a purpose-built ledger database, and two-phase commit with a saga for cross-shard transfers.
- **4:** As 3, and links each choice to the team's skills, the 9-month deadline and the latency target, with what would change the decision.

### Operability and failure modes

Will the company find and fix problems before the auditors do?

- **1:** No reconciliation.
- **2:** "Reconcile daily" with no detail.
- **3:** Internal checks (entries against balances, a zero trial balance) and external reconciliations against card and bank statements, with an exceptions process.
- **4:** As 3, plus the safeguarding check with an escalation path, monitoring for transfers stuck in transit, and a verified migration (balances reconciled before and after cutover).

### Scaling and delivery

Can it scale to 50 million accounts, and can 8 people ship it in 9 months?

- **1:** "Add more servers".
- **2:** Partitioning or sharding mentioned without a shard key or cross-shard plan.
- **3:** A shard key by account, partitioned entry tables, reads served from replicas or caches, and reporting through change data capture.
- **4:** As 3, plus a plan that launches on one primary with the shard key built in from day one, and a credible migration and cutover for the 12 million accounts.

## Hints

1. Work out the entry rows per second and the storage per year before choosing anything.
2. A card authorisation doesn't move money yet. Where does a hold live, and how does it affect the available balance?
3. Nearly every card payment also touches a fees account and a card-scheme clearing account. What happens if each posting locks those rows?
4. Which accounts actually need a balance check at write time? Customer wallets do. Does the fees revenue account?
5. If Alice and Bob live on different shards, can you make the transfer safe without a distributed transaction?

## Reference Solution

The ledger is a **single ledger service** in front of **PostgreSQL**, with immutable, balanced entries, balances maintained in the same transaction for the accounts that need a check, and **sharding by account** (splitting accounts across several databases, called shards) designed in from day one. Transfers across shards use an **in-transit clearing account** on each shard instead of a distributed transaction (one transaction spanning several databases, which needs a coordinator).

**Sizing**: 6,000 transactions a second at peak with about 3 entries each is roughly **18,000 entry rows a second**. On average, 1.5 billion transactions a month at about 3 entries of roughly 150 bytes each, plus indexes, is about **1.3 TB a month**, or about 16 TB a year and over 100 TB across 7 years.

### Data model

```mermaid
erDiagram
  ACCOUNT ||--o{ ENTRY : has
  ACCOUNT ||--|| BALANCE : has
  ACCOUNT ||--o{ HOLD : has
  TRANSACTION ||--|{ ENTRY : "balanced set of"
  TRANSACTION ||--o| IDEMPOTENCY_KEY : "deduplicated by"
  ACCOUNT {
    bigint id
    text type
    char currency
    text normal_side
    bool check_balance
  }
  TRANSACTION {
    uuid id
    text type
    timestamptz created_at
    timestamptz effective_at
    jsonb metadata
  }
  ENTRY {
    bigint id
    uuid transaction_id
    bigint account_id
    bigint amount_minor
    text direction
  }
  BALANCE {
    bigint account_id
    bigint posted_minor
    bigint held_minor
    bigint version
  }
  HOLD {
    uuid id
    bigint account_id
    bigint amount_minor
    text status
    timestamptz expires_at
  }
```

- **Accounts**: one currency each, with a type and a normal side (debit or credit). `check_balance` is true for customer wallets.
- **Chart of accounts**: customer wallets (liabilities), the safeguarding bank account (asset), card-scheme clearing (asset), the top-up bank account (asset), fees revenue (income), one **FX position account per currency**, a **negative balances receivable** account for wallets driven below zero by settlements, and opening balances (equity, used only by the migration).
- **Transactions** are business events (a card settlement, a transfer). **Entries** are the individual debits and credits, in integer minor units (cents, pence, grosz).
- **Holds** are separate from entries: an authorisation creates a hold, which lowers the **available** balance (`posted - held`) but not the posted balance.

**Invariants**

1. For each transaction and each currency, debits equal credits. A currency exchange from EUR to GBP is two balanced halves: the EUR wallet to the EUR FX position account, and the GBP FX position account to the GBP wallet.
2. Entries are never updated or deleted. Corrections are reversing transactions.
3. For accounts with `check_balance`, the available balance never drops below zero because of a customer-started posting.
4. Each account's balance row equals the sum of its entries.

**Migration**: each of the 12 million accounts gets one **opening balance** transaction (opening balances equity to the wallet) at cutover, so the ledger's history starts from a known, reconciled point.

### Write path and concurrency

A posting is one call to the ledger service, `post(transaction, entries, idempotency_key)`, which runs **one database transaction**:

1. Insert the idempotency key (deliverable 3). If it already exists, return the stored result.
2. Validate the entries: they balance per currency, the accounts exist and are open, and the currencies match.
3. Insert the transaction and its entries.
4. For each account with `check_balance`, in **ascending account id order** (so two postings never wait on each other in opposite orders and deadlock):

   ```sql
   UPDATE balance
      SET posted_minor = posted_minor + $delta, version = version + 1
    WHERE account_id = $id
      AND ($allow_negative OR posted_minor + $delta - held_minor >= 0)
   RETURNING posted_minor, held_minor;
   ```

   No row returned means insufficient funds, and the whole transaction rolls back. The conditional update takes a row lock, so concurrent postings to the same wallet queue behind each other. `READ COMMITTED` is enough, because the check and the write are a single statement.
5. Insert an **outbox** row describing the posting, for downstream consumers. (The outbox pattern writes the event in the same transaction as the data, and a separate process publishes it, so the two can't disagree.)
6. Commit. A deferred constraint trigger checks that the entries balance at commit time, as a backstop for bugs in the service.

**Card flow**

- **Authorisation**: insert a hold and raise `held_minor` with the same conditional update. No entries yet.
- **Settlement**: post entries (wallet to card-scheme clearing) for the settled amount, and release the hold in the same transaction. Settlements are written with `allow_negative`, because the card scheme has already paid the merchant. If the balance goes negative, a follow-up transaction moves the shortfall to the negative balances receivable account and the collections process starts.
- **Expiry**: a job releases holds older than 7 days.

**Hot accounts**: fees revenue and card-scheme clearing appear in almost every transaction. Locking a balance row for them would serialise every payment. They don't need a write-time check, so their `check_balance` is false: their entries are inserted (insert-only, no lock), and their balances are worked out by a job that sums new entries every few seconds into a balance snapshot. Only accounts with an invariant to protect pay for locking.

### Idempotency

- Callers send an **idempotency key** with each request, scoped to the calling service and operation (for example `cards:settle:<scheme reference>`).
- The ledger stores the key, a **hash of the request** and the resulting transaction id in a table with a unique constraint, **in the same database transaction** as the posting. A posting and its key are committed together or not at all.
- A retry with the same key and the same hash returns the original result. The same key with a **different** hash is rejected with a conflict error, because it means a caller bug.
- **Card events** use the card network's own identifiers for the key (the authorisation and settlement references), so duplicates from the network are caught too, not just retries from the cards service.
- Keys are kept for 35 days, longer than any caller's retry window or the card network's resend window. The posting itself is permanent, so a very late duplicate can still be caught by a unique business reference on the transaction.

### Reconciliation

**Internal (continuous and nightly)**

- **Trial balance**: for each currency, all entries across all accounts sum to zero. Checked every hour per shard.
- **Balances against entries**: a nightly job recomputes each account's balance from its entries and compares it with the balance row. Any difference is a bug and pages the ledger team.
- **Transfers in transit** (deliverable 6): any in-transit balance older than 1 minute raises an alert.

**External (daily)**

- **Card scheme**: match the daily settlement files with entries on the card-scheme clearing account, transaction by transaction.
- **Banks**: match the bank statements (camt.053 files, the standard electronic bank statement format) for the top-up and safeguarding accounts with the corresponding ledger accounts.
- **Safeguarding**: at the end of each day, total customer wallet balances per currency must be at most the safeguarding bank balance. A shortfall must be topped up the same day and is escalated to the finance director and compliance, because it's reportable to the regulator.

**Breaks** go into an **exceptions queue** with an owner, a category and an age. Finance operations works the queue, every fix is a ledger transaction (never an edit), and anything over 3 days old is escalated.

### Reporting and history

- **App history**: the last 50 transactions come from an index on `(account_id, created_at DESC)` on read replicas, with a short cache in front. The current balance comes from the balance row.
- **Balance at a point in time**: an **end-of-day snapshot** per account (written by a nightly job), plus the entries since that snapshot up to the requested time. Using `effective_at` rather than `created_at` handles back-dated adjustments. This keeps any single query to at most a day of entries.
- **Statements**: generated monthly from snapshots and entries, then stored as files.
- **Finance and risk reporting**: change data capture from the outbox (or the database's write-ahead log, read by Debezium, an open-source change data capture tool) into the data warehouse. Reporting never queries the ledger's primary.
- **Retention**: entries are **partitioned by month**. Partitions older than about 13 months are moved to cheaper storage (or exported to Parquet in S3 and dropped from the database), while remaining available to the warehouse for the full 7 years.

### Scaling

**Launch on one PostgreSQL primary per region** (for example Aurora PostgreSQL, with Multi-AZ synchronous durability, meaning every commit is stored in more than one availability zone before it's acknowledged, for the zero data-loss target). At 12 million accounts and well under 6,000 transactions a second, one large primary with read replicas has headroom, and the team can ship in 9 months.

**Build the shard key in from day one**: account ids carry a shard number. All of one account's data (entries, balance, holds) lives on its shard. Single-account postings and card flows stay on one shard. When volume approaches the limit of a single primary (around 20–25 million accounts), split into 8 shards, and move accounts with a planned per-shard migration.

**Transfers between shards** (Alice on shard 1, Bob on shard 4) use an **in-transit clearing account** on each shard, driven by the outbox:

```mermaid
sequenceDiagram
  participant T as Transfers service
  participant S1 as Ledger shard 1
  participant S4 as Ledger shard 4
  T->>S1: post: debit Alice, credit in-transit (key K)
  S1-->>T: committed (outbox event)
  S1->>S4: outbox event: credit Bob (key K)
  S4->>S4: post: debit in-transit, credit Bob (key K)
  Note over S1,S4: Each shard balances on its own.<br/>In-transit nets to zero once both legs are done.
```

Each leg is a local, atomic, idempotent transaction. Alice's funds check happens on the first leg. The second leg can't fail for lack of funds, and is retried until it succeeds. If Bob's account is closed, a compensating transaction returns the money to Alice. Reconciliation alerts on anything left in transit for more than a minute.

**Reads** scale with replicas and caching, and **hot house accounts** are already insert-only.

### Trade-offs taken

- **Sharded PostgreSQL over a distributed SQL database** (databases that spread one SQL database across many servers, such as CockroachDB, Aurora DSQL or Spanner) **or a purpose-built ledger database** (such as TigerBeetle): the team knows PostgreSQL, the 9-month deadline leaves no room for learning a new database in production, and single-shard postings meet the 50 ms target easily. A distributed SQL database would remove the cross-shard design but adds latency to every write. A purpose-built ledger is very fast but needs a separate store for everything else. The decision would change if most transfers were cross-shard or the team had experience with one of these.
- **Saga with in-transit accounts over two-phase commit** (a saga is a chain of local steps with compensating steps if one fails; two-phase commit locks every database until all agree): no distributed locks or coordinator to fail, at the cost of a short window when the money is in transit, which reconciliation monitors.
- **Insert-only house accounts**: removes the hot-row bottleneck, at the cost of their balances being a few seconds behind, which is fine because nothing checks them at write time.
- **Holds separate from entries**: keeps the posted history clean and matches how card networks work, at the cost of two balances to explain to customers (available and posted).

### Migration and delivery

- **Months 1–5**: build the ledger service, the model, the card flow and reconciliation. Run it in **shadow mode**: copy every posting from the vendor system and compare balances daily.
- **Months 6–8**: the shadow comparison runs at zero differences for a month. Practise the cutover at least twice.
- **Month 9 cutover**: freeze postings briefly overnight, export final balances, write opening balance transactions, reconcile the totals against the vendor system and the safeguarding account, then switch callers over, with a rollback plan to the vendor until a defined point of no return.

## Common Mistakes

- A single mutable balance column with no entries behind it, or amounts stored as floating point.
- Treating a card payment as one posting, with no holds, settlement or expiry.
- Read-then-write balance checks ("SELECT balance, then UPDATE") with no lock or conditional update, which lets two payments spend the same money.
- Locking the fees and clearing accounts on every posting, so the whole ledger runs at the speed of one row.
- Storing the idempotency key in a separate system from the posting, so a crash between the two writes breaks the guarantee.
- Cross-shard transfers with two-phase commit, or no plan for them at all.
- Running finance reports against the ledger's primary database.
- No safeguarding reconciliation, which for an e-money institution is a regulatory requirement, not a nice-to-have.
- A migration without opening-balance entries and a reconciled cutover.
