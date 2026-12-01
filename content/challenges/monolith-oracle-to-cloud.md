---
id: monolith-oracle-to-cloud
title: Move a Java monolith on Oracle to the cloud
summary: Move a 15-year-old insurance monolith and its 9 TB Oracle database out of a closing data centre with at most a 2-hour outage.
area: migration
level: Principal
timedMinutes: 45
takeHomeHours: 6
relatedTopics: [zero-downtime-migrations, cutover-go-live-planning, architecture-patterns, cloud-fundamentals, aws]
relatedQuestions:
  - architecture-patterns#strangler-migration
  - technical-debt#large-scale-migrations
  - cloud-fundamentals#migration-strategies
  - cloud-fundamentals#datacentre-migration
  - cutover-go-live-planning#cloud-migration-cutover
  - cutover-go-live-planning#point-of-no-return
  - cutover-go-live-planning#late-rollback-decision
  - zero-downtime-migrations#cross-store-migration
paths: [senior-to-solution-architect, senior-to-staff]
lastReviewed: 2026-11-30
---

## Scenario

Thistledown Insurance sells home and motor insurance in the UK. It has about 900,000 policies, sold through 300 brokers and its own website. Everything runs on **Atlas**, a policy administration system the company built in 2011.

Thistledown's data-centre hosting contract ends on **31 March 2028**, 16 months from now. Extending it costs £150k a month with a 6-month minimum. The board has decided Atlas moves to Amazon Web Services (AWS), where the website and the data team already run in a landing zone (the company's pre-built, governed AWS accounts and network) in `eu-west-2` (London). You're the principal architect asked to plan the move.

Atlas today:

- **Application**: about 1.4 million lines of Java 8 on WebLogic 12c, running on 6 Linux virtual machines (VMs) behind a hardware load balancer with sticky sessions (each user's requests always go to the same server, which holds their session). Server names and IP addresses are hard-coded in configuration files and in some code.
- **Database**: Oracle 19c Enterprise Edition on a two-node RAC cluster (Real Application Clusters: two servers sharing one database, so either can fail), running Oracle Linux 7 on x86, 9 TB. About 1,900 PL/SQL packages (code stored and run inside the Oracle database) hold the rating rules and much of the billing logic. Oracle Advanced Queuing passes messages between modules, and 120 `DBMS_SCHEDULER` jobs run inside the database.
- **Reinsurance database**: a separate 300 GB Oracle database. Atlas reads it every night through database links (Oracle's way for one database to query another directly).
- **Documents**: 14 TB of policy documents and claim photos on a network file share, used by Linux over NFS. A document composition product on 2 Windows servers reads the same share over SMB (the Windows file-sharing protocol).
- **Batch**: 38 nightly jobs run by Control-M (a job scheduler) between 23:00 and 05:00, including direct-debit files sent by SFTP (secure file transfer) to a Bacs bureau (the company that submits direct debits to the UK's Bacs payment system) and monthly files to reinsurers.
- **Integrations**: brokers call a SOAP API (an older XML-based web-service style) to quote and buy policies at any hour. The Bacs bureau and two reinsurers only accept SFTP connections from Thistledown's current public IP address.
- **Users**: 800 staff sign in with Windows single sign-on (Active Directory and Kerberos).
- **Connectivity**: a 10 Gbps Direct Connect link (a private network line into AWS) between the data centre and AWS already exists, with a VPN (an encrypted tunnel over the internet) as backup.

## Requirements

**Functional**

- Every Atlas function works after the move: quoting, buying, changes to policies, renewals, claims, billing, documents and batch.
- Brokers, the Bacs bureau and the reinsurers change nothing except, where unavoidable, an allowlisted IP address with at least 6 weeks' notice.
- All documents and their history move with Atlas.

**Non-functional**

- Outage: no more than **2 hours** of downtime for the whole move, inside the Sunday 00:00–06:00 maintenance window. Broker contracts allow one planned outage of up to 2 hours per quarter, announced 30 days ahead.
- Data loss: none. Every committed policy, payment and claim must arrive in AWS.
- Performance: no worse than today. The broker quote API's p95 (the time 95% of requests beat) is 800 ms, and the 23:00–05:00 batch window must still be met.
- Availability after the move: 99.9% from 07:00 to 23:00, and the loss of an availability zone (AZ: one of the separate data centres that make up an AWS region) must not lose data.
- Disaster recovery after the move: recovery time 4 hours and data-loss window 15 minutes for the loss of the AWS region. Today it's 24 hours, from a second data centre that also closes.
- Data residency: the UK or the EEA (European Economic Area).
- Run cost: today Atlas costs £2.1M a year (£900k hosting, £260k hardware maintenance and refresh, £640k Oracle Database support, £120k WebLogic support, £180k other software). The board expects at least a 20% saving by the second year.

## Constraints

- The Atlas team is 14 developers who know Java and PL/SQL well but have little cloud experience, plus 2 Oracle DBAs (database administrators). A platform team of 4 runs the AWS landing zone.
- The one-off migration budget is £1.6M, which can pay for a partner.
- Oracle licences: Thistledown owns 24 Enterprise Edition processor licences, with the RAC, Partitioning and Diagnostics and Tuning options. Under Oracle's cloud licensing policy, each licence covers 2 vCPUs (virtual CPUs) in AWS, so 48 vCPUs in total. There's no budget for more. AWR reports (Oracle's Automatic Workload Repository performance reports) show the database uses at most about 20 vCPUs at its month-end peak.
- Change freeze from 1 December to 15 January for the renewal peak.
- Atlas supports two important business services under the regulator's operational resilience rules (UK rules requiring firms to keep critical services running within set tolerances through disruption). The regulator must be told about the move 3 months before it happens.
- Thistledown wants to leave Oracle eventually, but the board won't let that put the data-centre deadline at risk.

## Deliverables

### 1. Target architecture

Sketch where each part of Atlas runs in AWS, and how it meets the availability and disaster-recovery targets.

### 2. Migration strategy

Choose an approach for each component from the 6Rs (rehost: move as is; replatform: move with small changes such as a managed service; refactor: rewrite; repurchase: replace with a bought product; retire: switch off; retain: leave where it is), and say what moves together and what comes later.

### 3. Data migration

Explain how the 9 TB database, the reinsurance database and the 14 TB of documents get to AWS with no data loss.

### 4. Cutover plan

Give an hour-by-hour plan for the cutover night and what has to be true before it starts.

### 5. Rollback

Explain how you go back if the cutover fails, both during the night and in the weeks after.

### 6. Risk register

List the top risks, with their likelihood, impact, mitigation and owner.

## Rubric

### Requirements and assumptions

Does the answer find the hidden requirements and check its assumptions?

- **1:** Repeats the 2-hour window without asking what has to happen inside it.
- **2:** Notices the Oracle and IP constraints but doesn't use them in the design.
- **3:** Finds the Oracle licence limit, RAC, the IP allowlists, the database links and the hard-coded names, and checks the platform (Linux x86) allows physical replication.
- **4:** As 3, plus treats the deadline, the freeze and the regulator's 3-month notice as a schedule with dates, and sizes the database from the AWR numbers rather than the current hardware.

### Migration strategy and target design

Is the approach realistic for this deadline and this team?

- **1:** Rewrite into microservices, or move to PostgreSQL, before the data centre closes.
- **2:** Rehost everything, with no plan for what comes next.
- **3:** Move first and modernise later, with a 6R choice per component and move groups (the application, both databases and the documents move together).
- **4:** As 3, plus a target design that replaces RAC with something the licences cover, meets the AZ and regional recovery targets, and a modernisation path (the strangler pattern, which replaces the old system piece by piece behind a facade, then leaving Oracle) that pays for itself.

### Data migration and cutover

Will the data arrive complete, and does the night fit in 2 hours?

- **1:** Export and import on the night, or no data plan.
- **2:** Replication is mentioned, but the cutover steps don't add up to less than 2 hours.
- **3:** Data Guard (Oracle's replication to a standby copy of the database) or change data capture set up weeks ahead, documents synced in advance, and a timed runbook with smoke tests and a go/no-go.
- **4:** As 3, plus rehearsals on full-size copies with measured timings, a contingency inside the window, batch and scheduler jobs handled, and third-party IP changes done weeks before.

### Rollback and failure modes

Can the company go back safely, and does it know when it can't?

- **1:** "Restore the backup" or no rollback.
- **2:** Rollback during the night only.
- **3:** A defined point of no return and a tested way back before it.
- **4:** As 3, plus a way back after the point of no return without losing new data (reverse replication to the data centre), and clear rules for who decides and by when.

### Trade-offs

Does the answer name the alternatives and what it gives up?

- **1:** No alternatives.
- **2:** Lists alternatives without choosing.
- **3:** Compares Oracle on EC2, Amazon RDS for Oracle and moving to PostgreSQL, and explains the choice for each phase.
- **4:** As 3, plus what the business accepts (for example, losing RAC's instance-level failover, or keeping Oracle costs for another year), and what would change the decision.

### Delivery and cost

Is the plan deliverable by this team, in budget, before the deadline?

- **1:** No plan or cost.
- **2:** A timeline with no buffer, or a cost without a breakdown.
- **3:** A phased plan with buffer before March 2028, and a run-cost estimate that meets the 20% saving.
- **4:** As 3, plus the levers (dropping the RAC option's support, CPU-optimised instances to fit the licences, savings plans), how the partner and the team share the work, and what Thistledown learns from earlier, lower-risk moves.

## Hints

1. What does the 2-hour window have to contain? Work backwards from it: what must already be in AWS before the night begins?
2. Atlas and its database talk to each other thousands of times per page. What happens to performance if they're in different places, even for a week?
3. RAC isn't supported on ordinary EC2 instances, and the licences cover 48 vCPUs. How do you get high availability within those limits?
4. Data Guard can ship changes in both directions. How could that help you after the point of no return?
5. Doing two big changes at once (moving and leaving Oracle) doubles the risk. Which one has a deadline?

## Reference Solution

The plan is **move first, modernise second**. Atlas, both Oracle databases and the documents move to AWS together in one cutover night, with as little change as possible: Oracle stays Oracle, WebLogic stays WebLogic. **Oracle Data Guard** keeps a physical copy of each database in AWS current for weeks before the night, so the cutover is a switchover rather than a copy. Leaving Oracle and breaking up the monolith come afterwards, once the data-centre deadline no longer applies.

```mermaid
flowchart LR
  brokers[Brokers and website] --> waf[ALB with WAF<br/>eu-west-2]
  staff[800 staff<br/>Windows SSO] --> waf
  waf --> app1[WebLogic x3<br/>AZ a]
  waf --> app2[WebLogic x3<br/>AZ b]
  app1 --> dbp[(Oracle 19c primary<br/>Atlas + reinsurance<br/>24 vCPU, AZ a)]
  app2 --> dbp
  dbp -- Data Guard<br/>sync redo --> dbs[(Oracle standby<br/>24 vCPU, AZ b)]
  app1 --> fsx[FSx for NetApp ONTAP<br/>Multi-AZ, NFS + SMB]
  docs[Document servers<br/>Windows] --> fsx
  ctm[Control-M agents] --> app1
  app1 --> nat[NAT gateways<br/>new Elastic IPs] --> sftp[Bacs bureau and<br/>reinsurers SFTP]
  dbp -. RMAN backups and<br/>redo every 5 min .-> s3[S3 in eu-west-1<br/>regional DR]
  dc[(Data-centre databases<br/>standby for 4 weeks<br/>after cutover)] -. reverse Data Guard .- dbp
```

### Target architecture

| Part | Where it runs | Why |
|---|---|---|
| Atlas application | WebLogic 12c on 6 EC2 instances across two availability zones, built from images (Packer) and Terraform. An Application Load Balancer (ALB) with sticky sessions and AWS WAF (web application firewall) replaces the hardware load balancer. | The same middleware and JDK (Java runtime), so the code doesn't change for the move. |
| Atlas database | Oracle 19c Enterprise Edition on EC2 virtual machines (for example r7i.8xlarge), with **Optimize CPUs** (an EC2 setting that switches off cores, so licences only count the ones used) set to 24 vCPUs. A Data Guard **physical standby** of the same size runs in a second AZ, with Fast-Start Failover. | 24 + 24 vCPUs is exactly the 48 the licences cover, and 24 vCPUs is above the 20 the AWR peak needs. |
| Reinsurance database | A second database on the **same two hosts**, also protected by Data Guard. | Covered by the same licences, and the nightly database links become local. |
| Documents | Amazon FSx for NetApp ONTAP, Multi-AZ, serving NFS to WebLogic and SMB to the Windows document servers. Old files tier to cheaper capacity storage. | One share that both protocols can use, as today. |
| Batch | Control-M agents on EC2. Outbound SFTP leaves through NAT gateways with Elastic IPs given to the Bacs bureau and reinsurers months in advance. | Keeps the schedule and the third parties unchanged apart from one IP address. |
| Identity | Domain controllers in AWS, extended from the on-premises Active Directory. | Kerberos single sign-on keeps working after the data centre closes. |
| Names | A Route 53 private hosted zone for every server name Atlas uses. | The hard-coded names are changed to DNS names **in the data centre, months before the move**, so the cutover changes DNS records, not code. |

**Availability**: RAC protected against a server failing; it isn't supported on ordinary EC2 and the licences couldn't pay for it alongside a standby. Data Guard with synchronous redo shipping to the second AZ and Fast-Start Failover (Data Guard's automatic switch to the standby) gives no data loss and an automatic failover in a couple of minutes if an AZ or the primary fails. The application tier survives an AZ loss with 3 servers, sized to carry the peak alone.

**Regional disaster recovery** (recovery time 4 hours, data-loss window 15 minutes): RMAN (Oracle Recovery Manager) backups and archived redo logs (the database's record of every change) go to S3 and are replicated to `eu-west-1` (Ireland, inside the EEA). `ARCHIVE_LAG_TARGET` forces a log switch every 5 minutes, so the worst-case loss is well under 15 minutes. Images, Terraform and FSx backups are copied to Ireland too. In a regional loss the database is restored onto instances built from the same code. Restoring 9 TB from S3 is the longest step, so it's measured in a test twice a year. The licences used by the lost London hosts cover the restored instances; confirm this with a licensing specialist before relying on it.

### Migration strategy

**Move groups**: Atlas, its database, the reinsurance database and the document share talk to each other constantly. If the application were in AWS and the database still in the data centre, every one of the thousands of calls per page would add a few milliseconds over Direct Connect, and the quote API and batch window would fail. So they move **together in one night**. Everything that doesn't need to be in that night moves before it.

| Component | 6R in this move | Later |
|---|---|---|
| Atlas Java application | **Rehost** on EC2, same WebLogic and JDK | **Replatform** to containers on Java 21, then **refactor** by strangling out services |
| Atlas Oracle database | **Rehost** on EC2 with Data Guard | **Refactor** domain by domain to Aurora PostgreSQL |
| Reinsurance database | **Rehost** alongside Atlas | Moves with the reinsurance domain |
| Document share | **Replatform** to FSx for NetApp ONTAP | Move old documents to S3 behind an API |
| Document composition servers | **Rehost** on EC2 Windows, moved a month before cutover (they reach the old share over Direct Connect until then, which they tolerate) | **Repurchase** a SaaS composition product |
| Control-M batch | **Replatform** agents to EC2 | Consider Control-M SaaS |
| Broker SOAP API | **Rehost** behind the ALB | Put an API facade in front and refactor (the strangler's entry point) |
| 140 legacy MI (management information) reports | **Retire**: the data team's warehouse already covers 120 of them, and the other 20 are rebuilt there | |
| Fax gateway | **Retire** | |
| Active Directory | **Retain** and extend into AWS | |

**Why not Amazon RDS for Oracle now?** It removes patching and backups, and it's the better long-term home if Oracle stays. But RDS can't be a Data Guard standby of an on-premises database, so the move would become a logical migration (Data Pump, Oracle's export tool, plus change data capture with the AWS Database Migration Service or Oracle GoldenGate). That means converting 1,900 PL/SQL packages, Advanced Queuing, scheduler jobs, LOBs (large binary and text values) and sequences, with more ways to lose data and a longer, riskier cutover. Oracle on EC2 keeps the move physical and byte-identical. RDS can be reconsidered after the move, without deadline pressure. **Oracle Database@AWS** (Exadata inside AWS) would keep RAC and offers Oracle's own migration tooling. It's worth pricing if it's available in London when the work starts.

**Why not PostgreSQL now?** Rewriting the rating and billing logic held in PL/SQL is a multi-year refactor. Doing it at the same time as leaving the data centre doubles the risk on the one thing with a fixed date.

**Modernisation afterwards (2028 onwards)**: an API facade in front of the broker API becomes the strangler's entry point. Quoting and rating are extracted first, because they change most often and carry the most PL/SQL. Each extracted domain takes its data to Aurora PostgreSQL using change data capture. Leaving Oracle completely saves about £530k a year in support, which is the business case for phase 2.

### Data migration

**Databases (Data Guard physical standby)**

1. Build the EC2 hosts in AWS with the same Oracle version and patch level.
2. Seed each standby from an RMAN backup sent over Direct Connect. 9 TB at about 6 Gbps of usable throughput takes roughly 3.5 hours, so this is done months ahead and can be repeated.
3. Start redo apply. From then on the AWS copies stay seconds behind the data-centre primaries. Asynchronous shipping is enough until the night, and the lag is monitored.
4. Because it's a physical copy, PL/SQL, queues, scheduler jobs, users and grants arrive exactly as they are. Both sides are Linux x86, so the copy is supported. (A platform that stores numbers in a different byte order, such as AIX or Solaris on SPARC, would need transportable tablespaces or GoldenGate instead.)
5. Use **snapshot standby** for rehearsals and performance tests: the standby is opened read-write on a full-size copy, tested, then converted back and caught up. Nothing is copied twice.

**Documents (14 TB)**: AWS DataSync copies the share to FSx in the background over several days, then runs incremental syncs every night. By the cutover, the final delta is only the files changed since the last sync, which rehearsals measure at about 20 minutes with the share made read-only.

**Proving no data was lost**: Data Guard's switchover won't complete unless all redo has been applied. On top of that, a reconciliation script compares row counts and checksums for the 50 most important tables, and totals for policies, premiums and open claims, before and after. DataSync's verification checks file counts and checksums.

### Cutover plan

**Date**: the night of Saturday 9 to Sunday 10 October 2027. That leaves fallback dates of 7 November 2027 and, after the freeze, late January 2028, all before the contract ends.

**Ready before the night** (checked at a go/no-go meeting the Wednesday before):

- Three full rehearsals on snapshot standbys, with each step timed. The last one must finish inside 75 minutes.
- A performance test on a snapshot standby at peak load: quote p95 at or below 800 ms, and a full month-end batch inside the window.
- New Elastic IPs on the Bacs bureau's and reinsurers' allowlists (asked for in April, alongside the current IP), proved with test files.
- The regulator told by early July 2027, and brokers told by 9 September (30 days).
- Public DNS TTLs (how long resolvers cache an address) lowered to 60 seconds a week before.
- A regional DR restore test in Ireland passed.
- Hypercare rota, war room and decision makers named.

**The night**

| Time | Step | Owner |
|---|---|---|
| Sat 19:00–23:30 | Saturday's batch runs early. Only critical jobs (direct debits, renewals) run; the rest are moved to Sunday in AWS. | Batch lead |
| 23:30 | Go decision to start. Everyone on the bridge. | Migration director |
| 00:00 | Maintenance page for staff. The broker API returns 503 with `Retry-After`. Stop WebLogic, Control-M and the database scheduler jobs in the data centre. Make the document share read-only. | App lead |
| 00:10 | Check no sessions are left. **Data Guard switchover** for both databases: the AWS copies become primaries and the data-centre ones become standbys. About 15 minutes. | DBA lead |
| 00:10 | In parallel: the final DataSync delta (about 20 minutes) and its verification. | Platform lead |
| 00:30 | Change the Route 53 private records for the database and server names. Start WebLogic in AWS. Point the public broker API name at the ALB. Enable the scheduler and Control-M in AWS. | Platform lead |
| 00:45 | Run the reconciliation script, then 40 scripted smoke tests on test policies: quote, buy, change a policy, notify a claim, generate a document, create a direct-debit file to the bureau's test endpoint, query reinsurance data. Compare response times with the baseline. | Test lead |
| 01:20 | **Go/no-go and point of no return.** If everything passes, open to staff and brokers. If not, start the rollback now. | Migration director |
| 01:30 | Open. Hypercare starts. Remaining Saturday jobs run from AWS. | All |

The plan uses 90 minutes and keeps 30 in reserve. The 01:20 rule is what makes the 2-hour promise safe: a rollback takes about 25 minutes, so it must start by then to finish inside the window.

**Hypercare**: two weeks with the war room open during the day and the partner's DBAs on call. Watch the first full nightly batch, the first direct-debit file and the first month-end especially closely.

### Rollback

**Before the point of no return (until 01:20)**: switch Data Guard back so the data-centre databases are primaries again, revert the DNS records, make the share writable and start WebLogic in the data centre. Nothing in the data centre has changed, and the only writes in AWS were test transactions on test policies. This is rehearsed, and takes about 25 minutes.

**After the point of no return**: the data-centre databases stay as **Data Guard standbys of AWS** for 4 weeks, receiving redo over Direct Connect. A reverse DataSync task is prepared for the documents. If something serious appears later, such as the month-end batch missing its window or a fault that can't be fixed in AWS, the company can do a planned switchover back **without losing the data written since the cutover**. Two weeks after the cutover, a contingency outage window is agreed with brokers in advance, so a rollback doesn't break their contracts.

**Who decides**: the migration director decides at 01:20 against criteria agreed beforehand. After that, rolling back is the CIO's decision, triggered by a data-integrity problem or a severity 1 incident with no fix in sight after 24 hours. The data-centre hardware stays in place until 8 weeks after the cutover, then is decommissioned before March.

### Risk register

| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Performance worse in AWS (fewer vCPUs than RAC, network storage) | Medium | High | Size from AWR, performance test on a full-size snapshot standby, tune before the night, and keep reverse Data Guard after it | DBA lead |
| An undocumented dependency (hard-coded IP, forgotten job, file drop) breaks after the move | High | Medium | VPC flow logs (AWS records of every network connection) and data-centre firewall logs for 3 months, all names moved to DNS early, a dependency register signed off by each team | Architect |
| Third parties don't allowlist the new IP in time | Medium | High | Ask in April with the old IP kept alongside, test files monthly, escalate through account managers | Integration lead |
| Cutover steps overrun the window | Medium | High | Three timed rehearsals, the 01:20 rollback rule, 30 minutes in reserve | Migration director |
| Oracle licensing dispute or audit | Low | High | Optimize CPUs to stay within 48 vCPUs, a licensing specialist's review, records of vCPU settings | Procurement |
| The team lacks AWS skills to run Atlas afterwards | High | Medium | Partner pairs with the team, non-production environments move first, runbooks, training before the cutover | Head of platform |
| The deadline slips into the freeze | Medium | High | October target with November and January fallbacks, and the 6-month extension priced as the last resort | Programme manager |
| Data loss or corruption during the switch | Low | Very high | Physical replication, switchover only with zero lag, reconciliation script, data-centre standby kept 4 weeks | DBA lead |

### Delivery and cost

**Plan** (working backwards from March 2028):

| When | Work |
|---|---|
| Dec 2026–Mar 2027 | Discovery with flow logs and dependency mapping, partner on board, landing-zone extension, domain controllers in AWS. Hard-coded names changed to DNS names in the data centre (after the freeze). |
| Apr–Jun 2027 | Terraform and images for all environments. **Non-production environments move first**, which teaches the team the tooling on low-risk systems. IP allowlist requests sent. Data Guard standbys and DataSync started. |
| Jul–Sep 2027 | Regulator told. Document servers move. Three rehearsals and the performance test. DR test in Ireland. |
| 10 Oct 2027 | Cutover. Fallbacks on 7 Nov 2027 and late January 2028. |
| Nov 2027–Mar 2028 | Hypercare, rollback window ends, data centre decommissioned. |

**One-off cost** (£1.6M budget): migration partner with AWS and Oracle specialists £700k, AWS environments running before cutover £250k, contractors to backfill the Atlas team £300k, test tooling and performance testing £100k, contingency £250k.

**Run cost in the second year**

| Item | Per year |
|---|---|
| AWS: database hosts, storage, application servers, FSx, backups, network, non-production (scheduled off at night) | about £360k |
| Oracle Database support, without the RAC option | about £530k |
| WebLogic support and other software | £300k |
| Partner support for the AWS estate | £80k |
| **Total** | **about £1.27M, a 40% saving on £2.1M** |

The levers: **dropping the RAC option's support** (about £110k; check Oracle's rules on partial terminations, and if it isn't worth it the saving is still about 34%), **Optimize CPUs** so the hosts fit the licences, **3-year savings plans** for steady compute, and turning non-production off at night. The biggest saving, about £530k a year more, comes from leaving Oracle in phase 2.

### Trade-offs taken

- **Move first, modernise second**: the business keeps Oracle and WebLogic costs for another few years in exchange for a move that can meet a fixed date.
- **Oracle on EC2 over RDS for Oracle**: more operational work (patching, backups, Data Guard) in exchange for a physical, byte-identical move. RDS is reconsidered later.
- **Data Guard instead of RAC**: the business loses RAC's instance-level failover with no interruption at all, and accepts a failover of a couple of minutes that loses no data.
- **One night for the core move group**: a bigger night than moving in pieces, but splitting Atlas from its database would break performance.
- **What would change the decision**: if the data-centre contract could be extended cheaply for a year, refactoring the rating domain off Oracle before the move would become worth considering. If Oracle Database@AWS were available in London at a good price, it would replace EC2 and keep RAC.

## Common Mistakes

- Planning to rewrite into microservices or move to PostgreSQL before a fixed data-centre deadline.
- Copying the database on the night with export and import. Moving 9 TB that way takes far longer than 2 hours.
- Moving the application and database separately, so every call crosses the wide-area link between the data centre and AWS for weeks.
- Assuming RAC, or extra vCPUs, are available in AWS without checking the licences.
- Forgetting the third parties that allowlist IP addresses, or asking them a week before.
- A rollback plan that only works during the night, and no way back after the point of no return.
- No rehearsals, so the first time anyone times the steps is the real night.
- Ignoring the batch window, database scheduler jobs and queues that move with the database.
- No plan for the change freeze or the regulator's notice period.
