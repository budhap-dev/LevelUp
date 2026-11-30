---
id: gcp
title: "Google Cloud for Architects"
group: cloud-devops
tags: [gcp, google-cloud, cloud, bigquery, gke, cloud-run]
level: Senior
estimatedMinutes: 90
related: [cloud-fundamentals, aws, azure, infrastructure-as-code, finops, data-engineering-basics]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Google Cloud (GCP)** organises everything into **projects**. Resources live in projects, projects sit in **folders** under one **organisation**, and access rules (**IAM**) and **organisation policies** are inherited down that tree. Use many projects, grouped in folders by environment and team.
- **Networking is global.** A **VPC** (virtual private network) spans every region, with subnets in each region. **Shared VPC** lets a central team own the network while application teams own their own projects.
- **Serverless first is realistic.** **Cloud Run** runs containers that scale to zero when idle, and handles most web services and jobs. **GKE** (Google Kubernetes Engine, in Autopilot or Standard mode) is for when you need Kubernetes itself.
- **Data is GCP's strongest area.** **BigQuery** is a serverless **data warehouse** (a database built for analysing large volumes) that you query in SQL. **Pub/Sub** and **Dataflow** handle streaming data, and **Spanner** offers globally consistent relational data at huge scale.
- **Cost has its own levers:** automatic **sustained use discounts**, **committed use discounts**, **Spot VMs** (cheap, interruptible machines), and, for BigQuery, the choice between paying per amount of data scanned and buying capacity. **Partitioning** and **clustering** (organising tables so queries read less) often matter more than any discount.

## Core Concepts

### Why this matters

Google Cloud works differently from AWS and Azure in ways that catch people out: networks span the whole world by default, projects (not accounts or subscriptions) are the unit of isolation, and BigQuery charges by how much data each query reads, so one careless query can cost thousands. Teams choose GCP mostly for data and analytics, Kubernetes and serverless containers. This topic covers its structure, the default services, and the cost and security patterns that matter most.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Organisation / folder / project | The resource hierarchy: the company root, groupings for teams or environments, and the containers that hold resources and billing. |
| IAM role / principal | A **role** is a set of permissions. A **principal** is who gets it: a user, a group or a service account. |
| Service account | An identity for software rather than a person. |
| Organisation policy | A rule limiting what can be configured anywhere below where it's set, such as "no public IPs". |
| VPC / Shared VPC | Your private network. **Shared VPC** lets many projects use one centrally managed network. |
| Cloud Run | Google's serverless container service: give it a container image, and it runs and scales it. |
| GKE | Google Kubernetes Engine: managed Kubernetes. |
| BigQuery | Google's serverless data warehouse, queried in SQL and billed by data scanned or by capacity. |
| Pub/Sub | Google's global publish/subscribe messaging service. |
| Egress | Data leaving a region or Google's network, usually charged per GB. |

### Resource hierarchy and governance

```
Organisation (example.com)
├── Folder: production
│   ├── Folder: payments  → projects: payments-api-prod, payments-data-prod
│   └── Folder: shared    → projects: network-host-prod, logging-prod
├── Folder: non-production
└── Folder: sandbox
```

- **Organisation:** the root, tied to the company's **Cloud Identity** or **Google Workspace** domain (Google's directory of users).
- **Folders:** group projects by environment, business unit or team. Policies set on a folder apply to everything below it.
- **Projects:** the container for resources, billing link, APIs and quotas. Projects are cheap: use one per application per environment, which limits blast radius and makes costs and permissions clear.
- **Labels and tags:** labels (key-value pairs on resources) for cost reporting. Tags (a separate kind of resource) can be used as conditions in IAM and firewall policies.

**Organisation policies** restrict *what can be configured*, regardless of who asks: allowed regions (`gcp.resourceLocations`), no creating downloadable keys for service accounts, no external IPs on VMs, **uniform bucket-level access** (storage permissions only through IAM, not per file), and **domain-restricted sharing** (only users from your own domain can be granted access). New organisations get some of these enforced by default.

### IAM essentials

- **Principals:** Google accounts and groups (from Cloud Identity, often synced or **federated** from another identity provider, so people log in with their existing company account), **service accounts** for workloads, and federated identities (Workload Identity Federation for software, Workforce Identity Federation for people).
- **Roles** are collections of permissions:
  - **Basic roles** (Owner, Editor, Viewer) are very broad. Avoid them outside sandboxes.
  - **Predefined roles** per service (`roles/run.invoker`, `roles/bigquery.dataViewer`). Use these by default.
  - **Custom roles** when no predefined role is narrow enough.
- **Allow policies** bind principals to roles on a resource (organisation, folder, project or individual resource) and are **inherited downwards**. Access is the union of all applicable bindings. **IAM conditions** add attributes such as time, resource name or tags.
- **Deny policies** can block specific permissions regardless of allows.
- **Service accounts without keys:** workloads on GCP use **attached** service accounts (the platform supplies credentials automatically), GKE workloads use Workload Identity Federation for GKE, and workloads outside GCP (CI pipelines, AWS, Azure) use **Workload Identity Federation** to exchange their own short-lived tokens for Google credentials. Downloadable keys are a common source of breaches.
- **Grant to groups**, not individuals, and use **service account impersonation** (temporarily acting as a service account, with each use logged) for admins who need elevated access.

### Compute

| Service | What it is | Use when |
|---|---|---|
| **Compute Engine** | Virtual machines, with **managed instance groups** (fleets of identical VMs) for autoscaling | Lift-and-shift, special OS or licensing needs, full control |
| **GKE Standard** | Managed Kubernetes; you manage the **node pools** (groups of worker VMs) | Kubernetes with custom node configuration, GPUs, **daemonsets** (one copy of a pod on every node) |
| **GKE Autopilot** | Managed Kubernetes; Google manages the nodes, and you pay for the resources your **pods** (running containers) request | Kubernetes without managing nodes. A good default for GKE |
| **Cloud Run** | Serverless containers: **services** (respond to HTTP, each instance handling many requests at once, scaling to zero) and **jobs** (run to completion) | Most **stateless** web services, APIs, workers and batch jobs |
| **Cloud Run functions** | Functions (formerly Cloud Functions), built on Cloud Run | Small event handlers |
| **App Engine** | The older platform-as-a-service | Existing apps. New work usually goes to Cloud Run |

### Storage and databases

| Need | Service | Notes |
|---|---|---|
| Objects and files | **Cloud Storage** | Storage classes from Standard to Nearline, Coldline and Archive: cheaper to store, more expensive to read, with minimum storage periods of 30, 90 and 365 days. Regional, dual-region or multi-region locations. Autoclass moves objects between classes automatically |
| Relational, typical **OLTP** (online transaction processing: the everyday reads and writes of an application) | **Cloud SQL** | Managed PostgreSQL, MySQL and SQL Server, with regional high availability and read replicas |
| PostgreSQL with high performance | **AlloyDB** | PostgreSQL-compatible, with faster transactions and a **columnar engine** (storing data by column, which speeds up analytical queries) |
| Relational at global scale | **Spanner** | Horizontally scalable, strongly consistent, multi-region configurations, very high availability |
| Documents, mobile and web apps | **Firestore** | Serverless document database with real-time listeners and offline mobile SDKs |
| Wide-column, very high throughput | **Bigtable** | Low-latency reads and writes at huge scale (time series, IoT, personalisation). Row key design is everything |
| Analytics | **BigQuery** | Serverless data warehouse with separate storage and compute |
| Cache | **Memorystore** | Managed Redis and Valkey |

### Messaging and data processing

- **Pub/Sub:** global publish/subscribe messaging. **At-least-once** delivery by default (duplicates are possible; exactly-once delivery is available for pull subscriptions), **ordering keys** for ordering per key, **dead-letter topics** for messages that keep failing, and retention with **seek** to replay old messages. **Push** subscriptions call an HTTPS endpoint, such as a Cloud Run service. BigQuery and Cloud Storage subscriptions write messages straight into those services.
- **Eventarc:** routes events from Google Cloud services and Pub/Sub to Cloud Run and other targets.
- **Dataflow:** runs **Apache Beam** data pipelines (an open-source model for batch and streaming processing), with autoscaling.
- **Dataproc:** managed **Spark** and **Hadoop** (big-data processing frameworks), for existing Spark workloads.
- **Cloud Composer:** managed **Apache Airflow** (a tool for scheduling and orchestrating data pipelines). **Workflows** for lighter orchestration of service calls.

### Networking

- **VPC networks are global.** Subnets are regional, and VMs in any region of one VPC reach each other over Google's network without peering.
- **Firewall rules and policies** apply by network tags, service accounts or secure tags. **Hierarchical firewall policies** apply from the organisation or folder down.
- **Shared VPC:** a **host project** owns the network, and **service projects** attach to it and deploy into its subnets. Network control stays central while teams own their projects.
- **VPC peering** connects two networks directly, but isn't **transitive** (if A peers with B and B with C, A still can't reach C). **Network Connectivity Center** provides **hub-and-spoke** connectivity (one central hub linking many networks).
- **Hybrid connectivity** to your own data centres: **Cloud Interconnect** (a dedicated physical link, directly or through a partner) and **HA VPN** (an encrypted tunnel over the internet, with redundancy).
- **Private access:** **Private Google Access** lets VMs without public IPs reach Google APIs. **Private Service Connect** exposes services (yours, Google's or a partner's) on private IPs inside your network. **VPC Service Controls** put a perimeter around Google APIs such as BigQuery and Cloud Storage, to stop data being copied out, even by someone with valid credentials.
- **Load balancing:** the global external Application Load Balancer gives one **anycast** IP address (the same address announced worldwide) for backends in many regions, with **Cloud Armor** (a web application firewall and **DDoS** protection, against floods of malicious traffic) and Cloud CDN.

### Operations and security

- **Cloud Logging, Monitoring and Trace**, with **log sinks** (rules that copy logs elsewhere) to central projects, BigQuery or Cloud Storage. **Cloud Audit Logs**: Admin Activity logs (who changed what) are always on. Data Access logs (who read what) are off by default for most services and must be enabled where needed.
- **Security Command Center** for security posture, threats and misconfigurations.
- **Cloud KMS** (key management, with Cloud HSM hardware keys and external key management options) and **Secret Manager**.
- **Assured Workloads** for regulated and **sovereignty** requirements (rules about which country's jurisdiction data and operations fall under).

### Cost levers

- **Sustained use discounts:** automatic discounts for Compute Engine VMs of eligible machine types that run for a large part of the month.
- **Committed use discounts:** resource-based (vCPU and memory in a region for 1 or 3 years) or spend-based (a committed hourly spend across services such as Compute Engine, GKE and Cloud Run).
- **Spot VMs:** large discounts for interruptible capacity.
- **Rightsizing recommendations** and idle resource detection.
- **BigQuery:** **on-demand** pricing per amount of data scanned, or **capacity** pricing (editions with **slots**, units of query processing power, and autoscaling). Partitioning, clustering and avoiding `SELECT *` reduce both.
- **Network:** egress between regions and to the internet, and the Premium and Standard **network tiers** (traffic over Google's own network, or over the public internet, at different prices).
- **Billing export to BigQuery**, budgets with alerts (which notify, but don't cap spending), and labels for **showback** (showing each team its own costs).

### Worked example: cutting a BigQuery bill with partitioning and clustering

An e-commerce company keeps 400 days of clickstream in one BigQuery table, about 60 TiB, unpartitioned. Dashboards and analysts run about 400 queries a day. Most look at the last 7 days for a few customers or pages, but every query scans the columns it reads across **all** 400 days, about 1.5 TiB per query on average.

**Before**, on on-demand pricing (about $6.25 per TiB scanned at US list price):
- 400 queries × 1.5 TiB = 600 TiB scanned a day.
- 600 × $6.25 ≈ **$3,750 a day, about $112k a month**.

**Change:** rebuild the table **partitioned** by day (stored as separate daily segments, so a query for 7 days reads only 7 of them) and **clustered** by the columns most queries filter on (sorted, so BigQuery can skip blocks that can't match). Then require a partition filter, so nobody scans every day by accident.

```sql
CREATE TABLE analytics.events_v2
PARTITION BY DATE(event_ts)
CLUSTER BY customer_id, page_type
OPTIONS (require_partition_filter = TRUE, partition_expiration_days = 400)
AS SELECT * FROM analytics.events;

-- A typical dashboard query now reads 7 partitions, and clustering skips most blocks inside them:
SELECT page_type, COUNT(*) AS views
FROM analytics.events_v2
WHERE DATE(event_ts) BETWEEN DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY) AND CURRENT_DATE()
  AND customer_id IN UNNEST(@customers)
GROUP BY page_type;
```

**After:**
- A 7-day query reads 7 of 400 partitions, about 1.75% of the data, roughly 26 GiB. Clustering on `customer_id` cuts that further for filtered queries, to an average of about 10 GiB.
- 400 queries × 10 GiB ≈ 4 TiB a day, so about **$25 a day, under $1k a month**, a reduction of more than 99%.

**What the numbers show:**
- The data model saved far more than any discount could. Committed capacity would have cut the old bill by perhaps 30–50%, leaving it still in the tens of thousands.
- `require_partition_filter` turns a costly mistake into an error message.
- With costs now small and predictable, on-demand pricing is fine. Capacity pricing (slots) becomes attractive when scanning is consistently large, or when a team needs guaranteed performance and a fixed monthly cost.
- Long-term storage pricing applies automatically to partitions not modified for 90 days, so old partitions also cost less to keep.

## How It Works

A typical foundation: organisation policies at the top, folders for each environment, a shared network host project, a security project, and application projects that use the shared network. The sequence shows a request flowing through the global load balancer to Cloud Run and on to the data services.

### A GCP landing zone

```mermaid
flowchart TD
  org["Organisation<br/>org policies: regions, no SA keys, no external IPs"] --> fprod["Folder: production"]
  org --> fnon["Folder: non-production"]
  org --> fshared["Folder: shared services"]
  fshared --> net["Network host project<br/>Shared VPC, Interconnect, Cloud NAT"]
  fshared --> logp["Logging project<br/>aggregated log sinks"]
  fshared --> sec["Security project<br/>SCC, KMS"]
  fprod --> app1["payments-api-prod<br/>service project"]
  fprod --> app2["search-prod<br/>service project"]
  app1 -.->|"attached to"| net
  app2 -.->|"attached to"| net
  app1 -.->|"logs"| logp
```

### A Pub/Sub push subscription with a failing message

```mermaid
sequenceDiagram
  participant P as Order service
  participant T as Pub/Sub topic
  participant S as Push subscription
  participant R as Cloud Run consumer
  participant D as Dead-letter topic
  participant M as Monitoring
  %% step: The order service publishes an order event to the topic. Pub/Sub stores it durably and acknowledges the publish.
  %% step: The push subscription delivers the message to the Cloud Run service's HTTPS endpoint, authenticated with a token for the subscription's service account.
  %% step: The consumer fails on this message (bad data) and returns HTTP 500, which Pub/Sub treats as a negative acknowledgement.
  %% step: Pub/Sub redelivers after a backoff, using the subscription's retry policy. Other messages keep flowing, because push delivery isn't blocked by one failing message unless ordering keys are used.
  %% step: The consumer fails again. Each failure increases the delivery attempt count carried with the message.
  %% step: After the maximum delivery attempts (configurable, 5 to 100), Pub/Sub forwards the message to the dead-letter topic instead of retrying forever.
  %% step: An alert on dead-letter messages tells the team. They fix the bug or the data, and republish from the dead-letter subscription.
  P->>T: Publish order event
  T->>S: Message available
  S->>R: HTTPS push (attempt 1)
  R-->>S: 500 error
  S->>R: Redeliver after backoff
  S->>D: Max attempts reached, dead-letter
  D->>M: Alert on dead-letter backlog
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| Cloud Run | Stateless HTTP services, workers and jobs | Long-running stateful workloads, heavy Kubernetes ecosystem needs | Minimal operations, scale to zero vs less control and some cold starts |
| GKE Autopilot | Kubernetes needed, without managing nodes | Special node configuration or privileged workloads | Less node work vs some restrictions and per-pod pricing |
| GKE Standard | Full Kubernetes control, GPUs, custom nodes | Teams with no Kubernetes skills | Flexibility vs operational load |
| Cloud SQL | Typical relational workloads up to a large single primary | Global writes, or extreme scale | Familiar and cheap vs vertical scaling limits |
| AlloyDB | Demanding PostgreSQL, mixed transactional and analytical | Small, simple databases | Performance vs cost and PostgreSQL-compatibility edge cases |
| Spanner | Relational data needing horizontal scale or multi-region strong consistency | Small apps, heavy use of PostgreSQL-specific features | Scale and availability vs cost and a different data model to learn |
| Firestore | Mobile and web apps, real-time sync | Complex relational queries and reporting | Serverless and real time vs query limits |
| Bigtable | Huge throughput key-based access | Ad hoc queries, small data | Speed at scale vs careful row key design |
| BigQuery on-demand | Spiky or modest analytics | Constant large scanning | Pay per use vs unpredictable bills |
| BigQuery capacity (editions) | Steady heavy use, need for predictable cost | Small or occasional use | Fixed cost and performance vs paying for idle slots |
| Shared VPC | Central network control across many projects | A single small project | Governance vs host-project dependency for every team |

## Common Pitfalls & Anti-patterns

- **Few, huge projects** — everything in one project per environment makes permissions, quotas and costs impossible to separate.
- **Basic roles everywhere** — Editor on a project grants almost everything. Use predefined roles.
- **Service account keys** — downloaded JSON keys end up in repositories and laptops. Use attached service accounts and Workload Identity Federation, and block key creation by policy.
- **The default service account with Editor** — older defaults gave the Compute Engine default service account broad rights. Use dedicated, least-privilege service accounts.
- **Data Access audit logs left off** — you can't answer "who read this data?" after an incident.
- **Unpartitioned BigQuery tables and `SELECT *`** — huge scans and bills.
- **Treating budgets as limits** — budget alerts notify, they don't stop spending.
- **Peering spaghetti** — many VPC peerings that aren't transitive. Use Shared VPC or Network Connectivity Center.
- **No VPC Service Controls around sensitive data** — valid credentials can copy data to a project outside your organisation.
- **Bigtable row keys that start with a timestamp** — all writes hit one node.

## Real-world Scenario

**Context:** a media company had grown to 140 GCP projects created by hand, many with Editor granted to whole teams, several hundred service account keys, and three separate VPCs connected by peering. An audit found a key for a production service account in a public repository, and the security team couldn't tell which data it had been used to read, because Data Access logs were off.

**Constraints:** no outage for live streaming services, a small platform team of 5, and 30 product teams.

**Decision:**
- **Rebuilt the hierarchy** with folders per environment and business unit, and moved projects into it.
- **Organisation policies:** no new service account keys, allowed regions only, no external IPs on VMs, uniform bucket-level access, domain-restricted sharing.
- **Replaced keys** with attached service accounts and Workload Identity Federation for CI (GitHub Actions and the on-premises build system), team by team, with a weekly report of remaining keys.
- **IAM clean-up:** Editor replaced by predefined roles through groups, using IAM recommender data on unused permissions.
- **Shared VPC** in a network host project per environment, replacing the peered networks.
- **Logging:** Data Access logs on for sensitive data services, aggregated sinks to a central logging project.
- **VPC Service Controls** around the projects holding subscriber data.
- **Project factory:** new projects only through Terraform with the right folder, labels, budget and baseline policies.

**Outcome:** within 6 months, service account keys fell from about 600 to 12 (each with an exception and expiry), no team had Editor in production, and a later security review traced every access to subscriber data.

**What they'd do differently:** set up the hierarchy, organisation policies and a project factory before the first team arrived. Retrofitting cost far more than starting right.

## Interview Questions

### How is a Google Cloud estate organised, and why use many projects? {#gcp-resource-hierarchy}

**Level:** Foundation

**Model answer:**
**The hierarchy:** one **organisation** (tied to a Cloud Identity or Workspace domain) → **folders** (nested, for environments, business units or teams) → **projects** → resources.

**Why it matters:**
- **IAM policies are inherited downwards.** A role granted on a folder applies to every project inside it.
- **Organisation policies** set on the organisation or a folder constrain configuration below: allowed regions, no service account keys, no public IPs.
- **Projects** are the boundary for resources, enabled APIs, quotas and billing. They're cheap to create.

**Why many projects:**
- **Blast radius:** a mistake or compromise in one project doesn't reach others.
- **Clear permissions:** a team gets roles on its own projects only.
- **Clear costs:** billing reports by project, without relying on perfect labelling.
- **Independent quotas** and lifecycle: delete a project and everything in it goes.

**Typical layout:** folders for production, non-production, shared services and sandboxes, with business-unit folders beneath. One project per application per environment, plus shared projects for networking (Shared VPC host), logging and security. Projects created through a **project factory** (Terraform) so each starts with the right folder, labels, budget and baseline settings.

**What the interviewer is looking for:**
The hierarchy, inheritance of IAM and organisation policies, projects as the boundary for many things, and a sensible folder and project layout created through automation.

**Follow-ups:**
- How does this compare with AWS accounts and Azure subscriptions?
- Who should be allowed to create projects?

**Red flags:**
- One project per environment for the whole company.
- Projects created by hand through the console.

### How does IAM work in Google Cloud? {#gcp-iam-model}

**Level:** Foundation

**Model answer:**
**Principals:** user accounts and groups (from Cloud Identity, usually synced or federated from the company's identity provider), **service accounts** (identities for workloads), and federated identities.

**Roles** are sets of permissions:
- **Basic roles** (Owner, Editor, Viewer) are very broad and should be avoided outside sandboxes.
- **Predefined roles** are per service and job (`roles/storage.objectViewer`, `roles/run.developer`). The default choice.
- **Custom roles** for when predefined ones are too broad.

**Allow policies** bind principals to roles on a resource: the organisation, a folder, a project, or an individual resource such as a bucket. They're **inherited** by everything below, and access is the union of all bindings. **IAM conditions** restrict a binding by attributes (resource name, tags, time).

**Deny policies** block specific permissions for chosen principals, overriding allows, useful for guardrails such as "nobody except the security group can delete these logs".

**Good practice:**
- Grant roles to **groups**, not individuals.
- Grant at the **lowest level** that works.
- Workloads use **dedicated service accounts** with only the roles they need, attached to the resource, without downloaded keys.
- Use **IAM recommender** data to remove unused permissions.

**What the interviewer is looking for:**
Principals, the three kinds of role, inheritance and union of allow policies, conditions and deny policies, and least privilege through groups and dedicated service accounts.

**Follow-ups:**
- What's the risk of granting Editor on a project?
- How would you give an on-call engineer temporary elevated access?

**Red flags:**
- Using Owner or Editor for applications or engineers in production.
- Granting roles to individuals at the organisation level.

### How do VPC networks work in Google Cloud? {#gcp-vpc-basics}

**Level:** Foundation

**Model answer:**
- **A VPC network is global.** It isn't tied to a region. **Subnets are regional**, and resources in any region of the same VPC can reach each other privately over Google's backbone, without peering or transit gateways.
- **Custom-mode VPCs** (you define subnets and ranges) are preferred over auto-mode for production, so IP ranges are planned and don't overlap with other networks.
- **Firewall rules and policies:** stateful, applied by network tags, service accounts or secure tags. **Hierarchical firewall policies** at the organisation or folder level enforce rules that projects can't override. There's an implied deny for ingress.
- **Routes** direct traffic, including to on-premises networks through Cloud Interconnect or HA VPN, exchanged dynamically with Cloud Router.
- **Cloud NAT** gives private VMs and containers outbound internet access without public IPs.
- **Private Google Access** lets resources without external IPs reach Google APIs.
- **Shared VPC** lets one host project own a network that many service projects use.

**Compared with AWS and Azure:** there, a VPC or VNet lives in one region, so multi-region designs need peering or transit. In GCP, one VPC can serve every region, which simplifies multi-region networking, but makes IP planning and firewall design organisation-wide concerns.

**What the interviewer is looking for:**
Global VPC with regional subnets, custom mode and IP planning, firewall rules and hierarchical policies, Cloud NAT and Private Google Access, and the contrast with AWS and Azure.

**Follow-ups:**
- How would you connect on-premises networks to GCP?
- Why might you still use several VPCs?

**Red flags:**
- Assuming each region needs its own VPC and peering.
- Auto-mode networks in production.

### Cloud Run, GKE or Compute Engine for a new service? {#gcp-compute-choice}

**Level:** Foundation

**Model answer:**
**Cloud Run** is the default for most new stateless services:
- Runs any container. Scales on requests, down to zero, with concurrency per instance.
- **Services** for HTTP and event handling, **jobs** for batch tasks.
- Minimum instances to reduce cold starts, VPC access to private resources, and identity through its service account.
- Little to operate: no clusters or nodes.

**GKE** when you need Kubernetes itself:
- Many services with complex networking, service mesh, operators, stateful sets, GPUs or custom scheduling.
- An existing Kubernetes platform and skills, or portability across clouds as a requirement.
- **Autopilot** as the default mode (Google manages nodes, you pay for pod resources). **Standard** for full node control.

**Compute Engine** when you need VMs:
- Lift-and-shift of existing applications, specific operating systems, licensing tied to cores, or software that can't run in containers.

**Cloud Run functions** for small event handlers. **App Engine** for existing applications built on it.

**Deciding questions:** is it stateless and container-ready? Does the team have Kubernetes skills? What's the traffic shape (spiky favours Cloud Run's scaling)? Are there special hardware needs?

**What the interviewer is looking for:**
Cloud Run as the default for stateless work, clear reasons for GKE (and Autopilot by default), VMs for specific cases, and deciding by workload and team.

**Follow-ups:**
- When does Cloud Run become more expensive than GKE?
- How would you handle a WebSocket service on Cloud Run?

**Red flags:**
- GKE for a single small API "because it's standard".
- Not knowing Cloud Run scales to zero.

### How do Cloud Storage classes and locations work? {#cloud-storage-classes}

**Level:** Foundation

**Model answer:**
**Storage classes** trade storage price against access cost and minimum storage duration:

| Class | Minimum duration | For |
|---|---|---|
| **Standard** | None | Frequently accessed data, websites, analytics inputs |
| **Nearline** | 30 days | Data read about once a month or less |
| **Coldline** | 90 days | Data read about once a quarter |
| **Archive** | 365 days | Long-term retention, compliance, rarely read |

Colder classes cost less to store but more to read, and early deletion is charged up to the minimum duration. All classes have the same low latency, unlike archive tiers on some other clouds.

**Managing classes:** **lifecycle rules** move or delete objects by age or other conditions. **Autoclass** moves each object automatically based on its access.

**Locations:**
- **Region:** lowest cost, data in one region.
- **Dual-region:** two specific regions, with optional turbo replication for a fast recovery point.
- **Multi-region:** a large geographic area (such as EU or US), for high availability and content served widely.

**Other essentials:** **uniform bucket-level access** (permissions through IAM only, no per-object **ACLs**, access control lists), **object versioning** (keeping old versions), retention policies and **bucket lock** (making a retention policy permanent) for compliance, and customer-managed encryption keys where required.

**What the interviewer is looking for:**
The classes with minimum durations and the access-cost trade-off, lifecycle rules and Autoclass, location types, and governance settings.

**Follow-ups:**
- Backups must be kept 7 years and rarely restored. How would you store them?
- When is dual-region worth its cost?

**Red flags:**
- Putting frequently read data in Archive to save money.
- Per-object ACLs instead of uniform access.

### Cloud SQL, AlloyDB, Spanner, Firestore or Bigtable? {#gcp-database-choice}

**Level:** Senior

**Model answer:**
Choose by **data model, scale, consistency and access patterns**:

| Service | Model | Choose when |
|---|---|---|
| **Cloud SQL** | PostgreSQL, MySQL, SQL Server | A typical application database. Fits most workloads, scales vertically, read replicas for reads |
| **AlloyDB** | PostgreSQL-compatible | PostgreSQL that needs more throughput, or fast analytical queries on live transactional data |
| **Spanner** | Relational, horizontally scalable | Writes beyond one machine, multi-region strong consistency, very high availability targets |
| **Firestore** | Document | Web and mobile apps, real-time listeners, offline sync, serverless pricing |
| **Bigtable** | Wide-column, key-based | Very high read and write throughput with low latency: time series, IoT, personalisation, ad tech |
| **BigQuery** | Analytical warehouse | Reporting and analytics, not transactional workloads |
| **Memorystore** | Redis or Valkey | Caching, sessions, rate limits |

**Guidance:**
- **Default to Cloud SQL** for relational needs. Most applications never outgrow it.
- **Spanner** is a strong tool, but justify it: it costs more at small scale and its data modelling differs (interleaved tables, key design to avoid hotspots).
- **Firestore** is excellent for app-centric data accessed by document, weaker for reporting. Export to BigQuery for analytics.
- **Bigtable** needs careful **row key design** (avoid monotonically increasing keys such as timestamps at the start) and offers no secondary indexes or SQL joins in the traditional sense.
- Combine: Cloud SQL for transactions, BigQuery for analytics, Memorystore for caching is a very common pattern.

**What the interviewer is looking for:**
Matching model and scale to service, defaulting to Cloud SQL, justified use of Spanner, the strengths and limits of Firestore and Bigtable, and combining services.

**Follow-ups:**
- When would you move from Cloud SQL to Spanner?
- How would you design a Bigtable row key for sensor readings?

**Red flags:**
- Spanner for a small internal app.
- BigQuery as the database behind a transactional API.

### How do you design a Shared VPC for an organisation? {#shared-vpc-design}

**Level:** Senior

**Model answer:**
**The model:** a **host project** owns the VPC network, subnets, routes, firewall policies, Cloud NAT and hybrid connectivity. **Service projects** are attached and deploy resources into the host's subnets. Network admins control the network. Application teams control their own projects.

**Design decisions:**
- **Host projects per environment** (production, non-production), sometimes per business unit or data classification, to separate blast radius and change control.
- **Subnets** per region and, where useful, per team or tier, with IP ranges planned centrally so they don't overlap with on-premises or other clouds. Include **secondary ranges** for GKE pods and services, which consume a lot of address space.
- **Subnet-level permissions:** grant `roles/compute.networkUser` on specific subnets to specific service projects, so teams can only use their own subnets.
- **Firewall:** hierarchical policies for organisation-wide rules (deny known-bad, allow health checks), network firewall policies in the host project, and rules targeted by service account or secure tag rather than IP ranges.
- **Egress:** Cloud NAT per region, or central inspection through a firewall appliance if required.
- **Hybrid:** Cloud Interconnect or HA VPN terminated in the host project, routes shared with service projects.
- **Private services:** Private Service Connect endpoints for Google APIs and managed services.

**Trade-offs:** strong central control and one network to secure, at the cost of the host project being a shared dependency. Changes need a good process (infrastructure as code, quick reviews) so the network team isn't a bottleneck.

**What the interviewer is looking for:**
Host and service projects, environment separation, central IP planning including GKE ranges, subnet-level permissions, layered firewall policies, egress and hybrid design, and the bottleneck trade-off.

**Follow-ups:**
- How would you give a team its own network while still using central connectivity?
- What happens to IP planning when you have 200 GKE clusters?

**Red flags:**
- Every project with its own VPC and peering to everything.
- No planning for GKE secondary ranges.

### How do workloads authenticate without service account keys? {#service-account-security}

**Level:** Senior

**Model answer:**
**Why keys are dangerous:** a service account key is a long-lived credential in a file. Keys get committed to repositories, copied to laptops and left in CI systems. Anyone holding one can act as the service account from anywhere until it's revoked.

**Alternatives by workload location:**
| Workload | Use |
|---|---|
| Compute Engine, Cloud Run, Cloud Run functions | The **attached service account**. Libraries get short-lived tokens from the metadata server automatically |
| GKE | **Workload Identity Federation for GKE**: Kubernetes service accounts map to IAM, each pod gets only its own permissions |
| CI/CD (GitHub Actions, GitLab and others) | **Workload Identity Federation** with OIDC: the CI system's token is exchanged for short-lived Google credentials, with conditions on repository and branch |
| AWS or Azure workloads | Workload Identity Federation with their native identities |
| On-premises | Workload Identity Federation with an OIDC or SAML provider, or X.509 certificates |
| Humans needing a service account's rights | **Service account impersonation**, granted and audited, instead of downloading a key |

**Guardrails:**
- Organisation policy to **block key creation** (and key upload), with a documented exception process.
- **One service account per workload**, with least-privilege roles.
- Monitoring for key creation and key use, and regular reports of remaining keys and their age.
- Don't use the default Compute Engine service account for applications.

**What the interviewer is looking for:**
The risk of keys, the keyless option for each environment, impersonation for humans, and organisation-policy guardrails with monitoring.

**Follow-ups:**
- How would you restrict a GitHub workflow to deploying only from the main branch?
- A vendor tool insists on a key. What do you do?

**Red flags:**
- Keys stored as CI secrets as the standard pattern.
- One shared service account for all applications.

### GKE Autopilot or Standard? {#gke-autopilot-vs-standard}

**Level:** Senior

**Model answer:**
| | Autopilot | Standard |
|---|---|---|
| Nodes | Managed by Google, sized from pod requests | You create and manage node pools |
| Billing | Mostly per pod resource requests (CPU, memory, storage) | Per node (VM), whatever the pods use |
| Security | Hardened defaults, some restrictions (for example on privileged pods and host access) | Your choice |
| Operations | Upgrades, scaling and node health handled for you | You plan node upgrades, autoscaling and bin-packing |
| Flexibility | Compute classes for specific hardware (including GPUs), fewer low-level options | Any node configuration, daemonsets, custom kernels |

**Choose Autopilot** as the default for most application platforms: less operational work, no paying for idle node capacity from poor bin-packing, and secure defaults.

**Choose Standard** when you need things Autopilot restricts: privileged workloads, certain security or networking agents, very specific node configurations, or when you can bin-pack so efficiently that paying per node is cheaper.

**Cost thinking:** Autopilot charges for what pods request, so **requests must be right**. Over-requesting wastes money just as idle nodes do in Standard. Standard can be cheaper for dense, steady workloads with good bin-packing, and with committed use discounts on the nodes.

**Either way:** regional clusters for availability, release channels for upgrades, Workload Identity Federation for GKE, private clusters with authorised networks or Private Service Connect for the control plane.

**What the interviewer is looking for:**
The differences in management, billing and flexibility, Autopilot as a default with clear reasons for Standard, and the importance of accurate requests.

**Follow-ups:**
- How would you run a GPU workload on GKE?
- Your Autopilot bill is high. Where do you look first?

**Red flags:**
- Not knowing Autopilot bills on requests.
- Standard clusters with no autoscaling and half-empty nodes.

### How do you design messaging with Pub/Sub? {#pubsub-design}

**Level:** Senior

**Model answer:**
**Basics:** publishers send messages to a **topic**. Each **subscription** gets its own copy of every message. Consumers pull from, or receive pushes from, a subscription.

**Design decisions:**
- **Pull or push:** pull for high-throughput workers that control their own flow (with streaming pull), push for serverless consumers such as Cloud Run. BigQuery and Cloud Storage subscriptions write directly to those services with no code.
- **Delivery semantics:** at-least-once by default, so consumers must be **idempotent** (deduplicate on a message or business id). Exactly-once delivery is available for pull subscriptions within a region, with some throughput cost.
- **Ordering:** off by default. **Ordering keys** give per-key order (for example per customer), but a failing message blocks later messages for that key until it's handled.
- **Acknowledgement deadline:** long enough for processing, extended by the client libraries for slow work.
- **Retries and dead letters:** a retry policy with exponential backoff, and a **dead-letter topic** after a maximum number of attempts, with alerting and a way to replay.
- **Retention and replay:** retain acknowledged messages and use **seek** to replay from a time or snapshot after a bug fix.
- **Filtering:** subscription filters on attributes, so consumers only get what they need.
- **Schemas** for topics (Avro or Protocol Buffers) to validate messages at publish time.

**Monitoring:** oldest unacknowledged message age (the key lag signal), backlog size, dead-letter counts and push error rates.

**What the interviewer is looking for:**
Topics and subscriptions, pull versus push, at-least-once with idempotent consumers, the cost of ordering keys, dead letters and replay, schemas and lag monitoring.

**Follow-ups:**
- How would you guarantee per-account ordering while tolerating bad messages?
- When would you choose Kafka (or Managed Service for Apache Kafka) over Pub/Sub?

**Red flags:**
- Assuming each message arrives exactly once without configuring it.
- No dead-letter topic, so a poison message retries forever.

### How do you control BigQuery cost and performance? {#bigquery-cost-performance}

**Level:** Senior

**Model answer:**
**How you pay:**
- **On-demand:** per amount of data scanned by queries. Simple, but a careless query over a large table is expensive.
- **Capacity (editions):** you pay for slots (compute), with autoscaling and optional commitments. Predictable cost, and query cost no longer depends on bytes scanned.
- **Storage:** active and long-term rates (cheaper for data not modified in 90 days), with logical or physical (compressed) billing models.

**Reduce what queries read:**
- **Partition** large tables by date or an integer range, and set `require_partition_filter`.
- **Cluster** by commonly filtered columns, so BigQuery skips blocks within partitions.
- **Select only needed columns.** BigQuery is columnar, so `SELECT *` reads everything.
- **Materialised views** and pre-aggregated tables for dashboards.
- **BI Engine** (an in-memory acceleration service) for fast, cached dashboard queries in **BI** (business intelligence) tools.

**Guardrails:**
- **Custom quotas** on bytes scanned per user or project per day.
- **Maximum bytes billed** on queries from tools and scheduled jobs.
- **Dry runs** to estimate cost before running, built into tools.
- Monitoring of the top queries and users by cost through `INFORMATION_SCHEMA.JOBS`.

**Choosing on-demand or capacity:** on-demand for modest or spiky use. Capacity when scanning is consistently heavy, many teams share the warehouse, or you need guaranteed performance. Separate reservations for production pipelines and ad hoc analysis stop analysts from slowing critical jobs.

**What the interviewer is looking for:**
Both pricing models, partitioning and clustering, column selection, pre-aggregation, quotas and maximum bytes billed, cost visibility, and when to move to capacity.

**Follow-ups:**
- A dashboard runs a 2 TiB query every 5 minutes. What do you do?
- How would you split slot capacity between teams?

**Red flags:**
- Unpartitioned multi-terabyte tables queried by dashboards.
- No quotas, so one analyst's mistake costs thousands.

### What should you enforce with organisation policies? {#gcp-org-policies}

**Level:** Senior

**Model answer:**
**Organisation policies** constrain resource configuration across the hierarchy, whatever IAM permissions a user has. They complement IAM: IAM controls **who** can act, organisation policies control **what** can be created.

**A common baseline:**
| Constraint | Why |
|---|---|
| Resource locations (`gcp.resourceLocations`) | Data residency: only approved regions |
| Disable service account key creation and upload | Keys are the most common credential leak |
| Restrict external IPs on VMs | No direct internet exposure, use load balancers and Cloud NAT |
| Domain-restricted sharing (`iam.allowedPolicyMemberDomains`) | IAM can only be granted to your organisation's identities |
| Uniform bucket-level access | No object ACLs that bypass IAM |
| Public access prevention on Cloud Storage | No public buckets by accident |
| Skip default network creation | No auto-mode default networks with broad firewall rules |
| Require OS Login | Central control of **SSH** (remote command-line) access to VMs, through IAM |
| Restrict Cloud SQL public IPs | Databases only on private networks |

**Rolling them out:**
- Start with **dry-run** mode where supported, and check existing violations with policy analysis tools before enforcing.
- Apply at the organisation, with **exceptions** at folder or project level for justified cases, recorded with an owner and expiry.
- **Custom constraints** for organisation-specific rules on supported resources.
- Manage policies as code, reviewed like any other change.

**Pair with detection:** Security Command Center and asset inventory for configurations that policies can't express.

**What the interviewer is looking for:**
The difference from IAM, a sensible baseline with reasons, staged rollout with dry runs and exceptions, policies as code, and detection alongside.

**Follow-ups:**
- A team needs a public bucket for website assets. How do you handle it?
- How would you enforce a rule that no built-in constraint covers?

**Red flags:**
- Relying on IAM alone to prevent risky configurations.
- Enforcing everything at once without checking existing violations.

### How do Private Google Access, Private Service Connect and VPC Service Controls differ? {#vpc-service-controls}

**Level:** Senior

**Model answer:**
They solve three different problems:

- **Private Google Access** lets resources **without external IP addresses** reach Google APIs (Cloud Storage, BigQuery and so on). It's a subnet setting, about connectivity, not security.
- **Private Service Connect (PSC)** exposes a service on a **private IP inside your VPC**: Google APIs through a PSC endpoint, managed services (Cloud SQL, partner services), or your own services published to other VPCs. Traffic stays on private addressing, and it avoids peering and overlapping IP problems.
- **VPC Service Controls** creates a **service perimeter** around projects and Google services. API calls that cross the perimeter are blocked even if the caller has valid IAM permissions. That's protection against **data exfiltration**: a stolen credential or a malicious insider can't copy data from a BigQuery dataset inside the perimeter to a bucket in a project outside it.

**Using VPC Service Controls well:**
- Put sensitive data projects (customer data, analytics) inside a perimeter, with the services you want protected.
- Define **access levels** (corporate networks, managed devices) and **ingress and egress rules** for legitimate cross-perimeter flows (a reporting tool, a partner).
- Use **dry-run mode** first: perimeters break things in surprising ways, such as console access, third-party tools and CI pipelines.
- Expect ongoing management: new services and integrations need rules.

**What the interviewer is looking for:**
Distinguishing connectivity (Private Google Access), private exposure (PSC) and exfiltration control (VPC Service Controls), and practical advice for perimeters.

**Follow-ups:**
- A data science team needs to read from the perimeter from a notebook service. How do you allow it?
- Why doesn't IAM alone stop exfiltration?

**Red flags:**
- Thinking Private Google Access is a security control.
- Turning on enforced perimeters without dry runs.

### Design a Google Cloud landing zone for a company moving 30 teams to GCP. {#gcp-landing-zone}

**Level:** Architect

**Model answer:**
(The general landing-zone concepts are in `landing-zone` in Cloud Fundamentals. This is the GCP-specific design.)

**Identity:** Cloud Identity with users and groups synced from the corporate identity provider (for example Microsoft Entra ID) and single sign-on through it. Super admin accounts few, protected with hardware keys, and not used day to day. Access granted to **groups** only.

**Hierarchy:**
- Folders: `production`, `non-production`, `development`, `shared`, `sandbox`, with business-unit folders under production and non-production where teams need separate administration.
- Projects per application per environment, created by a **project factory** (Terraform) that sets the folder, billing, labels, budget, enabled APIs, Shared VPC attachment and baseline IAM.

**Guardrails:** organisation policies (allowed regions, no service account keys, no external VM IPs, domain-restricted sharing, uniform bucket access, no default networks), hierarchical firewall policies, and deny policies for critical protections.

**Networking:** Shared VPC host projects per environment, with central IP planning (including GKE ranges), Cloud Interconnect to the data centres with HA VPN as backup, Cloud NAT, Private Service Connect for Google APIs, Cloud DNS with private zones and forwarding to on-premises DNS.

**Security and logging:**
- Aggregated **log sinks** from the organisation to a central logging project (and BigQuery for analysis), with Data Access logs enabled for sensitive services.
- Security Command Center at the organisation level.
- Cloud KMS with keys in dedicated projects, and customer-managed keys for sensitive data.
- **VPC Service Controls** perimeters around sensitive data projects.

**Billing and cost:** billing export to BigQuery, budgets per project with alerts, labels required by the project factory, and committed use discounts bought centrally.

**Delivery:** the whole foundation as code in a pipeline (Google's enterprise foundations blueprint, or the FAST setup from the Cloud Foundation Fabric project, are good starting points). Teams onboard through a request that runs the **project factory** (automation that creates new projects with the standard setup), with a documented golden path for Cloud Run and GKE services.

**What the interviewer is looking for:**
Identity and groups, folder and project structure with a project factory, organisation policies, Shared VPC with hybrid connectivity, central logging and security, perimeters for sensitive data, cost controls, and everything as code.

**Follow-ups:**
- How would this differ for a regulated bank with data sovereignty requirements?
- How do you give sandbox users freedom without risk?

**Red flags:**
- Projects created by hand and IAM granted to individuals.
- No organisation-level logging.

### When is Spanner worth it? {#when-spanner}

**Level:** Architect

**Model answer:**
**What Spanner offers:** a relational database (SQL, schemas, transactions, secondary indexes) that **scales horizontally** by splitting data across servers, with **strong (external) consistency**, including across regions using TrueTime, and very high availability in multi-region configurations. It has GoogleSQL and PostgreSQL interfaces.

**Worth it when:**
- **Write volume or data size** exceeds what one primary can handle (Cloud SQL or AlloyDB), and you don't want to shard by hand.
- **Multi-region strong consistency** is a real requirement: a global ledger, inventory, or user accounts that must be correct everywhere and survive a region's loss without data loss.
- **Availability targets** are very high, and maintenance windows aren't acceptable.
- You'd otherwise build and run application-level sharding, which costs far more in engineering.

**Not worth it when:**
- The data fits comfortably on Cloud SQL or AlloyDB for the foreseeable future.
- The application depends heavily on PostgreSQL-specific features or extensions.
- Costs at small scale matter: although small instances (in processing units) exist, it's still pricier than a small Cloud SQL instance for small workloads.

**Design differences to plan for:**
- **Primary key design** to spread writes: avoid monotonically increasing keys (use UUIDv4, bit-reversed sequences or hashed prefixes).
- **Interleaved tables** to store children with their parent for locality.
- **Multi-region write latency:** commits need a quorum across regions, so writes are slower than in a single region. Choose the configuration (regional, dual-region, multi-region) by the real need.

**What the interviewer is looking for:**
What Spanner uniquely provides, clear criteria for and against, cost awareness, and the data-modelling differences.

**Follow-ups:**
- How does Spanner achieve consistency across regions?
- How would you migrate a sharded MySQL estate to Spanner?

**Red flags:**
- Spanner chosen for a small app "because it's globally scalable".
- Sequential primary keys in Spanner.

### How do AWS and Azure services map to Google Cloud, and what changes in a migration? {#aws-azure-to-gcp}

**Level:** Architect

**Model answer:**
| Need | AWS | Azure | Google Cloud |
|---|---|---|---|
| Account boundary | Account | Subscription | Project |
| Grouping and policy | Organizations OUs, SCPs | Management groups, Azure Policy | Folders, organisation policies |
| Workload identity | IAM roles | Managed identities | Service accounts (attached), Workload Identity Federation |
| Network | VPC (regional) | VNet (regional) | VPC (**global**), Shared VPC |
| VMs | EC2 | Virtual Machines | Compute Engine |
| Kubernetes | EKS | AKS | GKE |
| Serverless containers | ECS on Fargate, App Runner | Container Apps | Cloud Run |
| Functions | Lambda | Functions | Cloud Run functions |
| Object storage | S3 | Blob Storage | Cloud Storage |
| Relational | RDS, Aurora | Azure SQL, Database for PostgreSQL | Cloud SQL, AlloyDB, Spanner |
| NoSQL | DynamoDB | Cosmos DB | Firestore, Bigtable |
| Warehouse | Redshift | Synapse, Fabric | BigQuery |
| Messaging and streaming | SQS, SNS, EventBridge, Kinesis | Service Bus, Event Grid, Event Hubs | Pub/Sub, Eventarc |
| Data pipelines | Glue, EMR | Data Factory, Databricks | Dataflow, Dataproc |
| Monitoring | CloudWatch | Monitor | Cloud Monitoring and Logging |
| Keys and secrets | KMS, Secrets Manager | Key Vault | Cloud KMS, Secret Manager |
| Edge | CloudFront, Global Accelerator | Front Door | Global load balancer, Cloud CDN, Cloud Armor |
| Private connectivity | Direct Connect | ExpressRoute | Cloud Interconnect |

**What actually changes in a migration:**
- **The project and IAM model:** inherited allow policies on a hierarchy rather than AWS's per-account policies. Redesign permissions, don't translate them line by line.
- **Global networking:** one VPC across regions changes IP planning and firewall design.
- **Messaging semantics:** Pub/Sub's subscriptions combine what SQS and SNS do separately, with different ordering and retry behaviour.
- **Analytics:** BigQuery's serverless, per-scan model changes how data teams work and pay.
- **Managed service gaps:** some services have no exact match, so check features (for example DynamoDB streams versus Firestore and Bigtable change streams).
- **Infrastructure as code:** Terraform works across all three, but modules must be rewritten for each provider.

**What the interviewer is looking for:**
An accurate mapping, plus the conceptual differences (hierarchy and IAM, global VPC, messaging, BigQuery) that make a migration more than renaming services.

**Follow-ups:**
- How would you move a DynamoDB-based service to GCP?
- What's the hardest part of moving AWS IAM to GCP?

**Red flags:**
- Treating a migration as a one-to-one service swap.
- Not knowing that GCP VPCs are global.

### How would you reduce a large Google Cloud bill? {#gcp-cost-model}

**Level:** Architect

**Model answer:**
**First, see where it goes:** billing export to BigQuery, broken down by project, service, SKU and label. Usually a few services (Compute Engine and GKE, BigQuery, Cloud Storage, network egress, Cloud SQL) make up most of it.

**Compute (Compute Engine, GKE, Cloud Run):**
- **Rightsize** using recommender data. Idle and oversized VMs are common.
- **Sustained use discounts** apply automatically to eligible machine types that run most of the month. Newer machine families may not get them, so compare total cost.
- **Committed use discounts** for the steady base: resource-based for specific machine resources, spend-based (flexible) across Compute Engine, GKE and Cloud Run.
- **Spot VMs** for fault-tolerant batch, CI and stateless workers.
- **GKE:** Autopilot requests set correctly, or node autoscaling and bin-packing in Standard. Scale non-production down at night.
- **Cloud Run:** minimum instances only where cold starts matter, and right-sized CPU and memory.

**BigQuery:** partitioning and clustering, `require_partition_filter`, avoiding `SELECT *`, custom quotas, and moving heavy steady usage to capacity pricing with reservations.

**Storage:** lifecycle rules or Autoclass for colder classes, deleting old snapshots and unattached disks, choosing regional rather than multi-region where availability needs allow.

**Network:** egress between regions and to the internet is often a surprise. Keep chatty services in the same region, use Cloud CDN, check the network tier, and use Private Service Connect rather than routing through NAT where it reduces traffic.

**Databases:** rightsize Cloud SQL, use committed use discounts for steady instances, and turn off non-production instances out of hours.

**Make it last:** labels required by the project factory, showback per team, budgets with alerts (and automated responses for sandboxes), unit-cost metrics per product, and a regular review of the top cost changes.

**What the interviewer is looking for:**
Visibility first, the GCP-specific discount types and their limits, Spot, BigQuery and storage levers, network egress, and lasting governance.

**Follow-ups:**
- How do you decide how much to commit to?
- Egress costs doubled after a new region launch. How do you investigate?

**Red flags:**
- Buying 3-year commitments before rightsizing.
- Ignoring BigQuery and network egress.

### Design a streaming analytics pipeline on Google Cloud. {#gcp-streaming-analytics}

**Level:** Architect

**Model answer:**
**Example:** clickstream and order events from web and mobile apps, needed in dashboards within a minute and in a warehouse for analysis.

**Pipeline:**
1. **Ingestion:** apps send events to a collection API (Cloud Run) that validates them and publishes to **Pub/Sub** topics, with schemas enforced on the topics. Backend services publish order events directly.
2. **Processing:** **Dataflow** streaming pipelines (Apache Beam) read from Pub/Sub subscriptions, parse and enrich events (join with reference data, sessionise, deduplicate by event id), and handle late data with windows and watermarks. Bad records go to a dead-letter table for inspection.
3. **Storage:** Dataflow writes to **BigQuery** through the Storage Write API, into tables partitioned by event date and clustered by common filters. For simple cases with no transformation, a **BigQuery subscription** writes Pub/Sub messages straight into a table, with no pipeline to run.
4. **Raw archive:** a Cloud Storage subscription or Dataflow branch writes raw events to Cloud Storage for replay and reprocessing.
5. **Serving:** BI tools on BigQuery, with materialised views or BI Engine for dashboards. Low-latency lookups (for example per-user features) can go to Bigtable.
6. **Batch and modelling:** transformations in SQL (for example with Dataform or dbt) on a schedule.
7. **Governance:** Dataplex or a data catalogue for metadata and quality checks, policy tags for column-level security on personal data, and VPC Service Controls around the data projects.

**Operations:** monitor Pub/Sub oldest unacknowledged message age, Dataflow system lag and data freshness, and BigQuery slot usage. Use Dataflow's update and drain options to change pipelines without losing data.

**Trade-offs:** Dataflow is powerful but adds a pipeline to run. Use BigQuery subscriptions and SQL transformations where they're enough. Cost comes mainly from Dataflow workers, BigQuery storage and queries, so partitioning and pre-aggregation matter.

**What the interviewer is looking for:**
Pub/Sub with schemas, Dataflow for enrichment, deduplication and late data, BigQuery with partitioning, simpler paths where possible, raw archive for replay, governance and freshness monitoring.

**Follow-ups:**
- How do you handle duplicate events from mobile clients that retry?
- How would you reprocess a month of events after a bug?

**Red flags:**
- Streaming inserts into an unpartitioned table with no deduplication.
- No way to replay raw events.

### How do you serve a global application with Google Cloud load balancing? {#gcp-global-load-balancing}

**Level:** Architect

**Model answer:**
**The global external Application Load Balancer** gives **one anycast IP address** worldwide. Users connect to the nearest Google edge location, TLS terminates there, and traffic travels over Google's network to the **nearest healthy backend** with capacity.

**Building on it:**
- **Backends in several regions:** Cloud Run services (through serverless network endpoint groups), GKE (through container-native endpoint groups) or managed instance groups. If a region is unhealthy or full, traffic moves to the next nearest automatically.
- **Cloud Armor** for WAF rules, rate limiting, bot management and DDoS protection at the edge.
- **Cloud CDN** for cacheable content.
- **URL maps** for routing by host and path, traffic splitting for canaries, and header-based routing.
- **Managed certificates** for TLS.

**Data is the hard part:** the load balancer spreads requests globally, but each region's backend needs data:
- **Read-heavy:** regional read replicas (Cloud SQL), caches per region, or Firestore and Spanner multi-region configurations.
- **Write-heavy and global:** Spanner multi-region for strong consistency, or route users to a home region for writes.
- **Stateless where possible**, with sessions in tokens or a regional store.

**Failure and testing:** health checks per backend, capacity settings so overflow goes to other regions, and regular tests that remove a region from service.

**Compared with DNS-based global routing:** anycast avoids DNS caching delays when failing over, and gives one IP for allowlisting.

**What the interviewer is looking for:**
Anycast and edge termination, multi-region backends with automatic failover and overflow, Cloud Armor and CDN, routing features, and data design as the real constraint.

**Follow-ups:**
- How would you keep EU users' requests in the EU?
- How would you roll out a new version to 5% of traffic?

**Red flags:**
- Assuming global load balancing solves multi-region data.
- One region behind a global load balancer, called "global".

### A deployment fails with "Permission denied". How do you debug it in Google Cloud? {#debug-gcp-permission-denied}

**Level:** Architect

**Model answer:**
**1. Identify exactly who and what:**
- The **principal** actually making the call: often a service account (the pipeline's, or the service agent of a Google service), not the person who started the deployment.
- The **permission** and the **resource**: the error usually names the permission (`run.services.create`) and resource. **Cloud Audit Logs** show denied calls with the principal, method and resource.

**2. Check IAM allow policies on the hierarchy:**
- Use **Policy Troubleshooter** with the principal, resource and permission. It shows which bindings at which level (organisation, folder, project, resource) grant or don't grant it, including conditions.
- Common causes: the role was granted on the wrong project, a condition doesn't match (tags, resource name), group membership hasn't propagated, or the pipeline needs **`iam.serviceAccounts.actAs`** (Service Account User) on the runtime service account it deploys with.

**3. Check deny policies:** a deny policy can block a permission despite allows. Policy Troubleshooter includes them.

**4. Check organisation policies:** if the request violates a constraint (a disallowed region, an external IP, a key creation), the error mentions the constraint. That's not fixed with IAM.

**5. Check VPC Service Controls:** errors mentioning a perimeter or "request is prohibited by organization's policy" mean the call crosses a perimeter. The VPC Service Controls troubleshooter and audit logs show the perimeter and the missing ingress or egress rule.

**6. Check the API and service agents:** the API may not be enabled in the project, or a Google-managed service agent may lack a role it needs (for example to use a KMS key for encryption).

**Fix at the right level:** grant the narrowest role to the right principal at the right scope, through infrastructure as code. Don't grant Owner or Editor to make it go away.

**What the interviewer is looking for:**
Identifying the real principal, using audit logs and Policy Troubleshooter, checking allow and deny policies, organisation policies, VPC Service Controls, API enablement and service agents, and fixing narrowly.

**Follow-ups:**
- The same pipeline works in staging but not production. Where do you look?
- What is a service agent?

**Red flags:**
- Granting Editor to the pipeline's service account.
- Not considering organisation policies or perimeters.

## Cheat Sheet

### Foundations
- **Hierarchy** — organisation → folders → projects. IAM and organisation policies inherit downwards.
- **Projects** — the boundary for resources, APIs, quotas and billing. One per application per environment.
- **IAM** — basic roles (avoid), predefined roles (default), custom roles. Allow policies are a union. Deny policies override.
- **Organisation policies** — constrain what can be configured: regions, keys, external IPs, sharing domains.
- **Keyless workloads** — attached service accounts, Workload Identity Federation for GKE, and for CI or other clouds.
- **VPC** — global network, regional subnets. Shared VPC: host project and service projects.

### Services
- **Cloud Run** — serverless containers, scale to zero, services and jobs. The default for stateless work.
- **GKE Autopilot vs Standard** — Google-managed nodes billed on pod requests vs your node pools.
- **Database choice** — Cloud SQL by default, AlloyDB for heavy PostgreSQL, Spanner for horizontal scale and global consistency, Firestore for apps, Bigtable for huge key-based throughput.
- **Pub/Sub** — topics and subscriptions, at-least-once, ordering keys, dead-letter topics, seek to replay.
- **BigQuery** — on-demand per data scanned or capacity slots. Partition, cluster, avoid `SELECT *`.
- **Private access** — Private Google Access (connectivity), Private Service Connect (private IPs), VPC Service Controls (exfiltration perimeter).

### Revisit
- **GCP VPC scope** — global, unlike regional AWS VPCs and Azure VNets.
- **Why block service account keys?** — long-lived credentials that leak. Use attached accounts and federation.
- **Budgets** — alert, they don't cap spending.
- **Data Access audit logs** — off by default for most services. Turn on for sensitive data.
- **Cost discounts** — sustained use (automatic, eligible machines), committed use (resource or spend), Spot VMs.
- **Bigtable row keys** — don't start with a timestamp, or writes hit one node.
- **Permission denied** — find the real principal, Policy Troubleshooter, deny and organisation policies, perimeters, actAs.

## Further Reading

- [Google Cloud Well-Architected Framework](https://cloud.google.com/architecture/framework) — Google's guidance on system design, security, reliability, cost and operations.
- [Enterprise foundations blueprint](https://cloud.google.com/architecture/security-foundations) — a reference landing zone with Terraform code.
- [Cloud Foundation Fabric (FAST)](https://github.com/GoogleCloudPlatform/cloud-foundation-fabric) — Terraform modules and a staged landing-zone setup.
- [Resource hierarchy overview](https://cloud.google.com/resource-manager/docs/cloud-platform-resource-hierarchy) — organisations, folders and projects, and how policies inherit.
- [IAM overview](https://cloud.google.com/iam/docs/overview) — principals, roles, allow and deny policies.
- [Is my app a good fit for Cloud Run?](https://cloud.google.com/run/docs/fit-for-run) — what Cloud Run suits, and when to use GKE or Compute Engine instead.
- [About GKE modes of operation](https://cloud.google.com/kubernetes-engine/docs/concepts/choose-cluster-mode) — Autopilot and Standard compared.
- [BigQuery: control costs](https://cloud.google.com/bigquery/docs/best-practices-costs) — partitioning, clustering, quotas and pricing models.
- [Compare AWS and Azure services to Google Cloud](https://cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison) — Google's service mapping table.
