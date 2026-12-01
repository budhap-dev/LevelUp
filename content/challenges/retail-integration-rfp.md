---
id: retail-integration-rfp
title: Answer a retail integration tender
summary: Respond to a retailer's tender to integrate a new ERP, an online shop, a third-party warehouse and three SaaS systems, with a price you can stand behind.
area: solution-architecture
level: Staff
timedMinutes: 45
takeHomeHours: 5
relatedTopics: [integration-patterns, enterprise-architecture, business-requirement-gathering, estimation]
relatedQuestions:
  - business-requirement-gathering#rfp-requirements
  - business-requirement-gathering#integration-requirements
  - business-requirement-gathering#ambiguous-requirements
  - integration-patterns#saas-api-integration
  - integration-patterns#integration-reconciliation
  - integration-patterns#ipaas-build-vs-buy
  - integration-patterns#cross-reference-ids
  - integration-patterns#integration-observability
paths: [senior-to-solution-architect]
lastReviewed: 2026-11-30
---

## Scenario

You're the lead solution architect at Northgate Digital, a 400-person systems integrator (a consultancy that builds and connects other vendors' systems for clients). Northgate has been invited to bid for a tender (a formal request for proposals, or RFP, that several suppliers compete for) from **Fernbrook Home**, a UK homeware and furniture retailer with 85 stores and an online shop that brings in 38% of its sales.

Fernbrook is replacing its 20-year-old ERP (enterprise resource planning: the core system for finance, stock and purchasing), which runs on an IBM AS/400, with **Microsoft Dynamics 365 Finance and Supply Chain Management**. A different partner is implementing the ERP, and it goes live on **1 September 2027**. Fernbrook needs a separate integration partner to connect the new ERP to everything else. Today those connections are nightly CSV (comma-separated) files and a fragile custom app, and the website regularly sells products that are out of stock.

The systems to connect:

- **ERP**: Dynamics 365, from 1 September 2027. Until then, the AS/400.
- **Online shop**: Shopify Plus, already live. Payments go through Shopify Payments.
- **Warehouse**: a third-party logistics company (the 3PL) runs the national distribution centre on its own warehouse system. Today it only exchanges fixed-width files by SFTP (secure file transfer). It has said a REST API (a standard web API over HTTP) is "planned for 2027".
- **Product information**: Akeneo PIM (product information management), where the e-commerce team writes product descriptions and images.
- **Customer service**: Salesforce Service Cloud, used by 40 agents.
- **Marketing**: Klaviyo, for email and text messages.

The tender's requirements, as Fernbrook wrote them:

> **R1.** All systems must be integrated in real time.
> **R2.** Stock shown on the website must be accurate.
> **R3.** Web orders must reach the warehouse within 5 minutes.
> **R4.** Product and price changes must appear online within 15 minutes. Promotional prices must start at midnight.
> **R5.** Fernbrook needs a single customer view across the shop, customer service and marketing.
> **R6.** Returns made online or in store must be refunded correctly.
> **R7.** The integration platform must have 99.99% availability.
> **R8.** It must handle Black Friday: 45,000 orders in the day and 4,000 in the peak hour. A normal day is 6,000 orders.
> **R9.** Fernbrook's IT team must be able to support the platform after handover.
> **R10.** Full monitoring and alerting.
> **R11.** PCI DSS and GDPR compliance.

(PCI DSS is the card industry's security standard for anyone handling card data. GDPR is the General Data Protection Regulation, the law on personal data.)

## Requirements

**What the response must contain**

- A solution that covers every requirement, saying how each one will be met, or why it should be restated.
- A delivery approach that fits the ERP go-live and the peak-trading freeze.
- A price, with the assumptions and exclusions it depends on.

**Non-functional (Fernbrook's numbers, plus what the tender pack adds)**

- Volumes: 6,000 orders on a normal day, 45,000 on Black Friday with 4,000 in the peak hour. 22,000 products (SKUs), with up to 3,000 price changes for a big promotion. About 1.2 million customer records.
- Latency: R3 and R4 as written. R1 has no number.
- Availability: R7 as written. Shopify, Salesforce and Klaviyo are SaaS (software-as-a-service) products with their own published service levels. The 3PL's file service has none.
- Indicative budget: up to £750k for implementation and £120k a year to run, including any support service.
- Evaluation weighting: solution 40%, delivery approach 25%, price 25%, team 10%.

## Constraints

- The response is due in 3 weeks and may be at most 25 pages.
- There's one round of clarification questions, which closes at the end of week 1. Answers go to every bidder.
- You can't talk to the ERP partner or the 3PL before the contract is signed.
- The contract would start on 1 February 2027. Fernbrook freezes all changes from 1 November to 5 January for peak trading.
- Fernbrook's IT team is 7 people, including 2 C# (Microsoft's main programming language) developers. Nobody is an integration specialist. Fernbrook already uses Microsoft 365 and Azure.
- Northgate's blended day rate (the average daily price across the roles on the team) is between £800 and £950. It has practices for Azure Integration Services (Microsoft's set of integration services) and for MuleSoft (Salesforce's integration platform).
- Fernbrook prefers a fixed price.

## Deliverables

### 1. Clarification questions

Write the 8–10 questions you'd send in the single clarification round, and say how each answer would change the solution or the price.

### 2. Integration architecture

Choose the platform and integration style for each flow, and show the main patterns you'd use.

### 3. Responses to the non-functional requirements

Say how you meet each non-functional requirement, and which ones you'd restate and why.

### 4. Delivery plan

Plan the phases from contract start to handover around the ERP go-live and the peak freeze.

### 5. Assumptions and exclusions

List what your price assumes and what it excludes.

### 6. Cost ranges

Give implementation and run-cost ranges, show how you built them, and propose a pricing model.

## Rubric

### Requirements and clarification

Does the response find what's ambiguous, missing or risky in the tender?

- **1:** Takes every requirement at face value, including "real time" and 99.99%.
- **2:** Asks general questions ("please share more detail") that won't change the answer.
- **3:** Asks targeted questions about the 3PL's API, the ERP partner's responsibilities, store stock and the "single customer view", and restates R1 as a latency target for each flow.
- **4:** As 3, plus each question says what it changes in the price or design, and the response shows the gaps the tender doesn't mention (store stock for click and collect, the AS/400 transition, payment settlement into the ERP).

### Integration architecture

Is the architecture right for these systems, volumes and this client?

- **1:** One style for everything, or point-to-point code with no platform.
- **2:** A platform is chosen, but flows aren't designed individually.
- **3:** A catalogue of flows, each with the right style (events, APIs, files or batch), queues to decouple systems, idempotency and cross-reference ids.
- **4:** As 3, plus native connectors used where they exist instead of building, a reasoned choice about where available-to-sell stock is calculated, reconciliation for orders and stock, and an anti-corruption layer for the 3PL's files.

### Non-functional requirements and operability

Are the NFR (non-functional requirement) responses honest and can Fernbrook run the result?

- **1:** "We will meet 99.99%" with no reasoning.
- **2:** Repeats the NFRs with "compliant" next to each.
- **3:** Restates availability as measurable outcomes (no lost orders, a percentage within 5 minutes), finds the real peak bottleneck (ERP throttling and the 3PL), and covers security and GDPR.
- **4:** As 3, plus monitoring by business transaction (where is each order now?), replay of failed messages, a load test well above Black Friday, and a handover Fernbrook's 2 developers can realistically take on.

### Trade-offs

Does the response compare real options and choose?

- **1:** No alternatives.
- **2:** Lists platforms without a recommendation.
- **3:** Compares Azure Integration Services, MuleSoft and a lighter iPaaS (integration platform as a service, a hosted tool with ready-made connectors) against this client's skills and budget, and recommends one.
- **4:** As 3, plus says when it would choose differently, and the trade-off of building for the 3PL's files now versus waiting for its API.

### Delivery plan

Does the plan fit the fixed dates and the dependencies on other suppliers?

- **1:** A generic waterfall plan with no dates.
- **2:** Phases with dates, but no link to the ERP partner's plan or the freeze.
- **3:** Phases tied to the ERP go-live and the freeze, with early flows that don't depend on the ERP, and joint testing with the ERP partner.
- **4:** As 3, plus a paid discovery phase, an integration contract with the ERP partner and the 3PL, the switch from AS/400 at go-live (including orders in flight), and peak readiness before November.

### Commercials

Is the price defensible, and does it protect both sides?

- **1:** A single number with no basis.
- **2:** A number with a few generic assumptions.
- **3:** A bottom-up range by flow size and activity, clear assumptions and exclusions, and a run cost, all within the budget.
- **4:** As 3, plus a pricing model that fits the uncertainty (a fixed-price discovery then a fixed price per phase), change control tied to the flow catalogue, and options priced separately so the base bid stays competitive.

## Hints

1. "Real time" and "99.99%" are what clients write when they mean "fast" and "reliable". What measurable targets would you offer instead?
2. List every flow first: what data, from where to where, how often, and how fast. The architecture and the price both come from that list.
3. 4,000 orders an hour is only about one a second. Which systems in the chain will struggle at that rate?
4. Shopify and Klaviyo already integrate natively. What else don't you need to build?
5. The ERP partner and the 3PL control things your plan depends on. What do you put in the price, and what do you put in the assumptions?

## Reference Solution

The response proposes **Azure Integration Services**, an **event-driven, queue-based** design for orders and stock, batch for prices and finance, **native connectors wherever they already exist**, and a **paid discovery phase** that turns the uncertain parts of the tender into a fixed price. It restates "real time" and "99.99%" as targets Fernbrook can measure.

```mermaid
flowchart LR
  shop[Shopify Plus] -- order webhooks --> apim[API Management]
  apim --> sb[[Service Bus<br/>queues and topics]]
  sb --> la[Logic Apps and<br/>Functions]
  la -- data entities --> erp[Dynamics 365<br/>Finance and SCM]
  erp -- business events --> sb
  la -- fixed-width files<br/>every 2 min --> sftp[3PL SFTP]
  sftp -- shipments, stock,<br/>returns receipts --> la
  la -- stock and prices --> shop
  pim[Akeneo PIM] -- product changes --> la
  la -- customers and<br/>order history --> sf[Salesforce<br/>Service Cloud]
  shop -. native app .-> kl[Klaviyo]
  la --> xref[(Cross-reference ids<br/>and message store)]
  la --> mon[Monitor and<br/>order-tracking dashboard]
```

### Clarification questions

| # | Question | Why it matters |
|---|---|---|
| 1 | Will the 3PL's REST API be live, with a test environment, before July 2027? | Decides whether we build for files, the API, or both. Building both adds about £40–60k. |
| 2 | Which integration work does the ERP partner own: custom data entities, business events, the Dynamics side of each flow? | The biggest risk to scope and price. Our price assumes standard entities and events, with the ERP partner building any custom ones. |
| 3 | Is the Dynamics 365 **Inventory Visibility** add-in in the ERP partner's scope? | Decides where available-to-sell stock is calculated: in the ERP (preferred) or in a small service we build (about £35k more). |
| 4 | Do stores sell or reserve stock that the website shows (click and collect, ship from store)? How does store stock reach the ERP? | R2 can't be met without it. Store tills aren't in the tender. |
| 5 | What does "single customer view" mean to you: agents seeing online orders in Salesforce, or one matched customer record across every channel including stores? | The first is a few flows. The second is master data management or a customer data platform, a separate project. |
| 6 | How are store returns of online orders recorded, and who issues the refund? | R6 crosses tills, the ERP and Shopify. It changes the returns flow and its testing. |
| 7 | Which flows must stay running in a peak-hour outage, and what is the business cost of a delayed order versus a lost one? | Lets us replace 99.99% with targets that match the real risk. |
| 8 | How do Shopify payouts and fees reach finance today, and is settlement reconciliation in scope? | A common gap: finance needs it on day one of the new ERP. |
| 9 | Will the AS/400 and Dynamics run in parallel, and do any flows need to switch before 1 September? | Changes the cutover design and whether we build anything for the AS/400. |
| 10 | Who will support the platform after handover, and would you consider a managed service for the first peak? | Changes the handover plan and the run-cost option. |

### Integration architecture

**Platform: Azure Integration Services**: API Management (the gateway in front of the APIs), Service Bus (message queues and topics), Logic Apps Standard (visual workflows with connectors), Azure Functions in C# (small pieces of code run on demand), Key Vault (secrets) and Azure Monitor, deployed with Bicep (Azure's infrastructure-as-code language) from a pipeline.

- It fits Fernbrook: it already uses Azure and Microsoft 365, its 2 developers write C#, and Logic Apps has connectors for Dynamics 365, Salesforce and SFTP.
- It's paid for by use, so the run cost fits £120k a year with room for support. A MuleSoft subscription alone would take a large share of that.
- A lighter iPaaS with ready-made Shopify templates would be quicker for the simple flows, but it's weaker for Dynamics 365 and the 3PL's files, and adds another vendor Fernbrook would have to manage.

**Flow catalogue** (the basis of both design and price):

| # | Flow | Style | Target | Size |
|---|---|---|---|---|
| 1 | New items and core attributes, ERP → PIM | Event | 15 min | M |
| 2 | Product content, PIM → Shopify | Event plus 15-minute delta | 15 min | M |
| 3 | Prices and scheduled promotions, ERP → Shopify | Batch, staged ahead and published at the start time | 15 min, promotions at 00:00 | M |
| 4 | Stock and movements, 3PL → ERP | Files every 2 min | 5 min | L |
| 5 | Available-to-sell, ERP → Shopify | Event on change, plus a full refresh nightly | 2 min | L |
| 6 | Web orders, Shopify → ERP | Webhook to queue | 2 min | L |
| 7 | Fulfilment requests, ERP → 3PL | Files every 2 min | Order at 3PL within 5 min of purchase | L |
| 8 | Shipments and tracking, 3PL → ERP → Shopify | Files, then events | 15 min | M |
| 9 | Returns and refunds, Shopify or Salesforce → ERP → 3PL → Shopify | Events and files | Refund within 1 hour of receipt | L |
| 10 | Customers, Shopify → Salesforce | Event | 15 min | S |
| 11 | Order history and status, ERP → Salesforce | Event | 15 min | M |
| 12 | Marketing data, Shopify → Klaviyo | **Native Shopify app**, configured not built | Minutes | S |
| 13 | Shopify payouts and fees → ERP | Daily batch | Next morning | M |
| 14 | Order and stock reconciliation | Scheduled jobs | Hourly and nightly | M |

**Patterns used throughout**

- **Queues between every system**: a slow or unavailable ERP or 3PL never loses an order. Orders wait in Service Bus and are processed when the system returns.
- **Idempotent consumers**: Shopify's webhooks are delivered at least once and may arrive late or twice. Every consumer checks the Shopify order id (or the message id) before acting.
- **Missed-webhook safety net**: an hourly job asks Shopify's API for orders updated since the last run and adds any the webhooks missed.
- **Cross-reference ids**: one table maps the Shopify order, the Dynamics sales order and the 3PL's reference, which powers tracking and support.
- **Anti-corruption layer for the 3PL**: fixed-width files are translated to and from our own order and stock messages in one place. When the 3PL's API arrives, only that layer changes.
- **A light canonical model** (one shared message format that every system maps to and from) only for Order, Product, Stock and Customer, which have three or more consumers. Everything else is mapped directly.
- **Available-to-sell** is calculated in Dynamics (with Inventory Visibility) as stock on hand minus open orders minus a safety buffer per product. It's pushed to Shopify when it changes, and Shopify's own count is replaced by a full refresh every night. The buffer is what keeps overselling down during a sale.
- **No card data** passes through the integration. Shopify Payments keeps payments out of scope, so the platform stays outside PCI DSS card-data scope.

### Responses to the non-functional requirements

Each answer says "compliant", "compliant with a restatement" or "not in scope", so an evaluator scoring against the tender can see why a restatement is better than a "yes".

| Req | Response |
|---|---|
| **R1** Real time | **Compliant with a restatement.** "Real time" becomes a target per flow (see the catalogue): 2 minutes for orders and stock, 15 minutes for products, prices and customers, next morning for finance. Faster than the business needs costs more and adds nothing. |
| **R2** Accurate stock | **Compliant.** Available-to-sell is calculated in one place, includes a safety buffer per product, reaches Shopify within 2 minutes and is fully refreshed every night. Measured as oversold orders below 0.1% of orders. Store stock depends on clarification 4. |
| **R3** Orders at the warehouse in 5 minutes | **Compliant.** Measured as 99% of orders within 5 minutes during trading hours. Any order not at the 3PL after 15 minutes raises an alert. |
| **R4** Products and prices in 15 minutes | **Compliant.** Promotional prices are loaded into Shopify ahead of time and published at midnight by a scheduled job (or Shopify Plus's own scheduling), using Shopify's bulk operations so 3,000 changes don't hit its API rate limits. |
| **R7** 99.99% | **Compliant with a restatement.** 99.99% is about 4 minutes of downtime a month. No design can promise that end to end when the 3PL's file service has no service level at all. We commit instead to: **no lost orders** (durable queues, dead-letter queues, replay and reconciliation), **99.9% monthly availability** of the integration platform, the R3 target above, and **Shopify keeps taking orders** if the ERP, the 3PL or the platform is down. |
| **R8** Black Friday | **Compliant.** 4,000 orders an hour is about one a second, which is easy for Azure. The real limits are Dynamics 365's API service protection limits, the 3PL's file processing and Shopify's API rate limits for stock updates. Service Bus smooths the bursts, orders go into Dynamics at a controlled rate, and stock changes are merged so each product is updated at most every 30 seconds. We load-test at **12,000 orders an hour**, three times the peak. |
| **R9** Supportable by Fernbrook | **Compliant.** Logic Apps for orchestration, which is visual and easy to follow, and C# Functions for mapping, which matches Fernbrook's skills. A replay tool, runbooks, training and three months of shadowing. A managed service is offered for the first peak. |
| **R10** Monitoring | **Compliant.** An order-tracking dashboard shows where each order is (received, in ERP, at 3PL, shipped) using the cross-reference table. Alerts fire on stuck orders, dead-letter queues (where messages that keep failing are parked for a person to look at), a missing 3PL file after 10 minutes and reconciliation mismatches. Technical telemetry goes to Application Insights, correlated by Shopify order id. |
| **R11** PCI DSS and GDPR | **Compliant.** No card data passes through the platform. Personal data is limited to what each flow needs, masked in logs, and kept in the message store for 30 days. Services use managed identities and Key Vault, and data stays in Azure UK South. |
| **R5, R6** | Functional. Covered by clarifications 5 and 6 and the assumptions below. |

### Delivery plan

| When | Phase | Outcome |
|---|---|---|
| Feb – mid Mar 2027 | **Discovery** (6 weeks, fixed price) | Flow catalogue confirmed. **Integration contracts** with the ERP partner and the 3PL: message specifications, test environments, test data, response times and who builds what. NFR targets agreed. A fixed price for the rest. |
| Mid Mar – Apr | **Foundations and first flows** | Platform, pipelines and monitoring. Flows that don't depend on the ERP go live in April: PIM to Shopify, customers to Salesforce, the native Klaviyo app. This proves the platform in production months before the big date. |
| May – Jul | **Build** | ERP flows built in sprints against the ERP partner's environments. 3PL files tested on the 3PL's test SFTP. |
| Jul – Aug | **Test** | End-to-end testing inside the ERP partner's test cycles. Performance test at 12,000 orders an hour. Two joint cutover rehearsals. |
| 1 Sep 2027 | **Go-live with the ERP** | AS/400 links switched off. During the ERP cutover weekend Shopify keeps trading and orders wait in Service Bus, then flow into Dynamics when it opens. The ERP partner migrates open orders, and we load their cross-reference ids. |
| Sep – Oct | **Hypercare and peak readiness** | A second load test in early October, peak runbooks and the war-room plan, all before the freeze on 1 November. |
| Nov – Dec | **Peak support** | War room for Black Friday week. |
| Jan 2028 | **Handover** | Fernbrook's developers take over, or the managed service continues. |

The biggest dependency is the ERP partner's readiness. The integration contract, agreed in discovery and included in Fernbrook's plan for both suppliers, is how the response controls it.

### Assumptions and exclusions

**Assumptions**

- The ERP partner exposes standard Dynamics 365 data entities and business events, and builds any custom ones, to the agreed specifications and dates.
- The 3PL provides an SFTP test environment, file specifications and a contact by April 2027. The price assumes files. The API is an option.
- Fernbrook provides the Azure subscription and pays the Azure consumption.
- Shopify Plus, Akeneo, Salesforce and Klaviyo stay as they are, and Fernbrook or its agencies configure them.
- The volumes in the tender are correct within 25%.
- Fernbrook runs user acceptance testing with its own staff, in one cycle plus a retest.
- Decisions and sign-offs within 5 working days.

**Exclusions**

- Store tills and store stock integration (priced as an option after clarification 4).
- Master data management or a customer data platform for a single customer view across all channels.
- Data migration into Dynamics 365 and any Dynamics customisation (the ERP partner's scope).
- Changes on the 3PL's side, and building against its API (an option).
- Software licences and Azure consumption.
- Support after January 2028, unless the managed service is taken.

### Cost ranges

**Built bottom up from the flow catalogue**

| Item | Days |
|---|---|
| Flows: 2 small (4–8 days each), 7 medium (10–15), 5 large (20–30) | 180–270 |
| Platform foundations: Bicep, pipelines, security, monitoring, dashboard, replay tool | 40–55 |
| Testing: system, end to end with the ERP partner, performance | 100–140 |
| AS/400 switchover, hypercare and peak support | 50–70 |
| Architecture, business analysis and project management during delivery | 120–160 |
| Handover and training | 15–20 |
| **Delivery total** | **505–715 days** |

At a blended £850 a day, delivery is **£430k–£610k**. Discovery is a fixed **£75k**. **Implementation: £505k–£685k**, with a central estimate around £600k, inside the £750k budget.

**Options, priced separately** so the base bid stays competitive: building for the 3PL's API as well as files (£40–60k), an available-to-sell service if Inventory Visibility isn't in the ERP scope (about £35k), and a discovery for a single customer view (about £20k).

**Run cost**: Azure consumption (API Management, Service Bus, Logic Apps, Functions, Log Analytics) of about £1.5k–£3k a month, so **£18k–£36k a year**. The managed service, with business-hours support plus 24/7 cover from Black Friday to Christmas, costs **£50k–£70k a year**. Total **£70k–£105k**, inside £120k.

**Pricing model**: a fixed price for discovery, then a **fixed price for the build and go-live** once the flow catalogue is agreed, when the range narrows to about ±10%. Fernbrook gets the fixed price it asked for, but not on today's unknowns, which would need a large risk premium. **Change control uses the same rate card**: a new flow, or a flow that changes size, is priced at a published rate per small, medium or large flow.

### Trade-offs taken

- **Azure Integration Services over MuleSoft or a lighter iPaaS**: fits Fernbrook's skills, estate and run budget. MuleSoft would be the choice for an estate of 50 or more systems with a dedicated integration team. A lighter iPaaS would suit a client with no developers and mostly SaaS-to-SaaS flows.
- **Files to the 3PL now, behind an anti-corruption layer**: the API is only "planned", and the go-live date is fixed. The layer keeps the later switch small.
- **Native connectors over custom code** (Klaviyo, and standard Dynamics entities): less to build and support, at the cost of less control over those flows.
- **Restating 99.99% and "real time"**: risks being marked down by a checklist evaluator, so the response marks each one "compliant with a restatement" and explains why the restatement protects Fernbrook.
- **Fixed price after discovery rather than now**: a slightly longer path to a final number, in exchange for a much smaller risk premium and fewer change requests.

## Common Mistakes

- Accepting "real time" and 99.99% at face value, or writing "compliant" next to every requirement.
- No flow catalogue, so the architecture and the price float free of what's actually being built.
- Building a Klaviyo integration that Shopify already provides.
- Missing store stock, returns across channels, payment settlement and the AS/400 switchover, none of which the tender spells out.
- Treating ERP and 3PL readiness as Fernbrook's problem with no integration contract or plan for it.
- Load testing the integration platform but not Dynamics 365's API limits or the 3PL.
- A single fixed price with no assumptions, which either loses the bid or loses money.
- A handover plan that assumes 2 C# developers can run an enterprise integration platform without training or support.
