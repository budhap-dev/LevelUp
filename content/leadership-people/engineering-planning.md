---
id: engineering-planning
title: "Engineering Planning"
group: leadership-people
tags: [planning, okrs, capacity, headcount, budget, leadership]
level: Senior
estimatedMinutes: 70
related: [prioritisation, estimation, technical-strategy, org-design-team-topologies, hiring-interviewing, finops]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **A plan is a set of bets with a budget, not a list of tasks.** Annual planning sets direction, headcount and money. Quarterly planning turns that into outcomes per team. Both should be short, explicit about confidence, and cheap to change.
- **Start from real capacity, not headcount** (the number of people). After leave, on-call, support, meetings, **keeping the lights on** (KTLO: routine work to keep existing systems running) and the time new hires need to get up to speed, a team of 8 engineers often has 4–5 people's worth of time for new work. Plans that ignore this fail by design.
- **OKRs** (objectives and key results, a goal-setting method) **describe outcomes, not activity.** A good key result is a measurable change in something the business cares about. A list of deliverables with "launch" in front of each is a project plan in disguise.
- **Hiring is slow, and new people take months to reach full speed.** A **business case** for more people has to show the cost, the timing and what doesn't happen without them.
- **Communicate plans upward as decisions and risks.** Leaders need to know what you'll deliver with what confidence, what you won't do, and what you need from them. They don't need a **Gantt chart** (a detailed bar chart of tasks over time).

## Core Concepts

### Why this matters

A company plans its year as a list of features per team, assumes everyone works full time on them, and counts 25 new hires as productive from January. By June, less than half has shipped and leadership has stopped trusting engineering's dates. The plan didn't fail because people worked slowly. It failed because it ignored how much time teams actually have, how long hiring takes, and how uncertain the work was. This topic covers planning that holds up: outcome-based goals, honest capacity, realistic headcount timing and budgets.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Headcount | The number of people, or approved roles, in a team or budget. |
| Capacity | The time a team actually has for planned work, after everything else. |
| KTLO | Keeping the lights on: routine maintenance, incidents, upgrades and small requests that keep existing systems running. |
| OKR | Objectives and key results: a qualitative goal plus 2–4 measurable results that show whether it was achieved. |
| Output vs outcome | An **output** is something you produce (a launched feature). An **outcome** is the change it causes (more customers completing checkout). |
| Ramp-up | The months a new hire needs before they're fully productive. |
| Fully loaded cost | Everything a person costs the company: salary plus taxes, pension, benefits, equipment and overheads. |
| Opex / capex | **Operating expenditure** is spending counted as a cost in the year it happens. **Capital expenditure** is spending recorded as an asset and spread over several years. |
| Run rate | The yearly cost or revenue at the current level, as if it continued all year. |

### The planning cycle

| Level | Horizon | Output | Who |
|---|---|---|---|
| **Strategy** | 2–3 years | Direction, big bets, principles (see Technical Strategy) | Leadership |
| **Annual plan** | 12 months | Company goals, investment themes, headcount and budget per area | Leadership with finance, engineering and product heads |
| **Quarterly plan** | 3 months | Outcomes (OKRs) per team, cross-team bets, capacity allocation | Teams, with their leaders |
| **Sprint or cycle** | 1–6 weeks | Work items | Teams |

Each level constrains the next, and learning flows back up: a quarter that reveals a bet won't work should change the annual plan, not be hidden. The mechanics of running quarterly planning, allocating capacity across themes, handling requests that arrive mid-quarter, and sequencing work with dependencies are covered in the Prioritisation topic's interview questions. This topic covers the inputs those mechanics depend on: OKRs, capacity, headcount and money.

### OKRs

**Objectives and key results**: an **objective** is a qualitative statement of what you want to achieve and why it matters. **Key results** are 2–4 measurable outcomes that show whether you got there.

| | Weak | Strong |
|---|---|---|
| Objective | "Improve the checkout" | "Make checkout fast and reliable enough that it never costs us a sale" |
| Key result | "Launch the new payment page" (output) | "Checkout conversion from 61% to 65%" (outcome) |
| Key result | "Work on performance" | "p95 checkout latency below 1.5 s on mobile" |
| Key result | "Reduce incidents" | "No more than 1 checkout incident above severity 2 per month" |

**Committed versus aspirational:** some OKRs are commitments (expected to be fully met), others are aspirations (70% would be a good result). Label them, or people will read stretch goals as promises.

### Capacity

**Capacity** is the time a team actually has for planned work. A simple model per quarter:

| Item | Example: team of 8 engineers, 13-week quarter |
|---|---|
| Gross | 8 people × 13 weeks × 5 days = 520 days |
| Holidays, leave, training (about 12%) | −62 |
| **Ceremonies** (regular team meetings such as planning and retrospectives), hiring interviews, one-to-ones (about 10%) | −46 |
| On-call and support rota | −40 |
| **Available** | **about 372 days** |
| KTLO: incidents, upgrades, security fixes, small requests (measured at 25%) | −93 |
| New hire joining in week 4, at half speed for the quarter | +20 instead of +45 |
| **Planned-work capacity** | **about 300 days, or 58% of gross** |

Then plan to **about 80% of that**, leaving room for the unplanned. Teams that plan to 100% of gross headcount miss every quarter.

### Headcount and its timing

- **Fully loaded cost:** salary plus employer taxes, pension, benefits, equipment, software and a share of office and management. Often 1.25–1.5 times salary, depending on country.
- **Hiring lag:** from approved role to start date is often 2–4 months (sourcing, interviews, offer, notice period).
- **Ramp-up:** a new engineer usually takes 3–6 months to be fully productive, and slows the team down while they're onboarded.
- **So:** headcount approved in January often adds little capacity before Q3. Plans should show capacity by quarter, not "+6 engineers".

### Budgets: what engineering spends money on

| Line | Includes | Who usually owns it |
|---|---|---|
| People | Salaries and on-costs for employees | Engineering, with finance and HR |
| Contractors and vendors | Day-rate staff, outsourced teams, consultancies | Engineering |
| Cloud and hosting | Compute, storage, network, managed services | Engineering, often with **FinOps** (the practice of managing cloud costs) |
| Software and tools | CI/CD, observability, security tools, **IDEs** (code editors), AI coding tools, SaaS seats | Engineering or IT |
| Training, travel, recruitment | Conferences, courses, agency fees | Engineering |

**Opex and capex:** operating expenditure hits the **profit and loss account** in the year it's spent. Capital expenditure is recorded as an asset and spread over its useful life. Under accounting rules, part of the cost of building new software for internal use or for sale can be **capitalised** (treated as capex), which changes how engineering spend appears in the accounts. The rules are finance's call: the two main accounting standards, **IFRS** (international) and **US GAAP**, differ, and US GAAP was updated recently. Engineering's job is to give reliable data on time spent per initiative.

### Worked example: a business case for three more engineers

The payments team (6 engineers) owns checkout and payment methods. Product wants to add two local payment methods in Germany and the Netherlands, which sales says will lift **conversion** (the share of visitors who complete a purchase) there by about 4%. The team's capacity is consumed by KTLO and an upgrade for **PCI DSS** (the card-payment industry's security standard).

**Current capacity (per quarter):** 6 engineers have about 280 available days after leave, ceremonies and on-call. KTLO measures 35% because of an ageing payment-provider integration, leaving about 180 days, all taken by the compliance upgrade until Q3.

**Ask:** 3 engineers, starting in Q2.

**Cost:** fully loaded cost of £110k each, so £330k a year at full run rate. In the first year, with starts in April and June, about £220k.

**Capacity added, allowing for hiring lag and ramp-up:**

```ts
// Planned-work days one new hire adds in each quarter, given their start quarter.
// Ramp: 25% in the first quarter, 60% in the second, 90% after. ~37 planned days a quarter at full speed.
const FULL = 37;
const RAMP = [0.25, 0.6, 0.9];
export function addedDays(startQuarter: number, quarters = 4): number[] {
  return Array.from({ length: quarters }, (_, q) =>
    q < startQuarter ? 0 : Math.round(FULL * (RAMP[q - startQuarter] ?? 0.9)));
}
// Two hires start in Q2 (index 1), one in Q3 (index 2):
// Q1 0, Q2 18, Q3 54, Q4 89 planned days. About 160 days in the year, not 3 × 4 × 37 = 444.
```

**Value:** Germany and the Netherlands process £40M a year through checkout. A 4% conversion lift is about £1.6M more revenue, roughly £300k of **gross margin** (revenue minus the direct cost of providing it) a year. With the extra capacity, both payment methods ship by Q4 instead of the following Q3, about 3 quarters earlier, worth roughly £225k of margin brought forward. Separately, one of the new engineers replaces the ageing integration, cutting KTLO from 35% to about 20%, which gives back about 40 days a quarter permanently.

**What the numbers show:**
- The case is weaker in year one (£220k cost against £225k brought forward) than over 2 years, when the KTLO saving and the run-rate revenue dominate. Presenting both years honestly is what makes it credible.
- The added capacity in year one is about a third of what "3 engineers × 4 quarters" suggests (160 days, not 444). Plans and commitments must use the ramped numbers.
- **The alternative** of not hiring isn't "nothing happens": the payment methods slip a year, and KTLO stays at 35%. Showing what doesn't happen is often the most persuasive part of a headcount case.

## How It Works

How the planning levels connect: strategy and annual goals set the frame, capacity and headcount set the limits, and quarterly OKRs turn them into team outcomes, with progress reviewed and fed back.

### An annual planning round, from strategy to team plans

```mermaid
sequenceDiagram
  participant Exec as Leadership team
  participant Fin as Finance
  participant Eng as Head of engineering
  participant Lead as Area leads
  participant Team as Teams
  %% step: Leadership sets the company goals and the few big bets for the year, and finance gives the envelope: revenue forecast and the total cost the plan can carry.
  %% step: The head of engineering asks each area lead for a draft: current capacity, KTLO, what the area would deliver against the goals, and what it would need to do more.
  %% step: Area leads check their numbers with their teams: real capacity, known commitments such as compliance deadlines, and rough sizes for the candidate bets.
  %% step: Teams send back capacity, rough sizes and risks. This is a sizing exercise, not detailed estimation of a whole year.
  %% step: Area leads return drafts with options: what the base headcount delivers, and what each increment of investment would add.
  %% step: The head of engineering builds the engineering plan: investment by theme, headcount and timing by quarter, cloud and tools budget, and the trade-offs between areas.
  %% step: Finance tests the plan against the envelope, including ramp-up timing, capitalisation and cloud growth, and flags what doesn't fit.
  %% step: Leadership decides: which bets are funded, what's explicitly not done, and the headcount and budget per area. The decision is written down.
  %% step: The head of engineering publishes the decisions, so teams plan their first quarter against agreed priorities and capacity, and the cycle continues quarterly.
  Exec->>Fin: Goals, bets and cost envelope
  Exec->>Eng: Ask for the engineering plan
  Eng->>Lead: Request area drafts
  Lead->>Team: Check capacity, KTLO and sizes
  Team-->>Lead: Capacity, rough sizes, risks
  Lead-->>Eng: Drafts with investment options
  Eng->>Fin: Headcount, budget and timing
  Fin-->>Exec: Fit against the envelope
  Exec-->>Eng: Decisions: funded, not funded, headcount
```

### From headcount to delivered capacity

```mermaid
flowchart TD
  A["Role approved"] -->|"2–4 months"| B["Offer accepted"]
  B -->|"1–3 months' notice"| C["Starts"]
  C -->|"First quarter: about 25%"| D["Ramping up"]
  D -->|"Second quarter: about 60%"| E["Nearly productive"]
  E -->|"After 6 months: about 90%"| F["Full contributor"]
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| Annual plan with quarterly re-planning | Most companies past the early stage | Very early startups where the year is unknowable | Direction and budget certainty vs the cost of the planning round |
| Rolling planning (always 2–3 quarters ahead) | Fast-changing markets | Finance needs a fixed annual budget | Adapts continuously, but harder to tie to budgets |
| OKRs for every team | Teams own outcomes they can measure | Teams whose work is mostly KTLO or platform support | Focus and alignment vs overhead and gaming |
| OKRs only for cross-team bets | Most work is steady-state, a few big bets matter | Leadership wants a uniform system | Less overhead, but less shared language |
| Fixed capacity allocation (for example 20% for technical health) | Debt is being starved | The split doesn't reflect real need | Protects important work vs rigidity |
| Hiring permanent staff | Long-term capability and ownership | Short peaks of work, uncertain funding | Lasting capacity vs slow to add and hard to reduce |
| Contractors or vendors | Peaks, specialist skills, fixed-term projects | Core, long-lived systems | Fast and flexible vs higher cost and knowledge walking out |

## Common Pitfalls & Anti-patterns

- **Planning on gross headcount** — "8 engineers × 13 weeks" ignores leave, KTLO, support and ramp-up, so the plan is missed before it starts.
- **Counting new hires from the approval date** — the role takes months to fill and months more to ramp.
- **Output key results** — "launch X", "migrate Y". They measure activity, and teams can hit all of them while nothing improves.
- **Too many OKRs** — 6 objectives with 5 key results each means no focus. Two or three objectives per team is plenty.
- **Cascading OKRs mechanically** — every team copying a slice of its parent's key results produces busywork. Teams should propose how they contribute.
- **OKRs tied to pay or performance ratings** — people sandbag targets and stop reporting honestly.
- **Plans without "not doing" lists** — if nothing is explicitly dropped, everything is implicitly promised.
- **No confidence levels** — a single list where everything looks equally certain, until half of it slips.
- **Budget forgotten after approval** — cloud and tool costs drift upwards all year with nobody owning the forecast.
- **Planning theatre** — weeks of detailed estimation that the first surprise invalidates. Plan outcomes and sizes, not tasks.

## Real-world Scenario

**Context:** a 90-engineer **scale-up** (a fast-growing company past the start-up stage) planned its year with each of 11 teams submitting a list of features. The plan assumed 90 engineers' full capacity plus 25 new hires from January. By June, 40% of the planned features had shipped, the board had lost confidence in engineering's forecasts, and the CFO froze hiring.

**Constraints:** the CTO had to rebuild trust before the next budget round in 5 months, without a big new process.

**Decision:**
- **Measured real capacity:** two months of time data showed KTLO and support at 32% on average, and 45% in the two oldest teams. Leave, on-call and interviewing took another 20%.
- **Modelled hiring honestly:** the 25 hires had actually started between March and September, and the capacity they added that year was the equivalent of about 7 full-year engineers.
- **Rewrote the plan as outcomes:** each team kept 2–3 OKRs with outcome key results, and every item was marked **committed** (90% confidence) or **target**. Committed work was limited to 60% of measured capacity.
- **Put KTLO reduction in the plan:** the two oldest teams got explicit objectives to cut KTLO to 30%, with headcount to do it.
- **Changed the update to the board:** a one-page monthly view of committed outcomes (on track, at risk, missed, with reasons), the capacity picture and decisions needed.

**Outcome:** in the second half, 85% of committed outcomes were delivered. The next annual plan was approved with phased hiring tied to capacity milestones, and the board stopped asking for feature-by-feature dates.

**What they'd do differently:** measure KTLO and hiring timing before the first annual plan, and agree confidence levels with leadership up front instead of after losing their trust.

## Interview Questions

### What are OKRs, and how do you write a good one? {#writing-okrs}

**Level:** Foundation

**Model answer:**
**OKRs** (objectives and key results) are a way of setting goals:
- The **objective** says what you want to achieve and why it matters, in plain words. It should be memorable and motivating.
- **Key results** (2–4 per objective) are measurable outcomes that show whether the objective was achieved.

**A good key result:**
- Measures an **outcome** (a change in behaviour, performance or business result), not an output (something shipped).
- Has a **baseline and a target**: "from 61% to 65%", not "improve".
- Is something the team can **influence** substantially within the period.
- Can be **measured** when the quarter ends, with data that exists or will exist.

**Example for a platform team:**
- Objective: "Make shipping a change boring for every product team."
- KR1: median lead time from merge to production from 2 days to under 4 hours.
- KR2: change failure rate below 10% for the 20 busiest services.
- KR3: 15 of 22 teams on the standard pipeline, up from 6.

**Also decide:** whether each OKR is **committed** (expected to be fully met) or **aspirational** (70% would be good), who owns it, and how often it's reviewed (monthly works well).

**What the interviewer is looking for:**
Outcome over output, baselines and targets, influence and measurability, a realistic number of OKRs, and the committed/aspirational distinction.

**Follow-ups:**
- How would you write OKRs for a team that mostly does maintenance?
- What do you do with work that matters but doesn't fit an OKR?

**Red flags:**
- Key results that are a list of features to launch.
- Seven objectives for one team.

### How do you work out a team's real capacity for a quarter? {#team-capacity}

**Level:** Foundation

**Model answer:**
Start from gross time and subtract what isn't available for planned work, **using your own data** where you have it:

1. **Gross:** people × working days in the quarter.
2. **Time away:** holidays, leave, training, conferences (often 10–15%).
3. **Overheads:** team ceremonies, one-to-ones, interviewing, company meetings (often around 10%).
4. **Rotas:** on-call and support duties.
5. **KTLO:** incidents, upgrades, security patches, small requests, measured from the last quarter or two. Often 20–40%.
6. **People changes:** new hires at partial speed while ramping, people leaving, parental leave.

What's left is planned-work capacity, frequently **50–65% of gross**. Then plan to about **80% of that**, leaving room for surprises.

**Measuring it:** track roughly how time splits between planned work, KTLO and unplanned work. Ticket labels or a weekly estimate per person are enough. Precision isn't needed. Visibility is.

**Why it matters:** teams that plan on gross headcount commit to about twice what they can deliver, miss, and lose credibility. The capacity number is also the strongest argument for reducing KTLO or adding people.

**What the interviewer is looking for:**
A structured deduction from gross time, using measured KTLO, planning below 100%, and seeing capacity as a planning and influence tool.

**Follow-ups:**
- How do you handle a team where KTLO is 50%?
- Should capacity be in days, story points or people?

**Red flags:**
- "8 engineers, so 8 engineers' worth of features."
- No allowance for unplanned work.

### How do annual and quarterly planning fit together? {#planning-cadence}

**Level:** Foundation

**Model answer:**
They answer different questions:

| | Annual | Quarterly |
|---|---|---|
| Question | Where are we investing, and how much can we afford? | What will each team achieve in the next 13 weeks? |
| Output | Company goals, investment themes, big bets, headcount and budget by area | Team OKRs, cross-team commitments, capacity allocation |
| Detail | Rough sizing, options and scenarios | Outcomes with confidence levels, rough sizes |
| Changes | Revised at mid-year, or when strategy changes | Re-planned each quarter, adjusted monthly |

**How they connect:**
- The annual plan sets the **envelope**: themes, funded bets, headcount and money. Quarterly plans work within it.
- Quarterly results flow **back**: if a bet is failing or a market shifts, the annual plan is revised rather than defended.
- Headcount in the annual plan is turned into **capacity by quarter**, allowing for hiring lag and ramp-up.

**Keeping it light:** the annual round should take weeks, not months, and focus on decisions (what's funded, what isn't). Quarterly planning should take days (the Prioritisation topic describes a lean quarterly process).

**What the interviewer is looking for:**
The different purposes and outputs, the envelope relationship, feedback from quarters to the year, and keeping both light.

**Follow-ups:**
- What would you change for a 30-person startup?
- How do you handle a big bet that crosses quarters?

**Red flags:**
- Planning every feature for the year in January.
- A quarterly plan with no link to the annual priorities.

### What is KTLO, and why should you measure it? {#measuring-ktlo}

**Level:** Foundation

**Model answer:**
**KTLO** (keeping the lights on) is the work needed to keep existing systems running and safe, without adding new value: incident response, bug fixes, dependency and security upgrades, certificate and infrastructure maintenance, small operational requests, and support escalations.

**Why measure it:**
- It's usually **much larger than people think**. Leadership often assumes 10–15%. Measurement often shows 25–40%, and more in teams with old systems.
- It **reduces planned capacity**, so unmeasured KTLO makes every plan wrong.
- It's the evidence for **investing in technical health**: "KTLO in this team is 45% because of the legacy billing service. Replacing it gives back a third of the team."
- Its **trend** shows whether the system is getting healthier or decaying.

**How to measure without bureaucracy:** label tickets as planned, KTLO or unplanned, or ask each engineer for a rough weekly split. Review it monthly. Approximate is fine.

**What to do with it:** plan around it, set targets to reduce it where it's high, and make it visible in plans and to leadership. Some KTLO is healthy: a team at 0% is probably neglecting upgrades.

**What the interviewer is looking for:**
A clear definition, why it's underestimated, using it for capacity and investment cases, and simple measurement.

**Follow-ups:**
- What's a healthy KTLO percentage?
- How would you convince leadership to fund a KTLO reduction?

**Red flags:**
- Treating KTLO as something to be squeezed out by working harder.
- No idea what it is in their own team.

### What should a team's quarterly plan contain? {#team-plan-contents}

**Level:** Foundation

**Model answer:**
One or two pages, readable in five minutes:

1. **Context:** the company and area priorities the team is contributing to.
2. **Outcomes:** 2–3 objectives with key results, each marked **committed** or **target**.
3. **Main work:** the few initiatives that drive those outcomes, with rough sizes, not a task list.
4. **Capacity:** available capacity, the KTLO allowance, and the share reserved for unplanned work.
5. **Dependencies:** what the team needs from others and by when, and what others need from it, agreed with those teams.
6. **Not doing:** requests and ideas explicitly deferred, so nobody is surprised.
7. **Risks and assumptions:** what could make the plan fail, and what the team is assuming (a hire starting in May, a vendor delivering an API).
8. **How progress is tracked:** the metrics and when they're reviewed.

**Why each part matters:** outcomes give focus, capacity keeps the plan honest, the dependencies and not-doing list prevent the two most common surprises, and the risks give leaders a chance to help early.

**What the interviewer is looking for:**
Outcomes with confidence levels, honest capacity, explicit dependencies and exclusions, risks, and brevity.

**Follow-ups:**
- Who should write the plan: the manager, the tech lead or the team?
- How detailed should sizes be?

**Red flags:**
- A 40-row spreadsheet of tickets as the plan.
- No not-doing list.

### How do OKRs go wrong, and how do you fix them? {#okr-pitfalls}

**Level:** Senior

**Model answer:**
| Failure | What it looks like | Fix |
|---|---|---|
| **Outputs as key results** | "Launch the new search" | Ask "so that what?" until you reach a measurable outcome, such as search success rate |
| **Too many** | 5 objectives, 20 key results per team | At most 2–3 objectives. The rest is normal work, not an OKR |
| **Mechanical cascading** | Every team copies a slice of its parent's key results | Leaders share their OKRs, teams propose how they'll contribute, and leaders check the whole adds up |
| **Sandbagging** | Targets set to be safe, then "exceeded" | Separate committed and aspirational OKRs, and don't tie them to pay or ratings |
| **Set and forget** | Written in week 1, graded in week 13 | Monthly check-ins with a confidence score per key result |
| **Unmeasurable** | No data exists to check the key result | Instrument first, or make "establish a baseline" the first key result |
| **Everything is an OKR** | KTLO, hiring and compliance all forced into OKRs | Keep "business as usual" commitments separate, with their own measures |
| **Conflicting OKRs** | Growth team targets sign-ups, risk team targets fraud rate, with no shared view | Review OKRs across teams in planning and resolve the conflict explicitly |

**When OKRs aren't worth it:** for a small team with one clear goal, or for a team that's mostly operational, a short list of priorities and a few health metrics may work better. The aim is focus and alignment. OKRs are one tool for it.

**What the interviewer is looking for:**
Specific failure modes with practical fixes, awareness of incentives (pay, sandbagging), and willingness to not use OKRs where they don't help.

**Follow-ups:**
- Leadership wants OKR scores in performance reviews. How do you respond?
- How would you introduce OKRs to an organisation that failed with them before?

**Red flags:**
- "Our OKRs are our project list."
- Grading OKRs only at the end of the quarter.

### How do you make the case for more headcount? {#headcount-business-case}

**Level:** Senior

**Model answer:**
Leaders approve headcount when they can see **what it buys, what it costs, and what happens without it**:

1. **Start from the outcome**, not the team's workload: "ship local payment methods in two markets a year earlier", "cut incident hours by half", "meet the PCI deadline".
2. **Show the current capacity honestly:** headcount, measured KTLO, what's already committed. Show why the outcome can't be achieved by reprioritising. If it can, say so.
3. **Cost:** fully loaded cost per person, and the first-year cost given realistic start dates.
4. **Timing:** hiring lag and ramp-up, so leaders see capacity by quarter, not on day one.
5. **Value:** revenue, cost saved, risk reduced or time to market, with assumptions stated. Use ranges rather than false precision.
6. **Alternatives:** reprioritise (what would stop?), contractors, a vendor, automation, or reducing KTLO first. Explain why the request is the best option.
7. **Consequence of no:** what slips, what risk stays, what the team will stop doing.
8. **Measures:** how everyone will know in 6 and 12 months whether it worked.

**Tone:** a business decision with trade-offs, not a complaint about workload. Bring finance in early, so the numbers use their assumptions.

**What the interviewer is looking for:**
Outcome-led framing, honest current capacity, realistic cost and timing, alternatives, the cost of saying no, and success measures.

**Follow-ups:**
- The CFO asks why you can't just use AI tools instead. How do you answer?
- How do you handle a request for 10 people when finance can fund 4?

**Red flags:**
- "The team is overloaded, we need more people."
- Assuming new hires are productive in their first month.

### How do hiring lag and ramp-up change a plan? {#hiring-ramp-in-plans}

**Level:** Senior

**Model answer:**
**Hiring lag:** from approval to start date often takes 2–4 months for engineers, longer for senior or specialist roles, plus notice periods of 1–3 months in many countries. Hiring pipelines also compete: 10 open roles don't all fill at once.

**Ramp-up:** new engineers often contribute around a quarter of full capacity in their first quarter, about 60% in the second, and close to full after 6 months. Onboarding also costs existing team members time: reviews, pairing and answering questions.

**What this does to a plan:**
- Headcount approved in Q1 adds little capacity before Q3. A plan that counts new hires from January is wrong by design.
- Hiring heavily into one team can **reduce** its output for a quarter, as experienced people spend time onboarding.
- Growing a team by more than about a third in a quarter strains its ability to absorb people.

**Planning practice:**
- Model capacity **per quarter** with expected start dates and a ramp curve.
- Commit to deliverables based on **people already in the team**. Treat work that depends on new hires as targets, not commitments.
- Spread hiring over time, and invest in onboarding (documentation, a starter project, a buddy) to shorten ramp-up.
- Re-plan when hires slip, and say so early.

**What the interviewer is looking for:**
Realistic lag and ramp numbers, the onboarding cost to existing staff, per-quarter capacity modelling, and commitments based on current people.

**Follow-ups:**
- How would you speed up ramp-up for a team adding 5 people?
- What changes if you hire contractors instead?

**Red flags:**
- "We're hiring 6 people in Q1, so Q1 capacity goes up by 6."
- Hiring into a struggling team without considering onboarding load.

### What's in an engineering budget, and how do you build it? {#engineering-budget}

**Level:** Senior

**Model answer:**
**Main lines:**
- **People:** employees' fully loaded cost (salary, taxes, pension, benefits), usually the largest line, often 60–80%.
- **Contractors and vendors:** day-rate staff, outsourced teams, consultancies.
- **Cloud and hosting:** compute, storage, data transfer, managed services. Often the second largest, and the most variable.
- **Software and tools:** CI/CD, observability, security, collaboration, AI coding tools, SaaS seats.
- **Hiring, training and travel.**

**Building it:**
1. **Start from the current run rate**, line by line, and the trend over the last 12 months.
2. **Headcount plan:** current people, planned hires with **start months**, expected leavers. Cost by month.
3. **Cloud forecast:** tie it to **business drivers** (customers, transactions, data volume) with a unit cost, plus known changes (a new region, a migration, savings from commitments). See FinOps.
4. **Tools:** renewals with dates and expected price rises, seat growth with headcount, and new tools with their business case.
5. **Contingency:** a small explicit buffer for the unknown, rather than padding every line.
6. **Check with finance** on assumptions such as salary increases, currency and capitalisation.

**Running it:** review actuals against budget monthly, explain variances, and re-forecast quarterly. Owners for each line, especially cloud and tools, which drift without one.

**What the interviewer is looking for:**
The main lines and their scale, building from run rate and drivers, monthly headcount timing, unit-cost cloud forecasts, explicit contingency and monthly review.

**Follow-ups:**
- Cloud spend is 30% over budget in month 4. What do you do?
- How would you budget for AI tools whose pricing changes often?

**Red flags:**
- Budgeting cloud as last year plus 10% with no link to growth.
- No idea what the tools line contains.

### What do engineers need to know about capex, opex and capitalising software? {#capex-opex}

**Level:** Senior

**Model answer:**
- **Operating expenditure (opex)** is expensed in the period it's incurred: it reduces this year's profit.
- **Capital expenditure (capex)** creates an asset recorded on the balance sheet and spread (amortised) over its useful life, typically a few years for software.

**Why software development matters here:** under accounting standards, part of the cost of developing new software (for internal use, or to sell) can be **capitalised** once certain conditions are met: the project is feasible, it will be completed and used, and costs can be measured reliably. Maintenance, bug fixing, research and early exploration are generally expensed. The details differ between IFRS (IAS 38) and US GAAP (with separate guidance for internal-use software, which was updated recently), so finance and auditors decide the policy.

**What it means for engineering:**
- **Data:** finance needs reliable records of time spent per initiative, classified as new capability versus maintenance. That usually comes from ticket labels or time allocation, and auditors may test it.
- **Reported cost:** capitalising shifts cost from this year's profit into later years. A company may care a lot about this, for example to show profitability, which affects what leadership asks of engineering.
- **Don't let it distort decisions:** choosing work because it can be capitalised, or labelling maintenance as new features, is poor practice and an audit risk.
- **Cloud and SaaS** costs are almost always opex. Moving from owned hardware (capex) to cloud (opex) changes the financial profile, which is part of many migration business cases.

**What the interviewer is looking for:**
The basic distinction, what can be capitalised and why, engineering's role in providing accurate data, and avoiding distortion.

**Follow-ups:**
- How would you set up time tracking for capitalisation without annoying engineers?
- Why might a CFO prefer one migration plan over another for accounting reasons?

**Red flags:**
- Not knowing that cloud spend is usually opex.
- Relabelling maintenance work to increase capitalisation.

### How do you communicate an engineering plan to senior leadership? {#communicating-plans-upward}

**Level:** Senior

**Model answer:**
Senior leaders want to know **what they'll get, how sure you are, what it costs, and what they need to decide**. Write for that:

**One page, in this order:**
1. **Headline:** the 3–5 outcomes engineering will deliver this quarter or year, in business terms.
2. **Confidence:** each marked committed or target, with the main risk for each.
3. **What we're not doing**, and the consequence of not doing it.
4. **Capacity and investment:** headcount, the split between new work, technical health and KTLO, and the budget, compared with last period.
5. **Decisions or help needed:** "approve 3 roles by March", "decide between A and B", "unblock the data-sharing agreement with legal".

**Then the appendix** for anyone who wants the detail: team plans, dependencies, assumptions.

**Habits that build trust:**
- **Report against the plan regularly** (monthly), using the same format, including bad news early.
- **Explain changes as trade-offs:** "we moved X to Q3 to do Y, because…".
- **Use their language:** revenue, customers, risk and cost, not story points or service names.
- **Be consistent** with product, finance and sales. Agree the message with peers before the meeting.

**What the interviewer is looking for:**
Outcomes and confidence first, explicit exclusions, clear asks, regular honest reporting, and business language.

**Follow-ups:**
- The CEO asks for a date you can't commit to. What do you say?
- How do you report a plan that's going badly?

**Red flags:**
- A Gantt chart or a ticket list as the leadership update.
- Only reporting good news.

### How do you express confidence and commitment in a plan? {#commitment-levels}

**Level:** Senior

**Model answer:**
Plans fail to build trust when every item looks equally certain. Separate them explicitly:

| Level | Meaning | Typical share of capacity |
|---|---|---|
| **Committed** | We expect to deliver this (about 90% confidence). Missing it is a surprise we'll explain | 50–70% |
| **Target** | We plan to do it and probably will, but it depends on things we don't control | 20–30% |
| **Stretch or exploratory** | We'll try, or we'll learn whether it's worth doing | 10–20% |

**Rules that make it work:**
- Committed work must fit **within measured capacity**, using people already in the team, with dependencies agreed by the teams involved.
- **State the conditions** for targets: "if the new hire starts in April", "if the vendor delivers the API by May".
- Express uncertainty as **ranges** for dates where useful ("June to August"), narrowing as work progresses (the Estimation topic covers communicating uncertainty to executives).
- **Track the hit rate:** committed items delivered as a share of committed items. Over time this calibrates the team's confidence and earns trust.
- **Leadership must respect the levels:** if targets are treated as promises, teams stop offering them.

**What the interviewer is looking for:**
Distinct levels with meanings and capacity shares, explicit conditions, ranges, measuring the hit rate, and the leadership behaviour needed.

**Follow-ups:**
- Your team hits 100% of commitments every quarter. Is that good?
- How do you handle a stakeholder who hears "target" as "promise"?

**Red flags:**
- One undifferentiated list of commitments.
- A 100% hit rate presented as success with no questions asked.

### How do you track whether a plan is on course? {#tracking-plan-health}

**Level:** Senior

**Model answer:**
**Measure outcomes and leading signals, not just task completion:**

- **Key result progress** against its trajectory, with the team's **confidence score** (for example 1–10, or red, amber, green) updated monthly or every two weeks. A falling confidence score is the earliest warning.
- **Leading indicators** for each outcome: if the goal is conversion, are the experiments shipping and the early metrics moving?
- **Capacity reality:** planned versus actual split between new work, KTLO and unplanned work. Unplanned work growing is usually why plans slip.
- **Dependencies:** whether the work you need from other teams is on track.
- **Hiring:** roles filled against plan, since late hires reduce later capacity.

**A light rhythm:**
- Teams update a one-line status and confidence per key result every two weeks.
- A monthly review per area looks only at what's off track and decides: adjust scope, move capacity, accept the miss, or escalate.
- The quarterly retrospective looks at **say/do** (committed versus delivered) and causes, and feeds the next plan.

**When to re-plan:** when the assumptions behind a commitment no longer hold (a key person left, a dependency slipped by a month, priorities changed), make the trade-off explicitly and tell stakeholders (the Prioritisation topic covers handling mid-quarter changes in detail). Don't wait for the end of the quarter to report a miss everyone saw coming.

**What the interviewer is looking for:**
Outcome and confidence tracking, leading indicators, capacity and dependency monitoring, a light review rhythm, say/do measurement, and early re-planning.

**Follow-ups:**
- What would you do if every team reports green until week 12?
- How do you avoid status reporting becoming a burden?

**Red flags:**
- Tracking percentage of tickets done as the measure of the plan.
- Reporting a miss for the first time at the end of the quarter.

### Build the annual engineering plan for a 120-person engineering organisation. {#annual-engineering-plan}

**Level:** Architect

**Model answer:**
**Inputs (weeks 1–2):**
- Company goals and big bets for the year, and finance's cost envelope.
- **Current state, measured:** headcount by team, actual split of time (new work, technical health, KTLO, unplanned), delivery over the past year, attrition, cloud and tools run rate.
- Known commitments: compliance deadlines, contract renewals, end-of-life systems.

**Engineering's draft (weeks 2–4):**
1. **Investment by theme:** for example 50% growth bets, 20% core product, 15% platform and technical health, 15% KTLO, compared with the measured split today, with reasons for changes (the Prioritisation topic covers allocating capacity across themes).
2. **Bets and options:** for each company bet, the teams involved, a rough size, and what each level of investment would deliver ("with 2 teams: launch in one market by Q3. With 3: two markets").
3. **Headcount plan:** hires by team and quarter, backfill for expected attrition (often 10–15% a year), and capacity by quarter with ramp-up. Show base, plus and minus scenarios.
4. **Organisation changes** needed for the bets: new teams, changed ownership, leadership roles.
5. **Budget:** people, contractors, cloud (driven by business forecasts), tools, hiring and training, contingency.
6. **Technical health plan:** the 3–5 biggest risks (end-of-life systems, high-KTLO areas, security gaps) with the investment to address them.
7. **Risks and assumptions.**

**Decision round (weeks 4–6):** leadership chooses which options to fund, records what's explicitly not funded, and agrees headcount and budget. Then publish it, and give teams the context to plan their first quarter.

**During the year:** quarterly re-planning within the envelope, a mid-year revision of the annual plan, monthly budget reviews, and hiring released against milestones rather than all at once.

**What the interviewer is looking for:**
Measured current state, investment by theme with options, honest headcount timing and scenarios, a driver-based budget, technical health as an explicit investment, decisions written down, and a light in-year rhythm.

**Follow-ups:**
- Finance gives you 60% of the headcount you asked for. How do you re-plan?
- How do you stop the annual plan from taking three months?

**Red flags:**
- A list of features per team for 12 months.
- Headcount assumed to start on 1 January.

### Finance asks you to cut engineering cost by 15%. How do you approach it? {#budget-cut}

**Level:** Architect

**Model answer:**
**First, understand the ask:** run-rate cost or this year's spend? By when? Is it about cash, profit or valuation? Are there areas that must be protected (regulated systems, a key launch)? This changes the answer a lot.

**Then look at every line, in roughly this order of pain:**
1. **Cloud:** rightsizing, commitments and savings plans, deleting idle resources, storage tiers, data transfer. Often 15–30% of the cloud line is waste (see FinOps).
2. **Tools and vendors:** unused seats, overlapping tools, renegotiating at renewal, consolidating.
3. **Contractors:** reduce or convert, keeping knowledge in the permanent team.
4. **Open roles and backfills:** pause hiring, which reduces next year's run rate without layoffs, but also reduces capacity.
5. **Scope:** stop or pause lower-value bets, retire products or features with high maintenance and low value, which also cuts KTLO and cloud cost.
6. **People:** reductions are the last resort and the most damaging. If needed, cut **work first**, then the teams that did it, rather than cutting evenly and expecting the same output.

**Present options, not just a number:** two or three packages, each with the saving, what stops, the risk (security, reliability, compliance), and the effect on the company's goals. Let leadership choose the trade-off knowingly.

**Protect what's dangerous to cut:** security, on-call coverage for critical systems, compliance work, and the people who are single points of knowledge.

**Afterwards:** re-plan publicly with the reduced capacity, update commitments, and tell teams clearly what stopped and why. Morale suffers most when output expectations stay the same.

**What the interviewer is looking for:**
Clarifying the goal, working through non-people costs first, cutting scope with the cost, options with consequences, protecting critical capabilities, and resetting expectations.

**Follow-ups:**
- The CEO wants the cut without any change to the roadmap. How do you respond?
- How would you decide which projects to stop?

**Red flags:**
- An even 15% cut to every team with no change in scope.
- Ignoring cloud and tools spend.

### How do you decide between permanent hires, contractors and vendors in a plan? {#workforce-mix}

**Level:** Architect

**Model answer:**
| Option | Best for | Costs and risks |
|---|---|---|
| **Permanent hires** | Core systems and long-term capability, product knowledge, ownership | Slow to add (months), costly to reduce, need management capacity |
| **Contractors** (individual) | Peaks of work, specialist skills for a fixed period, cover while hiring | Higher day rate, knowledge leaves with them, tax and legal rules on long engagements in some countries |
| **Vendors or consultancies** (team or outcome) | Well-defined projects (a migration, an integration), skills you'll never need permanently | Coordination overhead, quality depends on the contract and oversight, risk of lock-in |
| **Offshore or nearshore teams** | Sustained capacity at lower cost | Time zones, communication, attrition, needs strong practices and ownership |

**Principles for the plan:**
- **Own the core:** systems that differentiate the business, or that hold critical knowledge, should be owned by permanent staff, even if contractors help build them.
- **Plan knowledge transfer:** any contractor or vendor work has handover built in (documentation, pairing, permanent staff on the team).
- **Compare total cost and timing**, not day rates: a contractor available in two weeks can beat a permanent hire available in five months for a deadline.
- **Use flexible capacity for uncertainty:** in plans with uncertain funding, contractors give a way to scale down without layoffs.
- **Keep management capacity in mind:** every extra person or vendor needs leadership time.

**What the interviewer is looking for:**
The strengths and risks of each, owning the core, knowledge transfer, comparing timing and total cost, and using flexibility for uncertainty.

**Follow-ups:**
- A vendor built a key system and the contract ends next year. What do you plan?
- How long is too long for a contractor to stay in a team?

**Red flags:**
- Contractors owning critical systems with no permanent staff involved.
- Comparing only hourly cost.

### How do you forecast and govern cloud and tools spend as part of planning? {#cloud-budget-forecast}

**Level:** Architect

**Model answer:**
**Forecast from drivers, not last year plus a percentage:**
- Find the **business drivers** for each major cost: active customers, transactions, data stored, models served.
- Measure **unit costs** (cost per unit of business activity): cost per 1,000 transactions, per customer, per GB stored.
- Forecast drivers with the business plan, multiply by unit costs, and add **step changes**: a new region, a migration (with double running), a new product, planned savings.
- Show a **range** for uncertain drivers.

**Tools:**
- An inventory of every tool, its owner, seats, cost and renewal date.
- Seat growth linked to the headcount plan.
- Renewal dates in the plan, with time to renegotiate or replace before them.
- **AI tools** separately: usage-based pricing can grow fast and is hard to forecast, so set budgets and monitor usage per team.

**Governance during the year:**
- **Owners** for each cost area, with monthly reviews of actuals against forecast.
- **Alerts** on anomalies, and on unit costs rising (a sign of inefficiency, not growth).
- **Showback** of costs to teams, so engineers see the cost of what they build.
- **Commitments** (reserved capacity, savings plans) bought against the forecast's stable base.
- A **process for new tools** that checks overlap, security and cost before purchase.

**In the plan:** include savings targets as real work with capacity, not just a number. Cost reduction takes engineering time.

**What the interviewer is looking for:**
Driver-based forecasting with unit costs, step changes and ranges, a tools inventory with renewals, special handling for AI tools, and in-year governance with owners and showback.

**Follow-ups:**
- Unit cost per transaction rose 20% this quarter. How do you investigate?
- How do you budget for a migration with double running costs?

**Red flags:**
- Cloud budget set as a flat increase on last year.
- Nobody owns the tools budget.

### How do you align OKRs across 12 teams without cascading them mechanically? {#okr-alignment-at-scale}

**Level:** Architect

**Model answer:**
**The problem with cascading:** when each level copies a slice of the level above, teams end up with key results they don't control, busywork to "report up", and no room to contribute what they know best.

**A better flow:**
1. **Leadership publishes** company or area objectives with their key results, plus the context: why these, what's not a priority.
2. **Teams propose** 1–3 objectives each, showing **which higher-level key result they contribute to** and how. They can also propose team objectives that don't map upward, such as technical health, with a reason.
3. **An alignment review**, in one session per area: put all proposals on one page, check that the higher-level key results are covered (gaps), find conflicts (two teams optimising against each other) and duplicates, and resolve them in the room.
4. **Shared key results for cross-team bets:** when several teams must deliver one outcome together, they share the same key result and name one owner, rather than each having a partial one.
5. **Publish everything openly** so any team can see what any other team is working towards.

**During the quarter:** a monthly area review of confidence scores, focusing on dependencies and shared key results.

**Keep it light:** at this size, a shared document or spreadsheet is enough. OKR software often adds ceremony without improving alignment.

**What the interviewer is looking for:**
Context from leadership, bottom-up proposals with explicit links, an alignment review for gaps and conflicts, shared key results for joint work, transparency and light tooling.

**Follow-ups:**
- Two teams' OKRs conflict directly. How do you resolve it?
- How do platform teams fit into product-focused OKRs?

**Red flags:**
- Every team's OKRs are copies of the VP's key results.
- No cross-team review of the full set.

### The engineering plan for the year was missed by 40%. How do you find out why and fix it? {#missed-plan}

**Level:** Architect

**Model answer:**
**Get the facts first, without blame:**
- What was committed, what was delivered, what was dropped or changed, and when the slips became visible.
- **Capacity:** planned versus actual headcount by quarter (late hires, attrition), and the actual split of time between new work, KTLO and unplanned work.
- **Scope:** how much the planned items grew once started, and how much new work was added mid-year.
- **Dependencies:** which misses traced back to other teams or vendors.
- **Priorities:** how often leadership changed direction.

**Typical causes, and what each points to:**

| Cause | Sign | Fix |
|---|---|---|
| Plan built on gross headcount | Actual capacity was 55% of what was assumed | Capacity models with measured KTLO and ramp-up |
| Hiring late or attrition high | Average start date in Q3 | Commit only on current staff, hiring as targets |
| Scope growth | Items doubled in size | Rough sizes with ranges, early spikes on uncertain work |
| Priorities changed repeatedly | A third of the work was started then dropped | A visible trade-off process for mid-year changes |
| Dependency failures | Teams waiting on platform or data teams | Agreed dependencies in planning, constraint teams funded first |
| KTLO and incidents | Unplanned work grew all year | Technical health investment and KTLO targets |
| Over-commitment from pressure | Everything was "committed" | Confidence levels respected by leadership |

**Then:** share the findings openly with leadership and teams, change the planning method for the next cycle based on the real causes, and measure say/do each quarter to show improvement.

**Watch out for:** blaming teams for estimation when the cause was the system (headcount assumptions, priority churn), which teaches people to pad estimates and hide problems.

**What the interviewer is looking for:**
A factual, blameless diagnosis across capacity, scope, dependencies and priorities, matching fixes to causes, and changing the system rather than blaming teams.

**Follow-ups:**
- Leadership blames poor engineering execution. How do you respond?
- What would you measure next year to show the problem is fixed?

**Red flags:**
- "The teams estimated badly", with no further analysis.
- Fixing it by adding more detailed task-level planning.

### How should AI coding tools change capacity assumptions in a plan? {#ai-in-capacity-plans}

**Level:** Architect

**Model answer:**
**Be careful with headline productivity claims.** Speed-ups on individual coding tasks don't translate directly into delivered outcomes: coding is only part of the work, and review, testing, integration, decisions and waiting often dominate lead time (the AI-assisted Development topic explores why faster coding doesn't always mean faster delivery).

**A sensible approach:**
1. **Measure your own baseline** before assuming gains: lead time, throughput of completed work items, and the split of time.
2. **Run a measured adoption:** compare teams or periods with and without the tools, on outcome measures (lead time, items delivered, change failure rate, review time), not on self-reported speed.
3. **Plan with modest, evidence-based assumptions:** if measured gains appear, reflect them gradually in capacity (for example a few per cent per quarter in teams that have adopted well), not as a large one-off cut in headcount needs.
4. **Look for where the gains really are:** test writing, migrations, boilerplate, documentation and onboarding can benefit a lot. Plans can target these explicitly (a migration done faster with AI help) rather than assuming a general uplift.
5. **Budget for the tools themselves:** seats and usage-based costs, which can grow quickly.
6. **Watch for hidden costs:** more code to review, quality and security issues, and skills development for junior engineers.

**In conversations with finance and leadership:** offer the measured evidence, a range, and a review point, rather than resisting the question or promising a fixed percentage.

**What the interviewer is looking for:**
Scepticism about headline claims, measuring baseline and outcomes, gradual evidence-based assumptions, targeting specific kinds of work, tool costs, and constructive communication with leadership.

**Follow-ups:**
- The CFO wants to freeze hiring because AI will make engineers 30% faster. What do you say?
- Which metrics would show AI tools are paying off?

**Red flags:**
- Cutting capacity needs by a vendor's headline percentage.
- Refusing to consider any change in assumptions.

## Cheat Sheet

### Planning basics
- **Annual vs quarterly** — annual sets themes, bets, headcount and budget. Quarterly sets team outcomes within that envelope.
- **Good key result** — a measurable outcome with a baseline and a target that the team can influence, not a launch.
- **Committed vs target** — committed about 90% confidence within current capacity. Targets depend on things you don't control.
- **Real capacity** — gross minus leave, overheads, rotas, KTLO and ramp-up, often 50–65% of gross. Plan to about 80% of that.
- **KTLO** — keeping the lights on. Usually 20–40%, underestimated, and the evidence for technical health investment.
- **Team plan** — context, 2–3 OKRs, main work, capacity, dependencies, not-doing list, risks, tracking.

### Headcount and money
- **Fully loaded cost** — salary plus taxes, pension, benefits, equipment and overheads, often 1.25–1.5 times salary.
- **Hiring lag and ramp** — 2–4 months to hire, plus notice. About 25%, 60%, then 90% productive over 6 months.
- **Headcount case** — outcome, current capacity, cost and timing, value, alternatives, consequence of no, measures.
- **Budget lines** — people, contractors, cloud, tools, hiring and training. Forecast cloud from drivers and unit costs.
- **Capex vs opex** — capitalised development is spread over years. Finance sets the policy, engineering provides accurate time data.
- **Cost cut order** — cloud waste, tools, contractors, open roles, scope, then people. Cut work along with cost.

### Revisit
- **"+6 engineers in Q1"** — adds little before Q3 once lag and ramp are counted.
- **Output key results** — "launch X" measures activity. Ask "so that what?" until you reach an outcome.
- **100% say/do every quarter** — probably sandbagging, or commitments too small.
- **OKR cascading** — leaders share context, teams propose contributions, one review finds gaps and conflicts.
- **Missed plan by 40%** — check capacity, hiring timing, scope growth, priority churn, dependencies and KTLO before blaming estimates.
- **AI and capacity** — measure baseline and outcomes, then reflect gains gradually. Don't plan on headline claims.
- **Leadership update** — outcomes, confidence, not doing, capacity and budget, decisions needed. One page.

## Further Reading

- [Google re:Work: Set goals with OKRs](https://rework.withgoogle.com/intl/en/guides/set-goals-with-okrs) — Google's guide to writing and grading OKRs, including committed versus aspirational.
- [What Matters: What is an OKR?](https://www.whatmatters.com/faqs/okr-meaning-definition-example) — John Doerr's site, with definitions and worked OKR examples.
- [Christina Wodtke: Radical Focus](https://cwodtke.com/radical-focus/) — a short, practical book on running OKRs with weekly check-ins rather than as a quarterly ritual.
- [Will Larson: How to plan as an engineering executive](https://lethain.com/planning/) — how an engineering executive approaches annual planning, budgets and headcount.
- [Will Larson: An Elegant Puzzle](https://lethain.com/elegant-puzzle/) — systems of engineering management, including sizing teams and planning headcount.
- [Marty Cagan: The Alternative to Roadmaps](https://www.svpg.com/the-alternative-to-roadmaps/) — why outcome-based planning beats feature lists.
- [Rich Mironov: Product Bytes](https://www.mironov.com/) — essays on product and engineering economics, including how R&D spend is planned and justified.
- [FinOps Foundation: Forecasting](https://www.finops.org/framework/capabilities/forecasting/) — forecasting cloud spend from business drivers and unit economics.
