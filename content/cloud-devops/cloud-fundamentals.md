---
id: cloud-fundamentals
title: "Cloud Fundamentals"
group: cloud-devops
tags: [cloud, iaas, paas]
level: Foundation
estimatedMinutes: 45
related: [azure, finops]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Cloud computing** means renting computing resources (servers, storage, databases, networks and ready-made services) from a provider such as AWS, Azure or Google Cloud. You get them **on demand**, set them up yourself, scale them up and down as needed, and **pay for what you use**. The real value isn't cheaper servers: it's speed, ready-made managed services, and **elasticity** (adding or removing capacity in minutes).
- **Service models** trade control for convenience. From most control to least: **IaaS** (rented virtual machines) → containers → **PaaS** (a platform that runs your code) → **serverless** (functions that run on demand) → **SaaS** (complete applications). Move up the stack unless you have a reason not to.
- Under the **shared responsibility model**, the provider secures the cloud itself, and you secure what you put in it: identities, data, configuration and code. Most cloud breaches come from customers' own misconfigurations.
- Design for failure using **regions** (geographic locations) and **availability zones** (separate data centres within a region). Spread across zones for high availability. Use several regions for disaster recovery or to be close to users worldwide, when it's justified.
- Cost, security and reliability are architecture concerns from day one: **landing zones** (pre-built, secure account setups), identity-first security, **tagging** resources by owner and purpose, and the **Well-Architected** review frameworks.

## Core Concepts

### Why this matters

Before the cloud, getting a new server meant a purchase order, weeks of delivery and someone racking it in a data centre. Now a developer can create a database, a cluster of servers and a global content network in minutes, from code. That speed is the point. But it also means a single misconfigured setting can expose data to the internet, and a forgotten resource can quietly cost thousands a month. This topic covers the core building blocks and the decisions every cloud design starts with.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Virtual machine (VM) | A software-based computer running on shared physical hardware. |
| IaaS / PaaS / SaaS | Infrastructure, Platform and Software "as a service": renting VMs, renting a platform that runs your code, or using a complete application. |
| Serverless / FaaS | Running code as functions that start on demand, with no servers to manage (**FaaS**: functions as a service). |
| Container | A lightweight, portable package of an application and everything it needs to run. |
| Managed service | A service the provider operates for you, such as a managed database that's patched and backed up automatically. |
| Region / availability zone (AZ) | A **region** is a geographic area with several data centres. An **AZ** is one of those data centres (or a group), with its own power and network. |
| IAM | Identity and access management: who (people or software) may do what to which resources. |
| Virtual network (VPC / VNet) | Your own private network inside the cloud, split into **subnets**. |
| Egress | Data leaving the provider's network, such as downloads by users. Usually charged per GB. |
| SLA | Service level agreement: the provider's availability promise, backed by service credits if missed. |
| Infrastructure as code (IaC) | Defining cloud resources in version-controlled files (Terraform, Bicep, CloudFormation) instead of clicking in a console. |

### Essential characteristics (the NIST definition)

The US National Institute of Standards and Technology (NIST) defines cloud computing by five characteristics:
- **On-demand self-service:** you create resources yourself, without asking anyone.
- **Broad network access:** everything is reachable over the network.
- **Resource pooling:** many customers share the same physical hardware.
- **Rapid elasticity:** capacity grows and shrinks quickly with demand.
- **Measured service:** usage is metered and billed.

The consequences for architects: infrastructure becomes **software** (controlled through APIs and infrastructure as code), capacity becomes a **variable cost**, and individual components failing is **expected**, not exceptional.

### Service models

Each model hands more of the work to the provider:

| Model | You manage | Provider manages | Examples |
|---|---|---|---|
| **IaaS** (infrastructure as a service) | Operating system, runtime, app, data, scaling, patching | Hardware, virtualisation, network | VMs (AWS EC2, Azure VMs, Google Compute Engine) |
| **Containers** (CaaS, containers as a service) | Container images, the app, and some cluster configuration | The **control plane** (the cluster's management layer), and partly the **nodes** (worker machines) | AKS, EKS, GKE (managed Kubernetes on Azure, AWS and Google), ECS, Azure Container Apps, Cloud Run |
| **PaaS** (platform as a service) | The app and its data | Operating system, runtime, scaling, patching | Azure App Service, AWS Elastic Beanstalk, managed databases |
| **Serverless / FaaS** | Functions and their configuration | Everything else. Scales to zero when idle | AWS Lambda, Azure Functions, Google Cloud Functions |
| **SaaS** (software as a service) | Configuration and data | The whole application | Microsoft 365, Salesforce, Stripe |

### Shared responsibility

**The problem:** when something goes wrong in the cloud, is it the provider's job or yours? The **shared responsibility model** draws the line:

```text
Customer:  data • identities & access • application code • OS/runtime (IaaS) • network config • encryption choices
Shared:    patching (depends on model) • configuration of managed services • logging/monitoring setup
Provider:  physical data centres • hardware • hypervisor • global network • managed service internals
```

(The **hypervisor** is the software that runs virtual machines on physical hardware.)

The higher up the stack, the less you manage, but **identity, data and configuration are always yours**. The classic customer-side failures are storage left publicly readable, **over-privileged IAM roles** (identities allowed to do far more than they need) and leaked access keys.

### Global infrastructure

- **Region:** a geographic area with multiple data centres (for example "UK South" on Azure, or `us-east-1` on AWS). Choose by latency to users, **data residency** (laws on where data may be stored), which services are available there, and price.
- **Availability zone (AZ):** one or more physically separate data centres within a region, each with independent power, cooling and networking, connected by fast links. Deploying across AZs survives the loss of a data centre.
- **Edge locations**, also called CDN **points of presence (PoPs)**: smaller sites around the world that cache content and handle connections close to users.
- **Paired regions** (Azure's term for a region's designated disaster-recovery partner), or the provider's guidance on choosing a second region.

### Storage types

- **Block storage** (AWS EBS, Azure Managed Disks): a virtual hard disk attached to one VM. Low latency. Used for databases and operating system disks.
- **File storage** (AWS EFS, Azure Files): a shared network file system (using the **NFS** or **SMB** protocols) mounted by many machines. Used for older applications that need shared files.
- **Object storage** (AWS S3, Azure Blob Storage, Google Cloud Storage): files ("objects") stored in **buckets** and accessed over HTTP. Practically unlimited, cheap and extremely durable (copies kept across devices and zones), with **tiers** from hot (frequently read) to archive (rarely read, cheapest). Used for images, backups and **data lakes** (large stores of raw data for analysis).

### Networking basics

- **Virtual network (VPC on AWS and Google, VNet on Azure):** your private network, divided into **subnets**. **Public** subnets hold things reachable from the internet (load balancers); **private** subnets hold applications and databases. **Route tables** decide where traffic goes, and a **NAT gateway** lets machines in private subnets reach the internet for outbound calls without being reachable from it.
- **Security groups** (AWS) **and NSGs** (network security groups, Azure): firewall rules per resource or subnet, with incoming traffic denied unless allowed. They're **stateful**: replies to allowed traffic are let back in automatically. AWS security groups can only allow; Azure NSGs can also deny.
- **Private endpoints / PrivateLink:** reach managed services (databases, storage) over private addresses inside your network instead of over the public internet.
- **Load balancers** spread traffic across instances. **L4** load balancers work on network connections (TCP). **L7** load balancers understand HTTP, so they can route by URL path, decrypt HTTPS (**TLS termination**) and apply a **WAF** (web application firewall, which blocks common attacks).
- **Hybrid connectivity** links the cloud to your own data centres: a **site-to-site VPN** over the internet, or a dedicated private line (Azure ExpressRoute, AWS Direct Connect).

### Pricing models

- **On-demand / pay-as-you-go:** the most flexible, and the highest price per unit.
- **Commitments:** **reserved instances** or **savings plans** commit you to a level of use for 1–3 years, in exchange for large discounts. Good for steady, predictable baseline usage.
- **Spot / preemptible:** spare capacity at deep discounts, which the provider can take back at short notice. Good for batch jobs, CI build machines, and workers that can stop cleanly.
- **Serverless / per-request:** pay per call, per request or per "GB-second" (memory multiplied by run time). Cheap at low or bursty volume, and can become expensive at constant high volume.
- **Hidden costs:** **data egress**, traffic between zones and regions, NAT gateway processing fees, log storage, and idle resources nobody turned off.

### Well-Architected pillars

AWS, Azure and Google each publish a **Well-Architected Framework**: a checklist for reviewing a workload. The common pillars are **operational excellence, security, reliability, performance efficiency and cost optimisation**. AWS and Google also have a **sustainability** pillar. Use them as review checklists for each workload.

### Worked example: what does the SLA chain add up to?

A checkout runs in one region. Each component's provider SLA (illustrative, but typical) is:

| Component | SLA | Allowed downtime per month |
|---|---|---|
| CDN | 99.99% | 4.4 min |
| Regional load balancer | 99.99% | 4.4 min |
| App tier (multi-AZ) | 99.95% | 21.9 min |
| Managed database (multi-AZ) | 99.99% | 4.4 min |
| Managed cache | 99.9% | 43.8 min |
| Third-party payment API | 99.9% | 43.8 min |

If a request needs **every** component (a serial chain), the availabilities multiply:

0.9999 × 0.9999 × 0.9995 × 0.9999 × 0.999 × 0.999 ≈ **99.72%**, or about **2 hours of downtime a month**. That's worse than any single component.

Two design moves change the answer:
1. **Take components off the critical path.** If the cache is optional (fall back to the database, which is sized for it) and the payment is taken asynchronously (accept the order, charge it from a queue), the chain is CDN, load balancer, app and database: ≈ **99.92%**, about 35 minutes a month.
2. **Add redundancy in parallel.** Two independent regions, each with load balancer, app and database (≈ 99.93% each), fail together only if both fail: 1 − (0.0007)² ≈ 99.99995%. But the CDN or global DNS in front is still one serial component, so the total is capped near **99.99%**. The global entry point becomes the limit.

What this doesn't tell you:
- **An SLA isn't a prediction.** It's a promise backed by **service credits** (a refund of part of that service's bill), and it says nothing about your business's losses. Real availability is often better, sometimes worse.
- **Failures aren't independent.** A bad deploy, an expired certificate or a shared identity provider takes out "redundant" copies together. Most outages come from your own changes, which no provider SLA covers.
- **Parallel redundancy only counts if failover works.** It has to be automatic, or at least tested, and the surviving side needs the capacity to take the full load.

## How It Works

A highly available deployment in one region: a CDN and a load balancer in front, application instances in three availability zones, a database with a synchronous standby in a second zone, and backups copied to another region. The sequence shows what happens when one zone fails.

High-availability web workload in one region across three AZs:

```mermaid
flowchart TB
  U["Users"] --> CDN["CDN / edge"]
  CDN --> LB["Regional L7 load balancer + WAF"]
  subgraph Region["Region (e.g. UK South)"]
    subgraph AZ1["AZ 1"]
      A1["App instances"]
      DB1[("DB primary")]
    end
    subgraph AZ2["AZ 2"]
      A2["App instances"]
      DB2[("DB synchronous standby")]
    end
    subgraph AZ3["AZ 3"]
      A3["App instances"]
    end
    OBJ[("Object storage: zone-redundant")]
  end
  LB --> A1
  LB --> A2
  LB --> A3
  A1 --> DB1
  A2 --> DB1
  A3 --> DB1
  DB1 -. "replication" .-> DB2
  A1 --> OBJ
  BK[("Backups copied to a second region")]
  DB1 -. "backups" .-> BK
```

An AZ outage removes a third of app capacity (autoscaling replaces it) and, if the primary was there, the database fails over to the standby in another AZ — typically within a minute or two for managed databases.

### What happens when an availability zone fails

```mermaid
sequenceDiagram
  participant LB as Load balancer
  participant A1 as App in AZ 1
  participant A23 as App in AZ 2 and 3
  participant AS as Autoscaling
  participant DB as Managed database
  %% step: AZ 1 loses power. The load balancer's health checks to the instances there start failing.
  %% step: After a few failed checks, the load balancer marks them unhealthy and sends all traffic to AZ 2 and 3.
  %% step: The remaining instances are now running hot: they carry the whole load. This is why each AZ needs headroom.
  %% step: Autoscaling sees the lost capacity and the higher CPU, and launches replacements in the healthy zones.
  %% step: The database primary was in AZ 1. The managed service detects it's gone and promotes the synchronous standby in AZ 2, typically within a minute or two.
  %% step: The database's DNS name now points to the new primary. Connections that were open to the old one fail.
  %% step: The app's connection pool retries with backoff, resolves the name again and reconnects. Requests that failed during the switch were retried or returned an error to the user.
  %% step: New instances pass their health checks and join the pool. Capacity is back to normal while AZ 1 is still down.
  LB->>A1: Health checks fail
  LB->>A23: Route all traffic here
  Note over A23: Running hot on two zones
  AS->>A23: Launch replacement instances
  Note over DB: Standby in AZ 2 promoted
  DB-->>A23: Old connections dropped
  A23->>DB: Reconnect with backoff
  A23-->>LB: New instances healthy
```

Nothing in this sequence needs a person, but every step is a setting someone chose: health check intervals, spare capacity per zone, automatic failover, connection retry behaviour and DNS caching. Test it by simulating the loss of a zone, for example with AWS Fault Injection Service or Azure Chaos Studio, before a real one does.

## When to Use / Trade-offs

| Compute option | Use when | Avoid when | Trade-off |
|---|---|---|---|
| VMs (IaaS) | Lift-and-shift, special OS needs, licensing constraints | New apps that fit managed platforms | Full control; full patching and ops burden |
| Managed Kubernetes | Many services, need portability and rich ecosystem, platform team exists | Small teams with few services | Powerful; significant operational complexity |
| Container PaaS (Container Apps, Cloud Run, ECS Fargate) | Containerised services without managing clusters | Need deep Kubernetes customisation | Simpler; fewer knobs |
| App PaaS (App Service, Beanstalk) | Standard web apps/APIs | Unusual runtimes or networking | Fast; opinionated |
| Functions / serverless | Event-driven, spiky or low-volume workloads, glue | Long-running, latency-critical with cold-start sensitivity, sustained high volume | Scales to zero; cold starts, limits, cost at scale |
| SaaS | Non-differentiating capabilities | Core differentiators | Fastest; least control, vendor dependency |

## Common Pitfalls & Anti-patterns

- **Lift-and-shift and stop** — VMs moved as-is, then run 24/7 at on-demand prices: higher cost than the data centre, none of the benefits.
- **Single-AZ production** — one data-centre failure takes everything down.
- **Click-ops** — resources created by hand in the portal; no reproducibility, drift, no review.
- **Over-privileged identities and long-lived keys** — access keys in repos, `*:*` policies, shared admin accounts.
- **Public by accident** — storage buckets, databases or management ports exposed to the internet.
- **Ignoring egress and cross-AZ costs** — chatty architectures across zones/regions and data transfer out.
- **No tagging or ownership** — nobody knows who owns the £20k/month cluster.
- **Multi-cloud by default** — doubled complexity for theoretical portability.
- **Assuming the provider does backups and DR for you** — managed services have options; you must configure and test them.

## Real-world Scenario

**Context:** A mid-size insurer moved 120 applications from its data centre to the cloud in 9 months by rehosting VMs. A year later, cloud cost was 35% higher than the old data centre, two outages happened when a single-AZ database VM failed, and security flagged 40 storage accounts with public access.

**Decision:** Established a **landing zone** (management groups/accounts per environment, policy guardrails denying public storage and requiring encryption and tags, central logging, hub-and-spoke networking with private endpoints). Rightsized VMs, bought commitments for the steady baseline, scheduled non-production shutdowns, and moved databases to managed services with zone redundancy. Prioritised replatforming the top 15 applications by cost and change frequency to PaaS/containers.

**Outcome:** Within six months cost fell 30% (below the original data-centre run-rate), there were no further single-AZ outages, and policy guardrails prevented new public storage entirely. Teams on PaaS deployed several times a week instead of monthly.

**What I'd do differently:** Build the landing zone and guardrails *before* the migration and plan the "optimise" phase into the migration programme budget — rehost is a stepping stone, not the destination.

## Interview Questions

### Explain IaaS, PaaS, SaaS and serverless with examples. {#service-models}

**Level:** Foundation

**Model answer:**
They differ in how much of the stack you manage:
- **IaaS:** you rent virtual machines, disks and networks; you manage the OS, runtime, patching and scaling (Azure VMs, EC2).
- **PaaS:** you deploy code or containers; the provider runs the OS, runtime and scaling (Azure App Service, Container Apps, managed PostgreSQL).
- **Serverless/FaaS:** you supply functions triggered by events; the provider handles everything including scaling to zero, billing per execution (Lambda, Azure Functions). "Serverless" also describes managed services with per-use billing (DynamoDB, S3).
- **SaaS:** a complete application you configure and use (Microsoft 365, Salesforce, Stripe).

The trade-off is **control vs operational burden and speed**. Default to the highest level that meets your requirements; drop down for specific needs (special OS, licensing, performance tuning, unusual networking).

**What the interviewer is looking for:**
Correct definitions, examples, and the control-vs-convenience trade-off with a sensible default.

**Follow-ups:**
- Where do containers on Kubernetes sit?
- When would you choose IaaS for a new application?

**Red flags:**
- Thinking serverless means "no servers exist".
- Choosing IaaS by default.

### What is the shared responsibility model? {#shared-responsibility}

**Level:** Foundation

**Model answer:**
Security and operations responsibilities are split between provider and customer:
- **Provider ("security of the cloud"):** physical data centres, hardware, hypervisor, global network, and the internals of managed services.
- **Customer ("security in the cloud"):** identities and access, data (classification, encryption choices, backups), application code, configuration of every service, network rules, and OS/runtime patching on IaaS.

The split shifts with the service model: on IaaS you patch the OS; on PaaS the provider does; on SaaS you mostly own identity, data and configuration. **Identity, data and configuration are always yours** — and most real-world cloud incidents (public buckets, leaked keys, over-privileged roles) are customer-side.

**What the interviewer is looking for:**
The split, how it varies by service model, and the constant customer responsibilities.

**Follow-ups:**
- Who is responsible for backups of a managed database?
- How would you detect misconfigurations at scale?

**Red flags:**
- "The cloud provider handles security."
- Not knowing that configuration is the customer's job.

### What are regions and availability zones, and how do you use them? {#regions-azs}

**Level:** Foundation

**Model answer:**
- A **region** is a geographic location with multiple data centres. Regions are largely independent, so a regional outage doesn't affect others. Choose regions for latency to users, data residency/legal requirements, service availability and price.
- An **availability zone** is one or more physically separate data centres within a region, with independent power, cooling and networking, connected by low-latency links (typically a few ms or less).

Usage:
- **High availability:** spread instances across at least two (ideally three) AZs behind a load balancer; use zone-redundant managed services (databases with standby in another AZ, zone-redundant storage).
- **Disaster recovery and global latency:** deploy to a second region — backups and replication to recover from a regional failure, or active-active for global users — at higher cost and complexity.

Note cross-AZ data transfer often costs money and adds latency; design chatty paths carefully.

**What the interviewer is looking for:**
Definitions, HA via multi-AZ, DR/latency via multi-region, and awareness of costs.

**Follow-ups:**
- Do all services support zone redundancy?
- When is multi-region worth it?

**Red flags:**
- Single-AZ production for important workloads.
- Assuming multi-region is required for availability in every case.

### What are block, file and object storage, and when do you use each? {#storage-types}

**Level:** Foundation

**Model answer:**
- **Block storage:** virtual disks attached to a VM (usually one at a time); low latency, the OS formats it with a file system. Used for OS disks and self-managed databases. Examples: EBS, Azure Managed Disks.
- **File storage:** a managed network file system (NFS/SMB) shared by many machines. Used for legacy apps needing shared files, content management, home directories. Examples: EFS, Azure Files.
- **Object storage:** objects (file + metadata) in buckets/containers accessed over HTTP APIs; massively scalable, very durable, cheap, with lifecycle tiers (hot → cool → archive). Used for static web assets, media, backups, logs, data lakes. Examples: S3, Azure Blob Storage, GCS.

Rules of thumb: object storage by default for unstructured data; block for databases and VMs; file only when an application genuinely needs a shared file system. Secure object storage carefully — private by default, access via signed URLs or identities, never public by accident.

**What the interviewer is looking for:**
Clear distinctions, use cases, and security awareness for object storage.

**Follow-ups:**
- How would you serve user-uploaded images securely?
- What are storage lifecycle policies?

**Red flags:**
- Mounting object storage as a file system for database files.
- Public buckets for convenience.

### How do you design a highly available application within one region? {#high-availability}

**Level:** Senior

**Model answer:**
- **No single points of failure:** at least two instances of each stateless tier across **multiple AZs** behind a load balancer with health checks; autoscaling to replace failed instances and absorb load.
- **Stateless app tier:** sessions in a distributed store or tokens; files in object storage; so any instance can serve any request.
- **Data tier:** managed database with synchronous standby in another AZ and automatic failover; zone-redundant storage; caches with replicas.
- **Graceful degradation:** timeouts, retries with jitter, circuit breakers; non-critical features fail softly.
- **Deployments that don't cause outages:** rolling/blue-green with health checks, database migrations compatible with old and new code.
- **Capacity headroom:** if one AZ is lost, the remaining AZs must carry the load (N+1 thinking).
- **Observability and testing:** SLOs, alerts, and failure testing (terminate instances, simulate AZ loss).

Target numbers depend on the SLO: 99.9% is achievable with multi-AZ design; 99.99% usually needs multi-region and very disciplined operations.

**What the interviewer is looking for:**
Multi-AZ redundancy at every tier, statelessness, managed failover, headroom, safe deployments and testing.

**Follow-ups:**
- What's the cost of multi-AZ, and is it always worth it?
- How do you test an AZ failure?

**Red flags:**
- Only redundancy at the app tier, single database instance.
- Ignoring capacity after losing a zone.

### Explain cloud pricing models and how you'd reduce the cost of a steady workload. {#pricing-models}

**Level:** Senior

**Model answer:**
Models:
- **On-demand:** pay per second/hour; flexible, most expensive per unit.
- **Commitment discounts:** reserved instances or savings plans for 1 or 3 years, typically large discounts for predictable baseline usage; savings plans are more flexible across instance types.
- **Spot/preemptible:** spare capacity at deep discounts, reclaimable at short notice — for fault-tolerant batch, CI, rendering, stateless workers.
- **Per-request/serverless:** pay per invocation and duration; ideal for spiky or low workloads.

For a steady workload:
1. **Rightsize** first (CPU/memory utilisation data; modern instance families are often cheaper per unit of performance).
2. **Turn off what isn't needed** (non-production at night/weekends).
3. **Commit** for the stable baseline (savings plans/reservations), leave peaks on-demand or autoscaled.
4. **Use spot** for interruptible parts.
5. **Optimise storage and data transfer:** lifecycle tiers, delete orphaned disks/snapshots, reduce egress and cross-AZ chatter, review NAT and logging costs.
6. **Managed services** where they reduce total cost including people time.

Do it continuously with tagging, cost allocation and budgets (FinOps).

**What the interviewer is looking for:**
Knowledge of models, an ordered optimisation approach (rightsize before committing), and hidden cost awareness.

**Follow-ups:**
- Why rightsize before buying reservations?
- How would you run production workloads on spot safely?

**Red flags:**
- Buying 3-year reservations for unproven workloads.
- Ignoring data transfer costs.

### Describe the core building blocks of cloud networking. {#cloud-networking}

**Level:** Senior

**Model answer:**
- **Virtual network (VPC/VNet):** your private IP address space in a region, split into **subnets** (public for load balancers and gateways, private for apps and data). Plan the **CIDR ranges** (the blocks of addresses, written like `10.0.0.0/16`) so they don't overlap with your on-premises and other networks.
- **Routing:** route tables; **NAT gateways** for outbound internet from private subnets; internet gateway for public subnets.
- **Security:** security groups/NSGs (stateful rules, inbound denied by default; AWS security groups are allow-only, Azure NSGs also allow deny rules), network ACLs, firewalls in a hub; **WAF** on internet-facing L7 endpoints.
- **Private access to services:** private endpoints/PrivateLink so databases, storage and other PaaS are reachable only from inside your network; disable public endpoints.
- **Connectivity:** **peering** (directly connecting two virtual networks), **hub-and-spoke** designs (a central "hub" network with shared services, connected to many "spoke" networks) or transit gateways for many networks; VPN or dedicated circuits (ExpressRoute, Direct Connect) to on-premises.
- **DNS:** private DNS zones for internal names and private endpoints.
- **Load balancing:** L4 and L7, regional and global (front doors/global accelerators).

Principles: private by default, least-privilege rules, centralised egress inspection where required, and everything defined in IaC.

**What the interviewer is looking for:**
Accurate components, private-by-default design, hybrid connectivity and IP planning.

**Follow-ups:**
- Why do private endpoints need private DNS?
- Hub-and-spoke vs full mesh peering?

**Red flags:**
- Databases on public IPs "protected by a password".
- Overlapping address spaces with on-prem.

### How do you choose between VMs, containers and serverless for a workload? {#compute-choice}

**Level:** Senior

**Model answer:**
Consider workload shape, team capability and constraints:
- **Serverless functions:** event-driven, spiky or low-volume work, glue between services, scheduled jobs. Watch execution time limits, cold starts for latency-sensitive paths, concurrency limits, and cost at sustained high volume.
- **Container PaaS** (Azure Container Apps, Cloud Run, ECS Fargate): HTTP services and workers packaged as containers without cluster management; scale to zero possible; great default for many teams.
- **Managed Kubernetes:** many services, need for portability, custom networking/operators, service mesh, or platform teams building internal platforms. Brings real operational complexity (upgrades, security, cost).
- **VMs:** lift-and-shift, legacy software, special OS/kernel or licensing needs, or software that isn't containerisable.

Also weigh: startup time, statefulness, GPU needs, compliance, existing skills and the platform team's paved roads. Many estates mix them — e.g. container PaaS for APIs, functions for event handlers, VMs for a vendor appliance.

**What the interviewer is looking for:**
Workload-driven criteria, knowledge of each option's limits, and pragmatism about Kubernetes complexity.

**Follow-ups:**
- When do cold starts matter, and how do you mitigate them?
- What would make you adopt Kubernetes?

**Red flags:**
- "Kubernetes for everything."
- Serverless for long-running, steady, high-throughput processing without cost analysis.

### What migration strategies exist for moving applications to the cloud? {#migration-strategies}

**Level:** Senior

**Model answer:**
The common "Rs" (AWS lists seven):
- **Retire:** switch off what's unused (often 10–20% of a portfolio).
- **Retain:** keep on-premises for now (compliance, imminent retirement, too risky).
- **Rehost** ("lift and shift"): move VMs as-is — fastest, least benefit; good for data-centre exit deadlines.
- **Relocate:** move at the hypervisor level (e.g. VMware workloads to a cloud VMware service) without changes.
- **Replatform** ("lift and reshape"): small changes to use managed services — managed database, container PaaS — good benefit for modest effort.
- **Repurchase:** replace with SaaS (CRM, HR, email).
- **Refactor / re-architect:** redesign for cloud-native — highest benefit and effort; reserve for strategic, high-change applications.

Choose per application via portfolio assessment: business value, technical health, change frequency, dependencies, compliance, licensing, and the deadline. Group by dependency into migration waves, and plan the optimisation phase after rehosting.

**What the interviewer is looking for:**
Knowledge of the strategies, criteria for choosing per application, and portfolio/wave thinking.

**Follow-ups:**
- Which apps would you refactor first?
- How do you handle tightly coupled applications sharing a database?

**Red flags:**
- One strategy for everything.
- Refactoring everything before moving anything.

### How should identity and access management work in the cloud? {#cloud-iam}

**Level:** Senior

**Model answer:**
- **Human access via SSO** (single sign-on) from the corporate **IdP** (identity provider) with **MFA** (multi-factor authentication); no separate cloud user accounts; permissions assigned to groups.
- **Least privilege:** start from minimal built-in roles, custom roles where needed; scope assignments to the smallest resource scope (resource group/project/account) rather than the whole organisation.
- **Just-in-time privileged access:** admin rights requested, approved, time-limited and audited (for example Microsoft Entra **PIM**, Privileged Identity Management, or AWS IAM Identity Center with temporary elevation).
- **Workload identities, not keys:** software gets an identity from the platform instead of a stored password: managed identities on Azure, IAM roles for service accounts, and **workload identity federation** for CI/CD (short-lived **OIDC** tokens from GitHub Actions exchanged for cloud credentials). No long-lived secrets in code or pipelines.
- **Secrets** that must exist live in a vault (Key Vault, Secrets Manager) with rotation.
- **Guardrails:** organisation policies (deny public storage, restrict regions, require encryption), and separation of environments (prod in separate subscriptions/accounts).
- **Detection:** audit logs centralised, alerts on risky actions (new admin assignments, key creation, policy changes), periodic access reviews.

**What the interviewer is looking for:**
SSO + MFA, least privilege at scope, JIT, workload identity federation, vaulted secrets, guardrails and auditing.

**Follow-ups:**
- How do you let a GitHub Actions workflow deploy to Azure without storing a secret?
- How would you find over-privileged roles?

**Red flags:**
- Shared admin accounts or root/owner credentials in daily use.
- Access keys in source control.

### Should your organisation adopt a multi-cloud strategy? {#multi-cloud}

**Level:** Architect

**Model answer:**
Distinguish the reasons:
- **Legitimate drivers:** acquired companies already on another cloud; a specific best-of-breed service (e.g. a data/AI platform); regulatory or customer requirements; negotiating leverage at very large scale; SaaS products that must run where customers are.
- **Weak drivers:** "avoid lock-in" in the abstract, or "resilience against a provider outage" — true active-active multi-cloud is extremely expensive and rarely achieves better availability than a well-designed multi-region single-cloud setup.

Costs of multi-cloud: duplicated skills and platforms, lowest-common-denominator architectures (giving up managed services), complex networking and identity, higher egress costs, more security surface.

My typical recommendation: **one primary cloud**, used deeply (managed services, platform investments), with **portability where it's cheap** — containers, Terraform/OpenTofu, OpenTelemetry, open data formats, standard protocols — and **exit plans** for critical dependencies. Allow a secondary cloud for specific, justified workloads with clear ownership. Record the decision in an ADR.

**What the interviewer is looking for:**
Separating real from imagined benefits, quantifying costs, and a pragmatic primary-cloud strategy with cheap portability.

**Follow-ups:**
- The board asks "what if our cloud provider has a global outage?" How do you answer?
- How do you write an exit plan for a cloud provider?

**Red flags:**
- Multi-cloud active-active as a default resilience strategy.
- Abstracting every service behind custom layers "for portability".

### What is a landing zone, and what would you put in one? {#landing-zone}

**Level:** Architect

**Model answer:**
A landing zone is the **pre-configured, governed foundation** into which workloads are deployed — so every team starts secure, compliant and consistent.

Components:
- **Resource hierarchy:** management groups/organisational units → subscriptions/accounts per workload and environment (isolation, blast radius, cost separation).
- **Identity:** SSO integration, role model, privileged access management, break-glass accounts.
- **Policy guardrails:** deny public storage and databases, restrict regions, require encryption, tags and diagnostic settings, and allow only approved **SKUs** (the provider's product sizes and tiers), enforced by Azure Policy, AWS **SCPs** (service control policies) or Google Organisation Policies.
- **Networking:** hub-and-spoke or transit, central egress/firewall, private DNS, hybrid connectivity, IP address management.
- **Security tooling:** central logging (activity, audit, flow logs) to a protected account, threat detection (Defender, GuardDuty, Security Command Center), vulnerability management.
- **Cost management:** budgets, tagging, cost allocation, anomaly alerts.
- **Automation:** everything defined in IaC; **subscription vending** — teams request a new environment and get a compliant one in minutes.
- **Operations:** backup policies, monitoring baselines, patch management for IaaS.

Use the provider's reference implementations (Azure Landing Zones and the **CAF**, Microsoft's Cloud Adoption Framework; AWS Control Tower and the Landing Zone Accelerator) as a starting point, adapted to your compliance needs.

**What the interviewer is looking for:**
The purpose (secure-by-default foundation), the key components, automation/vending, and use of reference implementations.

**Follow-ups:**
- How do you evolve guardrails without breaking existing workloads?
- How do you handle a team needing an exception to a policy?

**Red flags:**
- Every team creating subscriptions/accounts by hand.
- Guardrails as documentation only.

### Compare disaster recovery strategies in the cloud. {#dr-strategies}

**Level:** Architect

**Model answer:**
Choose by **RPO** (data loss tolerated) and **RTO** (time to recover) per workload tier:

| Strategy | How | RPO / RTO | Cost |
|---|---|---|---|
| Backup & restore | Backups copied to another region; rebuild infra via IaC on disaster | Hours / hours–days | Lowest |
| Pilot light | Core data replicated continuously; minimal infra running in DR region; scale up on failover | Minutes / tens of minutes–hours | Low–medium |
| Warm standby | Scaled-down full environment running in DR region, data replicated | Seconds–minutes / minutes | Medium–high |
| Active-active (multi-site) | Full capacity in multiple regions serving traffic | Near zero / near zero | Highest; complex data consistency |

Essentials regardless of strategy:
- **Infrastructure as code** so the environment can be recreated.
- **Backups isolated** (separate account, immutable/locked) to survive ransomware or account compromise.
- **Dependencies** — DNS, identity, secrets, third-party integrations — must also work in the DR region.
- **Regular DR tests** (game days); an untested plan is a hope.
- **Runbooks and decision authority** — who declares a disaster and triggers failover.

Tier the portfolio: most systems backup & restore or pilot light; only the critical few warrant warm standby or active-active.

**What the interviewer is looking for:**
The four strategies with RPO/RTO/cost, tiering, isolated backups, dependency awareness and testing.

**Follow-ups:**
- How would you test DR without impacting production?
- What's commonly forgotten in DR plans?

**Red flags:**
- Active-active for everything.
- Backups in the same account and region as production only.

### Plan the migration of a 400-application data centre to the cloud within two years. {#datacentre-migration}

**Level:** Architect

**Model answer:**
**Foundations (months 0–4):** business case and goals (exit date, cost, agility), executive sponsor, cloud centre of excellence; landing zone with guardrails; hybrid connectivity; identity integration; migration tooling (discovery, replication).

**Assessment:** discovery tools map servers, dependencies and utilisation; application owners interviewed; each app assigned a strategy (retire, retain, rehost, replatform, repurchase, refactor) by business value, technical fit, compliance and deadline. Expect to **retire** a meaningful fraction.

**Wave planning:** group apps by dependency clusters and risk; start with low-risk, well-understood apps to prove the factory; schedule critical systems once processes are mature; align with licence renewals and hardware end-of-life.

**Migration factory:** standard runbooks, automated replication and cut-over, testing templates, rollback plans, a weekly cadence of waves.

**Operate and optimise:** monitoring, backup and DR configured per tier; rightsizing and commitments after stabilisation; follow-up replatforming of high-value apps.

**People and governance:** training and certification, operating model changes (who owns cloud costs and ops), regular steering reviews of progress, risks and spend vs plan.

**Risks:** hidden dependencies (mainframe calls, hard-coded IPs), licensing (bring-your-own-licence rules), latency between migrated and remaining apps during transition, and data gravity for large databases.

**What the interviewer is looking for:**
Foundations first, assessment with per-app strategies, dependency-driven waves, a repeatable factory, post-migration optimisation and people/operating-model change.

**Follow-ups:**
- An app owner refuses to migrate. What do you do?
- How do you handle a 40 TB database with a 2-hour cut-over window?

**Red flags:**
- Moving everything by rehost with no optimisation plan.
- No dependency mapping.

### How do you manage vendor lock-in with a cloud provider? {#lock-in}

**Level:** Architect

**Model answer:**
Lock-in is a **cost to be managed, not avoided at all costs** — managed services deliver much of the cloud's value, and avoiding them has its own (often larger) cost.

Approach:
- **Classify dependencies** by switching cost and strategic risk: commodity (VMs, object storage, managed Postgres) vs proprietary (a specific NoSQL database, serverless orchestration, AI platform).
- **Accept proprietary services where they create clear value**, recording the trade-off in an ADR, with an estimate of exit effort.
- **Keep portability cheap where it costs little:** containers, open-source-compatible managed databases (Postgres, MySQL, Redis APIs), Terraform/OpenTofu, OpenTelemetry, open data formats (Parquet, Iceberg), standard protocols (OIDC, Kafka).
- **Architectural seams:** ports and adapters around proprietary SDKs in core domains, so a swap is contained.
- **Data portability:** regular exports in open formats; understand egress costs for bulk moves.
- **Commercial levers:** contract terms, pricing protections, enterprise agreements reviewed with procurement.
- **Exit plan** for critical systems — documented and roughly costed, as regulators increasingly expect (e.g. financial services operational resilience rules).

**What the interviewer is looking for:**
Lock-in as a managed trade-off, classification, cheap portability measures, seams, data portability, and exit planning.

**Follow-ups:**
- Would you use a cloud-specific database for a core system?
- How do regulators view cloud concentration risk?

**Red flags:**
- Refusing all managed services.
- No awareness of exit costs.

### What is the difference between scalability and elasticity, and how does autoscaling work? {#elasticity-autoscaling}

**Level:** Foundation

**Model answer:**
- **Scalability** is a system's ability to handle more load by adding resources. **Vertical** scaling uses a bigger machine, which is simple but has a ceiling and often needs a restart. **Horizontal** scaling adds more instances, which needs a stateless or partitioned design.
- **Elasticity** is doing that automatically and in both directions: adding capacity as load rises and **removing it** as load falls, so you pay for what you use.

Autoscaling works as a control loop:
1. **Measure a signal**: CPU, request rate per instance, queue depth, or a custom metric such as concurrent sessions. The best signal is close to the real bottleneck. Queue depth beats CPU for workers.
2. **Compare it with a target**, such as 60% CPU or 100 messages per worker (target tracking), or use step and scheduled rules.
3. **Add or remove instances**, within minimum and maximum limits.

Practical points:
- **Scale-out takes time.** Booting, pulling images and warming caches can take minutes, so keep headroom, scale on leading signals, or use scheduled scaling ahead of known peaks.
- **Scale in carefully.** Use cooldowns to avoid flapping, and drain connections before terminating.
- **Set a maximum.** It caps the bill during a bug or an attack, and protects downstream dependencies that can't scale.
- Elasticity only works for parts that are **stateless**. Databases usually scale differently: replicas, bigger instances, or serverless tiers.

**What the interviewer is looking for:**
Clear definitions, vertical versus horizontal, the control loop, good scaling signals and the practical limits.

**Follow-ups:**
- Why might CPU be a poor scaling signal for a queue consumer?
- How do you handle a traffic spike that arrives faster than instances can start?

**Red flags:**
- No maximum limit.
- Assuming the database scales like the stateless tier.

### What does a cloud SLA actually promise, and how do you reason about a system's availability from its components' SLAs? {#cloud-slas}

**Level:** Senior

**Model answer:**
A provider's **SLA** is a contract: if the monthly uptime of a service falls below the stated percentage, you can claim **service credits**, typically 10–30% of that service's bill for the month, rising to 100% only for severe outages. It doesn't compensate your losses, it often requires you to claim, and it usually only applies to specific configurations. A database's higher SLA may need a multi-AZ deployment, for example.

To reason about the whole system:
- **Serial dependencies multiply.** If a request needs five components each at 99.9%, the best case is 0.999⁵ ≈ 99.5%. Every hard dependency lowers the ceiling.
- **Parallel redundancy combines as** 1 − (product of the failure probabilities), but only if the copies fail independently and failover works.
- **Your target is an SLO**, set from user needs, and it can't exceed what the serial chain allows unless you remove dependencies from the critical path or add redundancy.

Ways to improve the result:
- Make non-essential dependencies **optional**, with timeouts, fallbacks and asynchronous processing.
- Use **zone-redundant** configurations that come with higher SLAs.
- Add **regional redundancy** only for the parts that need it.
- Remember that the **biggest risks are often not in any SLA**: your deployments, configuration changes, certificates and capacity.

Translate percentages into minutes: 99.9% allows about 43 minutes of downtime a month, 99.95% about 22, and 99.99% about 4. At 99.99%, a single slow manual failover uses the whole month's budget.

**What the interviewer is looking for:**
SLAs as credit-backed contracts, serial and parallel composition, the independence caveat, and the difference between a provider's SLA and your SLO.

**Follow-ups:**
- Your product promises customers 99.95%, but one critical dependency only offers 99.9%. What do you do?
- Why is the SLA of a service you can't fail over from effectively your ceiling?

**Red flags:**
- Treating an SLA as a measurement of real availability.
- Adding up downtime instead of multiplying availabilities.

### How do you approach encryption and key management in the cloud? {#cloud-encryption}

**Level:** Senior

**Model answer:**
**In transit:** TLS everywhere, including inside the network: between services, to databases and to caches. Use managed certificates with automatic renewal, set a minimum of TLS 1.2, and use mutual TLS where services need to authenticate each other.

**At rest:** major providers encrypt storage and managed databases by default with **provider-managed keys**. The choice is who controls the key:

| Option | Who controls the key | Use when |
|---|---|---|
| Provider-managed keys | The provider, invisibly | The default for most data |
| **Customer-managed keys** (KMS, Key Vault) | You: rotation, key policy, disabling or deleting it | Regulatory requirements, separation of duties, the ability to revoke access ("crypto-shredding") |
| Customer-provided or external keys (**BYOK**, bring your own key; **HYOK**, hold your own key; external key stores) | You, partly outside the provider | Strict sovereignty requirements, at a real cost in availability and complexity |

**How it works underneath:** **envelope encryption**. Data is encrypted with a data key, and the data key is encrypted with a key-encryption key that never leaves the KMS or HSM. That's why encrypting terabytes doesn't mean sending them to the KMS, and why disabling one key makes everything under it unreadable.

**Key management practices:**
- Keys in KMS or Key Vault, never in code or configuration. Automatic rotation where supported.
- **Separate key administrators from data users.** The people who manage keys shouldn't be able to read the data, and the reverse.
- Audit every key use (CloudTrail, Key Vault logs), and alert on disable, delete and policy changes.
- Protect against loss: deletion waiting periods, purge protection and backups for keys you hold. A deleted customer-managed key means data loss.

Encryption at rest mainly protects against physical theft and some provider-side access. Most breaches come through valid credentials, so **identity and access control** still matter most.

**What the interviewer is looking for:**
Defaults versus customer-managed keys, envelope encryption, separation of duties, key-loss risk, and realism about what encryption at rest protects.

**Follow-ups:**
- What happens to a database if its customer-managed key is disabled?
- How would you use per-tenant keys in a SaaS product?

**Red flags:**
- "It's encrypted, so it's secure."
- Customer-managed keys everywhere without a plan for key loss or rotation.

### A CFO asks whether you should move workloads from the cloud back on-premises. How do you evaluate repatriation? {#cloud-repatriation}

**Level:** Architect

**Model answer:**
Repatriation can be right for some workloads, but the decision needs an honest comparison, not a headline bill.

**Where it can pay off:**
- **Large, steady, predictable workloads**, where elasticity adds little: big storage estates, constant compute, high-volume egress such as video delivery.
- Workloads using commodity infrastructure (VMs, block storage) rather than managed services.
- Specific regulatory or sovereignty needs, or hardware the cloud prices poorly (some GPU or high-bandwidth workloads).

**Build a fair total cost of ownership:**
- **Cloud side:** use the *optimised* cost after rightsizing, commitments and architecture fixes. Many repatriation cases compare an unoptimised cloud bill with an idealised data centre.
- **On-premises side:** hardware with a 4–5 year refresh, data-centre space or colocation, power, network and transit, spares, support contracts, software licences, and the **people**: operations, security, procurement and on-call. Include the capacity you must buy for peaks, and the time to procure it.
- **Migration costs:** egress to move the data out, dual running during the move, and re-engineering away from managed services you'd lose.
- **Opportunity cost:** what the teams would build instead, and the slower provisioning that follows.

**Decide workload by workload**, not "cloud versus on-premises" for everything. A common outcome is hybrid: steady storage-heavy or compute-heavy platforms move to colocation, while customer-facing, variable and managed-service-heavy systems stay in the cloud.

**Before deciding, try the cheaper fixes:** negotiate pricing, commit for the baseline, re-architect egress-heavy paths with a CDN, and move to cheaper storage tiers. Often these close most of the gap.

Record the analysis, its assumptions and the review date in an ADR, and revisit it, because both prices and the business change.

**What the interviewer is looking for:**
Workload-level analysis, a fair **TCO** (total cost of ownership) including people and migration, optimised cloud baselines, and openness to a hybrid outcome.

**Follow-ups:**
- Which three numbers would you need first?
- How would you de-risk moving a 2 PB storage platform out?

**Red flags:**
- Comparing list-price cloud bills with server purchase prices.
- Ignoring the staff and capacity-planning costs of running hardware.

### A launch needs 300 GPUs and 2,000 vCPUs in one region next month. How do you make sure the capacity will be there? {#cloud-capacity-planning}

**Level:** Architect

**Model answer:**
"Infinite capacity" is a simplification. Every region has finite hardware per instance type, every account has **quotas**, and scarce types such as recent GPUs are often constrained.

**Quotas first:**
- Check the **service quotas** that apply: vCPU limits per instance family, GPU quotas, IP addresses, load balancers, and managed-service limits. Request increases weeks ahead with a business justification, because large or GPU requests can take time or be partly granted.
- Check **per-account rate limits** that a big scale-out could hit: API throttling for launches, container image pulls and DNS.

**Then secure the capacity itself:**
- **Capacity reservations** (On-Demand Capacity Reservations on AWS, capacity reservations on Azure, reservations on Google Cloud) guarantee instances in a specific zone, billed whether used or not. Pair them with savings plans or committed-use discounts for the price.
- For GPUs, use the provider's **scheduled or block capacity** options (for example, capacity blocks for ML on AWS), or negotiate directly through your account team.
- **Spread** the request across zones and, if the workload allows, regions and instance types, so one constrained pool doesn't block the launch.

**Design for flexibility:**
- Make workloads run on **several instance families and sizes**, and on Arm where possible. Autoscaling groups with mixed instance policies, or Kubernetes node pools that use several types, turn "no capacity" into "slightly different capacity".
- Know your **fallback order**: other types, then another zone, then another region, then a degraded mode.
- For batch and training, **queue the work** instead of needing everything at once.

**Validate and operate:**
- Load-test at the target scale in production-like conditions, which also surfaces the quotas you missed.
- Pre-scale before the launch, and alert on failures to launch instances with "insufficient capacity".
- Release reservations after the peak, because they cost money every hour.

**What the interviewer is looking for:**
Quotas versus physical capacity, reservations and their cost, flexibility across types and zones, and validation at scale.

**Follow-ups:**
- A capacity reservation is 40% unused after launch. What do you do?
- How would you handle an inference service if GPUs run out during a spike?

**Red flags:**
- Assuming autoscaling will find capacity on the day.
- Discovering quota limits during the launch.

## Cheat Sheet

### Models and responsibility
- **IaaS / PaaS / FaaS / SaaS** — less to manage as you go up; default to the highest level that fits.
- **Shared responsibility** — provider secures the cloud; you secure identity, data, config and code in it.
- **Region vs AZ** — geographic area vs isolated data centre(s) within it.
- **Multi-AZ** — the baseline for highly available production.
- **Object storage** — HTTP objects, cheap, durable, tiered; private by default.

### Cost
- **On-demand vs commitments vs spot** — flexibility vs baseline discount vs interruptible deep discount.
- **Rightsize before committing** — otherwise you lock in waste.
- **Hidden costs** — egress, cross-AZ traffic, NAT processing, log ingestion, idle resources.

### Architecture and governance
- **Landing zone** — governed foundation: hierarchy, identity, policies, networking, logging, vending.
- **Private endpoints** — reach PaaS services over private IPs; disable public access.
- **Workload identity** — managed identities and OIDC federation instead of long-lived keys.
- **7 Rs** — retire, retain, rehost, relocate, replatform, repurchase, refactor.
- **DR strategies** — backup & restore, pilot light, warm standby, active-active.
- **Multi-cloud** — justified by specific needs, not abstract lock-in fears.
- **Well-Architected pillars** — operational excellence, security, reliability, performance, cost (and sustainability).

### Revisit

- **Composite availability** — serial dependencies multiply (six components give about 99.72%). Parallel copies combine as 1 − the product of their failure probabilities, if they fail independently.
- **Downtime budgets** — 99.9% ≈ 43 min a month, 99.95% ≈ 22 min, 99.99% ≈ 4 min.
- **SLA vs SLO** — an SLA is a credit-backed contract for one service. Your SLO comes from user needs and is capped by your serial chain.
- **Elasticity** — scaling out *and in* automatically on a signal close to the bottleneck, within minimum and maximum limits.
- **Envelope encryption** — data keys encrypt data, a key-encryption key in KMS encrypts the data keys. Disabling the key makes everything under it unreadable.
- **Repatriation** — compare against the optimised cloud cost and a full on-premises cost including people. Decide per workload.
- **Capacity** — quotas and physical capacity are separate. Reserve scarce types, stay flexible across families and zones, and release reservations after the peak.

## Further Reading

- [NIST SP 800-145: The NIST Definition of Cloud Computing](https://csrc.nist.gov/pubs/sp/800/145/final) — the canonical definition of characteristics and service models.
- [Microsoft Cloud Adoption Framework](https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/) — strategy, landing zones and migration guidance.
- [AWS Well-Architected Framework](https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html) — pillars and review questions applicable to any cloud.
- [AWS: Disaster recovery options in the cloud](https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html) — backup/restore, pilot light, warm standby and multi-site explained.
- [Google Cloud Architecture Framework](https://cloud.google.com/architecture/framework) — Google's equivalent pillars and best practices.
- [AWS shared responsibility model](https://aws.amazon.com/compliance/shared-responsibility-model/) — the provider's statement of the responsibility split.
