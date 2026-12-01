---
id: gcp-analytics-platform
title: A self-serve analytics platform on Google Cloud
summary: Build an analytics platform on GCP for clickstream, orders and marketing data that 15 analysts can use themselves, with governance, cost controls and trustworthy numbers.
area: data
level: Staff
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [gcp, data-engineering-basics, data-modelling, data-privacy]
relatedQuestions:
  - data-engineering-basics#analytics-platform
  - data-engineering-basics#cdc-analytics
  - data-engineering-basics#transformation-layers
  - data-engineering-basics#data-quality
  - data-engineering-basics#data-contracts
  - data-modelling#dimensional-modelling
  - gcp#bigquery-cost-performance
  - gcp#gcp-streaming-analytics
  - data-privacy#right-to-erasure
paths: [senior-to-solution-architect]
lastReviewed: 2026-11-30
---

## Scenario

Larchmont Home sells furniture and homeware online in the UK and Ireland, through a website and mobile apps. It has about 1.4 million customers and £180M in annual sales. The website and apps already run on Google Cloud (GKE, Google's managed Kubernetes, and Cloud SQL for PostgreSQL, its managed database).

Analytics today is a mess:
- Analysts query a **read replica of the production database** (a continuously updated read-only copy), which slowed checkout twice during sales last year.
- Web and app behaviour lives in a third-party analytics tool whose numbers never match the order database.
- Marketing spend is downloaded from ad platforms into spreadsheets every Monday.
- Every team has its own definition of "conversion" and "active customer", and board reports take a week to reconcile.

The new Chief Data Officer wants a proper analytics platform on Google Cloud within 6 months. You're the staff engineer designing it.

**Data sources:**

| Source | Volume | Notes |
|---|---|---|
| Clickstream (events for every page view, search and tap) from web and apps | About 40 million events a day (about 25 GB of raw JSON), 3 times higher on sale days | Larchmont will send its own events instead of relying only on the third-party tool |
| Orders, order lines, payments, returns | About 15,000 orders a day | Cloud SQL for PostgreSQL, the system of record |
| Product catalogue and stock | 60,000 products | Same database, changes during the day |
| Marketing spend and campaigns | Daily | Google Ads, Meta, an affiliate network |
| Customer service contacts | About 4,000 a day | A SaaS (software-as-a-service) helpdesk with an API |

## Requirements

**Functional**

- **Trading dashboards** (today's sales, conversion, top products, stock problems) fresh within **15 minutes**.
- **Self-serve SQL** for 15 analysts, and dashboards for about 60 business users.
- **One agreed definition** for core metrics (orders, revenue, conversion, active customer, marketing return), used by every dashboard.
- **Marketing attribution** (working out which campaigns led to which orders) joining spend, sessions and orders.
- **History:** 3 years of orders, 13 months of detailed clickstream.

**Non-functional**

- **Governance:** customers' personal data (names, emails, addresses, phone numbers) visible only to people who need it. Analysts work with pseudonymised data by default (names and contact details replaced by a stable code, so analysis still works but nobody is identified).
- **GDPR** (the General Data Protection Regulation): erasure requests, where customers ask for their personal data to be deleted (about 300 a month), applied across the platform within 30 days.
- **No load on production:** nothing may query the production database for analytics.
- **Data quality:** the daily revenue figure in the platform must match finance's figure from the order system to within 0.1%.
- **Cost:** under **£8,000 a month** for the platform in its first year.
- **Region:** data stays in the UK (`europe-west2`).

## Constraints

- A team of 3 data engineers and 1 analytics engineer. The analysts know SQL well but not Python or infrastructure.
- Preference for managed Google Cloud services, and SQL-based transformation that analysts can contribute to.
- The app teams own the clickstream events and release weekly.
- The security team requires infrastructure as code (cloud resources defined in version-controlled files), least-privilege access (each person and service gets only the permissions it needs), and audit logs of access to personal data.

## Deliverables

### 1. Ingestion

Describe how each source gets into the platform, how fresh it is, and how failures and late data are handled.

### 2. BigQuery modelling

BigQuery is Google Cloud's serverless data warehouse: you load tables and query them with SQL, paying for storage and for the data each query scans. Describe the dataset layers, the core models and how metric definitions are kept consistent.

### 3. Governance and access

Describe who can see what, how personal data is protected, and how erasure requests are applied.

### 4. Cost controls

Estimate the monthly cost and describe the controls that keep it within budget.

### 5. Data quality

Describe how you make sure the numbers are right, and what happens when they aren't.

## Rubric

### Requirements and assumptions

Does the answer turn the business needs into concrete data requirements?

- **1:** Lists services without linking them to the needs.
- **2:** Covers sources, but not freshness, definitions or the production-load problem.
- **3:** Freshness per source, the metric-definition problem, the erasure requirement and the reconciliation target all addressed.
- **4:** As 3, plus volumes turned into storage and query estimates, and the sale-day peak and the event-ownership question (app teams) dealt with explicitly.

### Core design

Are ingestion and modelling right for the sources and the team?

- **1:** Nightly exports from the production database, or analysts querying raw JSON.
- **2:** Data lands in BigQuery, but with no layers or modelling.
- **3:** Change data capture (streaming every insert, update and delete from the database's log) from PostgreSQL, Pub/Sub (Google's managed message queue) for clickstream, managed connectors for SaaS, raw, staging and mart layers (cleaned, business-ready tables per subject), dimensional models, transformations in SQL with version control.
- **4:** As 3, plus partitioning and clustering choices (splitting and sorting tables so queries scan less data), late data and deduplication handled, sessionisation (grouping events into visits), and a semantic layer or single definition of each metric.

### Governance and privacy

Is personal data protected and erasure workable?

- **1:** Everyone can see everything.
- **2:** Dataset permissions only.
- **3:** Groups per role, pseudonymised marts by default, column-level policy tags for personal data, audit logs.
- **4:** As 3, plus a working erasure process across raw and derived data, retention by partition expiry, and a perimeter or other exfiltration control.

### Trade-offs

Are the main choices justified for this team?

- **1:** No alternatives.
- **2:** Alternatives listed without choosing.
- **3:** Compares Dataflow (Google's managed stream-processing service) with direct Pub/Sub-to-BigQuery delivery, Datastream (managed change data capture) with exports, and on-demand with capacity pricing.
- **4:** As 3, plus why the simplest option is chosen where it's enough, and what would change at 10 times the volume or with a larger team.

### Cost

Is the cost estimated and controlled?

- **1:** No estimate.
- **2:** A total with no breakdown.
- **3:** A breakdown by service within £8,000, with partitioning, quotas and pre-aggregated dashboards.
- **4:** As 3, plus per-user query limits, maximum bytes billed on tools, monitoring of top queries, and when to move to capacity pricing.

### Data quality and operations

Will the numbers be trusted?

- **1:** Not considered.
- **2:** Some tests mentioned.
- **3:** Tests on models, freshness checks, reconciliation with the order system, and alerts.
- **4:** As 3, plus data contracts for clickstream with the app teams, quarantine of bad events, owners and response times, and a visible status so users know when data is wrong.

## Hints

1. Analysts are slowing checkout by querying a replica. What's the least intrusive way to get changes out of PostgreSQL continuously?
2. Does clickstream need transformation before it lands, or can it land raw and be modelled in SQL?
3. Ten dashboards all calculating "conversion" differently is the problem you're solving. Where does the one definition live?
4. An erasure request must remove a customer from raw events too. How do you find them in 13 months of clickstream?
5. A dashboard that scans the full clickstream table every 5 minutes could cost more than the whole budget. How do you stop that?

## Reference Solution

The platform uses the **simplest managed path for each source**: Pub/Sub straight into BigQuery for clickstream, **Datastream change data capture** for the order database, and managed connectors for SaaS data. Everything is modelled in **SQL with Dataform** (Google's tool for SQL transformations, version-controlled, so analysts can contribute) into raw, staging and mart layers, with **one metrics layer** that every dashboard uses. Personal data is pseudonymised by default and protected with **column-level policy tags**. Cost stays low through partitioning, pre-aggregated dashboard tables and per-user query quotas.

```mermaid
flowchart TD
  apps["Web and apps<br/>event SDK"] --> col["Collector on Cloud Run<br/>validate, add event id"]
  col --> ps["Pub/Sub topic<br/>with schema"]
  ps -->|"BigQuery subscription"| raw["raw datasets<br/>restricted"]
  col -->|"invalid events"| q["quarantine table"]
  sql["Cloud SQL PostgreSQL<br/>orders, products"] -->|"Datastream CDC"| raw
  ads["Google Ads, Meta,<br/>affiliates, helpdesk"] -->|"Data Transfer Service<br/>and connectors"| raw
  raw --> df["Dataform SQL<br/>every 15 min and daily"]
  df --> stg["staging<br/>cleaned, deduplicated, pseudonymised"]
  stg --> marts["marts<br/>facts and dimensions"]
  marts --> met["metrics layer<br/>one definition per metric"]
  met --> dash["Dashboards<br/>with BI Engine"]
  marts --> an["Analysts' SQL"]
  pii["PII columns<br/>policy tags"] -.-> marts
```

### Ingestion

| Source | Path | Freshness | Failure handling |
|---|---|---|---|
| **Clickstream** | Apps send batched events to a small **collector on Cloud Run** (Google's service for running containers without managing servers), which validates them against the schema, adds a server timestamp and an event id, and publishes to a **Pub/Sub topic with a schema**. A **BigQuery subscription** writes straight into a raw table, with no pipeline to run | Seconds | Invalid events go to a quarantine table with the reason. Pub/Sub buffers if BigQuery is briefly unavailable. Apps retry, and duplicates are removed in staging by event id |
| **Orders, products, stock** | **Datastream** reads PostgreSQL's change stream (logical decoding) and applies changes to BigQuery tables, with a staleness setting of about 5 minutes. The initial load is a snapshot | About 5 minutes | Datastream retries and resumes from its position. Replication-slot lag is monitored, because an unread slot makes the database keep its WAL (write-ahead log) files and the disk can fill up |
| **Google Ads** | BigQuery Data Transfer Service | Daily | Transfer retries, alerts on failure |
| **Meta, affiliates, helpdesk** | A managed connector service, or small scheduled Cloud Run jobs calling the APIs | Daily, helpdesk hourly | Jobs are idempotent per day, so reruns replace a day's data |

**Why not Dataflow for clickstream?** No enrichment needs to happen before data lands, and the analytics team writes SQL, not Beam. Landing raw and modelling in SQL is simpler to run. Dataflow becomes worth it if events need real-time enrichment or volumes grow many times over.

**Why not queries or exports against PostgreSQL?** Change data capture reads the write-ahead log, adding far less load than analytical queries, and gives near-real-time data. It removes the replica that slowed checkout.

**Sale-day peaks** (3 times normal, about 120 million events a day, around 1,500 a second at peak) are well within Pub/Sub, Cloud Run autoscaling and BigQuery's write capacity.

### BigQuery modelling

**Projects and datasets:**
- An **ingestion and storage** project holding `raw_*` datasets: restricted to data engineers and service accounts.
- `staging`: typed, deduplicated, cleaned, with customer ids replaced by a **pseudonymous key** (an HMAC of the customer id with a key held in Cloud KMS).
- `marts`: dimensional models for analysis.
- `metrics`: the single source for every agreed metric.
- A separate **query project** (or projects per team) for analysts and dashboards, so query costs and quotas are separate from pipelines.

**Core models:**

| Model | Grain | Partition / cluster |
|---|---|---|
| `fct_events` | One row per event | Partition by event date, cluster by event name and session |
| `fct_sessions` | One row per session (30-minute inactivity rule) | Partition by session date, cluster by channel |
| `fct_orders`, `fct_order_lines` | Order and line | Partition by order date, cluster by customer key and channel |
| `fct_returns`, `fct_contacts`, `fct_marketing_spend` | Return, contact, campaign and day | Partition by date |
| `dim_customer`, `dim_product`, `dim_campaign`, `dim_channel`, `dim_date` | One row per entity. Product as a slowly changing dimension for price history | Small, not partitioned |

**Incremental models** process only new partitions, plus a **2-day lookback** to absorb late events and corrections. Sessionisation runs incrementally with the same lookback. An **identity map** links anonymous app or browser ids to customer keys after login, so sessions can be joined to orders.

**One definition per metric:** the `metrics` dataset has one documented, tested model per business metric (`daily_kpis`, `conversion_daily`, `marketing_return`), and **every dashboard reads from it**, never from raw or its own SQL. Definitions are agreed with finance and the business owners, written down in the repository, and changed only through reviewed pull requests. Analysts contribute models the same way.

**Trading dashboards** read a small `trading_today` table rebuilt every 15 minutes from today's partitions, with **BI Engine** (BigQuery's in-memory cache for dashboards) caching for fast dashboards.

**Attribution:** sessions carry their marketing source (from UTM parameters, the `utm_source`-style tags marketing adds to links, and referrers). Last-click and position-based attribution models in the marts join sessions to orders and spend, giving return on ad spend by channel and campaign.

### Governance and access

**Groups and access:**

| Group | Can see |
|---|---|
| Data engineers (and pipeline service accounts) | Raw, staging, marts |
| Analysts | Staging and marts with **pseudonymous keys**, no direct personal data |
| Business users | Dashboards and the metrics dataset |
| CRM (customer relationship management) and customer-service analysts (small, approved group) | Personal data columns, through policy tags |
| Finance | Marts and metrics, plus finance-specific models |

**Personal data:**
- Names, emails, phone numbers and addresses exist only in raw tables and a `dim_customer` with **column-level policy tags**. Only the approved group has fine-grained read access. Others see **dynamic data masking** (null or hashed values) for those columns.
- Most analysis needs no personal data: the pseudonymous key joins everything.
- **Region:** all datasets in `europe-west2`, enforced with an organisation policy on resource locations.
- **Exfiltration:** a **VPC Service Controls** perimeter (a Google Cloud boundary that stops data being copied out of the listed projects, even by someone with valid credentials) around the analytics projects, with ingress rules for the dashboard tool and corporate devices.
- **Audit:** BigQuery's data access logs go to a central logging project. Access to tagged columns is reviewed monthly.
- **Everything as code:** datasets, IAM (identity and access management) bindings, policy tags and Dataform pipelines in Terraform and Git.

**Erasure (about 300 a month):**
1. Requests land in an `erasure_requests` table (from the customer-service system).
2. A daily job looks up the customer's ids and their linked anonymous ids from the identity map.
3. It deletes their rows from raw clickstream (clustering by anonymous id keeps the cost down), and the CDC tables reflect deletion or anonymisation in the source system.
4. It removes the customer from `dim_customer`, and removes their entries from the identity map, so any remaining derived rows are no longer linked to a person. Affected marts are rebuilt for the relevant partitions.
5. BigQuery keeps deleted data for its time-travel window (up to 7 days, configurable down to 2) and then a 7-day fail-safe period. Setting the time-travel window to 2 days means data is fully gone within about 9 days, well inside 30.
6. A log of completed requests is kept for the data protection officer.

**Retention:** partition expiry removes clickstream detail after 13 months automatically. Aggregated session and order models keep 3 years.

### Cost controls

**Monthly estimate** (approximate, using list prices at this scale):

| Item | Per month |
|---|---|
| BigQuery storage (about 15 TB logical in year one, much less with physical billing and long-term rates) | £250 |
| Pub/Sub, BigQuery subscription writes, Cloud Run collector | £250 |
| Datastream (a few GB of changes a day) | £200 |
| Connectors for Meta, affiliates and helpdesk | £500 |
| Dataform transformations (incremental runs every 15 minutes, daily builds) | £150 |
| Analyst queries on partitioned marts (15 analysts, about 40 queries a day each, typically tens of GB) | £1,800 |
| BI Engine reservation for dashboards | £250 |
| Logging, monitoring and other services | £150 |
| **Total** | **about £3,500**, well inside £8,000 |

**Controls:**
- **Partitioning and clustering** on every large table, with `require_partition_filter` on raw and event tables.
- **Dashboards only read small aggregated tables** in the metrics dataset, never raw events, and BI Engine serves them from memory.
- **Custom quotas:** a daily limit on bytes scanned per user (for example 2 TiB) and per query project. **Maximum bytes billed** set on scheduled queries and tools that allow it.
- **Visibility:** a weekly review of the top 20 queries by cost from `INFORMATION_SCHEMA.JOBS`, budgets with alerts at 50%, 80% and 100%, and labels for showback per team.
- **Pricing model:** start **on-demand**. If query spend becomes large and steady (for example above about £3,000 a month), move to a capacity edition with an autoscaling ceiling, and separate reservations for pipelines and analysts.

### Data quality

**Tests in the pipeline** (Dataform assertions, run on every build):
- Uniqueness and not-null on keys, accepted values for statuses and channels, relationships between facts and dimensions, and row conditions (no negative quantities, order totals equal the sum of their lines).
- A failing critical assertion stops downstream models from building, so dashboards show the last good data rather than wrong data.

**Freshness:** checks per source (orders no more than 20 minutes old during trading hours, clickstream no more than 10 minutes, marketing by 09:00). A `data_status` table drives a **status banner on dashboards** when data is late or a check has failed, so nobody trusts stale numbers unknowingly.

**Reconciliation with finance:** a daily job compares orders and revenue per day in the marts with the CDC tables (to catch modelling errors) and with finance's daily totals from the order system (to catch capture errors). The target is a difference of less than 0.1%. Differences above it alert the data team and are explained before the board pack uses the figure.

**Clickstream contracts with the app teams:**
- A **tracking plan** of event names and properties, stored as Pub/Sub schemas in a shared repository that app teams change through pull requests reviewed by the analytics engineer.
- App CI validates events against the schema, so breaking changes are caught before release.
- **Volume anomaly detection** per event type (for example `add_to_cart` down 30% against the same hour last week) catches silent tracking breaks after app releases.
- The quarantine table has a dashboard and an owner, and app teams are told when their events are rejected.

**Ownership and incidents:** each mart and metric has a named owner. Data incidents (wrong board numbers, missing data) are run like production incidents, with a status update, a fix and a short review.

### Trade-offs taken

- **BigQuery subscription over Dataflow:** simplest to run for a small SQL-focused team, giving up in-flight enrichment, which isn't needed yet.
- **Datastream over exports or replica queries:** near-real-time and light on production, at the cost of monitoring replication slots.
- **Dataform over a separate orchestration platform:** SQL-first and native to BigQuery, so analysts can contribute. Cloud Composer comes later only if workflows outgrow it.
- **A metrics dataset with dashboards on Looker Studio, rather than a paid semantic layer now:** fits the budget. A semantic modelling tool can come later as the number of metrics and users grows.
- **Pseudonymised by default:** analysts lose easy access to personal details, which most analysis doesn't need, and the privacy risk drops sharply.
- **At 10 times the volume or with a bigger team:** Dataflow for enrichment and streaming aggregation, capacity pricing with reservations, and a semantic layer as a product of the platform.

## Common Mistakes

- Pointing the analytics tool at a production replica, or exporting the database nightly.
- Loading raw JSON and letting every analyst parse it differently.
- No single definition of metrics, so dashboards still disagree.
- Unpartitioned event tables and dashboards that scan them every few minutes.
- Personal data copied into every mart, with dataset-level permissions only.
- An erasure process that ignores raw clickstream or BigQuery's time-travel retention.
- No reconciliation with finance, so the first board meeting finds the numbers don't match.
- Tracking changes in app releases that silently break events, with no contract or anomaly checks.
- Building Dataflow pipelines a 4-person SQL team can't maintain.
