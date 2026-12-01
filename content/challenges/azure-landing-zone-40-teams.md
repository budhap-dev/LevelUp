---
id: azure-landing-zone-40-teams
title: Azure landing zone for 40 product teams
summary: Design the Azure landing zone, guardrails and onboarding flow for a company moving 40 product teams to Azure in a year.
area: cloud-platform
level: Staff
timedMinutes: 45
takeHomeHours: 4
relatedTopics: [azure, cloud-fundamentals, finops, platform-engineering]
relatedQuestions:
  - azure#azure-landing-zone
  - azure#hub-spoke-vs-virtual-wan
  - azure#azure-policy-governance
  - azure#private-endpoints
  - platform-engineering#self-service-provisioning
  - finops#cost-allocation
paths: [senior-to-solution-architect, senior-to-staff]
lastReviewed: 2026-11-29
---

## Scenario

Harbourline is a UK freight and logistics company with about 320 engineers in 40 product teams. Almost everything runs in two leased data centres in Leeds and Reading, and the lease on both ends in 14 months. The board has decided to move to Azure rather than renew.

Azure is not new to the company, but nobody has governed it. Over three years teams have created 25 subscriptions (an Azure subscription is the container that resources are billed to and access is granted on) on the company's Enterprise Agreement (its volume licensing contract with Microsoft), each set up differently. Three of them run production customer workloads: the shipment-tracking API, the customer portal and a route-optimisation batch job. Two subscriptions use the same `10.0.0.0/16` address space as the Leeds data centre, and nobody can say who pays for what.

You've just joined as the lead architect for the cloud platform. The CTO (chief technology officer) wants a landing zone that lets teams move fast without the security team blocking every request, and that finance can actually charge back. A **landing zone** is the pre-built, governed part of the cloud that teams deploy into: the account structure, networking, identity, security rules and logging are already in place when a team arrives. The first three teams need to land in eight weeks.

## Requirements

**Functional**

- A team can ask for a new application environment (dev, test and prod) and have it ready to deploy into within one working day, with no tickets to other teams.
- Workloads in Azure can reach systems still in both data centres throughout the migration, and on-premises systems can reach Azure workloads.
- Some workloads are internet-facing (the customer portal and the tracking API). Most are internal only.
- All platform and workload logs and security alerts land in one place the security operations team can search.
- Every resource can be attributed to a team and a product. Monthly showback (reporting each team's cost to it) starts in month 3, and chargeback (actually billing it to the team's budget) starts in month 6.
- Privileged access (the Owner and Contributor roles in production, and any admin role in Entra ID, Microsoft's identity service) is granted just in time, meaning only for a limited period when someone needs it, with approval and an audit trail.

**Non-functional**

- Scale: 40 teams by month 12, about 120 subscriptions (three per application group), up to 6 new teams onboarded in a month.
- Regions: UK South as primary and UK West for disaster recovery. Customer data must stay in the UK.
- Connectivity: the hub network (the central network every workload connects through) and its egress path (the route for outbound internet traffic) target 99.95% availability, because every workload depends on them.
- Audit: privileged actions are logged and kept for 1 year, with 90 days searchable in the hot tier (fast, more expensive log storage; older logs move to cheaper archive storage).
- Cost: expected Azure spend at full migration is about £4.8M a year. Shared platform costs (hub networking, firewalls, central logging, security tooling) should stay below 8% of that, about £384k a year.

## Constraints

- The platform team is 6 engineers and 1 product manager. They know Terraform well and Bicep a little (both are infrastructure-as-code tools: you describe cloud resources in files and a tool creates them).
- Entra ID already exists and is synchronised from on-premises Active Directory. Each data centre has a 1 Gbps ExpressRoute circuit (a private network link to Azure that doesn't cross the internet) already in place.
- The customer portal takes card payments, so its two teams are in scope for PCI DSS (the Payment Card Industry Data Security Standard, the card schemes' security rules for anyone handling card data).
- The security team requires central inspection of all internet egress traffic.
- The 25 existing subscriptions can't simply be deleted. The three production ones must keep running during any change.
- No new hardware can be bought for the data centres.

## Deliverables

### 1. Hierarchy and subscriptions

Sketch the management group hierarchy (management groups are folders of subscriptions that policies and access are assigned to) and the subscription model, and explain how subscriptions are vended, meaning created and set up automatically on request.

### 2. Network design

Describe the network topology, the IP address plan (which private address ranges each network gets, so none overlap), DNS (name resolution), internet ingress and egress (traffic coming in from and going out to the internet), and the connection to the data centres.

### 3. Identity and guardrails

Explain the identity and access model and the policy guardrails, including how you roll policies out without breaking teams.

### 4. Cost management

Explain how spend is attributed, budgeted and charged back, and how you keep platform costs under the 8% target.

### 5. Onboarding and migration plan

Describe a team's onboarding flow, the order teams move in, and what happens to the 25 existing subscriptions.

## Rubric

### Requirements and assumptions

Does the answer pin down the numbers that drive the design, and state the assumptions it makes?

- **1:** Jumps to a reference architecture without engaging with the 14-month deadline, the existing subscriptions or the PCI scope.
- **2:** Mentions the main constraints but doesn't let them change the design.
- **3:** Uses the constraints to shape decisions, with most assumptions stated.
- **4:** Calls out the overlapping address spaces, the PCI boundary, the one-day vending target and the small platform team as design drivers, and states assumptions it would check (for example how many workloads need public ingress).

### Core design

Is the hierarchy, subscription and network structure sound, and does it scale to 120 subscriptions?

- **1:** One subscription per team or environment with no hierarchy, or a hierarchy that mirrors the org chart.
- **2:** A sensible hierarchy but manual subscription creation, or a network with no IP plan.
- **3:** A hierarchy in the style of Microsoft's Cloud Adoption Framework (CAF), organised by archetype (the kind of workload, such as internal or internet-facing), automated vending and hub-and-spoke networking with an IP plan.
- **4:** As 3, plus a PCI-specific archetype, a non-overlapping IP plan sized for growth, centralised private DNS, and vending that delivers network, identity, budgets and policy in one automated step.

### Security and guardrails

Are identity, privileged access and policy designed so that teams are safe by default?

- **1:** Standing Owner access, or "the security team reviews every change".
- **2:** Groups-based RBAC (role-based access control: permissions given to roles, roles given to groups) and some policies, but no rollout plan or exception process.
- **3:** PIM (Privileged Identity Management, Entra ID's just-in-time access feature) for privileged roles, workload identity federation for pipelines (pipelines sign in with short-lived tokens, not stored secrets), and a policy set assigned at management-group level.
- **4:** As 3, plus policies rolled out audit-first then deny, exemptions that expire, break-glass accounts that are monitored, and a clear split between what the platform guarantees and what teams own.

### Trade-offs

Does the answer name real alternatives and say why it picked one?

- **1:** No alternatives considered.
- **2:** Lists alternatives without choosing between them.
- **3:** Chooses between hub-and-spoke (a central hub network peered to one spoke network per workload) and Virtual WAN (Microsoft's managed hub service), and between central and per-team firewalls, with reasons.
- **4:** As 3, and ties each choice to a constraint (team size, skills, cost or PCI), saying what would make it change its mind.

### Operability and failure modes

Has the answer thought about what breaks and who runs it?

- **1:** No mention of failure or operations.
- **2:** Mentions monitoring in general terms.
- **3:** Covers the hub as a shared point of failure, redundant ExpressRoute paths and disaster recovery (DR) in UK West.
- **4:** As 3, plus how a bad firewall rule or policy change is caught before it hits every team, and the landing zone run as a versioned product with its own pipeline and SLOs (service level objectives: reliability targets such as "vending succeeds 99% of the time").

### Cost and delivery

Is spend attributable, and is the plan deliverable by 7 people in 14 months?

- **1:** No cost model and no plan beyond "migrate everything".
- **2:** Tags and budgets, but no view of platform overhead and a plan without sequencing.
- **3:** Enforced tags, budgets per subscription, showback then chargeback, and migration waves.
- **4:** As 3, plus an estimate of the main shared costs (logging is usually the biggest), a pilot with the first three teams in eight weeks, and a realistic plan for the 25 legacy subscriptions.

## Hints

1. Start with the archetypes your workloads fall into, not with teams. A PCI workload, an internet-facing app and an internal app need different guardrails.
2. Two existing subscriptions overlap with the Leeds address space. What does that do to peering and to routing over ExpressRoute?
3. With 6 engineers and up to 6 teams a month, anything manual in onboarding becomes your bottleneck. What does a request look like if it's a pull request?
4. Look at which shared service grows with every workload. On Azure it's often Log Analytics ingestion, not the firewall.
5. Deny policies applied on day one will break the three production subscriptions. Think about a temporary place for them in the hierarchy.

## Reference Solution

The design follows the Cloud Adoption Framework landing zone, cut down to what a 7-person team can run, and built around one automated vending pipeline. The main ideas are archetype-based management groups, hub-and-spoke networking with a central firewall, subscription vending through pull requests, and a "legacy" management group that lets the 25 existing subscriptions be governed before they're fixed.

```mermaid
flowchart TB
  root[Tenant root] --> hl[Harbourline]
  hl --> plat[Platform]
  hl --> lz[Landing zones]
  hl --> sbx[Sandbox]
  hl --> leg[Legacy - audit only]
  hl --> dec[Decommissioned]
  plat --> conn[Connectivity sub]
  plat --> mgmt[Management sub]
  plat --> idn[Identity sub]
  lz --> corp[Corp - internal]
  lz --> online[Online - internet facing]
  lz --> pci[PCI]
  corp --> c1[team-a-prod / test / dev]
  online --> o1[tracking-api-prod / ...]
  pci --> p1[portal-prod / ...]
```

### Hierarchy and subscriptions

**Management groups** by archetype, not by team or department, so moving a team never means moving policies:

- **Platform**: Connectivity (hubs, firewalls, ExpressRoute gateways, private DNS), Management (Log Analytics, Automation, Sentinel) and Identity (domain controllers if any are still needed).
- **Landing zones**: **Corp** (internal only, no public endpoints), **Online** (internet ingress allowed through approved front doors) and **PCI** (Online's rules plus stricter logging, network isolation and change control).
- **Sandbox**: personal and team experimentation, no connection to the hub, a hard monthly budget and automatic deletion after 30 days.
- **Legacy**: a temporary home for the 25 existing subscriptions, with audit-only policies (see deliverable 5).
- **Decommissioned**: subscriptions waiting for deletion, with deny-all policies.

**Subscriptions**: one per application group per environment (for example `tracking-prod`, `tracking-test`, `tracking-dev`). Subscriptions are the unit of billing, RBAC and quota, so this gives clean cost attribution and a small blast radius. About 120 subscriptions is well within limits.

**Vending**: a `landing-zones` Git repository with one YAML (a plain-text configuration format) file per application group (owner team, cost centre, archetype, environments, spoke size, budget). A merged pull request runs a Terraform pipeline that:

1. creates the subscriptions through the Enterprise Agreement billing API and places them in the right management group,
2. creates the spoke VNet from the IP plan, peers it to the hub and links private DNS,
3. creates Entra ID groups for readers, contributors and eligible owners, and assigns them,
4. sets budgets and alerts, required tags and Defender for Cloud plans,
5. creates a GitHub repository from a template with a workload identity federation credential, so the team's pipeline deploys without secrets.

The platform team approves the pull request (one reviewer, with automated checks for naming, IP clashes and cost centre). The target is under an hour from merge to a usable environment, which meets the one-day requirement with margin.

### Network design

**Topology**: hub-and-spoke in UK South with a matching, smaller hub in UK West for DR. Spokes are peered to the hub, and spoke-to-spoke traffic goes through the hub firewall. Azure Virtual Network Manager manages the peerings and the route tables at scale.

**IP plan** (assuming the data centres use `10.0.0.0/12` and `172.16.0.0/16`):

| Range | Use |
|---|---|
| `10.32.0.0/12` | UK South: hub `10.32.0.0/22`, spokes from `10.33.0.0` |
| `10.48.0.0/12` | UK West: hub `10.48.0.0/22`, DR spokes from `10.49.0.0` |
| Spoke size | `/23` by default (512 addresses), `/21` for workloads on AKS (Azure Kubernetes Service), which gives every pod an address |

That leaves room for well over 500 spokes per region. The IP plan lives in the vending repository, so a clash fails the pipeline, not the deployment.

**Data centres**: both existing ExpressRoute circuits terminate in the UK South hub, with a site-to-site VPN as a backup path. Each circuit is a single point of failure on its own, so ask the provider for a second circuit at the other peering location if the budget allows.

**Egress**: all internet egress goes through **Azure Firewall Premium** in the hub (TLS inspection, which decrypts and checks encrypted traffic, and IDPS, an intrusion detection and prevention system, for the PCI workloads), enforced by a route table on every spoke that can't be changed by teams. Each team's firewall rules live in its own rule collection group, managed by pull request in the vending repository.

**Ingress**: Online and PCI workloads use **Azure Front Door with WAF** (a web application firewall, which blocks common attacks such as SQL injection) as the only public entry point, connected to the backends over Private Link. Policy denies public IPs on everything else.

**DNS**: Azure DNS Private Resolver in the hub, with conditional forwarding to and from the on-premises DNS servers. Private DNS zones for private endpoints are central (in the Connectivity subscription), and a policy creates the DNS records whenever a team creates a private endpoint. Without this, every team invents its own DNS, and private endpoints break in ways that are hard to debug.

### Identity and guardrails

**Identity**

- Entra ID groups per subscription and role, created by vending. No user is assigned a role directly.
- **PIM** for Owner and Contributor in production and for every Entra ID admin role. Activations last up to 8 hours, need a reason, and for PCI need approval from a second person.
- Day-to-day production access is Reader. Changes go through pipelines, which use **workload identity federation** (no client secrets stored anywhere).
- Two **break-glass** accounts, excluded from Conditional Access, with hardware keys in a safe, and an alert in Sentinel whenever either one signs in.
- Conditional Access (Entra ID rules on how and where someone may sign in) requires phishing-resistant multi-factor authentication (MFA) for admin roles and compliant devices for the Azure portal.

**Policy guardrails**, assigned at management-group level:

| Scope | Examples |
|---|---|
| Harbourline (all) | Allowed regions: UK South and UK West. Required tags: `team`, `product`, `env`, `costCentre`. Diagnostic settings sent to central Log Analytics. Defender for Cloud on. |
| Corp | Deny public IPs and public network access on PaaS. Require private endpoints. |
| Online | As Corp, except that Front Door is allowed as the only public ingress. |
| PCI | As Online, plus an allowed list of SKUs (resource types and sizes), customer-managed keys, longer log retention, and no peering except to the hub. |

**Rollout**: every new deny policy runs in **audit** mode first for at least two weeks, with a compliance report sent to the affected teams. It's then switched to **deny** one management group at a time, starting with Sandbox. Exemptions are allowed, but each one is a pull request with an owner and an expiry date of at most 90 days.

The landing zone defines a clear contract. The platform guarantees networking, identity, logging and guardrails. Teams own everything inside their subscriptions, including their own resources' security settings within the guardrails.

### Cost management

- **Attribution**: one subscription per application group and environment does most of the work. The required `team`, `product` and `costCentre` tags are inherited from the subscription by policy, which covers resources that teams forget to tag.
- **Budgets**: vending sets a monthly budget per subscription, with alerts at 80% and 100% to the owner team, and Cost Management anomaly alerts for sudden jumps.
- **Showback then chargeback**: from month 3, a monthly report per team, built from the Cost Management exports to a storage account. From month 6, chargeback to cost centres, once the numbers have been stable for three months and teams trust them.
- **Shared costs**: platform costs are charged back in proportion to each team's spend, published openly so teams can see what the platform costs.

**Keeping shared costs under 8%** (about £384k a year). Rough estimates of the main items:

| Item | Rough annual cost |
|---|---|
| Azure Firewall Premium (UK South) plus Standard (UK West) | £35k–£45k, plus data processing |
| ExpressRoute gateways and VPN backup | £15k–£25k |
| Log Analytics and Sentinel ingestion | the biggest risk: £150k–£300k if all diagnostics go to the analytics tier |
| Defender for Cloud plans | £40k–£80k, depending on server and database counts |

Logging is the item to control. Send only security-relevant logs to Sentinel, send verbose platform logs to the cheaper Basic or Auxiliary tiers or to storage, set retention per table, and review the top 10 ingesting tables every month.

Savings plans and reservations for steady production workloads come after a few months, once usage is known.

### Onboarding and migration plan

**Onboarding a team** (about two weeks from start to first production deploy):

1. The team fills in the application group YAML file with help from a platform engineer, choosing an archetype.
2. Vending creates the environments in under an hour after the pull request is merged.
3. The team starts from a template repository with a pipeline, infrastructure-as-code modules for common resources, and the landing zone's "definition of ready" checklist.
4. A platform engineer pairs with the team for its first deployment. After that, the team gets support through a shared channel and weekly office hours.

**Waves**

- **Weeks 0–8 (wave 0)**: build the platform subscriptions, hubs, vending, the core policies in audit mode, and logging. Land three pilot teams: one internal app, one internet-facing app and one with a database. The pilots shape the templates.
- **Months 3–12 (waves 1–4)**: four to six teams a month. Teams are ordered by dependencies (shared services such as identity and integration first), then by data-centre risk (hardware near end of life first). The two PCI teams go in wave 2, after the PCI archetype has been audited.
- **Months 12–14**: buffer for stragglers, final cutovers and data-centre decommissioning.

**The 25 existing subscriptions**

1. **Inventory** each one: owner, workloads, cost, whether it's production, and its address space.
2. Move all of them into the **Legacy** management group straight away. They get logging, Defender for Cloud and the required tags (inherited), and policy runs in audit mode only, so nothing breaks.
3. **Dev, test and abandoned** subscriptions (about 20) are rebuilt in vended subscriptions or deleted. Deletion goes through Decommissioned, with a 30-day wait.
4. **The three production subscriptions** are fixed in place: remediate policy findings, then move each one into Corp or Online, where its spoke is peered to the hub. The two subscriptions that overlap with the Leeds range can't be peered as they are. They need a new VNet in the right range, with workloads redeployed into it, which is planned as a mini-migration with its own cutover.

### Trade-offs taken

- **Hub-and-spoke rather than Virtual WAN**: there are only two data-centre connections and no branch offices or SD-WAN (software-defined networking between many branch sites), and the team knows Terraform and plain VNets. Virtual WAN would be the better choice with many branches or several regions, and the design can move to it later.
- **Central firewall rather than per-team firewalls**: security requires central inspection, and one firewall per spoke would cost around 40 times more. The cost is a shared point of failure, which is reduced by zone redundancy and staged rule deployment.
- **Subscription per application group and environment rather than per team**: more subscriptions to manage, but clean attribution and blast radius. Vending makes the extra subscriptions cheap.
- **Fixing the three production subscriptions in place rather than rebuilding them**: less disruption, but they carry some legacy configuration for a while, and the two overlapping ones still need a network migration.

### Operability and failure modes

- **The hub is shared by everything**: use zone-redundant firewalls and gateways. Firewall rule changes go through the pipeline, applied to UK West first, then to UK South.
- **A bad policy can block every team**: test policies in a canary management group with representative subscriptions before assigning them more widely.
- **ExpressRoute failure**: a VPN (encrypted tunnel over the internet) backup, and alerts from BGP (the routing protocol the circuits use to announce routes) when a path drops.
- **UK South outage**: the UK West hub is always built and kept in step by the same code, and DR spokes are vended on demand.
- **The landing zone is a product**: it has versioned modules, a changelog, a roadmap, an on-call rota and SLOs (for example vending success rate and time to vend).

## Common Mistakes

- Designing management groups by department or team, so that a reorganisation means moving policies.
- Manual subscription creation or a ticket queue. With 6 engineers and up to 6 teams a month, it becomes the bottleneck within weeks.
- No IP address plan, or one that ignores the ranges already used on-premises and in the existing subscriptions.
- Applying deny policies to everything on day one, which breaks the existing production subscriptions.
- Forgetting private DNS, which is the most common reason private endpoints don't work.
- Ignoring the PCI scope, or putting PCI workloads in the same archetype as everything else.
- Treating cost as "add tags", with no budgets, no chargeback plan and no estimate of logging costs.
- No plan for the existing subscriptions, or a plan to "migrate them all" with no inventory.
