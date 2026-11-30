---
id: observability-sre
title: "Observability & SRE"
group: cloud-devops
tags: [observability, sre, slo, opentelemetry]
level: Architect
estimatedMinutes: 90
related: [docker-kubernetes, dora-metrics, system-design]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Monitoring** tells you *whether* the things you expected to break are broken. **Observability** lets you ask *new* questions about *why* something is wrong, including failures nobody predicted. It relies on **telemetry** (the data a running system emits: metrics, logs, traces and profiles) that is detailed and linked together.
- **SRE** (site reliability engineering, Google's approach to running production systems) treats reliability as a product decision. A **service level objective (SLO)** is a reliability target, such as "99.9% of checkouts succeed". The **error budget** (100% minus the SLO) is the agreed amount of failure you can "spend" on shipping faster.
- **Page people** (alert them urgently) on **symptoms users feel**, measured as how fast the error budget is being used up (the **burn rate**), not on internal causes such as "CPU at 80%". Combining a long and a short time window catches both sudden and slow problems with few false alarms.
- **OpenTelemetry** is the vendor-neutral standard for producing telemetry. Instrument your code once, then send the data to any tool through the **OpenTelemetry Collector**.
- The expensive mistakes are **unbounded metric cardinality** (labels with endless distinct values), logging everything, and **alert fatigue** (so many alerts that people stop paying attention).

## Core Concepts

### Why this matters

It's 3 a.m. and customers can't check out. With only basic monitoring, you see that CPU is normal, memory is normal and the servers are up, so nothing looks wrong. Support tickets pile up. With good observability, you see that checkout success dropped from 99.9% to 92% at 02:47, that every failing request spends 9 seconds waiting on the payment provider, that the failures are all in one region, and that a configuration change was deployed at 02:45.

This topic covers how to get there: what data to collect, how to connect it, how to decide what "reliable enough" means, and how to alert only when users are actually affected.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Telemetry | Data a running system emits about itself: metrics, logs, traces, profiles. |
| Metric | A number measured over time, such as requests per second or memory used. |
| Label (attribute) | A name–value pair attached to a metric or span to describe it: `region="eu"`, `status="500"`. |
| Cardinality | The number of distinct label combinations a metric has. Each combination is stored as a separate **time series**, so cardinality drives cost. |
| Log | A timestamped record of one event, ideally **structured** (fields in JSON rather than free text). |
| Trace / span | A **trace** follows one request through every service it touches. Each step in it is a **span**, with a start time, a duration and attributes. |
| Instrumentation | Code (or an automatic agent) that produces telemetry from your application. |
| p50 / p99 | Latency percentiles: 99% of requests are faster than the p99 value. |
| SLI / SLO / SLA | Service level **indicator** (what you measure), **objective** (your internal target) and **agreement** (a contract with customers, with penalties). |
| Error budget | How much failure the SLO allows over a period. |
| Page / on-call | A **page** is an urgent alert that wakes someone up. **On-call** engineers take turns being the person paged. |
| Runbook | Step-by-step instructions for handling a particular alert or task. |
| Toil | Manual, repetitive operational work that could be automated. |

### Signals and how they relate

Each kind of telemetry answers a different question, and each has a different cost:

| Signal | Answers | Strength | Cost driver |
|---|---|---|---|
| Metrics | "How much, how often, how fast?" | Cheap aggregates, long retention, alerting | The number of unique label combinations (cardinality) |
| Logs | "What exactly happened in this event?" | Rich detail | Volume (GB ingested) |
| Traces | "Where did the time go across services?" | Shows cause and effect across hops | Span volume (reduced by sampling) |
| Profiles | "Which code burns CPU or memory?" | Code-level hotspots | Continuous profiling overhead |

The real power comes from **correlating** them, so you can jump from one to another:
- put the `trace_id` in every log line;
- attach **exemplars** (ids of example traces) to metric data points, so a spike on a graph links to a real slow request;
- use the same **resource attributes**, which describe where telemetry came from (`service.name`, `deployment.environment`), on everything.

### Golden signals, RED and USE

Three well-known checklists for what to measure first:

- **The four golden signals** (from Google's SRE book): **latency** (how long requests take), **traffic** (how many), **errors** (how many fail) and **saturation** (how full the system is).
- **RED**, for services that handle requests: **R**ate, **E**rrors, **D**uration.
- **USE**, for resources such as CPU, disks and connection pools: **U**tilisation (how busy), **S**aturation (how much work is waiting), **E**rrors.

### SLIs, SLOs, SLAs and error budgets

**The problem:** "the site should be reliable" means nothing until you say *how* reliable, measured *how*. And 100% reliability is impossible: chasing it freezes all change.

- **SLI (service level indicator):** a measured ratio of good events to all valid events. For example: requests that returned a non-error status within 300 ms, divided by all requests.
- **SLO (service level objective):** the target for that SLI over a time window. For example: 99.9% over 30 days.
- **SLA (service level agreement):** a contract with customers, with penalties such as refunds if it's missed. It should be looser than the SLO, so you notice problems before you owe money.
- **Error budget:** the failure the SLO allows. 0.1% of 30 days ≈ **43.2 minutes** of complete unavailability, or the same proportion of failed requests spread out. While budget remains, teams can ship faster and take risks. If the budget is spent, reliability work takes priority over features. That policy needs to be agreed *in advance* with product leadership.

### Burn-rate alerting

**The problem:** a simple rule like "alert if errors exceed 1%" either pages on brief blips that don't matter, or misses a slow problem that steadily eats the budget.

The **burn rate** is how fast you're using up the error budget, compared with spending it evenly over the window. A burn rate of 1 uses exactly the whole budget by the end of the window. A burn rate of 10 would use it up in a tenth of the time.

Google's *SRE Workbook* recommends **multi-window, multi-burn-rate alerts**. Each alert checks the burn rate over a long window (is this significant?) and a short window (is it still happening?). For example, for a 30-day SLO:

| Severity | Burn rate | Long window | Short window | Budget consumed |
|---|---|---|---|---|
| Page | 14.4 | 1 h | 5 min | 2% in 1 hour |
| Page | 6 | 6 h | 30 min | 5% in 6 hours |
| Ticket | 1 | 3 days | 6 h | 10% in 3 days |

A **ticket** is a non-urgent alert handled in working hours. The short window lets the alert clear quickly once the problem is fixed.

### Worked example: how long until the burn-rate alert fires?

Take a 99.9% availability SLO over 30 days (a 0.1% error budget) with the three alerts above. A long-window alert fires once the average burn rate over that window reaches its threshold. So for an error rate that jumps and then stays constant:

time to fire ≈ threshold ÷ actual burn rate × long window

| Error rate | Burn rate | First alert to fire | Time to fire | Budget spent by then |
|---|---|---|---|---|
| 100% (full outage) | 1,000 | Page (14.4 over 1 h) | ~1 minute | 2% |
| 5% | 50 | Page (14.4 over 1 h) | ~17 minutes | 2% |
| 2% | 20 | Page (14.4 over 1 h) | ~43 minutes | 2% |
| 1% | 10 | Page (6 over 6 h) | ~3.6 hours | 5% |
| 0.5% | 5 | Ticket (1 over 3 days) | ~14 hours | 10% |
| 0.2% | 2 | Ticket (1 over 3 days) | ~36 hours | 10% |

(The burn rate is the error rate divided by the 0.1% budget: a 2% error rate burns budget 20 times faster than allowed.)

What the table shows:
- **Each alert fires when a fixed share of the budget is gone** (2%, 5% or 10%), however bad the incident is. That's the design: page when the budget is at risk, not on every blip.
- **Big outages page fast, and moderate ones page slowly.** A 2% error rate (one in fifty checkouts failing) takes 43 minutes to page. If that's too slow for a critical journey, add a faster tier (for example a burn rate of 30 over 15 minutes), or set a tighter SLO for that journey. Both mean more pages.
- **Slow burns become tickets**, because they can't exhaust the budget before someone looks during working hours.
- The **short window** (5 minutes for the first page) doesn't delay firing for a sustained problem. What it does is let the alert clear within minutes after the fix, instead of staying red for an hour.

The same arithmetic works for latency SLIs, with "requests slower than the threshold" as the bad events.

### Instrumenting with OpenTelemetry

**OpenTelemetry (OTel)** is an open-source standard, with libraries for most languages, for producing traces, metrics and logs in one consistent format. **Auto-instrumentation** hooks into common libraries (HTTP servers, database clients) and creates spans with no code changes. You add **manual spans** for the business steps you care about. Data is sent using **OTLP**, the OpenTelemetry protocol, usually to an **OTel Collector**, a separate process that receives, processes and forwards telemetry to whichever backend you use.

```ts
// instrumentation.ts — load before the app (node --import ./instrumentation.js app.js)
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

// Service name and collector endpoint come from env: OTEL_SERVICE_NAME, OTEL_EXPORTER_OTLP_ENDPOINT
const sdk = new NodeSDK({
  traceExporter: new OTLPTraceExporter(),
  instrumentations: [getNodeAutoInstrumentations()],
});
sdk.start();
```

```ts
// Business-level span with attributes you will want to query by.
import { trace, SpanStatusCode } from '@opentelemetry/api';
const tracer = trace.getTracer('checkout');

export async function chargeCard(orderId: string, amountMinor: number) {
  return tracer.startActiveSpan('payment.charge', async (span) => {
    span.setAttributes({ 'order.id': orderId, 'payment.amount_minor': amountMinor });
    try {
      return await paymentGateway.charge(orderId, amountMinor);
    } catch (err) {
      span.recordException(err as Error);
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw err;
    } finally {
      span.end();
    }
  });
}
```

### Sampling

**The problem:** recording every span of every request is expensive at scale. **Sampling** keeps only some traces.

- **Head sampling** decides at the start of a trace (for example, keep 10%) and passes the decision along. It's cheap and simple, but most rare errors are thrown away.
- **Tail sampling** decides after the trace has finished, in the Collector: keep all errors and slow traces, and a sample of the rest. It needs the Collector to buffer spans in memory, and every span of a trace must reach the same Collector instance.

### SRE practices beyond telemetry

- **Toil:** manual, repetitive work that could be automated. Google SRE caps it at about 50% of an SRE's time, so the rest goes on engineering that removes it.
- **Blameless postmortems:** after an incident, a written review with a timeline, the impact, the **contributing factors** (everything that made it possible) and action items with owners. It focuses on the system, not on blaming a person.
- **Incident roles:** an **incident commander** who coordinates, a communications lead, and operations engineers and subject experts who fix things.
- **Runbooks** linked from every alert.

## How It Works

The overall pipeline. Services and Kubernetes hosts send telemetry to an OTel Collector, which batches it, adds context, samples traces and removes sensitive data, then sends each signal to a suitable store. **Prometheus** (metrics), **Tempo** and **Jaeger** (traces) and **Loki** (logs) are popular open-source stores; Azure Monitor, Application Insights and Log Analytics are Azure's equivalents. SLO rules evaluate the metrics and page or raise tickets. The dotted links show how the signals point at each other.

```mermaid
flowchart LR
  subgraph Services
    A[API service<br/>OTel SDK] --> COL
    B[Worker<br/>OTel SDK] --> COL
    K[Kubernetes / host<br/>metrics & logs] --> COL
  end
  COL[OTel Collector<br/>batch · enrich · tail-sample · redact] --> M[(Metrics store<br/>Prometheus / Azure Monitor)]
  COL --> T[(Trace store<br/>Tempo / Jaeger / App Insights)]
  COL --> L[(Log store<br/>Loki / Log Analytics)]
  M --> SLO[SLO & burn-rate rules]
  SLO -->|page / ticket| OnCall[On-call]
  T -. trace_id in logs .- L
  M -. exemplars .- T
```

### Following one order through a queue

A trace only helps if it follows the request across every hop, including through a message queue. That works by passing the **trace context** (the trace id and parent span id) along with the request. Over HTTP, it travels in the standard W3C **`traceparent`** header; through a queue, it travels in the message's headers.

```mermaid
sequenceDiagram
  participant U as Browser
  participant A as Orders API
  participant Q as Message queue
  participant W as Fulfilment worker
  participant C as OTel Collector
  %% step: The browser sends POST /orders with a W3C traceparent header, or the API starts a new trace if there isn't one.
  %% step: The API's server span for the request carries the trace id. Every log line it writes includes the same trace_id.
  %% step: Publishing the OrderPlaced message creates a producer span, and the instrumentation writes the trace context into the message headers. Without this, the trace ends at the queue.
  %% step: The API's spans are batched and exported to the Collector over OTLP.
  %% step: Seconds or minutes later, the worker receives the message.
  %% step: The worker extracts the context from the headers. Its consumer span joins the same trace, or links to it when one batch contains messages from many traces.
  %% step: The worker's spans, including a slow call to the warehouse API, are exported with the same trace id.
  %% step: The Collector's tail sampler has waited for the trace to complete. It's slower than 1 second, so it's kept in full: one trace from click to fulfilment, linked to its logs.
  U->>A: POST /orders with traceparent
  Note over A: Server span, trace id in logs
  A->>Q: Publish with trace context in headers
  A->>C: Export spans over OTLP
  W->>Q: Receive message
  Note over W: Extract context, consumer span
  W->>C: Export worker spans
  Note over C: Tail sampling keeps slow trace
```

Tail sampling needs every span of a trace to reach the same Collector instance. So a first tier of Collectors uses the **load-balancing exporter**, keyed by trace id, to route spans to the instances that make the sampling decision.

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Cost |
|---|---|---|---|
| Auto-instrumentation | Fast baseline across many services | As your only source of business-level insight | Noisy spans, some overhead |
| Manual spans/attributes | Critical business flows (checkout, payment) | Every function | Engineering time |
| Head sampling | High volume, cost-sensitive, uniform traffic | You must keep all errors/slow traces | Lose rare events |
| Tail sampling | You need every error and outlier | Small scale where 100% is affordable | Collector memory, routing complexity |
| Vendor SaaS (Datadog, New Relic, etc.) | Small platform team, need features fast | Strict **data residency** (laws on where data is stored), huge volumes | Per-GB or per-host pricing grows fast |
| Self-hosted (Prometheus, Grafana, Loki, Tempo) | Large scale, cost control, in-house skills | No team to operate it | Operational burden |

## Common Pitfalls & Anti-patterns

- **High-cardinality metric labels** — using `user_id`, `request_id` or full URLs as metric labels creates millions of separate time series and an enormous bill. Put such values on traces and logs instead.
- **Alerting on causes** — pages for CPU, memory or queue depth that don't map to user impact cause alert fatigue.
- **SLOs nobody agreed to** — engineering-only SLOs with no error-budget policy change nothing.
- **100% availability target** — impossible, freezes change, and ignores dependencies' own SLOs.
- **Logs as metrics** — counting log lines in queries for dashboards is slow and expensive.
- **No context propagation** — the trace id isn't passed along, so traces break at queues, background jobs or third-party gateways.
- **Dashboards for everything** — hundreds of unowned dashboards; nobody knows which one matters during an incident.

## Real-world Scenario

**Context:** A **fintech** (financial technology company) with 60 microservices had three monitoring tools, about 400 alerts a week, and a median **time to restore** (from an incident starting to service being back) of 3 hours. Most pages were CPU or memory thresholds. Real incidents affecting customers were often reported by the support team first.

**Decision:**
1. Standardised on OpenTelemetry SDKs plus a central Collector **gateway**, exporting to one backend.
2. Defined 12 SLOs for user journeys (login, payment, viewing a statement) with product owners, plus an error-budget policy signed off by the **CPO** (chief product officer).
3. Replaced cause-based pages with multi-burn-rate SLO alerts. The cause metrics stayed on dashboards.
4. Added tail sampling: keep all errors and traces slower than 1 s, and 5% of the rest.

**Outcome:** Pages dropped from ~400 to ~25 a week, time to restore fell to ~40 minutes, and two quarters later the error-budget policy paused feature work for one team, which leadership supported because it had been agreed up front.

**What I'd do differently:** Budget for telemetry cost from day one. Log ingestion costs doubled before we introduced sampling and **retention tiers** (keeping recent data in fast storage and older data in cheap storage).

## Interview Questions

### What is the difference between monitoring and observability? {#monitoring-vs-observability}

**Level:** Foundation

**Model answer:**
Monitoring checks predefined conditions: dashboards and alerts for failure modes you already know about. Observability is a property of a system: how well you can understand what's happening inside it from the data it emits, including for failures you didn't anticipate.

In practice, that means rich telemetry that is linked together and has **high cardinality** (many distinct values, such as customer ids): traces with attributes, structured logs with trace ids, and metrics with exemplars. You can then slice by any dimension (customer, version, region) to find the "why".

**What the interviewer is looking for:**
The difference between **known unknowns** (failures you predicted and can alert on) and **unknown unknowns** (ones you didn't), and how correlation across signals makes debugging fast.

**Follow-ups:**
- Which signal would you invest in first for a new microservices platform, and why?
- How do you correlate a log line with a trace?

**Red flags:**
- "Observability is just the three pillars" (metrics, logs and traces), with no mention of connecting them.
- Treating it as a tool purchase rather than an engineering practice.

### Explain SLIs, SLOs and error budgets. How do they change engineering decisions? {#slo-error-budget}

**Level:** Senior

**Model answer:**
- An **SLI** (service level indicator) is a ratio of good events to valid events, for example successful requests that completed in under 300 ms.
- An **SLO** (service level objective) sets a target for that ratio over a window, for example 99.9% over 30 days.
- The **error budget** is the failure the SLO allows: 0.1%, equivalent to about 43 minutes of downtime per 30 days.

The budget becomes a shared currency between engineering and product. While budget remains, teams ship faster and take risks. When it's used up, the agreed policy moves effort to reliability: freeze risky releases, and fix whatever is consuming the most budget. It turns arguments about reliability into data, and makes the trade-off with feature work explicit.

**What the interviewer is looking for:**
The organisational mechanism (the policy agreed with product), not just definitions. Bonus: SLAs looser than SLOs, choosing SLIs close to the user.

**Follow-ups:**
- How do you pick the SLO target for a new service?
- What happens if a dependency's SLO is lower than yours?

**Red flags:**
- Setting SLOs to 100%.
- SLIs based on server CPU rather than user experience.

### Why alert on SLO burn rate instead of static thresholds like "error rate > 1%"? {#burn-rate-alerts}

**Level:** Senior

**Model answer:**
Static thresholds are either too sensitive (paging on brief blips that barely touch the budget) or too lax (missing slow, sustained degradation). **Burn rate** measures how quickly you're consuming the error budget compared with spending it evenly, so the alert's severity matches business impact.

**Multi-window** alerts check a long window (is this significant?) and a short window (is it still happening?). That gives high **precision** (few false alarms), good **recall** (real problems are caught) and a fast reset after the fix. A typical setup:
- page at a burn rate of 14.4 over both 1 hour and 5 minutes (2% of the monthly budget gone in an hour);
- page at 6 over 6 hours and 30 minutes;
- raise a ticket at 1 over 3 days.

**What the interviewer is looking for:**
Understanding the trade-offs between precision, recall and detection time, and the SRE Workbook approach.

**Follow-ups:**
- How do you handle low-traffic services where one failure is 10% of requests?
- What should *not* page?

**Red flags:**
- No concept of error budget in alerting.
- "We page on anything abnormal."

### Your metrics bill tripled in a month. What's likely going on and how do you fix it? {#cardinality}

**Level:** Senior

**Model answer:**
Most likely a **cardinality explosion**. Every unique combination of label values is stored and billed as a separate time series. A label with unbounded values creates millions of them: a user id, a URL path containing ids, pod names in an autoscaling setup where pods come and go constantly, or raw error messages. Other possibilities: new auto-instrumentation emitting **histograms** (latency distributions stored as many buckets, each its own series), or telemetry being sent twice through duplicated pipelines.

Fix:
1. Find the metrics contributing the most series (cardinality analysis in Prometheus or Mimir, or the vendor's usage tooling).
2. Drop or aggregate labels in the Collector (the `attributes` and `transform` processors), and normalise routes so `/orders/123` becomes `/orders/{id}`.
3. Move per-entity detail to traces and logs.
4. Set guardrails: limits per metric, automated checks of instrumentation changes in CI, and cost dashboards per team.

**What the interviewer is looking for:**
Knowing what drives cost per signal and fixing it at the pipeline with governance, not just deleting dashboards.

**Follow-ups:**
- How would you **charge back** telemetry cost (bill each team for its own usage)?
- When is high cardinality worth paying for?

**Red flags:**
- Blaming the vendor without investigating.
- Not knowing what cardinality means.

### You're the architect for 60 microservices with three monitoring tools and constant alert fatigue. Lay out a 6-month observability strategy. {#observability-rollout}

**Level:** Architect

**Model answer:**
**Month 0–1: Discover.** Inventory tools, costs, alerts, pages per week and time to restore. Pick 5–10 critical user journeys with product.

**Month 1–3: Standardise.**
- OpenTelemetry SDKs through a shared library or service template, with consistent resource attributes.
- A Collector gateway for **redaction of PII** (removing personally identifiable information), tail sampling and routing.
- Pick one backend, or a deliberate split with an exit plan.
- Trace context propagation through queues.

**Month 2–4: SLOs.** SLIs and SLOs for user journeys, and an error-budget policy signed off by product leadership. Burn-rate paging, with cause-based alerts demoted to dashboards or tickets. Every page links to a runbook.

**Month 4–6: Embed.** On-call training, blameless postmortem process, monthly SLO reviews, telemetry cost budgets per team, and retiring old tools.

**Success metrics:** pages/week, % actionable pages, time to restore, incidents detected by alert vs by customer, telemetry spend.

**What the interviewer is looking for:**
Sequencing, stakeholder alignment (product owns the SLO trade-offs), standards delivered as a **paved road** (an easy, supported default) rather than mandates, and measurable outcomes.

**Follow-ups:**
- How do you get teams to adopt the shared instrumentation library?
- How do you decide between a vendor and self-hosting?
- What would you do if leadership refuses an error-budget policy?

**Red flags:**
- "Buy tool X."
- Big-bang migration with no success measures.

### Compare head-based and tail-based trace sampling. Which would you choose for a payments platform? {#trace-sampling}

**Level:** Architect

**Model answer:**
**Head sampling** decides at the **root span** (the first span of the trace), for example keeping 10%, and passes the decision to every downstream service. It's cheap and needs no shared state, but rare errors and slow outliers are mostly thrown away.

**Tail sampling** buffers complete traces in the Collector and then applies policies: keep all errors, everything slower than 1 s, particular tenants, and 5% of the rest. It needs all spans of a trace to reach the same Collector instance (the load-balancing exporter routes by trace id), memory for buffering, and a way to handle spans that arrive late.

For payments: tail sampling, keeping 100% of errors and slow traces plus a baseline, with PII redaction in the Collector. If volume is extreme, combine light head sampling for low-value traffic (health checks) with tail sampling for the rest.

**What the interviewer is looking for:**
The operational implications of tail sampling, and tying the decision to business risk and cost.

**Follow-ups:**
- How do sampling decisions affect metrics derived from traces?
- How long should the Collector wait before deciding?

**Red flags:**
- Assuming 100% tracing is free at scale.
- Not knowing tail sampling requires trace-aware routing.

### What are logs, metrics and traces, and how should they connect to each other? {#telemetry-signals}

**Level:** Foundation

**Model answer:**
These are the main kinds of **telemetry**, the data a running system emits about itself.

- **Metrics** are numbers aggregated over time (request rate, p99 latency, queue depth). They are cheap to store and fast to query, which makes them ideal for dashboards and alerts. They can't tell you *which* request was slow, because detail is aggregated away and the number of label combinations must stay bounded.
- **Traces** record the path of one request across services as a tree of **spans** (timed steps), with timings and attributes. They answer "where did the time go for *this* request?" They are usually sampled.
- **Logs** are timestamped records of discrete events, ideally structured (JSON). They carry the richest detail, such as error messages and business context, and are the most expensive per byte.
- **Profiles** (continuous profiling) show where CPU and memory go inside the code. They are increasingly treated as a fourth signal.

The value is in **correlation**. Every log line carries the `trace_id` and `span_id`. Metrics link to example traces through **exemplars** (trace ids attached to metric data points). All three share **resource attributes** describing where they came from (`service.name`, `deployment.environment`, version). A typical investigation runs from an alert (a metric), to an exemplar trace showing the slow span, to that span's logs explaining why.

**What the interviewer is looking for:**
What each signal is good and bad at, cost awareness, and correlation by trace id as the thing that makes them "observability" rather than three silos.

**Follow-ups:**
- Why not just derive every metric from logs?
- What are exemplars?

**Red flags:**
- "We have logs, so we're observable."
- No mention of a shared id to join the signals.

### What is OpenTelemetry, and why do organisations standardise on it? {#opentelemetry}

**Level:** Foundation

**Model answer:**
OpenTelemetry (OTel) is a project of the **CNCF** (Cloud Native Computing Foundation, the open-source foundation behind Kubernetes). It provides a vendor-neutral standard for producing and shipping telemetry:
- **APIs and SDKs** per language for traces, metrics and logs.
- **Auto-instrumentation** for common frameworks (HTTP servers, database clients, messaging).
- **Semantic conventions**, which are standard attribute names such as `http.response.status_code` and `db.system`.
- **OTLP**, the network protocol telemetry is sent in.
- **The Collector:** a pipeline that receives telemetry, processes it (batches it, redacts it, samples it, adds context) and exports it to any backend.

Why standardise:
- **No vendor lock-in:** you instrument once and change backends (Grafana, Datadog, Azure Monitor, Honeycomb) by reconfiguring the Collector rather than re-instrumenting code.
- **Consistency:** the same attribute names across teams make cross-service queries possible.
- **Central control:** redaction of PII, sampling and routing happen in the Collector, not in 60 codebases.

Status: tracing and metrics are stable in the major languages, and logs are stable in the specification with SDK maturity varying by language (check the per-language status page before relying on it). Profiles, the fourth signal, entered public alpha in 2026 and is not yet meant for critical production use.

**What the interviewer is looking for:**
The components (API, SDK, Collector, OTLP, semantic conventions) and the strategic reason: decoupling instrumentation from the backend.

**Follow-ups:**
- Agent or gateway Collector deployment (one on every machine, or a central shared tier): when do you use each?
- How do you stop auto-instrumentation creating cost explosions?

**Red flags:**
- Thinking OpenTelemetry is a backend or a dashboard product.
- Instrumenting directly with a vendor SDK across the estate in 2026 without a reason.

### When do you use the golden signals, RED and USE? {#golden-signals}

**Level:** Foundation

**Model answer:**
They are checklists for "what should I measure first?":
- **RED** (rate, errors, duration) for **request-driven services**: APIs, gRPC services, queue consumers (messages per second, failures, processing time). It describes the experience of the service's callers.
- **USE** (utilisation, saturation, errors) for **resources**: CPU, memory, disks, connection pools, thread pools, queues. It finds the bottleneck. **Saturation** means work waiting its turn, such as the CPU **run-queue** length (processes waiting for a CPU) or the time spent waiting for a pooled connection. It's the signal people most often miss.
- **The four golden signals** (latency, traffic, errors, saturation) from Google's SRE book combine both views for a user-facing system.

Practical tips:
- Measure latency as a **histogram** (counts of requests in each latency range) and look at percentiles. Track the latency of **failed** requests separately, because fast errors make averages look good.
- Count errors your users experience, including "200 OK with an error body".
- Page on symptoms (RED and SLOs). Use USE to diagnose.

**What the interviewer is looking for:**
Choosing the method by what is being measured, the saturation insight and the symptoms-versus-causes split for alerting.

**Follow-ups:**
- Why are averages misleading for latency?
- Which saturation metrics would you watch on a Node.js service?

**Red flags:**
- Paging on CPU utilisation as a primary alert.
- Measuring latency only as an average.

### How does distributed trace context propagate between services, including through queues and async jobs? {#context-propagation}

**Level:** Senior

**Model answer:**
Each request has a **trace id**, and each unit of work a **span id**. When service A calls service B, A's instrumentation **injects** the context into the outgoing request (the **carrier**, such as HTTP headers). B **extracts** it and creates a child span with the same trace id.

- **HTTP and gRPC:** the W3C Trace Context headers. `traceparent` has the form `00-<32-hex trace id>-<16-hex parent span id>-<flags>`, and `tracestate` is optional. **Baggage** carries your own key-value pairs (a tenant id, for example) across hops. Treat baggage as visible to everything downstream, and never put secrets in it.
- **Messaging:** inject the same context into the **message headers** (or application properties) when publishing. On consuming, extract it and start a span. For messages processed long after they were produced, or in batches, use **span links** rather than a parent–child relationship, because a batch has many parents.
- **Asynchronous work inside one process** (thread pools, promises, timers) relies on the runtime carrying the context along: `AsyncLocalStorage` in Node.js, `Context` in Java and Go. Hand-rolled queues and executors often drop it.

Where it breaks: API gateways or proxies that strip headers, third-party SaaS products, **cron jobs** (scheduled tasks), and older services that use other header formats (such as Zipkin's B3). The fix is configuring the **propagators** (the components that read and write these headers) in the SDK or Collector, plus testing that a trace actually crosses each boundary.

**What the interviewer is looking for:**
`traceparent` specifics, the inject/extract model, the messaging case including span links, and the usual breakage points.

**Follow-ups:**
- How should a consumer represent a span for a batch of 500 messages?
- Is it safe to accept `traceparent` from the public internet?

**Red flags:**
- Believing tracing works across queues "automatically" in every SDK.
- Putting user PII in baggage.

### How do you run a blameless postmortem, and how do you make sure the actions actually happen? {#postmortems}

**Level:** Senior

**Model answer:**
A **postmortem** is a written review after an incident. **Blameless** means it looks for what in the system allowed the failure, not for someone to blame.

**Trigger.** Agreed criteria, such as a SEV1 or SEV2 incident (the two most severe levels), a large error-budget burn, a near miss involving data loss, or anything customers saw.

**Process:**
1. Build a **timeline from evidence**: chat logs, deploy history, telemetry.
2. Describe **contributing factors**, not a single root cause. Complex failures have several.
3. Ask *why the system allowed it*, not *who did it*. People acted reasonably given what they knew. If someone could break production with one command, that is the finding.
4. Record what **went well**: detection, mitigation, communication.
5. Review it in a meeting with the people involved, and publish it widely.

**Making actions stick:**
- Few, specific, prioritised actions, each with an owner and a date, tracked in the normal backlog rather than in a document.
- Distinguish **mitigations** (a guardrail that prevents recurrence) from "be more careful".
- Review open postmortem actions in a regular operations review. Use the **error-budget policy** to prioritise them over features when reliability is off-target.
- Look for patterns across incidents each quarter (themes, repeat offenders, detection gaps).

**What the interviewer is looking for:**
Real blamelessness (focus on systems, psychological safety), contributing factors over root cause, and a mechanism for follow-through.

**Follow-ups:**
- An engineer's mistake clearly triggered the outage. How do you write that up?
- How do you stop postmortems becoming a box-ticking exercise?

**Red flags:**
- "Human error" as the root cause.
- Thirty vague action items with no owners.

### What should structured logging look like in a production service? {#structured-logging}

**Level:** Senior

**Model answer:**
- **Structured, not prose:** JSON with consistent keys, so logs can be queried by field. For example `{"level":"warn","msg":"payment declined","order_id":"o-9","psp":"adyen","decline_code":"05","trace_id":"…"}`, rather than a sentence with values pasted in. (A **PSP** is a payment service provider.)
- **Correlation:** `trace_id`, `span_id`, request id, plus resource fields such as service, version and environment, ideally injected by the logging library from the current context.
- **Levels used consistently:** ERROR means someone may need to act, WARN means degraded but handled, INFO covers meaningful business and lifecycle events, DEBUG is off in production unless enabled per request or per tenant.
- **Log events, not every step of the code.** One wide "canonical log line" per request, holding all the useful fields, often beats 20 narrow lines.
- **Never log** secrets, tokens, full card numbers or unnecessary PII. Redact centrally (in the logger and in the Collector) and test the redaction.
- **Control cost:** sample noisy INFO, set retention tiers (hot for 7–30 days, archive beyond), and treat log volume per service as a budget with an owner.

```ts
logger.info({ orderId, amountMinor, currency, outcome: 'captured', durationMs }, 'payment processed');
```

**What the interviewer is looking for:**
Queryability, correlation, a disciplined level policy, PII hygiene and cost control.

**Follow-ups:**
- How would you debug one tenant's issue without turning DEBUG on for everyone?
- When is an event better recorded as a metric than as a log?

**Red flags:**
- Logging full request and response bodies by default.
- ERROR level for expected business outcomes such as a declined card.

### Design SLOs for a checkout journey that depends on five internal services and a third-party payment provider. {#journey-slos}

**Level:** Architect

**Model answer:**
**Start from the user journey, not the services.** The SLI is "a checkout attempt completes successfully within 3 s", measured at the edge (the API gateway, or **real-user monitoring**, which measures in customers' browsers), because that is what customers experience.

**Define the SLIs precisely:**
- *Availability*: good = completed orders + correctly handled user errors (declined card, invalid address); valid = all checkout attempts excluding bots.
- *Latency*: the fraction of checkouts under 3 s, plus a looser bound such as 99% under 8 s.

**Set targets from data and business tolerance.** If the payment provider's SLA is 99.95%, a 99.99% journey SLO is impossible without redundancy. When a request needs every dependency in a chain, their availabilities multiply: `0.999^5 × 0.9995 ≈ 99.45%` if each of the five internal services only just meets 99.9%. That forces either stricter internal SLOs, or design changes: retries with **idempotency keys** (so a retried payment can't charge twice), a second payment provider, or accepting orders asynchronously and charging later.

**Layer the SLOs.** One journey SLO owned jointly by the product area, plus internal per-service SLOs that are tighter than the journey's share, so each team has its own error budget and alerting.

**Third parties.** Measure the provider independently (calls to them as an SLI), keep a dashboard of their contribution to burn and attribute budget consumption, so you can renegotiate or fail over with evidence.

**Error-budget policy.** Agree in advance what happens when the budget is spent: freeze risky launches, prioritise reliability work, review the SLO quarterly.

**What the interviewer is looking for:**
Journey-level SLIs measured near the user, careful good/valid definitions, availability arithmetic across dependencies, ownership, and a policy with consequences.

**Follow-ups:**
- The payment provider has a 2-hour outage. Does it burn your error budget?
- How do you handle a checkout flow that is partly asynchronous?

**Red flags:**
- One SLO per microservice with no journey view.
- Targets copied from a competitor or set to 99.99% "because we're important".

### Set up incident management for an engineering organisation of 200 people. {#incident-management}

**Level:** Architect

**Model answer:**
**Severity levels**, defined by customer impact, with examples. SEV1: checkout down or data loss, all hands on deck, executives informed. SEV2: major degradation. SEV3: minor or internal only. Anyone can declare an incident, and declaring one that turns out to be minor is never punished.

**Roles during an incident:**
- **Incident commander:** coordinates and decides, doesn't debug.
- **Operations lead:** hands on keyboard.
- **Communications lead:** status page, stakeholders, support.
- **Scribe:** keeps the timeline.

A dedicated channel and a video bridge are created automatically by the incident tool.

**On-call that people can sustain:**
- Each team is on call for its own services, with primary and secondary rotations, and **follow-the-sun** handovers between time zones if possible (so nobody is paged at night).
- Page only on actionable, SLO-based symptoms.
- Pay or time off in lieu for on-call, a target of a few pages per shift, and a monthly review of page load that fixes noisy alerts.

**Readiness:**
- Runbooks linked from alerts.
- Production access pre-approved through **break-glass** access (emergency access that's logged and audited).
- Incident training and regular **game days** (practice incidents), including **wheel-of-misfortune** exercises, where new on-call engineers talk through a past incident as if it were happening.

**Learning:** postmortems for SEV1 and SEV2, a weekly operations review, and tracked actions. Measure time to detect, time to mitigate and recurrence, rather than relying on **MTTR** (mean time to restore) averages alone.

**Communication:** templated status updates at a fixed cadence (for example every 30 minutes for SEV1), and customer-facing wording agreed with support and legal.

**What the interviewer is looking for:**
Clear roles (incident commander separate from debugging), impact-based severity, humane on-call, preparation and a learning loop. Organisational design, not just tools.

**Follow-ups:**
- How do you handle an incident spanning three teams' services?
- The same team gets paged 40 times a week. What do you do?

**Red flags:**
- The most senior engineer is always the incident commander *and* the debugger.
- On-call with no compensation or limit on page load.

### Observability spend is now 18% of cloud cost. How do you bring it down without losing the ability to debug? {#observability-cost}

**Level:** Architect

**Model answer:**
**Measure first.** Break cost down by signal (logs, metrics, traces), by service and by team. Typically a handful of services and a few patterns, such as DEBUG logs in production, unbounded labels or 100% trace sampling, cause most of the spend.

**Levers per signal:**
- **Metrics:** cut cardinality (drop or aggregate `user_id`- or URL-style labels in the Collector), remove unused series (find them by analysing which are ever queried), and store older data at lower resolution.
- **Logs:** apply level policies, sample repetitive INFO, drop health-check noise at the Collector, keep 7–14 days hot and archive the rest cheaply in object storage, and convert high-volume "count" logs into metrics.
- **Traces:** tail sampling that keeps 100% of errors and slow requests and around 1–5% of normal traffic.

**Governance:**
- Show each team the cost of its own telemetry and give it a budget.
- Default Collector pipelines with sane limits.
- Pre-merge linting for new metrics labels.

**Platform choices:**
- Evaluate tiered or self-hosted backends (for example a Prometheus-compatible store, or logs on ClickHouse, a fast analytical database) against vendor pricing.
- Include the engineering cost of running it yourself; it's rarely free.
- Because instrumentation is OpenTelemetry, switching or splitting backends is a configuration change.

**Guardrail:** track debugging effectiveness (time to detect and time to mitigate, postmortem notes on missing data), so cuts don't quietly degrade incident response.

**What the interviewer is looking for:**
Data-driven cost attribution, concrete per-signal techniques, team-level accountability and protecting debuggability.

**Follow-ups:**
- Which data would you never sample?
- How would you justify the remaining spend to the CFO?

**Red flags:**
- A blanket 90% cut in retention or sampling with no analysis.
- Turning off tracing to save money.

### What should a service's main dashboard show, and what should it leave out? {#service-dashboards}

**Level:** Foundation

**Model answer:**
A service dashboard's job is to answer, within a minute during an incident: **are users affected, since when, and where should I look next?**

**Top row: the user's view.**
- The **SLIs and SLOs**: request success rate and latency (p50, p95, p99) against their targets, plus the error budget remaining.
- **Traffic**: requests per second, because a drop in traffic is often the first sign of an upstream failure.

**Next: the service's health (RED and saturation).**
- Errors broken down by type or status code, and latency by endpoint for the few endpoints that matter.
- **Saturation**: CPU and memory against limits, connection pools, queue depth, and thread or **event-loop lag** (how long Node.js tasks wait for their turn).

**Then: dependencies and changes.**
- Latency and errors of calls to each dependency (database, caches, downstream services, third parties).
- **Deploy, config and flag change markers** on every graph, because "what changed?" is the first incident question.

**Make it usable:**
- Use the same time range and consistent units, and keep it on one screen.
- Link out to traces, logs filtered by service, the runbook and the owning team.
- Template it by service and environment, so every service has the same layout.

**Leave out:** dozens of host metrics with no thresholds, vanity counters, and per-customer series. Put investigation detail in linked views.

**What the interviewer is looking for:**
A layout ordered from user impact to causes, SLOs at the top, change markers, links to deeper tools, and restraint.

**Follow-ups:**
- How would a business-journey dashboard differ from a service dashboard?
- How do you stop dashboards multiplying and going stale?

**Red flags:**
- A wall of CPU graphs with no SLIs.
- No deploy markers.

### How do you define SLIs for an asynchronous pipeline, such as a queue consumer or a nightly batch job? {#async-slis}

**Level:** Senior

**Model answer:**
Request success and latency don't fit work that has no user waiting on a response. Ask what users actually experience: **is the result there, on time, and correct?**

| SLI type | Definition | Example SLO |
|---|---|---|
| **Freshness** | Age of the newest processed data, or time from an event happening to its result being visible | 99% of orders appear in the warehouse system within 5 minutes |
| **Throughput or completion** | Share of items processed successfully, rather than failing or being dead-lettered | 99.9% of messages processed without going to the DLQ |
| **End-to-end latency** | Time from enqueue to completion per item, which captures queueing delay as well as processing | p99 under 2 minutes |
| **Correctness** | Share of outputs that pass validation or reconciliation against the source | 99.99% of nightly balances match the ledger |
| **Batch deadline** | Job completes by a time the business depends on | The 02:00 report is ready by 06:00 on 99% of days |

**Measuring it well:**
- Stamp each message with its **creation time**, and measure at the consumer as "now − created". Queue age metrics such as the age of the oldest message are a good leading signal.
- **Count dead-lettered and skipped items as bad events.** They're failures, even though nothing crashed.
- For correctness, run **reconciliation jobs** that compare counts and totals between source and destination, and turn them into an SLI.
- Remember the queue's own metrics measure the queue, not the user. A low queue depth can mean the producer stopped.

Burn-rate alerting works the same way once you have good and bad events: "messages older than 5 minutes when processed" becomes the bad-event count.

**What the interviewer is looking for:**
Freshness, completion, end-to-end latency and correctness as SLIs, measured from creation time, with dead letters counted as failures.

**Follow-ups:**
- How do you alert on a pipeline when the producer silently stops sending?
- What's the SLI for a job that runs once a day?

**Red flags:**
- Using consumer CPU as the SLI.
- Ignoring the dead-letter queue.

### What is continuous profiling, and when is it worth adding? {#continuous-profiling}

**Level:** Senior

**Model answer:**
A profile shows **which code consumes a resource**: CPU time, memory allocations, lock contention or wall-clock time, aggregated by stack trace and usually shown as a flame graph. **Continuous profiling** samples production processes all the time at low overhead (typically around 1–2% CPU), so you can query any service at any time, rather than attaching a profiler during an incident.

How it's collected:
- **eBPF-based agents** profile every process on a machine without code changes. (**eBPF** is a Linux kernel feature that lets small, safe programs observe the system.) This works well for compiled languages, and increasingly for runtimes such as the JVM, Node.js and Python.
- **Language SDKs** (Go's pprof, async-profiler for the JVM, runtime profilers for Node.js and Python) give richer detail such as allocations and locks.
- Tools include Grafana Pyroscope, Parca, Datadog, Elastic and cloud profilers. OpenTelemetry is adding profiles as a fourth signal alongside traces, metrics and logs.

Where it pays off:
- **Cost**: finding the few functions that burn most of the fleet's CPU. At scale, a 10% saving in a hot path is a real bill reduction.
- **Latency**: explaining a slow trace span that has no child spans. The profile shows whether it's JSON serialisation, regex, garbage collection or lock contention.
- **Regressions**: comparing profiles before and after a deploy.
- **Memory**: allocation hot spots, and leaks that grow slowly.

Link it to the other signals: profiles tagged with `service.name`, version and ideally span ids, so you can jump from a slow trace to the code responsible.

It's less useful for small, I/O-bound services that spend their time waiting on databases. Traces already answer their questions.

**What the interviewer is looking for:**
What a profile shows, low-overhead continuous collection, eBPF versus SDKs, concrete uses for cost and latency, and linking to traces.

**Follow-ups:**
- A span shows 400 ms of work with no child spans. How would you investigate?
- How would you prove a profiling-driven optimisation saved money?

**Red flags:**
- Profiling only on laptops with synthetic load.
- Assuming high CPU is always the database's fault.

### Design the telemetry pipeline for 2 TB of telemetry a day from 300 services, with PII redaction and two backends. {#telemetry-pipeline}

**Level:** Architect

**Model answer:**
**Topology: OpenTelemetry Collectors in two tiers.**
- **Agents** on every machine (in Kubernetes, a **DaemonSet**, which runs one copy per node) or as **sidecars** (a helper container beside each service). They receive OTLP from SDKs, **scrape** local metrics (pull them from endpoints), read container logs, and add resource attributes such as Kubernetes metadata (`k8sattributes`). Keep them light: batching, memory limits and forwarding.
- A **gateway tier** behind a load balancer for the heavy processing: redaction, sampling, routing and export. Scale it horizontally on queue size and CPU.
- For tail sampling, the first gateway layer uses the **load-balancing exporter keyed by trace id**, so all spans of a trace reach the same sampling instance.

**Processing in the gateway:**
- **Redaction** with the transform and attributes processors, using **OTTL** (the OpenTelemetry Transformation Language): delete or hash known sensitive attributes (`user.email`, `http.request.header.authorization`), and pattern-match card numbers and tokens in log bodies. It's a safety net. Teams must still avoid logging PII in the first place.
- **Filtering** of health checks and debug logs, plus **tail sampling**: keep errors and slow traces, sample the rest by service.
- **Metric hygiene**: drop or aggregate high-cardinality attributes before export.

**Routing:** use the routing connector to send security-relevant logs to the **SIEM** (security information and event management system, used by the security team), application telemetry to the observability backend, and some data to cheap object storage for long-term retention.

**Reliability:**
- The `memory_limiter` processor first in every pipeline, and **persistent queues** (saved to disk) on exporters, so a backend outage queues data instead of crashing the Collectors or losing it.
- Back-pressure: when the gateway is saturated, the agents' queues absorb bursts. Decide in advance what is dropped first (debug logs before traces before metrics).
- **Monitor the pipeline itself**: accepted, refused and dropped data per signal, queue sizes and export latency, with alerts. Telemetry loss is an incident.

**Governance:** configuration in Git, deployed through the platform pipeline. Semantic conventions are enforced, and costs are shown per service, since 2 TB a day is a significant bill.

**What the interviewer is looking for:**
Agent and gateway tiers, trace-aware load balancing for tail sampling, redaction as a safety net, routing to several backends, persistent queues and pipeline self-monitoring.

**Follow-ups:**
- The SIEM backend is down for two hours. What happens to the data?
- How do you roll out a redaction rule change safely?

**Red flags:**
- Exporting straight from 300 services to a vendor, with no central control.
- Tail sampling without routing by trace id.

### You need to move from one observability vendor to another without losing visibility during the move. How? {#observability-migration}

**Level:** Architect

**Model answer:**
**1. Decouple instrumentation from the vendor first.** If services use a vendor's proprietary agent or SDK, the migration is a rewrite of every service. Move them to **OpenTelemetry SDKs and the Collector** first, still exporting to the current vendor. From then on, the backend is a Collector configuration change.

**2. Dual-ship during the transition.** The Collector exports to both backends at once. Expect to pay for both for a few months, and consider sampling the data sent to the new one at first to control cost.

**3. Rebuild what people actually use, not everything:**
- Inventory **alerts, SLOs, dashboards and saved queries**, ranked by use. Many will be unused, so retire those rather than migrating them.
- Translate the alerts and SLOs first, because they protect production. Run them in both systems and compare: do they fire on the same events?
- Translate queries between languages with care (for example from a vendor's query language to **PromQL** or **LogQL**, the query languages of Prometheus and Loki), and validate the results against the old system.
- Rebuild the key service and journey dashboards from templates.

**4. Move people, not just data:**
- Train on-call engineers before the switch. Incident response with an unfamiliar tool is slow.
- Switch paging to the new system **team by team**, with the old system as a fallback for a few weeks.

**5. Cut over and clean up:**
- Decide about historical data: export what's needed for compliance or long-term trends, and accept starting fresh for the rest.
- Remove the old exporter and agent, and cancel the contract only after a full on-call cycle without problems.

Measure success by the time to detect and resolve incidents during and after the move, not by the number of dashboards migrated.

**What the interviewer is looking for:**
OpenTelemetry as the decoupling step, dual-shipping, migrating alerts first with validation, pruning unused assets, training, and a team-by-team cutover.

**Follow-ups:**
- How would you handle vendor-specific features with no equivalent, such as a particular APM view?
- How do you keep the dual-shipping cost under control?

**Red flags:**
- A big-bang switch on a single date.
- Migrating every dashboard, including the 70% nobody opens.

## Cheat Sheet

- **Observability** — ask new questions of a system using correlated, high-cardinality telemetry.
- **Golden signals** — latency, traffic, errors, saturation.
- **RED** — rate, errors, duration (for services).
- **USE** — utilisation, saturation, errors (for resources).
- **SLI** — ratio of good events to valid events, measured close to the user.
- **SLO** — target for an SLI over a window, e.g. 99.9% / 30 days.
- **Error budget** — 100% − SLO; 99.9% over 30 days ≈ 43.2 minutes.
- **Burn rate** — budget consumption speed; 1 = exactly on budget over the window.
- **Fast-burn page** — 14.4x over 1 h and 5 min = 2% of the monthly budget in an hour.
- **Cardinality** — number of unique label combinations; the main metrics cost driver.
- **Tail sampling** — decide after the trace completes; keeps errors and outliers.
- **OTel Collector** — receives, processes (redact, sample, batch) and exports telemetry vendor-neutrally.
- **Toil** — manual, repetitive, automatable operational work; keep it under ~50%.
- **traceparent** — W3C header `00-<trace id>-<parent span id>-<flags>` that carries trace context between services.
- **Blameless postmortem** — find contributing factors in the system, not a culprit; actions get owners and dates.

### Revisit

- **Burn-rate timing** — time to fire ≈ threshold ÷ burn rate × long window. Each tier fires after a fixed share of the budget (2%, 5%, 10%), so a 2% error rate takes about 43 minutes to page.
- **Short windows** — they don't delay a sustained alert. They let it clear within minutes after the fix.
- **Context through queues** — inject trace context into message headers. Consumers continue the trace, or link to it for batches.
- **Service dashboards** — SLIs and traffic first, then RED and saturation, then dependencies, with deploy markers and links to traces and logs.
- **Async SLIs** — freshness, completion (dead letters count as bad), end-to-end latency from creation time, and correctness via reconciliation.
- **Continuous profiling** — low-overhead, always-on flame graphs for cost, latency and regressions. Link them to traces.
- **Telemetry pipeline** — agent and gateway Collectors, trace-id load balancing for tail sampling, redaction, routing, persistent queues and self-monitoring.

## Further Reading

- [OpenTelemetry documentation](https://opentelemetry.io/docs/) — concepts, SDKs, Collector and semantic conventions.
- [Google SRE book](https://sre.google/sre-book/table-of-contents/) — SLOs, toil, incident management, postmortems.
- [SRE Workbook: Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/) — burn-rate alerting explained step by step.
- [Azure Monitor documentation](https://learn.microsoft.com/en-us/azure/azure-monitor/) — Application Insights, Log Analytics and OpenTelemetry on Azure.
- [Prometheus documentation](https://prometheus.io/docs/introduction/overview/) — metrics model, labels and cardinality.
