---
id: enterprise-architecture
title: "Enterprise Architecture"
group: architecture-design
tags: [enterprise-architecture, togaf, capability-mapping, portfolio, governance]
level: Architect
estimatedMinutes: 75
related: [technical-strategy, adrs-nfrs, business-requirement-gathering, diagrams-c4-uml-sequence, technical-debt, domain-driven-design]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Enterprise architecture (EA) connects business strategy to change across the whole organisation.** It looks at all of a company's business activities, applications, data and technology together. Solution architecture designs one solution, and technical architecture designs one platform or technology area. EA decides which changes are worth making, and in what order.
- **The business capability map is the most useful single artefact.** It describes *what* the business does, independently of org charts and systems, so investment, ownership and duplication can all be discussed in one language.
- **Current, target and transition architectures** turn a strategy into a sequence of fundable steps. Each transition must leave the business running and deliver value on its own.
- **Portfolio rationalisation** (reviewing every application and deciding to tolerate, invest in, migrate or eliminate it, the **TIME** model) is where EA saves real money: fewer applications, fewer licences, less risk.
- **Governance should make the right thing easy.** Principles, **reference architectures** (proven designs to reuse) and fast, advisory reviews beat a board that every team has to queue for. Use **TOGAF**, the most common EA framework, as a toolbox, not a process to follow from start to finish.

## Core Concepts

### Why this matters

A large insurer has grown by buying other companies. It now runs 870 applications, including five systems that do the same job, four customer databases and three accounting ledgers. Every change touches several of them, costs are far above competitors, and nobody can see the whole picture. Enterprise architecture is the discipline that maps what the business does and what supports it, decides what to keep, merge or retire, and turns strategy into a sequence of fundable, safe steps.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Enterprise architecture (EA) | Planning how the whole organisation's capabilities, data, applications and technology should change to meet its strategy. |
| Business capability | Something the business does, described without reference to who or how: "Price products", "Pay suppliers". |
| Capability map | A structured picture of all the organisation's capabilities, often coloured to show value, cost or risk. |
| Value stream | The end-to-end sequence of steps that delivers something to a customer, such as "order to delivery". |
| Application portfolio | The inventory of all the organisation's applications, with owners, costs and condition. |
| Current / target / transition architecture | Where the organisation is now, where it wants to be, and the stable steps in between. |
| Roadmap | The planned sequence of changes over time. |
| Principle / standard | A **principle** is an enduring rule with a reason ("buy for parity, build for differentiation"). A **standard** is a specific choice ("PostgreSQL is our default database"). |
| TOGAF | The Open Group Architecture Framework: a widely used method and vocabulary for enterprise architecture. |
| ERP / CRM | **Enterprise resource planning** software runs back-office functions like finance and stock. **Customer relationship management** software holds customer and sales information. |

### Three kinds of architecture

| | Enterprise architecture | Solution architecture | Technical architecture |
|---|---|---|---|
| **Scope** | The whole organisation, or a large business unit | One business problem or programme | One technology area or platform |
| **Question** | Which changes should we make, and in what order? | How do we solve this problem well? | How should this technology be built and run? |
| **Time horizon** | 2–5 years | The life of a project or product | The life of the platform |
| **Typical outputs** | Capability maps, target state, roadmaps, principles, portfolio decisions | Solution designs, ADRs (decision records), NFRs (non-functional requirements), integration designs | Platform designs, standards, reference implementations |
| **Main audience** | Executives, portfolio boards, architects | Delivery teams, product owners | Engineers, operations |

EA is not a bigger version of solution architecture. It works at a coarser grain and a longer horizon, and its main tool is the investment decision, not the design.

### Business capabilities

A **business capability** is something the business does or needs to be able to do, described independently of who does it and how: *Price products*, *Manage customer accounts*, *Fulfil orders*, *Pay suppliers*.

- Capabilities are **stable**: the organisation chart changes every year, but a retailer has needed to *Fulfil orders* for decades.
- They're **hierarchical**: level 1 (*Customer management*) breaks down into level 2 (*Onboard customer*, *Maintain customer profile*) and sometimes level 3.
- They're **not processes**: a process (*order to cash*) is a sequence that crosses many capabilities. A **value stream** shows that end-to-end flow from the customer's point of view.
- They're **not applications**: one application can support many capabilities, and one capability is often supported by several applications. That many-to-many mapping is where duplication becomes visible.

A **capability heat map** colours each capability by something the organisation needs to decide on: strategic importance, maturity, cost, risk or technical condition.

### Current, target and transition architectures

- **Current (baseline):** what exists today, at the level of detail decisions need. Usually far less detail than people expect.
- **Target:** where the organisation wants to be in 2–5 years, driven by strategy. It describes capabilities, data and the application and technology landscape, not every system's internals.
- **Transition architectures (plateaus):** stable intermediate states. Each one is a working organisation with fewer problems than the last, and each could be the place you stop if funding ends.

The gap between current and target becomes a set of **work packages**, sequenced by dependencies, value and risk into a **roadmap**.

### TOGAF and the ADM

The Open Group Architecture Framework (TOGAF) is the most widely used EA framework. Its **Architecture Development Method (ADM)** is a cycle:

| Phase | What it covers |
|---|---|
| Preliminary | Setting up the EA capability: scope, principles, tools |
| A. Architecture Vision | Scope, stakeholders, the business case for this cycle |
| B. Business Architecture | Capabilities, value streams, organisation |
| C. Information Systems Architectures | Data and application architecture |
| D. Technology Architecture | Platforms, infrastructure, standards |
| E. Opportunities and Solutions | Grouping the gaps into work packages |
| F. Migration Planning | Transition architectures and the roadmap |
| G. Implementation Governance | Making sure delivery matches the architecture |
| H. Architecture Change Management | Deciding when the architecture itself must change |
| Requirements Management | The centre of the cycle, feeding every phase |

**Use it as a checklist, not a waterfall.** Most successful practices take the vocabulary and a few artefacts, and run small, fast cycles focused on one business problem at a time.

### Application portfolio management and TIME

An **application portfolio** is the inventory of applications, with each one's owner, business capabilities, cost, users, technology and condition. The research firm Gartner's **TIME** model places each application on two axes, business value and technical condition:

| | Low technical condition | High technical condition |
|---|---|---|
| **High business value** | **Migrate**: valuable, but on a weak platform. Re-platform or replace | **Invest**: keep improving it |
| **Low business value** | **Eliminate**: retire it, moving users and data elsewhere | **Tolerate**: keep running at minimum cost, no new investment |

### Principles, standards and reference architectures

- **Architecture principles** are enduring rules with a statement, a rationale and implications. For example, *"Buy for parity, build for differentiation"*, with the implication that a custom build of a commodity capability needs an explicit exception.
- **Standards** are specific choices: *PostgreSQL is the default relational database*. They usually live in a **technology radar** (a published guide to which technologies to adopt, trial, hold or retire) or a lifecycle catalogue.
- **Reference architectures** are proven, reusable designs for a recurring problem, such as *an internet-facing web application* or *an event-driven integration*, with the decisions already made and the reasons recorded.

### Worked example: scoring a small portfolio with TIME

A logistics company's finance area has six applications. The architect scores each one from 1 to 5 on **business value** (use, criticality, fit with strategy) and **technical condition** (supportability, security, cost of change, vendor status), with the business owners and engineers in the room:

| Application | Capability | Value | Condition | Annual cost | Quadrant | Decision |
|---|---|---|---|---|---|---|
| ERP finance module | Record transactions | 5 | 4 | £420k | Invest | Strategic platform: extend it |
| Expenses app (SaaS) | Manage expenses | 3 | 4 | £60k | Tolerate | Keep it, no customisation |
| Legacy invoicing (in-house, 2009) | Bill customers | 5 | 1 | £180k | **Migrate** | Move billing into the ERP |
| Second expenses tool (acquired company) | Manage expenses | 2 | 2 | £35k | **Eliminate** | Move its 300 users to the main expenses app |
| Treasury spreadsheets with macros | Manage cash | 4 | 1 | £15k | **Migrate** | Replace with the ERP treasury module |
| Old reporting server | Report finances | 1 | 2 | £50k | **Eliminate** | Reports already exist in the data warehouse |

**What the numbers show:**
- **Duplication**: two applications for *Manage expenses*. That's a quick, low-risk saving of £35k a year plus the risk of an unsupported tool.
- **Concentration of risk**: *Bill customers* has high value and poor condition, and it's the most urgent item, even though it isn't the most expensive.
- **The biggest saving isn't the biggest cost**: the ERP costs most, but it's the platform the others should move onto.
- **Spreadsheets count**: **end-user computing** (spreadsheets, macros and small tools built by business staff) that runs a critical capability belongs in the portfolio.

**The roadmap that follows:** eliminate the duplicate expenses tool and the reporting server in quarter 1 (about £85k a year saved, low risk), then migrate invoicing into the ERP over quarters 2–4, with treasury following, because both depend on the same ERP configuration work.

## How It Works

How EA turns a strategic goal into delivered change: the goal is traced to the capabilities it needs, gaps become funded work packages, and delivery teams build them, with architecture reviews along the way.

### From capability heat map to funded change

```mermaid
sequenceDiagram
  participant EX as Executive team
  participant EA as Enterprise architects
  participant BO as Business owners
  participant PB as Portfolio board
  participant DT as Delivery teams
  %% step: The executive team sets a strategic goal: grow the B2B channel by 40% in three years. That goal, not a technology wish list, is where the architecture work starts.
  %% step: The enterprise architects run workshops with the business owners to heat-map the capabilities that B2B growth depends on. Quoting, credit checks and account management come out red, because each is slow, manual and spread over several systems.
  %% step: Business owners confirm the scores and add the numbers: quotes take 4 days, and there are three separate customer records. Their agreement matters more than the architects' opinion.
  %% step: The architects draw a target architecture for those capabilities, with two transition architectures in between. Each transition leaves the business working and delivers something useful on its own.
  %% step: The roadmap and its business case go to the portfolio board, which funds transition 1 and asks for evidence from it before committing to transition 2.
  %% step: Delivery teams get the scope, the guardrails (principles, reference architectures, the target data ownership) and the freedom to design the details themselves.
  %% step: As teams deliver, they report progress against the outcome measures, such as quote turnaround time, not just against milestones.
  %% step: The architects update the heat map and the roadmap with what was learned. The target architecture is a living plan, revised each quarter, not a document fixed at the start.
  EX->>EA: Strategic goal: grow B2B by 40% in 3 years
  EA->>BO: Heat-map the capabilities B2B depends on
  BO-->>EA: Scores confirmed, with evidence
  EA->>EA: Target and two transition architectures
  EA->>PB: Roadmap and business case
  PB->>DT: Fund transition 1, with guardrails
  DT-->>PB: Progress against outcome measures
  DT-->>EA: Lessons, updated heat map and roadmap
```

### The layers of an enterprise view

```mermaid
flowchart TB
  S["Strategy and goals"] --> C["Business capabilities and value streams"]
  C --> D["Information: key data and who owns it"]
  C --> A["Applications supporting each capability"]
  D --> A
  A --> T["Technology platforms and standards"]
  C --> R["Roadmap: transition architectures and work packages"]
  A --> R
  T --> R
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| Formal EA practice with TOGAF artefacts | Large, regulated organisations with many business units and a big portfolio | Startups and small organisations, where it adds paperwork | Consistency and traceability vs speed and overhead |
| Lightweight EA (capability map, roadmap, principles) | Most organisations of 500 to 5,000 people | Heavily regulated settings that require formal evidence | Low overhead vs less rigour |
| Central architecture review board | High-risk, cross-cutting or expensive decisions | Routine decisions that a principle or reference architecture already covers | Consistency vs queueing and lost ownership |
| Federated architects embedded in business units | Diverse business units with different markets | A small organisation where one team can cover everything | Local knowledge vs drift between units |
| Detailed current-state documentation | A specific decision needs it (a migration, a divestment) | As an end in itself | Accuracy vs effort that goes stale |
| Big-bang target architecture | Rarely: a regulatory deadline or a divestment with no alternative | Almost always | One step vs a single, very large risk |

## Common Pitfalls & Anti-patterns

- **The ivory tower** — architects producing models and standards that nobody in delivery reads, because they never had to live with the consequences.
- **Boiling the ocean** — documenting the entire current state in detail before making any decision. It's out of date before it's finished.
- **Framework worship** — following every TOGAF phase and producing every artefact, whatever the question.
- **Capability maps that are org charts** — capabilities named after departments, so the map changes with every reorganisation.
- **Target states with no path** — a beautiful five-year picture with no transitions, no costs and no sequence.
- **The review board as a gate** — a monthly meeting with a six-week queue, so teams either wait or route around it.
- **Principles nobody can disagree with** — "systems should be secure and scalable" changes no decision.
- **Rationalisation without a home** — deciding to eliminate an application without anywhere for its users and data to go.

## Real-world Scenario

**Context:** An insurance group of 6,000 people had grown through acquisitions into four business units with 870 applications, including five policy administration systems, four CRMs and three **general ledgers** (core accounting systems). IT spend was 30% above the industry benchmark, and a regulator had raised concerns about end-of-life systems. A previous EA team had spent 18 months building a detailed repository that nobody used, and had been disbanded.

**Decision:**
1. **Start small and visible:** a 12-person EA function, with one architect embedded in each business unit and a small central team. The mandate came from the **CFO** (chief financial officer) and the **CIO** (chief information officer) together, tied to a cost and risk target.
2. **A one-page level 1 capability map** with about 40 capabilities, agreed with the business unit leaders in six weeks, then a level 2 map only where decisions needed it.
3. **Portfolio data from systems, not surveys:** licences and contracts from procurement, hosting costs from the cloud bills and the **CMDB** (configuration management database, the IT inventory), users from single sign-on logs, vulnerabilities from security tools. Owners confirmed the numbers rather than producing them.
4. **TIME by capability:** each duplicated capability got a target platform and a retirement plan. Policy administration was handled as a multi-year migration rather than a single decision.
5. **Governance as a service:** reference architectures for the five most common solution types, a fortnightly architecture clinic, and a review only for changes that were cross-unit, above £1m, or exceptions to principles.

**Outcome:** in three years the portfolio went from 870 to 520 applications. Licence and hosting savings were about £14m a year. The regulator's end-of-life findings were closed, and the policy administration consolidation reached its second transition architecture.

**What I'd do differently:** Measure the time-to-decision for architecture reviews from day one. It took a year to prove that the new process was faster than the old one, and in the meantime some teams still assumed it was a bottleneck.

## Interview Questions

### What is enterprise architecture, and how does it differ from solution and technical architecture? {#ea-vs-solution-architecture}

**Level:** Foundation

**Model answer:**
**Enterprise architecture** connects an organisation's strategy to the changes it makes across its business, information, applications and technology. Its main question is *which changes should we make, and in what order?*

| | Enterprise | Solution | Technical |
|---|---|---|---|
| Scope | The organisation or a large unit | One problem or programme | One technology area |
| Horizon | 2–5 years | A project or product | A platform's life |
| Main tool | Investment and portfolio decisions | Design | Platform design and standards |

**How they work together:**
- EA sets the **direction and the guardrails**: the target landscape, principles, standards and which capabilities to invest in.
- Solution architects design **within** that, and feed back where the guardrails don't fit reality.
- Technical architects design the **platforms** that many solutions use.

**What EA is not:** a document library, an approval board, or a team that designs every system. When EA becomes those things, delivery routes around it.

**What the interviewer is looking for:**
A clear distinction by scope, horizon and the kind of decision each makes, and an understanding that EA works through investment decisions and guardrails, not by designing solutions.

**Follow-ups:**
- Can one person do all three roles in a smaller company?
- How does an enterprise architect know whether they're adding value?

**Red flags:**
- "Enterprise architecture is solution architecture for big companies."
- Describing EA only as governance or documentation.

### What is a business capability map, and why build one? {#capability-map}

**Level:** Foundation

**Model answer:**
A **capability map** is a hierarchical model of *what* the business does, such as *Acquire customers*, *Price products*, *Fulfil orders* and *Manage workforce*, independently of how it's organised or which systems support it.

**Why it's useful:**
- **A shared language**: executives, business owners and engineers can discuss the same box.
- **Stability**: capabilities change far less often than the org chart or the systems, so the map stays useful for years.
- **Investment decisions**: a heat map shows where to invest (strategic and weak), where to stop investing, and where to buy commodity capabilities.
- **Duplication**: mapping applications to capabilities shows, for example, four systems for *Manage customer data*.
- **Ownership and data**: each capability can have a business owner and the data it masters.

**How to build one:**
- Start at **level 1** with 20–50 capabilities on one page. Go to level 2 only where a decision needs it.
- Use **nouns or verb-noun pairs**, not department names or system names.
- Use an industry reference model (for example **BIAN** for banking or **ACORD** for insurance, both standard industry capability models) as a starting point, then adapt it.
- Get the business leaders to agree it. A map only architects believe in is useless.

**What the interviewer is looking for:**
Capabilities as stable "what", distinct from processes, organisations and systems, and concrete uses: heat maps, duplication, ownership and investment.

**Follow-ups:**
- How is a capability different from a process or a value stream?
- How many levels deep would you go?

**Red flags:**
- A capability map that mirrors the org chart.
- Building a five-level map before using level 1 for any decision.

### What are current, target and transition architectures? {#current-target-transition}

**Level:** Foundation

**Model answer:**
- **Current (baseline) architecture**: what exists now. Document only what a decision needs: which capabilities, applications, data and integrations are involved, and their problems.
- **Target architecture**: where the organisation wants to be in 2–5 years, derived from strategy. It shows capabilities, data ownership, the application landscape and key platforms, not internal designs.
- **Transition architectures**: stable intermediate states between the two.

**Why transitions matter:**
- Large change takes years, and funding, priorities and people change in that time. Each transition should be a **working state that delivers value on its own**, so stopping there isn't a disaster.
- They make **dependencies explicit**: for example, the customer master must exist before the second CRM can be retired.
- They give **checkpoints** where the target can be revised with what's been learned.

**A gap analysis** compares current and target and lists what must be added, changed or removed. The gaps are grouped into **work packages**, then sequenced into a **roadmap**.

**What the interviewer is looking for:**
All three states, and especially why transition architectures must be stable and valuable on their own. Bonus for keeping the current state light.

**Follow-ups:**
- How often should the target architecture change?
- What makes a transition architecture "stable"?

**Red flags:**
- A target state with no path to it.
- Spending months on the current state before deciding anything.

### What is TOGAF's ADM, and how much of it should you use? {#togaf-adm}

**Level:** Foundation

**Model answer:**
**TOGAF** (The Open Group Architecture Framework) is the most widely used EA framework. Its core is the **Architecture Development Method (ADM)**, a cycle of phases:

- **Preliminary**: set up the EA practice.
- **A. Architecture Vision**: scope, stakeholders and the business case for this piece of work.
- **B. Business**, **C. Information Systems** (data and applications) and **D. Technology** architectures: current, target and gaps in each domain.
- **E. Opportunities and Solutions** and **F. Migration Planning**: work packages, transition architectures and the roadmap.
- **G. Implementation Governance**: making sure delivery matches the intent.
- **H. Change Management**: deciding when the architecture must change.
- **Requirements Management** sits at the centre and feeds every phase.

**How much to use:** treat it as a **checklist and a shared vocabulary**, not a process to run in full. A useful cycle might take a few weeks, focus on one business problem, and produce only the artefacts the decision needs: a capability heat map, a target picture, a roadmap and a few principles. TOGAF itself says it should be tailored.

Other frameworks worth knowing: **ArchiMate** (a modelling language from the same organisation), **Zachman** (a classification of artefacts rather than a method), and industry reference models such as BIAN.

**What the interviewer is looking for:**
A working knowledge of the phases, and a pragmatic view that the value is in the thinking and vocabulary, tailored to the organisation.

**Follow-ups:**
- Which ADM artefacts would you produce for a three-month initiative?
- How does the ADM fit with agile delivery?

**Red flags:**
- Running every phase in sequence for every initiative.
- Dismissing frameworks entirely without knowing what they offer.

### What artefacts does an EA practice produce, and which are worth maintaining? {#ea-artefacts}

**Level:** Foundation

**Model answer:**
**Worth maintaining continuously** (they're used for decisions every month):
- **Capability map** with owners and a heat map.
- **Application portfolio**: each application's owner, capabilities, cost, users, lifecycle and condition.
- **Principles and standards**, including a technology lifecycle catalogue or radar.
- **Roadmaps** per business area, revised quarterly.
- **Reference architectures** for common solution types.
- **Key data ownership**: which system masters customers, products, orders and so on.

**Produced for a decision, then archived:**
- Detailed current-state models for a specific migration or divestment.
- Options analyses and business cases.
- Due diligence reports.

**Rarely worth it:** exhaustive models of every interface and server maintained by hand. They go stale within months. Where that detail is needed, generate it from systems (cloud inventories, API gateways, service catalogues).

**The test for any artefact:** which decision does it support, who uses it, and who keeps it current?

**What the interviewer is looking for:**
A short list of high-value living artefacts, a distinction between living and decision-specific documents, and the habit of generating detail rather than drawing it.

**Follow-ups:**
- Where would you keep these artefacts?
- How do you know when an artefact has stopped being useful?

**Red flags:**
- Listing every TOGAF artefact as essential.
- No owner or update process for the living artefacts.

### How do you build a capability heat map and use it to direct investment? {#capability-heat-map}

**Level:** Senior

**Model answer:**
**1. Choose the question first.** A heat map answers a decision, so pick the dimensions accordingly:
- **Strategic importance**: is this capability a differentiator, or commodity? (A Wardley-style view helps here.)
- **Performance or maturity**: how well does it work today, measured by speed, cost, quality and customer experience?
- **Technical condition**: the health of the applications and data supporting it.
- **Risk**: regulatory, security or vendor end of life.

**2. Score with evidence, not opinion.** Use metrics where they exist (quote turnaround, error rates, cost per transaction, incident counts, application condition from the portfolio), and agree scores in workshops with business owners.

**3. Read the combinations:**

| Importance | Performance | Action |
|---|---|---|
| High (differentiating) | Weak | **Invest**: build or significantly improve, often in-house |
| High | Strong | Protect and keep improving |
| Low (commodity) | Weak | Buy or standardise: SaaS, a shared service |
| Low | Strong | Leave alone, keep costs down |

**4. Turn it into decisions:** a ranked list of capabilities to invest in, with outcome measures, feeding the roadmap and portfolio funding. Re-score each year or after a strategy change.

**Common mistakes:** colouring everything red, scoring alone in the architecture team, and heat maps with no decision attached.

**What the interviewer is looking for:**
Dimensions tied to a decision, evidence-based scoring with business owners, the importance-versus-performance reading, and a link to funding.

**Follow-ups:**
- What would you do if two business units scored the same capability very differently?
- How do you stop the heat map becoming political?

**Red flags:**
- Architects scoring on their own.
- A heat map that doesn't lead to any investment decision.

### How do you rationalise an application portfolio using TIME? {#time-rationalisation}

**Level:** Senior

**Model answer:**
**1. Build the inventory from systems.** Licences and contracts from procurement, hosting cost from cloud bills and the CMDB, users from single sign-on logs, vulnerabilities and support status from security and vendor data. Owners confirm the data, rather than filling in a survey from scratch.

**2. Map applications to capabilities.** This exposes duplication: three tools supporting *Manage expenses* are a rationalisation candidate whatever their individual scores.

**3. Score business value and technical condition** (for example 1–5 each), using clear criteria:
- **Value:** number of users, criticality, fit with strategy, revenue it supports.
- **Condition:** vendor support, security, ease of change, operating cost, skills available.

**4. Classify:**
- **Invest** (high value, good condition): extend it.
- **Tolerate** (low value, good condition): keep it running cheaply, no new features.
- **Migrate** (high value, poor condition): re-platform or replace.
- **Eliminate** (low value, poor condition): retire it.

**5. Plan the moves.** Every eliminate and migrate needs a destination for users and data, a retirement date, archiving for records that must be kept, and someone who owns the work. Start with quick wins (duplicates with few users) to build credibility and fund the harder moves.

**6. Track savings and risk reduction** as benefits are realised, not when decisions are made.

**What the interviewer is looking for:**
Data from systems, mapping to capabilities, explicit scoring criteria, the four quadrants, and execution: destinations, archiving, sequencing and tracked benefits.

**Follow-ups:**
- An application has low value but one powerful sponsor. What do you do?
- How do you handle records you must keep for 10 years after retiring a system?

**Red flags:**
- Classification without a plan for where users and data go.
- Counting savings before the application is actually switched off.

### What is a reference architecture, and how does it differ from a standard or a pattern? {#reference-architecture}

**Level:** Senior

**Model answer:**
- A **pattern** is a reusable solution to a recurring design problem, in general terms: *circuit breaker*, *outbox*, *strangler fig*.
- A **standard** is a specific, enforceable choice: *PostgreSQL is the default relational database*, *all services emit OpenTelemetry traces*.
- A **reference architecture** is a complete, proven design for a recurring **type of solution** in this organisation, such as *an internet-facing web application*, *an internal API* or *a batch data pipeline*. It combines patterns and standards, with the decisions already made and the reasons recorded.

**What a good reference architecture contains:**
- When to use it, and when not to.
- A diagram (C4 container level) with the components and platform services.
- The decisions it embodies, with links to ADRs: hosting, identity, data, networking, observability, security controls.
- NFRs it's designed to meet: availability, scale, recovery targets.
- A **working implementation**: a template repository or infrastructure modules, so teams start from code, not a document.
- An owner and a version.

**Why it matters for EA:** reference architectures are the cheapest form of governance. A team that follows one doesn't need an architecture review for those decisions, so reviews can focus on genuinely new problems.

**What the interviewer is looking for:**
Clear distinctions between pattern, standard and reference architecture, the contents of a good one, a working implementation, and its role in reducing review overhead.

**Follow-ups:**
- How do you keep reference architectures current?
- What happens when a team needs to deviate from one?

**Red flags:**
- Reference architectures that are only slides.
- Mandating one for every solution regardless of fit.

### Your architecture review board has a six-week queue and teams route around it. How do you fix it? {#arb-bottleneck}

**Level:** Senior

**Model answer:**
**First, find out why.** Look at the last six months: what was submitted, how long each item waited, what was changed as a result, and what was approved without change. Usually most submissions were routine, and the board added little except delay.

**Then change what needs a review:**
- **Covered by guardrails, no review**: anything that follows a reference architecture and the standards. Automated checks (policy as code, templates) provide the evidence.
- **Lightweight, asynchronous review**: a written proposal (an ADR or design doc) reviewed by one or two architects within a few days, for moderate-risk changes.
- **Board review**: only for decisions that are cross-cutting, expensive (above an agreed threshold), irreversible, or exceptions to principles.

**Change how it works:**
- **Advisory by default**: the board advises and records concerns, and the accountable owner decides, except for a small set of non-negotiables (security, regulatory).
- **Weekly slots and a service level**: for example, a decision within 10 working days.
- **Architects engage early**, in design sessions and clinics, so the formal review confirms rather than discovers.
- **Publish decisions and reasoning**, so precedent replaces repeated reviews.

**Measure it:** time to decision, the share of submissions needing changes, and how often teams use the clinics. If most reviews end in "approved as submitted", the threshold is still too low.

**What the interviewer is looking for:**
Diagnosis from data, tiered review based on risk, guardrails replacing reviews for routine work, an advisory model with clear accountability, service levels, and measurement.

**Follow-ups:**
- A team ignored the board and built something that conflicts with a principle. What now?
- How do you staff the board so it understands delivery?

**Red flags:**
- Making the board stricter to stop teams routing around it.
- Removing all review, including for irreversible, high-cost decisions.

### How do you keep an architecture repository and application inventory accurate? {#architecture-repository}

**Level:** Senior

**Model answer:**
**Accept that manual repositories decay.** An inventory updated by surveys is out of date within a quarter. Design it so most data arrives automatically and people only confirm or correct.

**Automated sources:**
- **Cloud inventories and tags**: what's running, where, and at what cost.
- **Single sign-on and identity logs**: which applications are used, and by how many people.
- **Procurement and contract systems**: SaaS subscriptions, licences and renewal dates.
- **Service catalogues** (such as Backstage) and code repositories: ownership, technology, dependencies.
- **API gateways and integration platforms**: which systems talk to which.
- **Security tooling**: vulnerabilities and end-of-support components.

**Human input, kept small:** business owner, capabilities supported, criticality and data classification. Ask owners to confirm these quarterly, with a prompt that shows the current values.

**Make the data useful, so people keep it right:** if renewal decisions, security reviews, DR planning and cost reports all use the repository, errors get noticed and fixed. A repository used only by architects is never accurate.

**Find shadow IT** (technology bought or built outside IT's knowledge): compare single sign-on logs and expense reports with the inventory to find SaaS products bought on company credit cards.

**What the interviewer is looking for:**
Automation over surveys, a clear split between automated and owned fields, usefulness as the driver of accuracy, and shadow IT discovery.

**Follow-ups:**
- Would you use a commercial EA tool, a service catalogue, or both?
- What's the minimum data an application record needs?

**Red flags:**
- An annual survey as the main source.
- A repository nobody outside architecture uses.

### What are value streams, and how do they complement a capability map? {#value-streams}

**Level:** Senior

**Model answer:**
A **value stream** (in business architecture) is the end-to-end sequence of stages that delivers value to a customer or stakeholder, such as *Acquire a new customer* or *Settle a claim*, seen from the customer's point of view.

**How it complements capabilities:**
- The **capability map** says *what* the business can do, in a stable hierarchy.
- The **value stream** says *how value flows* across those capabilities. Each stage uses several capabilities.
- Mapping one onto the other shows **which capabilities matter most for a given outcome**. If *Settle a claim* is too slow, the stages and capabilities in that stream are where to look.

**Example: settle a claim**

| Stage | Capabilities used |
|---|---|
| Notify claim | Manage customer contact, Capture claim |
| Assess claim | Verify policy coverage, Assess damage, Detect fraud |
| Agree settlement | Calculate settlement, Manage approvals |
| Pay | Make payments, Record transactions |

If the heat map shows *Verify policy coverage* as weak and it sits in the slowest stage, it's a clear investment candidate.

**Not to be confused with** value stream mapping in lean software delivery, which maps the flow of work from idea to production. The ideas are related, but the business architecture version is about the customer's outcome.

**What the interviewer is looking for:**
The customer-outcome view, how stages map to capabilities, how that focuses investment, and awareness of the two meanings of the term.

**Follow-ups:**
- How many value streams does a typical organisation have?
- How would you measure the performance of a value stream?

**Red flags:**
- Treating value streams and capabilities as the same thing.
- Modelling value streams at the level of detailed process steps.

### How do you manage technology lifecycle and obsolescence across a large estate? {#technology-lifecycle}

**Level:** Senior

**Model answer:**
**1. Keep a lifecycle catalogue** of the technologies in use (operating systems, databases, runtimes, frameworks, major products), each with a status:

| Status | Meaning |
|---|---|
| Emerging | Being evaluated, use only in pilots |
| Preferred | The default for new work |
| Contained | Allowed where it already exists, not for new work |
| Retiring | A plan and a date to remove it |
| Prohibited | Must not be used (for example a library with no security support) |

**2. Track vendor dates.** End of mainstream support and end of extended support for each product and version, from vendor lifecycle pages, linked to the inventory so you know which applications use each version.

**3. Plan ahead.** Anything reaching end of support within 18–24 months gets a remediation plan and funding in the next planning cycle. Waiting until the last six months turns routine upgrades into emergencies and costly extended-support contracts.

**4. Make upgrades routine.** Small, regular upgrades (runtime and framework versions every year) are cheaper than big jumps every five years. Platform teams can automate much of it.

**5. Report risk in business terms:** "14 customer-facing applications run on a database version that loses security support in 11 months" gets funding, while "we have technical debt" doesn't.

**What the interviewer is looking for:**
A lifecycle catalogue with clear statuses, vendor dates linked to the inventory, a planning horizon long enough to avoid emergencies, routine upgrades, and risk explained in business terms.

**Follow-ups:**
- A business unit refuses to fund an upgrade for a system they say works fine. What do you do?
- How does this relate to a technology radar?

**Red flags:**
- Discovering end-of-support dates when the vendor stops issuing patches.
- Treating upgrades as one-off projects rather than routine work.

### How do you measure the value of an enterprise architecture function? {#ea-value}

**Level:** Senior

**Model answer:**
EA is valuable only if it changes outcomes, so measure outcomes it can plausibly influence, not artefacts produced.

**Outcome measures:**
- **Portfolio**: number of applications, duplicated capabilities, licence and hosting cost, realised savings from retirements.
- **Risk**: applications on unsupported technology, end-of-life findings from audits or regulators, critical capabilities with a single point of failure.
- **Delivery**: time from idea to funded, designed work, reuse of reference architectures and shared platforms, the share of projects that hit integration or data surprises late.
- **Strategy**: progress of strategic capabilities on the heat map, measured by the business metrics behind them.

**Service measures** (how EA works with others):
- Time to an architecture decision.
- Satisfaction of delivery teams and business owners, from a short survey.
- How often teams come to architects early, rather than at a review gate.

**Avoid:** counting documents, models or reviews completed. They measure activity, not value.

**Report it simply:** a quarterly one-page summary for the executive sponsor, with savings realised, risks reduced and decisions accelerated, and one or two stories of decisions that EA changed.

**What the interviewer is looking for:**
Outcome measures across cost, risk, delivery and strategy, service measures for how EA is experienced, and a refusal to measure activity.

**Follow-ups:**
- How do you attribute savings to EA when many people contributed?
- What would you do if the survey showed delivery teams see EA as a blocker?

**Red flags:**
- "Number of artefacts in the repository."
- No measures at all because "architecture is strategic".

### Two merged companies each have their own CRM, ERP and billing systems. Plan the target application landscape. {#post-merger-landscape}

**Level:** Architect

**Model answer:**
**1. Understand the deal and the timeline.** The integration thesis (cost savings, cross-selling, a single customer view), the date of legal day one, regulatory constraints, and any transitional service agreements with a seller. These decide what must happen first.

**2. Day-one essentials only.** Make the combined company able to operate legally from day one: email and identity federation, consolidated financial reporting (often by mapping both ledgers into a reporting layer), and payroll. Don't migrate core systems on day one.

**3. Capability-by-capability target decisions:**
- Map both companies' applications to one capability map.
- For each duplicated capability, choose a **target platform** by business fit, condition, scale, contracts and data volumes, not by which company was the acquirer.
- Often: **one ERP and one general ledger** (finance consolidation drives savings and control), **one CRM** if cross-selling is the goal, and **billing last**, because it touches customers and revenue directly.

**4. Bridge with integration while migrating.** A customer master and cross-reference of customer ids lets sales see both customer bases before the CRMs are merged. Financial consolidation can run in a reporting layer before the ledgers are merged.

**5. Sequence by value and risk** into transition architectures:
- **T1 (0–6 months)**: identity, collaboration, consolidated reporting, the customer cross-reference.
- **T2 (6–18 months)**: a single ledger and ERP, and a single CRM.
- **T3 (18–36 months)**: billing consolidation, product rationalisation, retirement of the remaining duplicates.

**6. Manage people and contracts:** licence terms and renewal dates often decide timing, and keeping key people from both companies matters as much as the technology choice.

**What the interviewer is looking for:**
Deal-driven priorities, a minimal day one, target decisions per capability on merit, bridging integration, transition architectures sequenced by value and risk, and attention to contracts and people.

**Follow-ups:**
- The acquired company's CRM is clearly better, but the acquirer's leadership wants theirs. How do you handle it?
- What would change if the deal were a divestment instead?

**Red flags:**
- Choosing every target system from the acquiring company by default.
- Migrating billing in the first six months.

### Design an enterprise architecture function for a 2,000-person organisation that has none. {#design-ea-function}

**Level:** Architect

**Model answer:**
**1. Start from a business problem, with a sponsor.** EA without a mandate becomes a documentation team. Tie it to a problem the executives already care about, such as rising IT costs, a failed transformation, regulatory findings or a strategy that needs a new capability, and get a sponsor at CIO or CFO level.

**2. Shape and size.** For 2,000 people, perhaps 4–6 architects:
- A **chief or lead enterprise architect** working with the executive team.
- **Domain architects** aligned to major business areas, working closely with business owners and delivery teams.
- Strong links to (not ownership of) solution architects in delivery teams.

**3. First 90 days:**
- A level 1 **capability map** agreed with business leaders.
- An **application inventory** built from systems data.
- **Five to eight principles** that genuinely constrain decisions.
- One visible win: for example, a rationalisation that saves money in six months, or a clear roadmap for a strategic capability.

**4. First year:**
- Heat maps and roadmaps for the two or three business areas that matter most to the strategy.
- **Reference architectures** for the most common solution types, with working templates.
- A **lightweight governance model**: guardrails first, risk-based reviews, a decision service level.
- A seat in **portfolio and investment planning**, which is where EA has most influence.

**5. Ways of working:** architects spend most of their time with business owners and delivery teams, not in the repository. Every artefact has a decision it supports.

**6. Measures:** portfolio cost and size, technology risk, time to decision, and stakeholder satisfaction, reported quarterly to the sponsor.

**What the interviewer is looking for:**
A mandate from a real problem and senior sponsor, a small team close to the business, quick visible value, a light artefact set, influence through investment planning, and measures.

**Follow-ups:**
- The CIO wants a full current-state repository first. How do you respond?
- How do you hire enterprise architects who can work with both executives and engineers?

**Red flags:**
- Starting by buying an EA tool and modelling everything.
- An EA team with no link to funding decisions.

### The CIO wants to cut the application estate from 900 to 500 applications in three years. How do you plan it? {#portfolio-reduction}

**Level:** Architect

**Model answer:**
**1. Challenge the target constructively.** The number of applications is a proxy. The real goals are probably cost, risk and complexity. Agree the measures with the CIO (cost, unsupported technology, duplicated capabilities) as well as the count, so the programme doesn't retire 400 tiny tools and keep the expensive problems.

**2. Baseline from data:** an inventory built from systems, with cost, users, capabilities, condition and contracts for each application.

**3. Segment the 400 to remove:**

| Segment | Typical share | Approach |
|---|---|---|
| Unused or barely used (SSO logs show few users) | 15–25% | Confirm with owners, archive data, switch off. Fast |
| Duplicates of a strategic platform | 20–30% | Migrate users and data to the target platform |
| Functionality absorbed by a new platform | 10–20% | Retire as part of planned programmes (ERP, CRM) |
| End-of-life and high-risk | 10–15% | Replace or re-platform, prioritised by risk |

**4. Run it as a programme:**
- **Waves** of quick wins first, to free licence money and build credibility.
- A **retirement factory**: a standard playbook for data archiving, access removal, contract termination and decommissioning, so each retirement takes days, not months.
- **Business ownership** of each decision, with architecture providing the analysis.
- **A one-in, one-out rule** for new applications in duplicated capabilities, so the estate doesn't refill.

**5. Track realised benefits:** contracts actually terminated, infrastructure actually removed, risks closed. Report quarterly against the agreed measures.

**What the interviewer is looking for:**
Reframing the count into outcome measures, data-driven segmentation, a repeatable retirement process, business ownership, controls to stop the estate growing back, and realised benefits.

**Follow-ups:**
- How do you handle applications that hold records you must keep for years?
- Halfway through, the count is on track but costs haven't fallen. What happened?

**Red flags:**
- Chasing the number without looking at cost or risk.
- No archiving or contract plan, so "retired" applications keep running.

### How do you govern architecture across a federated organisation with autonomous business units? {#federated-governance}

**Level:** Architect

**Model answer:**
**Decide what's global and what's local, explicitly.** Federation works when the small set of shared decisions is clear and enforced, and everything else is left to the business units.

**Typically global** (decided once, centrally):
- **Identity, security and compliance** controls.
- **Shared data**: customer, product and financial master data, and the data needed for group reporting.
- **Group platforms** where scale matters: cloud **landing zones** (pre-configured, secure cloud account setups), finance, HR, collaboration.
- **Integration standards** for anything crossing units.
- **A small set of principles**.

**Typically local:** product and channel applications, team-level technology choices within the standards, and delivery methods.

**Mechanisms:**
- An **architecture council** of the business units' lead architects and the group architects, which agrees standards and handles cross-unit decisions. Units have a voice, so they're more likely to comply.
- **Domain ownership**: a lead unit owns a shared capability or platform on behalf of the group, instead of the centre owning everything.
- **Guardrails as code** for the non-negotiables (cloud policies, identity integration), so compliance doesn't depend on reviews.
- **Transparent exceptions**: units can deviate with a recorded reason, owner and expiry, reviewed by the council.
- **Shared portfolio data**, so duplication across units is visible.

**What the interviewer is looking for:**
An explicit global-versus-local split, a council with business unit representation, distributed ownership, automated guardrails for non-negotiables, and transparent exceptions.

**Follow-ups:**
- A business unit wants its own cloud provider. How do you decide?
- How do you prevent the council becoming a bottleneck?

**Red flags:**
- Central control of every technology decision.
- No shared standards at all, so integration and reporting become impossible.

### How do you build a transition roadmap when dependencies cross many programmes? {#transition-roadmap}

**Level:** Architect

**Model answer:**
**1. Start from the target and the gaps.** List what must be added, changed and removed to reach the target, grouped into **work packages** of a size a programme could deliver in 3–12 months.

**2. Map the dependencies explicitly:**
- **Technical**: the customer master must exist before CRMs can be merged.
- **Data**: a migration needs a cleansed source.
- **Contractual**: a licence renewal date forces a decision.
- **Organisational**: a team or skill is needed by two programmes at once.
- **Regulatory**: a deadline that can't move.

A simple dependency graph across programmes often shows a few **critical enablers** (identity, master data, integration platform) that many programmes need.

**3. Define transition architectures around enablers and value.** Each plateau should be a stable, working state that delivers measurable value, so the organisation could pause there. Put the shared enablers in the first transitions.

**4. Check feasibility:** capacity, budget per year, change load on the business (how many changes can a call centre absorb in one year?), and risk concentration.

**5. Make it a living plan:** review it quarterly with programme leads, update it as delivery reveals reality, and show the critical path and the decisions due in the next two quarters.

**6. Present it in layers:** a one-page view for executives (plateaus, outcomes, costs), and the dependency detail for programme managers.

**What the interviewer is looking for:**
Work packages from gaps, explicit dependency types, enablers first, stable valuable plateaus, feasibility including business change capacity, and a living, layered roadmap.

**Follow-ups:**
- A critical enabler slips by six months. What do you do with the roadmap?
- How do you prevent each programme building its own version of the enabler?

**Red flags:**
- A Gantt chart with no dependencies between programmes.
- Ignoring how much change the business can absorb.

### How do you decide which capabilities to standardise globally and which to leave local? {#global-vs-local}

**Level:** Architect

**Model answer:**
**Standardise when the benefits of being the same outweigh the benefits of being different.** Assess each capability against a few questions:

| Question | Points towards global | Points towards local |
|---|---|---|
| Does it differentiate us in this market? | No, it's commodity (payroll, ledger) | Yes, local customers need something different |
| Is there a regulatory or reporting need to be consistent? | Group reporting, security, audit | Local regulation differs significantly |
| Do economies of scale apply? | Licences, platforms, shared skills | Small volumes, little to share |
| Does data need to flow across units? | Shared customers, products or suppliers | Units are genuinely independent |
| How different are the processes today, and why? | Differences are historical accidents | Differences reflect real market needs |

**Common patterns:**
- **Global standard**: finance and ledger, HR and payroll, identity, security, collaboration, cloud platforms.
- **Global platform, local configuration**: CRM, e-commerce, where one platform is configured per market.
- **Local**: customer-facing products and channels in genuinely different markets.

**Process before system:** standardising a system without standardising the process just moves the differences into customisation. Agree the process with business owners first (often around a reference process from the chosen product), and record where local variants are genuinely needed.

**Revisit the decision** when the business strategy changes: an acquisition, a new market, or a move to sell across regions.

**What the interviewer is looking for:**
Explicit criteria (differentiation, regulation, scale, data flow, process variation), the "global platform, local configuration" middle path, and process standardisation before system standardisation.

**Follow-ups:**
- A country manager says their market is "unique" for every capability. How do you test the claim?
- How do you handle a local variant that later becomes the best option for everyone?

**Red flags:**
- Standardising everything for neatness.
- Allowing every local preference, so integration and reporting become impossible.

### How do you use enterprise architecture to manage technology and business risk? {#ea-risk}

**Level:** Architect

**Model answer:**
EA holds the view across the whole estate, which is where some risks only become visible.

**Risks EA is well placed to find:**
- **Concentration**: one vendor, one platform or one data centre supporting most critical capabilities, or one integration hub that everything depends on.
- **Obsolescence**: critical capabilities on technology near end of support.
- **Key-person and skills risk**: a critical system that only two people understand.
- **Data risk**: critical data with no clear owner or master, or copied into many places.
- **Regulatory change**: new obligations (operational resilience, data residency, AI regulation) that touch many systems at once.
- **Third-party risk**: SaaS and outsourcing arrangements supporting critical services, with exit plans and concentration limits.

**How to manage them:**
1. Map **important business services** (the outcomes customers and regulators care about) to the capabilities, applications, data, platforms and suppliers that support them.
2. Score each dependency for impact and likelihood, using portfolio data (condition, support dates, supplier risk).
3. Put mitigations into the **roadmap and funding**, not just a risk register: remove single points of failure, plan exits from concentrated vendors, fund upgrades early.
4. Test with scenarios: "this cloud region is unavailable for a day", "this supplier fails", "this regulation applies from next year".
5. Report to the risk committee in business terms, alongside the costs of reducing each risk.

**What the interviewer is looking for:**
Cross-estate risks that only EA can see, mapping important services to their dependencies, risk reduction funded through the roadmap, and scenario testing.

**Follow-ups:**
- How does this relate to operational resilience regulation in financial services?
- Which risks would you accept rather than fix?

**Red flags:**
- Leaving all technology risk to the security team.
- A risk register with no link to investment.

## Cheat Sheet

### Scope and models
- **Enterprise vs solution vs technical** — which changes and in what order; how to solve one problem; how to build one platform.
- **Business capability** — what the business does, independent of org chart and systems; stable for years.
- **Capability map** — level 1 on one page (20–50 capabilities); go deeper only where a decision needs it.
- **Value stream** — end-to-end stages that deliver value to a customer, each using several capabilities.
- **Current, target, transition** — baseline, 2–5 year goal, and stable working plateaus in between.
- **TOGAF ADM** — Preliminary, A–H phases, requirements at the centre; tailor it, don't run it in full.

### Portfolio and governance
- **TIME** — Invest (high value, good condition), Tolerate, Migrate (high value, poor condition), Eliminate.
- **Inventory from systems** — SSO logs, cloud bills, contracts, catalogues; owners confirm, not survey.
- **Reference architecture** — a proven design for a recurring solution type, with a working template.
- **Lifecycle catalogue** — emerging, preferred, contained, retiring, prohibited; vendor dates 18–24 months ahead.
- **Tiered review** — guardrails for routine work, light async review for moderate risk, board only for big or irreversible decisions.
- **EA value** — measured in portfolio cost, risk reduced and decision speed, not artefacts.

### Revisit
- **Heat map reading** — high importance and weak performance means invest; commodity and weak means buy or standardise.
- **Retirement needs a destination** — every eliminate decision needs a home for users, data and records.
- **Post-merger order** — day-one essentials, then ledger and CRM, billing last; choose systems on merit.
- **Federated governance** — explicit global decisions (identity, master data, platforms), local freedom elsewhere, council with unit voices.
- **Global vs local** — standardise commodity and regulated capabilities; standardise the process before the system.
- **Roadmap dependencies** — technical, data, contractual, organisational and regulatory; enablers go first.
- **Important business services** — map them to applications, data, platforms and suppliers to find concentration risk.

## Further Reading

- [The TOGAF Standard](https://www.opengroup.org/togaf) — the framework, the ADM and its guidance on tailoring.
- [ArchiMate Specification](https://www.opengroup.org/archimate-forum/archimate-overview) — the modelling language for business, application and technology layers.
- [Martin Fowler: Who Needs an Architect?](https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf) — architecture as shared understanding and the decisions that are hard to change.
- [Gregor Hohpe: The Software Architect Elevator](https://architectelevator.com/) — how architects connect the boardroom and the engine room.
- [Thoughtworks: Build your own Technology Radar](https://www.thoughtworks.com/radar/byor) — publishing technology lifecycle choices in a format teams read.
- [Microsoft Cloud Adoption Framework: Rationalise the digital estate](https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/digital-estate/rationalize) — portfolio rationalisation approaches and the "R" decisions.
