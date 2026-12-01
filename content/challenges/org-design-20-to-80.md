---
id: org-design-20-to-80
title: Grow an engineering organisation from 20 to 80 engineers
summary: As Head of Engineering, grow from 20 to 80 engineers in 18 months after a funding round without delivery or quality collapsing.
area: leadership
level: Principal
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [org-design-team-topologies, engineering-planning, hiring-interviewing, people-management, leadership]
relatedQuestions:
  - leadership#scaling-organisation
  - org-design-team-topologies#team-size
  - org-design-team-topologies#design-org-growth
  - org-design-team-topologies#cognitive-load
  - hiring-interviewing#scaling-hiring
  - people-management#managing-managers
  - engineering-planning#hiring-ramp-in-plans
  - engineering-planning#annual-engineering-plan
paths: [senior-to-engineering-manager, senior-to-staff]
lastReviewed: 2026-11-30
---

## Scenario

Haulwise is a B2B (business-to-business) platform that lets mid-sized shippers book freight with road carriers, and gives drivers an app for jobs, documents and proof of delivery. It operates in the UK, has 600 shipper customers and 4,000 carriers, and has just raised a **£40M Series B** (its second major round of venture funding).

The board's plan for the money:
- Launch in **Germany and the Netherlands** within 12 months (languages, local tax and customs documents, local payment terms).
- Win **enterprise shippers**, who need single sign-on (SSO: staff sign in with their company account), an uptime commitment (an SLA, a service level agreement with penalties) and a SOC 2 report (an independent audit of security controls).
- Build a **carrier marketplace** where carriers bid on loads, and a new version of the driver app.
- Use the booking data for **dynamic pricing** (prices that change with demand, distance and capacity).

You're the new **Head of Engineering**, reporting to the CTO (chief technology officer, a co-founder). The board has funded growth from **20 to 80 engineers in 18 months**.

Engineering today:
- **20 engineers** in three loose groups (web, mobile, "backend and everything else"). No engineering managers: two senior engineers act as leads, and the CTO manages everyone else directly and is also the de facto architect.
- **One Django monolith** (a single Python application holding all the back-end code) and a React Native driver app. Deployments happen weekly and need the CTO's approval. Two incidents a month affect customers.
- **No formal planning.** Priorities come from the CEO (chief executive) and sales in Slack.
- **Hiring** has been informal: 6 people hired last year, mostly through referrals, with no structured interviews.
- **Culture** is strong and close: everyone knows everything. Three of the earliest engineers have said privately they're worried about the company "becoming corporate".

## Requirements

**What the plan must achieve**

- The four board goals delivered within 18 months, with Germany and the Netherlands live by month 12.
- 80 engineers in post by month 18, with the quality of hires maintained.
- Delivery speed and reliability that **improve**, not collapse, as the organisation grows: deployments at least daily, customer-affecting incidents no more frequent than today, and a SOC 2 Type II report (which shows the controls worked over several months, not just that they exist) by month 15.
- Engineers' satisfaction and retention kept up: regretted attrition (people leaving whom the company wanted to keep) below 10% a year.

**Numbers to work with**

- Fully loaded cost (salary plus taxes, benefits, equipment and office): about £95k a year for an engineer, £130k for an engineering manager, £160k for a director-level leader.
- Engineering budget at month 18: up to £10M a year in people costs.
- Market data: senior engineers take about 3 months to hire in this market, and the offer acceptance rate is about 60%.
- Expected attrition: 10–15% a year in a fast-growing company.

## Constraints

- One in-house recruiter today. The company will fund more.
- The CTO wants to keep setting technical direction but agrees to stop managing people directly.
- The monolith can't be rewritten. It must keep serving customers while it's split where needed.
- Remote-first across the UK, with an office in Manchester. The German launch may need some people in Germany.
- The board reviews progress every quarter and has asked for a clear view of what the extra money is buying.

## Deliverables

### 1. Team topology over time

Show the team structure at months 0, 6, 12 and 18, with team types, ownership and how teams interact.

### 2. Hiring plan

Plan the hiring: how many, which roles, when, the hiring process, and the capacity needed to run it.

### 3. Leadership layer

Design the management and technical leadership roles, when each is filled, and whether they're promoted or hired.

### 4. Planning cadence

Describe how priorities are set and work is planned and tracked as the organisation grows.

### 5. Risks

List the main risks to delivery, quality and culture, with mitigations.

### 6. Metrics

Define how you, the CTO and the board will know whether the growth is working.

## Rubric

### Requirements and assumptions

Does the answer turn the board's ask into realistic numbers and timelines?

- **1:** Accepts "80 engineers in 18 months" without working out what it takes.
- **2:** Notes hiring is hard but doesn't size it.
- **3:** Sizes the hiring (net growth plus attrition backfill), recruiting and interviewing capacity, and when new hires actually add capacity.
- **4:** As 3, plus shows the capacity curve against the board's dates, challenges what can realistically ship by month 12, and checks the people budget at month 18.

### Organisation design

Is the structure right for the product and the growth?

- **1:** "Hire people into the existing three groups."
- **2:** More teams, but organised by technology layer (frontend, backend, mobile).
- **3:** Stream-aligned teams by product area and customer, a platform team, and groups of teams by month 12, with team sizes of about 5–9.
- **4:** As 3, plus a sequence that splits teams before they get too big, team boundaries matched to how the monolith can be split, interaction modes, and enabling or specialist teams where needed (data, security and compliance).

### Leadership and hiring

Is the leadership layer and hiring machine credible?

- **1:** No management layer, or managers appointed without support.
- **2:** Managers planned, but hired late, or with spans of 15 or more.
- **3:** First managers hired or promoted in the first quarter, structured interviews, more recruiters, and a staff engineering track.
- **4:** As 3, plus a mix of promoting early engineers (with training) and hiring experienced leaders, interviewer capacity calculated, onboarding designed for scale, and the CTO's role clearly redefined.

### Trade-offs

Are the hard choices made explicitly?

- **1:** No trade-offs.
- **2:** Trade-offs mentioned in general.
- **3:** Speed of hiring against quality and onboarding load, promoting against hiring leaders, and splitting the monolith against delivering features.
- **4:** As 3, plus what the plan won't do or will delay, and what would change if hiring runs 30% behind.

### Risks and culture

Does the plan protect what makes the team work?

- **1:** Culture not considered.
- **2:** Generic statements about values.
- **3:** Specific risks (early engineers losing influence, quality dropping, manager overload) with concrete mitigations.
- **4:** As 3, plus explicit roles for early engineers, written principles and decision-making, and early warning signals for each risk.

### Planning and metrics

Will leadership and the board see what's happening?

- **1:** No metrics.
- **2:** Headcount as the only metric.
- **3:** Delivery (the DORA metrics: deploy frequency, lead time, change failure rate and time to restore), hiring funnel, onboarding, engagement and attrition, and roadmap outcomes, with a quarterly planning cadence.
- **4:** As 3, plus a one-page quarterly board view linking investment to outcomes, and thresholds that trigger slowing hiring or changing the plan.

## Hints

1. With attrition, how many people do you need to hire to end with 80? How many interviews does that mean, and who runs them?
2. A team of 20 engineers reporting to one person is already a problem. How soon do you need the first managers, and where do they come from?
3. Teams organised by technology layer need constant coordination. What would teams aligned to customers and product areas look like here?
4. People hired in month 15 contribute little before month 18. What does that mean for the month-12 launch?
5. The early engineers are worried. What role could they play that makes growth feel like theirs?

## Reference Solution

The plan grows Haulwise from 3 loose groups to about **12 stream-aligned and platform teams in 3 groups**. (In Team Topologies terms, a stream-aligned team owns one flow of customer value end to end, and a platform team provides self-service tools to the others.) It builds the **management layer first**, so later hiring has managers to land with, and turns hiring into a **planned, measured process**. The early engineers move into **staff roles** that give them real influence over how the company scales. It's honest about timing: people hired after month 9 contribute little to the month-12 launch, so that launch is staffed from early hires and existing engineers.

```mermaid
flowchart LR
  cto["CTO<br/>technical direction, architecture forum"] --- hoe["Head of Engineering<br/>you"]
  hoe --> g1["Shipper group<br/>Director"]
  hoe --> g2["Carrier group<br/>Director"]
  hoe --> g3["Platform and Data group<br/>Director"]
  hoe --> staff["Staff engineers x3<br/>one per group"]
  g1 --> t1["Booking"]
  g1 --> t2["Enterprise<br/>SSO, admin, SLAs"]
  g1 --> t3["International<br/>DE and NL"]
  g2 --> t4["Marketplace"]
  g2 --> t5["Driver app"]
  g2 --> t6["Carrier onboarding<br/>and compliance"]
  g3 --> t7["Developer platform"]
  g3 --> t8["Reliability and security<br/>SRE, SOC 2"]
  g3 --> t9["Data and pricing"]
```

### Team topology over time

| Month | Engineers in post | Structure |
|---|---|---|
| **0** | 20 | Three groups by technology (web, mobile, backend). CTO manages everyone. |
| **6** | about 36 | **6 teams**, aligned to customers and product areas: Booking, Carrier and driver app, International (started in month 2 for the DE/NL launch), Enterprise readiness (SSO, audit, SOC 2 controls), Developer platform (CI/CD, environments, observability), Data (warehouse and pricing foundations). |
| **12** | about 56 | **9 teams in 3 groups**, as in the diagram. The carrier marketplace team exists from month 7. Reliability and security split from the platform team to own SRE (site reliability engineering) practice and the SOC 2 programme. |
| **18** | about 80 | **12 teams**: Payments and invoicing splits from Booking, Matching splits from Marketplace, Integrations (APIs and connectors to enterprise shippers' TMS, their transport management systems) joins the Shipper group, and Pricing (ML) separates from the Data platform. |

**Team design rules:**
- **5–8 engineers per team**, with an engineering manager, a product manager and design support. Teams split at about 9, by a natural seam (a customer journey or sub-domain), before coordination costs rise.
- **Stream-aligned teams own outcomes** for a customer or journey end to end, including their part of the web, mobile and backend code. Mobile and web specialists sit inside teams, with a **mobile guild** to keep standards consistent.
- **The platform team** offers self-service (pipelines, environments, observability, feature flags) as a product. **Reliability and security** acts partly as an **enabling team** (one that coaches other teams in a skill and then steps back), helping stream-aligned teams meet SOC 2 and run on-call, rather than doing it for them.
- **Boundaries follow the code that can be separated.** The monolith becomes a **modular monolith** (still one deployable application, but split into modules with enforced boundaries) with module ownership matching teams (enforced by import rules and CODEOWNERS). New capabilities (marketplace, pricing) are built as **separate services** from the start, because they're new and have different scaling needs. The rest of the monolith is split only where a team's independence needs it.

### Hiring plan

**How many:** to end with 80 engineers from 20, with 10–15% annual attrition on an average of about 50 people over 18 months, means about **60 net plus about 10 replacements = about 70 engineer hires**. Add about **12 engineering managers**, **3 directors** and the recruiting team itself.

**People budget at month 18:** 80 engineers × £95k + 12 managers × £130k + 3 directors × £160k ≈ **£9.6M**, inside £10M.

**Profile:** front-load **senior and staff-level hires** in months 1–6 (they can work with little guidance and onboard others), then a balanced mix. Specific skills by when they're needed: German-speaking engineers and a product manager for International by month 3, security and compliance experience by month 4, ML and data engineers from month 6, marketplace and matching experience from month 6.

**Monthly rate:** 2–3 hires a month in months 1–3 (while the process is built), **5–6 a month in months 4–12**, 3–4 a month after.

**Process:**
- **Structured interviews** with a written rubric for each role: a screen, a practical coding or pairing exercise, system design for senior roles, and a values and collaboration interview, then a calibrated debrief.
- **Interviewer capacity:** about 40 interviewer-hours per hire (screens and full loops for candidates who don't get offers too). 70 hires is about **2,800 hours**, peaking around 240 hours a month. That needs a trained pool of about 30 interviewers doing 6–8 hours a month each, with training and shadowing for new interviewers.
- **Recruiting capacity:** one recruiter manages about 2–3 engineering hires a month, so hire **3 more recruiters and a sourcer** in the first quarter, with an agency for specialist roles.
- **Funnel metrics:** time to hire, pass rates per stage, offer acceptance, and quality of hire (manager rating and ramp-up at 6 months).

**Onboarding at scale:** onboarding cohorts every month, a buddy for each hire, a documented path to a first production change in the first week, and an onboarding owner in the platform team. No team grows by more than about a third in a quarter.

### Leadership layer

| Role | Number by month 18 | When | Source |
|---|---|---|---|
| **Engineering managers** | about 12 (spans of 5–8) | 4 by month 3, 7 by month 6 | 2 promoted from the current leads (if they want to manage), with coaching and a manager programme. The rest hired, prioritising experience of fast growth |
| **Directors** (group leads) | 3 | First by month 6 (Platform and Data), others by month 10 | At least 2 hired from outside. One internal promotion if an early manager grows into it |
| **Staff engineers** | 3–4 | From month 2 | **The early engineers who are worried**, by choice: one per group, owning architecture, standards and the modular-monolith split |
| **CTO** | | From month 1 | Stops managing people. Owns technical direction, chairs the architecture forum, works with the board and key customers |
| **Head of Engineering** | | | People, organisation, delivery, hiring and engineering operations. Directors report here |

**Why build the manager layer first:** each manager needs time to hire and onboard their team. Managers hired in month 9 can't run the month 4–9 hiring. Spans of 5–8 keep one-to-ones, coaching and hiring workloads manageable.

**Support for new managers:** a manager training programme, a manager peer group, clear expectations (written), and the Head of Engineering coaching them weekly in their first quarter.

### Planning cadence

| Cadence | What happens | Who |
|---|---|---|
| **Annual** | Company goals, investment by theme and headcount by group, revisited at mid-year | Leadership with finance |
| **Quarterly** | Each team sets 2–3 OKRs (objectives and key results: a goal plus measurable outcomes) linked to the board goals, with committed and target items, and capacity that allows for KTLO (keeping the lights on: support, maintenance, incidents) and ramp-up. A one-day dependency session for cross-team work | Teams, managers, product |
| **Monthly** | Business review of OKR confidence, hiring against plan, and delivery metrics. Re-plan explicitly when needed | Head of Engineering, directors, product leads |
| **Fortnightly** | Architecture forum: proposals as short RFCs (requests for comments: written proposals others review), decisions recorded as ADRs (architecture decision records) | CTO, staff engineers, team representatives |
| **Weekly** | Engineering operations review: incidents, deploys, on-call health, SOC 2 control failures | Managers, reliability team |
| **Quarterly** | Board pack: one page linking investment to outcomes | Head of Engineering, CTO |

**Changes from today:** requests from sales and the CEO go through product prioritisation, not directly to engineers in Slack. The CTO's deployment approval is replaced by automated tests, pull request reviews and progressive rollout, owned by the teams, which is also stronger evidence for SOC 2.

**Sequencing the board goals against capacity:**
- **Germany and the Netherlands by month 12:** staffed from month 2 with existing engineers and early senior hires. This is the main committed goal for the year.
- **Enterprise readiness (SSO, SLA, SOC 2):** from month 2, with SOC 2 Type I (controls designed and in place at a point in time) by month 9 and the Type II period running to month 15.
- **Carrier marketplace:** the team forms in month 7. A first version with selected carriers by month 12, general availability by month 15.
- **Dynamic pricing:** data foundations from month 6, the first pricing model in production around month 15–18. The plan tells the board plainly that pricing comes last, because hires made after month 9 can't deliver much by month 12.

### Risks

| Risk | Early warning | Mitigation |
|---|---|---|
| **Hiring falls behind** | Hires below 70% of plan for 2 months | More recruiters and agencies, widen locations, re-plan scope with the board rather than lowering the hiring bar |
| **Quality of hires drops** under pressure | Rising early attrition, weak 6-month ramp-up ratings | Calibrated structured interviews, bar-raiser interviewers, no exceptions for urgency |
| **Delivery slows as onboarding absorbs seniors** | Lead time and throughput fall while headcount rises | Cohort onboarding, a ceiling on team growth per quarter, platform investment that makes new people productive faster |
| **Reliability gets worse** | More incidents, rising change failure rate | Reliability team from month 6, on-call training, progressive delivery, error budgets, incident reviews |
| **Early engineers disengage or leave** | Exit risk in one-to-ones, lower engagement scores | Staff engineer roles with real ownership, involvement in hiring and onboarding, written principles they help write |
| **Managers overloaded** | Spans above 8, one-to-ones skipped | Hire managers ahead of teams, directors by month 6–10, manager training |
| **The monolith becomes the bottleneck** | Merge conflicts, slow builds, coordination for every change | Modular monolith with ownership, new capabilities as services, platform work on build speed |
| **Culture dilutes** | Engagement scores fall, decisions escalate more | Written principles and decision rights, RFCs and ADRs, all-hands and demos, values interviews |
| **Communication overhead grows** | Too many meetings, unclear ownership | Clear team APIs and ownership, asynchronous written updates, fewer standing meetings |

**If hiring runs 30% behind:** keep the DE/NL launch and enterprise readiness (staffed early), delay the marketplace's general availability by a quarter and pricing by two, and tell the board in the next quarterly pack rather than at month 18.

### Metrics

| Area | Metrics | Healthy signal |
|---|---|---|
| **Delivery** | Deployment frequency, lead time for changes, change failure rate, time to restore (DORA) | Daily deploys by month 6, lead time under a day, change failure rate below 15% |
| **Reliability** | Customer-affecting incidents a month, SLO attainment (how often services meet their reliability targets) | No more than 2 a month while the team quadruples |
| **Outcomes** | OKR delivery against committed items, board goals on track | 80%+ of committed outcomes delivered |
| **Hiring** | Hires against plan, time to hire, stage pass rates, offer acceptance, quality-of-hire rating at 6 months | Within 15% of plan, acceptance above 60% |
| **Onboarding** | Days to first production change, time to "fully productive" (manager rating) | First change within a week |
| **People** | Engagement survey (quarterly), regretted attrition, manager spans | Engagement stable or rising, regretted attrition below 10% |
| **Efficiency** | KTLO share, people cost against budget, cost per engineer | KTLO falling as the platform matures |

**Thresholds that change the plan:** two consecutive months of rising change failure rate or incidents slows hiring into the affected group and shifts capacity to reliability. Engagement dropping by more than 10 points in a quarter triggers a review with managers and staff engineers.

**The board's one page each quarter:** headcount and budget against plan, the four goals with status and confidence, DORA and incident trends, and decisions needed.

### Trade-offs taken

- **Teams aligned to customers and products, not technology layers:** fewer handovers and clearer ownership, at the cost of mobile and web specialists being spread out (a guild keeps standards).
- **Managers before teams:** higher management cost early, but the hiring and onboarding machine can't run without them.
- **Promote some leaders, hire others:** promotion keeps culture and rewards early people, hiring brings experience of scale that nobody here has yet.
- **Modular monolith, not a rewrite:** keeps shipping, accepting a longer period with shared code, and services only for new capabilities.
- **Pricing last:** the board gets its first three goals with more confidence. The ML capability starts on solid data foundations rather than being rushed.
- **Not lowering the hiring bar to hit numbers:** the plan may miss 80 by a few people, which is far cheaper than months of poor hires.

## Common Mistakes

- Hiring into the existing structure until teams have 15 people and one overloaded leader.
- Teams by technology layer (frontend, backend, mobile), which need constant coordination to ship anything.
- Hiring managers after the teams have grown, so nobody can run hiring or onboarding.
- Counting new hires as fully productive from their start date.
- Ignoring interviewer and recruiter capacity, so engineers spend half their time interviewing, or hiring stalls.
- Lowering the hiring bar to hit headcount targets.
- No role for early engineers, who then leave, taking knowledge and culture with them.
- A rewrite of the monolith as part of scaling.
- Headcount as the only metric reported to the board.
