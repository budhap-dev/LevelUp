---
id: payments-multi-region-dr
title: Multi-region disaster recovery for a payments API
summary: Give a 2,000 TPS payments API on AWS a second region with a 15-minute recovery time and at most 1 minute of data loss.
area: cloud-platform
level: Principal
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [aws, resilience-patterns, adrs-nfrs, databases-sql-nosql]
relatedQuestions:
  - aws#aws-multi-region-dr
  - adrs-nfrs#rto-rpo-design
  - resilience-patterns#static-stability
  - databases-sql-nosql#multi-region-database
  - messaging-event-streaming#multi-region-streaming
paths: [senior-to-solution-architect, senior-to-staff]
lastReviewed: 2026-11-29
---

## Scenario

Pennant Pay processes card payments for about 1,800 online merchants in the UK and Ireland. Merchants call its payments API to authorise (reserve the money on the card), capture (take it) and refund payments. Pennant Pay calls a card acquirer, the bank that processes card payments for merchants, which talks to the card schemes such as Visa and Mastercard.

Everything runs in Amazon Web Services (AWS) region `eu-west-2` (London) across three availability zones (separate data centres within the region). Last spring a regional problem with a managed service took the API down for 3 hours 40 minutes. Merchants lost sales, two large merchants moved part of their traffic to a competitor, and the regulator asked for a report.

The board has now set targets for the payments service: it must be serving traffic again within **15 minutes** of a regional failure, and no more than **1 minute** of committed payments may be lost. You're the principal architect asked to design the second region and the way the company will run it.

The current stack:

- **API and services**: about 25 services on ECS Fargate (AWS's service for running containers without managing servers) behind an Application Load Balancer (ALB). Merchants call `api.pennantpay.example`.
- **Payments and ledger data**: Aurora PostgreSQL, about 6 TB, one writer and two readers.
- **Idempotency keys and rate limits**: DynamoDB.
- **Events**: Amazon MSK (managed Kafka, an event-streaming platform), consumed by settlement, merchant webhooks, fraud scoring and reporting.
- **Sessions and tokens**: ElastiCache for Redis.
- **Settlement files**: generated nightly and stored in S3, then sent to the acquirer.
- **Acquirer connection**: outbound HTTPS from NAT gateways (which give private services a public address for outgoing traffic) whose Elastic IPs (fixed public IP addresses) are on the acquirer's allowlist.

## Requirements

**Functional**

- Merchants keep using the same hostname after a failover, with no configuration change on their side.
- No payment may be charged twice, and none may be charged without a record of it, even if it was in flight when the region failed.
- After a failover, settlement, webhooks and reporting must catch up without manual data fixes.
- The company must be able to return to London (fail back) without a second outage.

**Non-functional**

- Load: normal peak 2,000 authorisations per second, average 600. Black Friday peaks are planned for separately.
- Latency: p99 of 300 ms for an authorisation, not counting the acquirer's own time.
- Recovery time (RTO): 15 minutes from the start of a regional failure to serving payments again at full load.
- Data-loss window (RPO): 1 minute for committed payments and ledger entries.
- Data residency: data may be stored in the UK or the EU.
- Testing: a real failover must be exercised in production at least twice a year, which the regulator will ask to see.
- Cost: today's infrastructure costs about £110k a month. Disaster recovery (DR) may add at most 40% (about £44k a month).

## Constraints

- There are 4 SREs (site reliability engineers) and about 30 product engineers. The work must be done in 9 months.
- The finance team won't accept a ledger that accepts writes in two regions at once.
- The acquirer allowlists source IP addresses, and a change takes 10 working days.
- 15 merchants have firewall rules that allow only Pennant Pay's current ingress IP addresses.
- Deployments currently go through a single CI/CD pipeline (the automated build, test and deploy process) that runs in `eu-west-2`.
- Engineering prefers managed AWS services over running its own replication tooling.

## Deliverables

### 1. Strategy and targets

Choose a DR pattern, define what the RTO and RPO mean in measurable terms, and say what is in and out of scope.

### 2. Data replication

For each data store, say how it's replicated or recovered in the second region, and how that meets the RPO.

### 3. Traffic and failover mechanics

Explain how merchant traffic and outbound acquirer traffic move to the second region, and who or what decides to fail over.

### 4. Runbook, failback and testing

Outline the failover runbook, how in-flight payments are made safe, how you fail back, and how you test all of it.

### 5. Cost

Estimate the extra monthly cost and show how it fits the 40% budget.

## Rubric

### Requirements and assumptions

Does the answer turn the targets into something measurable and spot the hidden requirements?

- **1:** Repeats "RTO 15 minutes, RPO 1 minute" without defining when the clock starts or what counts as data.
- **2:** Defines the targets but misses the allowlisted IPs or the in-flight payment problem.
- **3:** Defines the RTO as a time budget (detection, decision, execution) and finds the IP allowlist constraints.
- **4:** As 3, plus classifies data by RPO (some can be rebuilt), and treats "no double charge" as a separate requirement from RPO.

### Core design

Are the pattern and replication choices right for each data store?

- **1:** Backup and restore, or active-active writes to the ledger.
- **2:** Warm standby, but one replication approach for every store.
- **3:** Warm standby with Aurora Global Database, DynamoDB global tables and MSK replication, each matched to the RPO.
- **4:** As 3, plus a statically stable second region (it doesn't depend on London, or on any change being made, to start serving), a way to enforce the RPO rather than just hope for it, and a clear view of which data is derived and can be rebuilt.

### Correctness under failure

Does the design keep payments correct when the region fails mid-flight?

- **1:** Not considered.
- **2:** Mentions idempotency in general terms.
- **3:** Uses idempotency keys and a payment state machine so merchant retries are safe after failover.
- **4:** As 3, plus a reconciliation of the gap window against the acquirer, reversal of orphan authorisations, and consumers that deduplicate events replayed after the switch.

### Trade-offs

Does the answer name real alternatives and their costs?

- **1:** No alternatives.
- **2:** Lists alternatives without choosing.
- **3:** Compares warm standby (a smaller copy of the system always running in the second region) with pilot light (only data replicated, compute started on failover) and active-active (both regions serving traffic), and DNS failover with anycast (one IP address announced from many locations), with reasons.
- **4:** As 3, and says what it would change for a tighter target (for example an RTO of 1 minute) and what risk the business is accepting.

### Operability and testing

Can the company actually run the failover?

- **1:** "Fail over when needed" with no runbook or tests.
- **2:** A runbook but no failback or test plan.
- **3:** A runbook with named decision rights, a failback plan, and regular tests.
- **4:** As 3, plus a pre-authorised decision rule, failover controls that don't depend on the failed region, measured RTO and RPO in every test, and production switchovers at least twice a year.

### Cost and delivery

Is the cost estimated and is the plan deliverable by this team?

- **1:** No cost estimate.
- **2:** A total with no breakdown.
- **3:** A breakdown by component that fits the budget.
- **4:** As 3, plus the cost drivers that can be tuned (standby capacity, cross-region transfer), and a sequence of work that respects the 10-day acquirer lead time.

## Hints

1. Break the 15 minutes into detection, decision and execution. How long does each step have?
2. Not every store needs a 1-minute RPO. Which data can be rebuilt from other data?
3. A payment authorised at the acquirer a second before the failure may not exist in your replicated database. What happens when the merchant retries?
4. 15 merchants and the acquirer allowlist IP addresses. Which AWS service gives you static IPs that work in both regions?
5. If your failover tooling runs in London, it fails with London. Where do the controls live?

## Reference Solution

The design is a **warm standby** in `eu-west-1` (Ireland), with managed replication per data store, **Global Accelerator** for traffic, **Route 53 Application Recovery Controller** (ARC) for a deliberate switch, and a **reconciliation step** that makes in-flight payments safe.

```mermaid
flowchart LR
  m[Merchants] --> ga[Global Accelerator<br/>2 static anycast IPs]
  ga -->|100%| alb1[ALB eu-west-2]
  ga -.->|0% until failover| alb2[ALB eu-west-1]
  alb1 --> ecs1[ECS services<br/>full capacity]
  alb2 --> ecs2[ECS services<br/>40% capacity]
  ecs1 --> au1[(Aurora writer)]
  au1 -- Global Database<br/>storage replication --> au2[(Aurora secondary)]
  ecs2 --> au2
  ecs1 --> dd1[(DynamoDB)] <-- global table --> dd2[(DynamoDB)]
  ecs1 --> k1[MSK] -- MSK Replicator --> k2[MSK]
  ecs1 --> nat1[NAT EIPs] --> acq[Acquirer]
  ecs2 --> nat2[NAT EIPs, pre-allowlisted] --> acq
  arc[ARC routing controls<br/>5-region cluster] -.-> ga
```

### Strategy and targets

**Pattern: warm standby.** The full stack runs in Ireland, scaled down, with data replicated continuously. Failover means promoting the database, scaling up and switching traffic, not building anything.

- **Pilot light** (data replicated, compute off) can't reliably start 25 services and scale to 2,000 TPS (transactions per second) inside 15 minutes, especially if many customers are doing the same thing during a regional event.
- **Active-active** is ruled out for the ledger by finance, and would need conflict handling for payment state. It also costs close to double.

**Targets defined:**

| Target | Definition |
|---|---|
| RTO 15 min | From the first failed health check to 2,000 TPS served from Ireland at the normal error rate. Budget: detection 3 min, decision 5 min, execution 5 min, 2 min margin. |
| RPO 1 min | No committed payment or ledger entry older than 60 seconds before the failure is lost. Measured as the replication lag at the moment of promotion. |
| No double charge | A separate guarantee, met by idempotency and reconciliation, not by replication. |

**In scope**: the payments API, payments and ledger data, idempotency, events and acquirer connectivity. **Out of scope for the 15-minute target**: the merchant dashboard and reporting (RTO 4 hours) and nightly settlement (it can run late on the day of a failover). Stating this explicitly is what makes the cost fit.

### Data replication

| Store | Approach | RPO |
|---|---|---|
| Aurora PostgreSQL (payments, ledger) | **Aurora Global Database** to Ireland, with two reader instances there, the same size as London's. | Lag is usually under 1 second. The `rds.global_db_rpo` setting makes the writer hold commits if no secondary is within the target, so the RPO is enforced rather than hoped for. Set it to 30 seconds, accepting that a replication problem slows writes rather than silently breaking the target. |
| DynamoDB (idempotency keys, rate limits) | **Global tables** with both regions as replicas. | About 1 second. Last writer wins, which is fine because only one region writes in normal running. |
| MSK (events) | **MSK Replicator** to an Ireland cluster, with consumer group offsets synchronised. | Seconds, but offsets don't translate exactly. Consumers deduplicate by event id. |
| ElastiCache (sessions, tokens) | **Not replicated.** Treated as a cache. | Merchants re-authenticate with their API keys, and tokens are re-issued. |
| S3 (settlement files) | Cross-region replication, but the files are **derived**: they can be regenerated from the ledger. | Not on the 1-minute path. |
| Secrets and keys | Multi-region KMS (Key Management Service) keys, Secrets Manager replication, and container images in ECR (the container registry) replicated to Ireland. | Changes rarely. Ready before failover. |

**Static stability**: Ireland must start without anything from London. That means its own copy of the configuration, its own images, its own deployment pipeline (a second runner in Ireland), and IAM roles (AWS permissions) that already exist there.

### Traffic and failover mechanics

**Inbound**: put **AWS Global Accelerator** in front of the ALBs in both regions. It gives two static anycast IP addresses that stay the same during a failover. The 15 merchants who allowlist IPs move to the Global Accelerator addresses once, months before any failover, and DNS for `api.pennantpay.example` points at the accelerator. Failover is a change of traffic dial or endpoint weight, so merchants' DNS caches don't matter.

**Outbound**: allocate Elastic IPs for the Ireland NAT gateways **now** and get them on the acquirer's allowlist. With a 10-working-day lead time, this is the first piece of work in the plan, and it's tested with a real test transaction from Ireland every week.

**Decision**: regional failures are often partial and messy. Automatic failover on a health check risks flapping, and failing over a ledger has consequences. So:

- Automated **detection**: synthetic payments every 10 seconds from outside AWS, plus error-rate and latency alarms. When they breach for 3 minutes, the incident commander is paged.
- A **pre-authorised decision rule**: if the payments success rate is below 90% for 5 minutes and the cause is regional, the on-call incident commander fails over without waiting for anyone else. Nobody needs to find a director at 3am.
- **Execution through ARC routing controls**: ARC's control plane runs on a cluster spread across five regions, so it works even when London's control plane is impaired. Flipping the control runs the automation.

### Runbook, failback and testing

**Failover runbook** (automated as one AWS Systems Manager or Step Functions workflow in Ireland, with each step also documented to run by hand):

1. Freeze writes in London if it's still reachable: flip the ARC control that stops the London services accepting new payments. This prevents a split brain.
2. Promote the Aurora secondary in Ireland. In a real failure, this is an unplanned failover that detaches it from London. Record the replication lag at that moment as the actual RPO.
3. Scale the Ireland ECS services from 40% to full capacity. Autoscaling targets are already set, so this takes about 3–5 minutes.
4. Move Global Accelerator traffic to Ireland.
5. Run the synthetic payment checks and watch the error rate.
6. Start the **gap reconciliation**.

**Making in-flight payments safe**

- Every authorisation follows a state machine: `created → sent_to_acquirer → authorised | declined`. The `created` row is committed **before** the acquirer is called, and the merchant's idempotency key and Pennant Pay's unique acquirer reference are stored with it.
- Merchants retry with the same idempotency key. If Ireland has the payment, it returns the original result. If it doesn't, because the write was in the last second before failure, it creates a new payment with the **same acquirer reference**, and the acquirer rejects the duplicate.
- **Gap reconciliation**: for the window from 2 minutes before the failure to the promotion, pull the acquirer's transaction report and compare it with the promoted database. Authorisations the acquirer has that Pennant Pay doesn't are inserted as recovered payments, or reversed if the merchant has already retried under a new reference. The job runs automatically and puts anything it can't match into a queue for the payments operations team.
- **Events**: consumers in Ireland start from the synchronised offsets minus a safety margin and deduplicate by event id, so webhooks and ledger postings aren't processed twice.

**Failback**

1. When London is healthy, add it back as a **secondary** of the Ireland Aurora cluster and let it catch up. Reverse the direction of MSK Replicator.
2. In a quiet window, do a **planned switchover**, which waits for replication to catch up, so no data is lost. Then move traffic back.

Failback is never done in a hurry. The company can run from Ireland for weeks if needed.

**Testing**

| Test | Frequency | What it proves |
|---|---|---|
| Acquirer test transaction from Ireland | Weekly | Allowlisting and outbound path |
| Scale-up of Ireland services to full capacity | Monthly | Capacity and quotas |
| Full failover in a production-like staging environment | Quarterly | Runbook and automation |
| **Planned switchover in production** to Ireland and back | Twice a year | Real RTO, the decision rule, the people |
| Game day with a simulated unplanned failure (London blocked by network rules in staging) | Twice a year | Gap reconciliation and the deduplication paths |

Each test records the RTO and RPO it achieved, and the results go to the regulator's operational resilience report.

### Cost

Rough monthly estimates on top of today's £110k:

| Item | Extra per month |
|---|---|
| Aurora secondary cluster (two instances matching London's) plus replicated storage and I/O | £14k |
| ECS Fargate in Ireland at 40% of peak capacity | £15k |
| MSK cluster in Ireland plus MSK Replicator | £6k |
| DynamoDB global table replicated writes | £2k |
| Cross-region data transfer (database, events, images) | £3k |
| Global Accelerator, ALB, NAT gateways, ARC cluster | £3k |
| Observability and synthetic monitoring in the second region | £1k |
| **Total** | **about £44k (40%)** |

The main dials are the **standby capacity** (40% handles normal traffic immediately and scales up within the budget, while 100% removes the scale-up risk but adds about £20k) and **reader count** in Ireland. Reserved instances or savings plans for the steady standby capacity bring the total down by 20–30%.

**Delivery sequence** over 9 months: acquirer allowlisting and Global Accelerator first (months 1–2), then data replication (2–4), the stack in Ireland and the pipeline runner (3–6), runbook automation and staging tests (5–7), and the first production switchover in month 8.

### Trade-offs taken

- **Warm standby over active-active**: cheaper, and respects finance's single-writer rule, at the cost of a 15-minute rather than near-zero RTO.
- **Human decision over automatic failover**: avoids flapping and unnecessary ledger failovers, at the cost of a few minutes of decision time inside the budget.
- **Enforcing RPO with `rds.global_db_rpo`**: protects the data-loss target, at the cost of slower or blocked writes if replication falls behind.
- **Global Accelerator over DNS failover**: solves the IP allowlisting and DNS caching problems, for a small fixed cost.
- **What changes for an RTO of 1 minute**: active-active compute in both regions at full capacity, automated failover, and a ledger design that can accept writes in either region, which is a much bigger and more expensive change.

## Common Mistakes

- Backup and restore for a 15-minute RTO. Restoring 6 TB alone takes longer than that.
- Treating RPO as the only data concern and missing the double-charge problem for in-flight payments.
- Failover tooling, pipelines or configuration that only exist in the failed region.
- Forgetting the IP allowlists: merchants who pin ingress IPs, and the acquirer that pins egress IPs.
- Automatic DNS failover with long TTLs (how long resolvers may cache the old address), and no plan for merchants whose resolvers cache records.
- A failover plan with no failback plan, or a failback done in a hurry that causes a second outage.
- Never testing in production, so the first real failover is also the first test.
- No cost estimate, or a standby at 100% capacity with no discussion of the trade-off.
