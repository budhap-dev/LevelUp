---
id: internal-developer-platform
title: Internal developer platform for 300 engineers
summary: Design an internal developer platform, the team that runs it and its adoption plan, for 300 engineers with slow, inconsistent delivery.
area: cloud-platform
level: Staff
timedMinutes: 45
takeHomeHours: 4
relatedTopics: [platform-engineering, dora-metrics, org-design-team-topologies]
relatedQuestions:
  - platform-engineering#design-idp
  - platform-engineering#golden-path
  - platform-engineering#mandate-vs-adoption
  - platform-engineering#platform-metrics
  - platform-engineering#ticket-ops-bottleneck
  - dora-metrics#value-stream-mapping
  - org-design-team-topologies#team-types
paths: [senior-to-staff, senior-to-engineering-manager]
lastReviewed: 2026-11-29
---

## Scenario

Fernway is an online insurer with about 300 engineers in 34 product teams and an 18-person infrastructure team. It runs about 420 services on Amazon Web Services (AWS). Delivery is slow and different in every team, and the board has noticed: a pricing change that competitors ship in a week takes Fernway a month.

What you find in your first two weeks:

- **Four CI systems** (continuous integration: the tools that build and test every change): two Jenkins instances, GitLab CI and GitHub Actions. Every team has its own pipeline, and security scanning is patchy.
- **Three ways to run code**: about 230 services on EKS (Amazon's managed Kubernetes), about 120 on EC2 virtual machines configured with Ansible, and about 70 Lambda functions (code AWS runs on demand without servers).
- **Tickets for everything**: a new service needs tickets for a database, DNS records (the service's name), certificates, IAM roles (AWS permissions) and secrets. It takes about 3 weeks. The infrastructure team handles about 1,100 tickets a quarter.
- **Delivery numbers**: median lead time for changes (from commit to running in production) is 9 days, deploys happen about weekly per service, and the change failure rate (the share of deploys that cause a problem in production) is 22%.
- **New joiners** take about 6 weeks to make their first production deploy.
- **A failed attempt**: in 2024 a "standard pipeline" was mandated and then ignored, and teams are wary of anything that sounds like it.

The CTO (chief technology officer) has asked you to design an internal developer platform: a set of self-service tools and paved paths that product teams use to build, deploy and run software without filing tickets. Their opening suggestion is "let's just buy Backstage", an open-source developer portal. The company needs to pass a SOC 2 Type II audit (an independent audit that security controls worked over a period of months, which enterprise customers ask for) in 9 months, and the auditors will want evidence of change control.

## Requirements

**Functional**

- A team can create a new service and deploy it to production in under a day, without tickets.
- Teams can provision a PostgreSQL database, a queue, a bucket, secrets and DNS records themselves, within guardrails.
- Every service has a known owning team, on-call rota and runbook.
- Every production change produces evidence for SOC 2: who changed what, who approved it, and which tests and scans passed.
- The CI pipeline includes security scanning (static analysis, dependency scanning and an SBOM, a software bill of materials listing every component in a build).

**Non-functional**

- The delivery path (CI and deployment) is available 99.9% of working hours.
- Median CI time for a typical service is under 10 minutes.
- The platform supports 1,500 production deploys a week by the end of year two, against about 420 today.
- The budget for platform tooling licences is £600k a year.

## Constraints

- The 18 infrastructure engineers move into the platform organisation, and you can hire 4 more. There is no other headcount.
- The company has a strong culture of team autonomy, and the 2024 mandate damaged trust.
- About 60 of the EC2 services are legacy and won't be containerised in the next two years.
- AWS is the only cloud, and that won't change.
- The board wants measurable improvement within 12 months.
- The SOC 2 audit window starts in month 9.

## Deliverables

### 1. Golden paths

Say which golden paths (supported, ready-made routes from code to production for a common kind of service) you build first and why, and what each one includes from code to production.

### 2. Portal and service catalogue

Describe the role of the portal and service catalogue (the list of every service with its owner and details), what goes in them, and when.

### 3. Platform team shape

Show how the platform organisation is structured, and how it works with the product teams.

### 4. Adoption plan

Describe how teams move onto the platform over 12 months without a mandate, and what happens to the old tooling.

### 5. Success metrics

Define how you'll measure whether the platform is working, with baselines and 12-month targets.

## Rubric

### Requirements and assumptions

Does the answer diagnose the problem before designing a solution?

- **1:** Goes straight to tools ("Backstage, Argo CD, Crossplane": a portal, a deployment tool and a resource-provisioning tool) without looking at where time is lost.
- **2:** Acknowledges the problems but treats them all as equally important.
- **3:** Uses the ticket data and delivery numbers to find the biggest sources of delay.
- **4:** As 3, plus plans a short value-stream mapping exercise with a few teams, treats the SOC 2 deadline as a lever, and states assumptions about which service types dominate.

### Core design

Are the golden paths and platform capabilities the right ones, in the right order?

- **1:** A portal first, or one abstraction meant to cover every workload.
- **2:** Sensible capabilities with no order or scope.
- **3:** Golden paths for the most common service types, with self-service resources, standard CI/CD and observability built in.
- **4:** As 3, plus an honest answer for the legacy EC2 estate (a lighter path, not a forced migration), clear escape hatches, and SOC 2 evidence generated by the pipeline.

### Organisation and adoption

Is the platform run as a product, and will teams choose to use it?

- **1:** A mandate, or a ticket-driven infrastructure team with a new name.
- **2:** A platform team, but no product management or user research.
- **3:** A platform team with a product manager, a pilot with a few teams, and paths that are optional but attractive.
- **4:** As 3, plus an enabling team (a small team that coaches others and then moves on) that helps teams migrate, a clear line between mandatory guardrails and optional paths, and a plan to retire the old CI systems once the new path has parity.

### Trade-offs

Does the answer weigh build against buy, and breadth against depth?

- **1:** No alternatives.
- **2:** Mentions alternatives without choosing.
- **3:** Explains build-versus-buy for the portal and CI, and why it doesn't cover every workload type at once.
- **4:** As 3, and says what it's deliberately not doing in year one and what would change that.

### Operability and failure modes

Does the platform itself have an owner, SLOs (service level objectives, its reliability targets) and a support model?

- **1:** Not considered.
- **2:** "The platform team supports it".
- **3:** SLOs for the delivery path, on-call for the platform, and a support rota that protects the roadmap.
- **4:** As 3, plus how platform changes are rolled out safely (versioned templates, staged upgrades) and what happens when a team needs something the platform doesn't support.

### Measurement and delivery

Will the company know whether it's working, and is the plan achievable?

- **1:** No metrics, or a vanity metric such as "number of services in the portal".
- **2:** DORA metrics (the four delivery measures from the DevOps Research and Assessment programme: deploy frequency, lead time, change failure rate and time to restore) with no baseline or target.
- **3:** DORA metrics plus adoption and developer experience measures, with baselines and targets.
- **4:** As 3, plus guidance against comparing teams on the numbers, a quarterly developer survey, and targets that are ambitious but credible for 22 people in 12 months.

## Hints

1. 1,100 tickets a quarter is data. What would sorting them by type tell you?
2. Which two service types cover most of the 420 services? Building those paths well beats building six paths badly.
3. SOC 2 needs evidence of change control in 9 months. How could the new path be the easiest way to provide it?
4. A catalogue and a portal aren't the same thing. One can be useful on day one, the other needs something behind it.
5. The 2024 mandate failed. What would make a sceptical team choose the new path?

## Reference Solution

The platform starts from the evidence (tickets and delivery numbers), builds **two golden paths well**, uses **SOC 2 evidence as the reason to adopt**, and is run as a product by a platform group of 22 with an enabling team that helps product teams move.

```mermaid
flowchart LR
  subgraph Teams[34 product teams]
    t1[Stream-aligned teams]
  end
  subgraph Platform[Platform group, 22 people]
    pm[Product manager + designer]
    del[Delivery: CI/CD, evidence]
    run[Runtime: EKS, Lambda]
    res[Resources: databases, queues, secrets, DNS]
    dx[Developer experience: catalogue, portal, docs]
    en[Enabling team: migration help]
  end
  t1 -- self-service: X-as-a-service --> del
  t1 -- self-service --> res
  en -- facilitating, 6-8 weeks per team --> t1
  t1 -- feedback, user research --> pm
```

### Golden paths

**Diagnose first (weeks 1–4).** Sort the last two quarters of tickets by type, and map the value stream with three teams, from commit to production and from "we need a new service" to first deploy. The usual pattern is that a handful of ticket types (databases, IAM roles, DNS and certificates, secrets) make up most of the volume, and that waiting for review, environments and manual approvals takes most of the 9-day lead time.

**Golden path 1: containerised HTTP service on EKS** (most of the 230 EKS services, and the default for anything new).

- A template repository with a service skeleton, health checks, structured logging and OpenTelemetry tracing.
- One standard CI pipeline (GitHub Actions, with shared reusable workflows): build, unit tests, static analysis, dependency scanning, SBOM, image signing. Median target under 10 minutes, helped by caching.
- Deployment through Argo CD (a GitOps tool that keeps Kubernetes in line with what's in Git) with environment promotion by pull request. Progressive delivery for production: a canary release sends a small share of traffic to the new version first, with automatic rollback if its error rate rises.
- Default dashboards, alerts and an SLO template.
- **Change evidence written automatically**: every deploy records the commit, the pull request approver, the test and scan results and the deployer, in a store auditors can query.

**Golden path 2: event consumer or worker on EKS** (the second most common type). The same as path 1, plus queue or Kafka wiring, dead-letter handling and lag alerts.

**Self-service resources** behind both paths: PostgreSQL (RDS, Amazon's managed databases), SQS queues (Amazon's managed message queue), S3 buckets (object storage), secrets and DNS, requested by pull request to the service's own repository (Terraform modules, or Crossplane claims), with policy checks instead of a human approval. These target the ticket types that make up most of the volume.

**Not in year one**: a full path for Lambda (it gets the standard CI pipeline and evidence, but not a template), and containerising the legacy EC2 estate. The 60 legacy EC2 services get a **"paved road for pipelines"**: the standard CI pipeline with scanning and SOC 2 evidence, deploying with their existing Ansible. This gives them audit compliance without a migration nobody has time for.

**Escape hatches**: teams can use raw Kubernetes manifests or their own Terraform, validated by the same policy checks (Kyverno and OPA, the Open Policy Agent: tools that reject configuration breaking the rules). Leaving the path is allowed, but the team then owns what it leaves out.

### Portal and service catalogue

- **The catalogue comes first and is cheap**: by month 2, import all 420 services into Backstage's catalogue with owner, on-call rota, repository, runtime and tier, discovered automatically from repositories and AWS tags, then corrected by teams. SOC 2 and incident response need ownership anyway, so this is useful straight away.
- **The portal becomes the front door only once paths exist**: software templates for "create a new service" go live when golden path 1 works end to end (month 4–5). Scorecards (has an owner, has an SLO, on the standard pipeline, no critical vulnerabilities) are added in month 6.
- **TechDocs** for platform documentation, linked from error messages and templates.
- **Build versus buy**: self-hosted Backstage needs about 2–3 engineers to run and extend. A managed Backstage offering costs licences but saves that effort. With a £600k budget and 22 people, a managed offering is probably the better choice, but decide after a 4-week spike. Either way, the portal is the visible part, not the platform itself.

### Platform team shape

The 18 infrastructure engineers plus 4 hires make a **platform group of 22**:

| Team | People | Owns |
|---|---|---|
| Product and design | 2 (1 PM hired, 1 designer shared or contract) | Roadmap, user research, adoption, docs standards |
| Delivery | 5 | CI workflows, Argo CD, progressive delivery, change evidence |
| Runtime | 5 | EKS clusters and upgrades, Lambda baseline, networking |
| Resources | 4 | Self-service modules for databases, queues, buckets, secrets, DNS |
| Developer experience | 3 | Catalogue, portal, templates, TechDocs |
| Enabling team | 3 (rotating) | Embedding with product teams for 6–8 weeks to move them onto the paths |

**Interaction modes** (Team Topologies): the platform teams offer **X-as-a-service** to product teams (a self-service product they use without needing to talk to the platform team). The enabling team works in **facilitating** mode, and leaves when a team is self-sufficient. During the pilot, the delivery and runtime teams **collaborate** closely with the pilot teams, then step back.

**Support**: one person from each platform team is on a weekly support rota for questions and tickets, so the rest of the group works on the roadmap. The platform has an on-call rota for the delivery path.

### Adoption plan

**Principles**: the paths are optional, but they're the easiest way to meet requirements that teams have anyway. A small set of **guardrails is mandatory** for everyone, on the path or off it: security scanning, change evidence for SOC 2, ownership in the catalogue and no long-lived credentials. That is a short, defensible list, which is different from mandating a pipeline.

| Months | What happens |
|---|---|
| 1–2 | Diagnosis, catalogue import, platform PM hired, pilot teams chosen |
| 2–4 | Golden path 1 built with **three pilot teams**: one keen, one typical, one sceptical. Fortnightly demos open to everyone |
| 4–6 | Templates in the portal, golden path 2, self-service databases and queues. The enabling team moves 4–5 teams |
| 6–9 | Paved-road pipeline for legacy EC2. Every team on standard CI with evidence before the SOC 2 window |
| 9–12 | Most EKS teams on path 1 or 2. Retire GitLab CI and one Jenkins instance |

**What makes teams move**: a new service in under a day, no more waiting on tickets, SOC 2 evidence for free, and someone from the enabling team doing the migration with them. Publish each migrated team's before-and-after lead time.

**Retiring the old tooling**: announce a retirement date only once the new path is at **parity** for the teams that use the old tool, and give at least 3 months' notice. The last Jenkins instance stays for the legacy estate until year two.

### Success metrics

| Measure | Baseline | 12-month target |
|---|---|---|
| Median lead time for changes | 9 days | under 2 days for teams on a golden path |
| Deploy frequency | about weekly per service | daily for teams on a golden path |
| Change failure rate | 22% | under 12% |
| New service to first production deploy | about 3 weeks | under 1 day |
| New joiner to first production deploy | about 6 weeks | under 1 week |
| Infrastructure tickets per quarter | about 1,100 | under 400 |
| Services on a golden path or paved road | 0% | 70% |
| Services in the catalogue with an owner | unknown | 100% |
| Developer satisfaction with tooling (quarterly survey) | measured in month 1 | +20 points |
| Delivery path availability, CI p50 | not measured | 99.9%, under 10 minutes |

DORA numbers are shown per team so teams can see their own trend, but **teams are never ranked against each other** on them. Doing that invites gaming the numbers. The survey catches what the numbers miss, such as a fast pipeline that's painful to use.

### Trade-offs taken

- **Two paths done well rather than five done badly**: Lambda and legacy teams wait for a full path, but they get audit compliance through the paved-road pipeline.
- **Catalogue early, portal later**: ownership data has immediate value, while templates without working paths behind them would repeat the 2024 failure.
- **Optional paths, mandatory guardrails**: slower adoption than a mandate, but it rebuilds trust, and the guardrails cover the real compliance needs.
- **GitHub Actions as the single CI**: the company already uses it, and it's cheaper to run than self-hosted Jenkins. The cost is migrating existing pipelines, which the enabling team helps with.
- **What would change the plan**: if diagnosis showed that most delay is in testing or approvals rather than infrastructure, the first investment would be test environments and automated approvals instead.

### Operability and failure modes

- The platform has **SLOs** (delivery path availability, CI duration, time to provision a database) and an on-call rota.
- **Templates and shared workflows are versioned**. Teams pin a version and get upgrade pull requests from a bot, so a broken change doesn't hit 300 engineers at once.
- **EKS upgrades** are staged: platform clusters first, then non-production, then production in waves, with a published calendar.
- **Requests the platform doesn't support** go to the product manager's backlog and are reviewed fortnightly. In the meantime the team uses the escape hatch, with the guardrails still applied.

## Common Mistakes

- Starting with the portal and calling it the platform.
- Designing the platform without looking at the tickets or the value stream, so it solves the wrong problem.
- Mandating the new path, which repeats the 2024 failure.
- One abstraction for every workload type, including the 60 legacy EC2 services.
- Renaming the infrastructure team without changing how it works, so it's still a ticket queue.
- No product manager and no user research, so the platform is built for the platform team.
- Metrics that measure activity (services in the portal, number of templates) rather than outcomes.
- Ranking teams by their DORA numbers.
- Ignoring the SOC 2 deadline, which is the best reason teams have to adopt the platform quickly.
