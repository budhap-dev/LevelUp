---
id: compliance-governance
title: "Compliance and Governance for Engineers"
group: quality-security
tags: [compliance, soc2, iso27001, pci-dss, hipaa, audit, controls, policy-as-code]
level: Senior
estimatedMinutes: 70
related: [devsecops, data-privacy, release-management, platform-engineering, applied-cryptography, cloud-fundamentals]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Frameworks ask for controls, and auditors ask for evidence.** SOC 2, ISO 27001, PCI DSS and HIPAA mostly ask engineering for the same things: controlled access, reviewed and tested changes, logging and monitoring, encryption, vulnerability management, incident response and backups. Build those once, well, and map them to every framework.
- **Know what each one is.** SOC 2 is an auditor's report on your controls (Type II covers a period, usually 6–12 months). ISO 27001 is a certification of your management system. PCI DSS is a card-industry standard whose scope you can shrink. HIPAA is US law, with no official certification at all.
- **Automate the evidence.** Branch protection, pipeline logs, access reviews and configuration checks can produce evidence continuously. Screenshots collected in a panic before the audit are a sign the control isn't really running.
- **Compliance isn't security.** It's a minimum and a record. A team can pass an audit and still be breached, so use the work to build controls that actually reduce risk.
- **Design for scope.** Decisions such as tokenising card data, isolating regulated workloads and choosing where data lives decide how much of the company the rules touch. They're architecture decisions, made early.

## Core Concepts

### Why this matters

A sales team has a big enterprise deal waiting on one question: "Do you have SOC 2?" Another customer sends a 300-question security questionnaire. An auditor asks for proof that every one of 10,000 production changes last year was reviewed. Compliance shows up in engineering as these requests. Teams that treat it as a yearly scramble burn weeks on screenshots. Teams that build the controls into their platform answer in minutes, and are more secure for it. This topic explains the main frameworks, what they actually ask engineers for, and how to automate it.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Compliance | Meeting the requirements of a law, standard or contract, and being able to prove it. |
| Framework / standard | A published set of requirements, such as SOC 2, ISO 27001 or PCI DSS. |
| Control | A specific practice that ensures something stays true, such as "every production change is reviewed". |
| Control objective | What a control must achieve, such as "only authorised, tested changes reach production". |
| Evidence | Records proving a control actually operated: settings, logs, approvals. |
| Audit / auditor | An independent check of your controls and evidence, done by an **auditor**. |
| Scope | The systems, people and processes a framework applies to. Smaller scope means less to control and audit. |
| Attestation / certification | An auditor's **attestation** report (SOC 2) describes your controls; a **certification** (ISO 27001) says you meet a standard. |
| Policy as code | Rules written as machine-checked policies that block or flag non-compliant changes automatically. |
| PHI / cardholder data | **Protected health information** (US health data) and card numbers: the data HIPAA and PCI DSS protect. |

### The frameworks engineers meet most

| | SOC 2 | ISO/IEC 27001 | PCI DSS | HIPAA |
|---|---|---|---|---|
| What it is | An attestation report by a **CPA firm** (licensed US accountants) against the AICPA's Trust Services Criteria | An international standard for an **information security management system** (ISMS: the policies, risk process and controls an organisation uses to manage security), with certification | A payment-card industry standard set by the PCI Security Standards Council | US federal law on health information (Privacy, Security and Breach Notification Rules) |
| Who asks for it | Customers of B2B and SaaS companies, mostly in North America | Customers worldwide, especially in Europe and the public sector | Card brands and **acquirers** (the banks that process card payments for merchants), for anyone storing, processing or transmitting card data | Required for US covered entities (health plans, providers, clearinghouses) and their business associates |
| What you get | A Type I report (controls designed properly, at one date) or Type II (controls operating effectively over a period) | A certificate valid for 3 years, with yearly **surveillance audits** (smaller check-ups) | A Report on Compliance from a **Qualified Security Assessor** (an accredited PCI auditor), or a self-assessment questionnaire (SAQ) | No certificate. Compliance is your obligation, and enforcement follows complaints or breaches |
| Scope | You choose the system and the criteria: Security is required, Availability, Processing Integrity, Confidentiality and Privacy are optional | You define the ISMS scope. The Statement of Applicability says which Annex A controls apply | The cardholder data environment and everything connected to it | Systems that create, receive, maintain or transmit protected health information (PHI) |
| Engineering heavy points | Change management, access, monitoring, vendor management, incident response | Risk assessment and treatment, the 93 Annex A controls (2022 version) | Network segmentation, encryption, logging (12 months, 3 immediately available), vulnerability scans, script control on payment pages | Access controls, audit logs, encryption, risk analysis, a business associate agreement (BAA) with each vendor |

Others that appear in enterprise and regulated work: **NIST CSF 2.0** (the US Cybersecurity Framework) and **CIS Controls** (security frameworks often used as a baseline set of controls), **SOX** IT general controls (from the Sarbanes-Oxley Act, for public companies' financial systems), the EU's **DORA** (operational resilience for financial firms; unrelated to the DORA engineering metrics) and **NIS2** (EU cybersecurity rules for essential services), and sector rules such as FedRAMP for US government cloud services.

### Controls, control objectives and evidence

- A **control objective** is what must be true: "Only authorised, tested changes reach production."
- A **control** is what you do to make it true: "Every change to `main` needs an approved pull request from someone other than the author, and passing tests, before the pipeline deploys it."
- **Evidence** shows the control operated: branch protection settings, pull request records with approvals, pipeline logs linking each deployment to a commit.
- **Testing** is what the auditor does: picks a **sample** (say 25 deployments from the period) and checks each against the control.

Write controls as **specific, testable statements** of what happens, who does it, and how often. "We follow secure development practices" can't be tested, so it will fail or invite endless questions.

### Common controls and mapping

Most of the requirements overlap. Instead of separate programmes, keep **one set of controls** and map each to every framework it satisfies:

The codes are each framework's own reference for the matching requirement, such as SOC 2's criterion CC8.1:

| Control | SOC 2 | ISO 27001:2022 | PCI DSS v4 |
|---|---|---|---|
| Production changes are peer-reviewed, tested and deployed only through the pipeline | CC8.1 | A.8.32 Change management | 6.5.1 |
| Access is granted by role, approved, and reviewed every quarter | CC6.1–CC6.3 | A.5.15, A.5.18 | 7.2.1, 7.2.4 |
| MFA for all access to production and admin consoles | CC6.1 | A.8.5 Secure authentication | 8.4 |
| Security events are logged centrally and alert on defined conditions | CC7.2 | A.8.15 Logging, A.8.16 Monitoring | 10.2, 10.4 |

Open common control frameworks (such as the Secure Controls Framework or Adobe's open-source Common Controls Framework) provide ready-made mappings.

### Shared responsibility and inherited controls

When you run on a cloud provider or use SaaS vendors, some controls are **theirs** (physical security of data centres, hypervisor patching). You **inherit** them by relying on the vendor's own SOC 2 report or ISO certificate, but you must:

- **Review the vendor's report** each year, including any exceptions it lists.
- Implement the **complementary user entity controls (CUECs)** the report says customers are responsible for, such as "customers configure MFA for their users" or "customers manage their own encryption keys".
- Decide whether vendors appear in your own audit scope. A SOC 2 report uses either the **carve-out** method (the vendor's controls are excluded, and you show you monitor the vendor) or the **inclusive** method (the vendor's controls are tested as part of your audit, which is rare in practice).

### Policy as code and continuous compliance

**Policy as code** writes rules as machine-checked policies: cloud policies (Azure Policy, AWS service control policies and Config rules), checks on infrastructure-as-code files (OPA/Conftest, Checkov) and **admission controllers** in Kubernetes (Gatekeeper, Kyverno), which reject non-compliant deployments. For compliance this does two things: it **prevents** non-compliant changes, and it **produces evidence** that the rule was enforced all period long.

**Continuous compliance** monitors controls all the time instead of once a year: scheduled checks against cloud APIs, identity providers and source control, with alerts when a control fails and an evidence store auditors can sample from.

### Worked example: automated evidence for change management

A 60-engineer SaaS company is starting its first SOC 2 Type II period. Its change-management control: *"Every change deployed to production comes from a pull request merged into `main` with at least one approval from someone other than the author, and passing CI checks."* Last year, before a customer audit, two engineers spent a week taking screenshots. This year the evidence is collected automatically.

**Design:**
1. **Prevent:** branch protection on every production repository requires one approving review, dismisses approvals when new commits are pushed, requires the CI checks, and applies to administrators too.
2. **Record:** the deploy pipeline only deploys commits on `main` and writes a deployment record (commit, time, environment, pipeline run) to the log.
3. **Collect:** a nightly job reads each deployment's commit, finds its pull request, and checks the control. It writes one evidence record per deployment to write-once storage.
4. **Alert:** any failure (a deployment with no approved pull request) opens a ticket for the security team the next morning, not 10 months later.

```ts
type Evidence = {
  control: 'CHG-01'; deploymentId: string; commit: string; pr?: number;
  author?: string; approvers: string[]; checksPassed: boolean; result: 'pass' | 'fail'; collectedAt: string;
};

// gh: a thin client for the source-control API. One call per deployment, run nightly.
export async function checkDeployment(gh: GitHub, repo: string, d: { id: string; commit: string }): Promise<Evidence> {
  const pr = await gh.pullRequestForCommit(repo, d.commit); // the merged PR that produced this commit
  const reviews = pr ? await gh.reviews(repo, pr.number) : [];
  const approvers = [...new Set(reviews.filter((r) => r.state === 'APPROVED' && r.user !== pr!.author).map((r) => r.user))];
  const checksPassed = pr ? await gh.requiredChecksPassed(repo, pr.headSha) : false;
  const ok = !!pr && pr.mergedInto === 'main' && approvers.length >= 1 && checksPassed;
  return {
    control: 'CHG-01', deploymentId: d.id, commit: d.commit, pr: pr?.number, author: pr?.author,
    approvers, checksPassed, result: ok ? 'pass' : 'fail', collectedAt: new Date().toISOString(),
  };
}
```

**What the numbers show:**
- About 40 deployments a day over a 12-month period gives roughly 10,000 deployments. The auditor samples, typically a few dozen. With full evidence for every one, any sample takes minutes to answer, and the company can show the control's **pass rate for the whole population**, not just the sample.
- In the first month, the check found 6 failures: 4 hotfixes pushed by administrators who could bypass branch protection, and 2 from a repository nobody had added to the policy. Fixing the bypass setting and adding a nightly check that **every** production repository has the protection turned the control from "mostly true" into "true".
- The emergency path stayed: a break-glass role can deploy without review, but each use creates an incident ticket that needs a review after the event within 2 working days. That gives auditors a defined, evidenced exception process instead of an unexplained gap.

## How It Works

The sequence shows change-management evidence being produced automatically, from pull request to deployment to the evidence store. The diagram shows how one set of controls serves several frameworks.

### From a merged change to audit evidence

```mermaid
sequenceDiagram
  participant Eng as Engineer
  participant SCM as Source control
  participant CD as Deploy pipeline
  participant Col as Evidence collector
  participant Store as Evidence store
  participant Aud as Auditor
  %% step: An engineer merges a pull request. Branch protection has already enforced an approval from someone else and passing checks, so a non-compliant merge can't happen.
  %% step: The pipeline deploys the merged commit to production and records the deployment: commit, time, environment and run id.
  %% step: Each night the collector reads the day's deployments from the pipeline.
  %% step: For each one, it asks source control for the pull request, its reviews and its check results.
  %% step: It writes one evidence record per deployment, pass or fail, to write-once storage, so records can't be edited after the fact.
  %% step: Any failure raises a ticket for the control owner the next day. Exceptions are fixed or explained while people still remember why they happened.
  %% step: At audit time the auditor picks a sample of deployments from the full population.
  %% step: Each sampled deployment already has its evidence, linked to the pull request and pipeline run. Answering the sample takes minutes.
  Eng->>SCM: Merge approved pull request
  SCM->>CD: Deploy main and log the deployment
  Col->>CD: Read the day's deployments
  Col->>SCM: Fetch PR, reviews and checks
  Col->>Store: Write evidence record
  Col->>Eng: Ticket for any failed check
  Aud->>Store: Select a sample
  Store-->>Aud: Evidence with links
```

### What an audit programme looks like over a year

```mermaid
flowchart LR
  R["Risk assessment"] --> C["Controls designed and mapped to frameworks"]
  C --> I["Controls built into tools and pipelines"]
  I --> E["Evidence collected continuously"]
  E --> M["Monitoring and exceptions fixed"]
  M --> A["Audit: sampling and testing"]
  A --> F["Findings and improvements"]
  F --> R
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| SOC 2 Type I first | You need a report quickly to unblock deals | Customers already insist on Type II | Fast, but it only shows controls are designed, not that they work |
| SOC 2 Type II | Selling to mid-market and enterprise customers, mainly in North America | You haven't run the controls for a few months yet | The report customers expect. Needs a period of evidence |
| ISO 27001 | International or European customers, public sector, a broad management system | You only need a quick customer-facing report | A recognised certificate and a risk-driven system. More documentation and management process |
| Compliance automation platform | A small team starting out, standard cloud and SaaS tooling | Unusual infrastructure the platform can't connect to | Fast evidence collection and templates. Licence cost, and templates can become box-ticking |
| Building your own evidence collection | Large estates, custom platforms, several frameworks | A team without capacity to maintain it | Fits exactly. Needs ongoing engineering |
| Scope reduction (tokenisation, segmentation, separate accounts) | Card data, health data, regulated workloads | The data must be processed widely in clear | Less in scope and fewer audits. More architecture up front |
| Preventive controls (policy as code, branch protection) | Rules that can be checked automatically | Rules needing human judgement | Stops problems and creates evidence. Must have an exception path |
| Detective controls (monitoring, reviews) | Judgement-based rules, or where prevention would block work | High-risk actions that must never happen | Flexible. Problems are found after the fact |

## Common Pitfalls & Anti-patterns

- **Compliance as an annual project** — controls run properly for the month before the audit. Type II tests the whole period, and the gaps show up as exceptions.
- **Policies that describe an ideal, not reality** — a policy saying "access is reviewed monthly" when it happens yearly creates a finding. Write what you actually do and can sustain.
- **Untestable controls** — "we follow best practice" can't be evidenced. Write who does what, how often, and where the record is.
- **Screenshots as evidence** — slow, easy to fake and hard to sample. Prefer system records and API exports with timestamps.
- **Admins exempt from the rules** — branch protection or MFA that administrators can bypass. Auditors look for exactly this.
- **Scope creep** — regulated data copied into logs, analytics or test environments brings them into scope. Find and stop the copies.
- **Ignoring vendors' reports and CUECs** — relying on a cloud provider's SOC 2 without doing the customer-side controls it lists.
- **A change advisory board as the change control** — slow and weak evidence. Reviewed pull requests, automated tests and pipeline records are stronger evidence (the Release Management topic compares change advisory boards with automated change control).
- **Treating a certificate as proof of security** — passing an audit and being secure are different things.
- **Separate programmes per framework** — duplicated controls, evidence and audits. Use common controls mapped to all of them.

## Real-world Scenario

**Context:** a 120-person health-tech SaaS company sold scheduling software to US clinics and UK private hospitals. Enterprise deals stalled on security reviews: US customers wanted SOC 2 Type II and a HIPAA business associate agreement, and UK hospitals wanted ISO 27001. A small security team was answering about 15 security questionnaires a month by hand.

**Constraints:** 3 security people, 45 engineers, AWS, and a board target of closing two stalled enterprise deals within 9 months.

**Decision:**
- **One control set** of about 90 controls, mapped to SOC 2 (Security, Availability and Confidentiality), ISO 27001 Annex A and the HIPAA Security Rule.
- **Scope reduction first:** PHI was found in application logs and in a staging database copy. Log redaction and synthetic staging data removed both, which took the logging and staging platforms out of the most sensitive scope.
- **Automation:** a compliance platform connected to AWS, the identity provider, source control and HR, collecting evidence daily. Custom checks covered the deploy pipeline and the database access tooling.
- **Engineering controls built in:** branch protection everywhere, infrastructure changes only through Terraform with policy checks, single sign-on with phishing-resistant MFA, quarterly access reviews in the identity provider, and break-glass access with automatic tickets.
- **Sequence:** SOC 2 Type I in month 3 to unblock sales conversations, a 6-month Type II period ending in month 9, and ISO 27001 certification in month 12 using the same controls.
- **A public trust centre** with the reports (under NDA), policies, a sub-processor list and pre-answered standard questionnaires.

**Outcome:** both stalled deals closed in month 10. Questionnaire time fell from about 6 hours each to under 1. The Type II report had one exception (a late access review), explained and fixed within the period.

**What they'd do differently:** find and remove regulated data from logs and staging copies before anything else. Every system that touched PHI added controls, evidence and audit time.

## Interview Questions

### What are SOC 2, ISO 27001, PCI DSS and HIPAA, and how do they differ? {#frameworks-compared}

**Level:** Foundation

**Model answer:**
- **SOC 2** is an **attestation report** from an independent CPA firm on a service organisation's controls, against the AICPA's Trust Services Criteria. Security is always in scope. Availability, Processing Integrity, Confidentiality and Privacy are optional. It's what B2B customers, especially in North America, ask SaaS vendors for.
- **ISO/IEC 27001** is an international standard for an **information security management system** (ISMS): a risk-driven way of managing security, with a set of reference controls in Annex A. An accredited body **certifies** you, and the certificate lasts 3 years with yearly surveillance audits.
- **PCI DSS** is the payment-card industry's **standard** for anyone who stores, processes or transmits cardholder data. Depending on volume and setup, you're assessed by a Qualified Security Assessor or complete a self-assessment questionnaire. Scope can be reduced a lot through design.
- **HIPAA** is **US law** protecting health information. It applies to covered entities (healthcare providers, health plans, clearinghouses) and their **business associates**, which must sign a business associate agreement. There's no official HIPAA certification.

**Key differences:** a report versus a certificate versus a contractual standard versus a law. Who requires it: customers, card brands or regulators. How scope is set: chosen by you, defined by where card data or health data flows.

**For engineers they overlap heavily:** access control, change management, logging, encryption, vulnerability management, incident response and vendor management appear in all of them.

**What the interviewer is looking for:**
The nature of each (report, certification, industry standard, law), who requires it, and the large overlap in engineering controls.

**Follow-ups:**
- A European customer asks for SOC 2. Would ISO 27001 do instead?
- Why is "HIPAA certified" a red flag in a vendor's marketing?

**Red flags:**
- "SOC 2 certification."
- Thinking PCI DSS is a law.

### What's the difference between a SOC 2 Type I and Type II report? {#soc2-types}

**Level:** Foundation

**Model answer:**
- **Type I:** the auditor reports on whether controls are **suitably designed and in place at a specific date**. It doesn't test whether they worked over time.
- **Type II:** the auditor tests whether controls **operated effectively over a period**, usually 6 to 12 months (a first report often covers 3–6 months). Testing includes sampling: for example, 25 production changes from the period, each checked for approval and testing.

**Why it matters:**
- Customers usually want Type II, because it shows the controls actually run. Type I is useful as a first step to unblock sales while the Type II period runs.
- Type II reports list **exceptions**: cases where a control didn't operate. A few explained exceptions are normal. Many, or unexplained ones, worry customers.
- Reports cover a past period. Customers often ask for a **bridge letter** covering the gap between the end of the report period and today.

**Engineering consequence:** a Type II period means controls must work **every day of the period**, not just at audit time. That's what pushes teams towards preventive controls and automated evidence.

**What the interviewer is looking for:**
Design at a point in time versus operating effectiveness over a period, sampling and exceptions, and the day-to-day engineering consequence.

**Follow-ups:**
- What happens if your access review was two weeks late one quarter?
- How would you plan a first SOC 2 to close a deal in 4 months?

**Red flags:**
- "Type II is just a longer Type I."
- Planning to "get ready" the month before the period ends.

### What are controls, control objectives and evidence, and what makes a good control? {#controls-and-evidence}

**Level:** Foundation

**Model answer:**
- **Control objective:** the outcome required. "Access to production data is limited to authorised people."
- **Control:** the specific practice that achieves it. "Production database access is granted only through the access tool, requires manager approval, expires after 8 hours, and is reviewed weekly by the data owner."
- **Evidence:** records showing the control operated. Access requests with approvals, expiry logs, the weekly review sign-offs.

**A good control is:**
- **Specific and testable:** who, what, how often, and where the record is.
- **Real:** it describes what the team actually does, sustainably. An ambitious control that's skipped creates findings.
- **Preventive where possible** (the system won't let it go wrong), and **detective** otherwise (you find out quickly when it does).
- **Owned** by a named role.
- **Evidenced by systems**, not by memory or screenshots.

**Example of a weak control turned into a good one:**
- Weak: "Changes are reviewed."
- Good: "Branch protection on all production repositories requires one approval from someone other than the author and passing CI before merge. Only the pipeline can deploy to production. The platform team checks the protection settings nightly."

**What the interviewer is looking for:**
The three terms clearly separated, the qualities of a testable control, and preferring preventive controls with system-generated evidence.

**Follow-ups:**
- What's the difference between a preventive and a detective control? Give an example of each.
- How would you evidence a control that relies on human judgement?

**Red flags:**
- Controls written as aspirations.
- Evidence gathered as screenshots before the audit.

### If you're compliant, are you secure? {#compliance-vs-security}

**Level:** Foundation

**Model answer:**
No. They overlap, but they answer different questions:

- **Compliance** asks: do you meet a defined set of requirements, and can you prove it to an assessor? It's a **minimum**, a snapshot or a sampled period, and it's about evidence.
- **Security** asks: are you actually resistant to the threats you face? It's continuous, specific to your system and attackers, and it's about outcomes.

**How they diverge:**
- A framework can't anticipate your specific threats. A SOC 2 says nothing about a business-logic flaw in your refund API.
- Audits sample. A control that works for 25 sampled changes can fail on the 26th.
- Scope is chosen. A system outside the audit scope can still be breached and hurt the company.
- Teams can game evidence while the real practice is weak.
- Many breached companies held valid certifications at the time.

**How they help each other:** compliance gives security a budget, a baseline, executive attention and discipline (inventories, access reviews, vendor management, incident response plans). Good security work, done properly, produces most of the evidence compliance needs.

**The goal:** build controls that reduce real risk (from threat modelling), and treat the audit as a check that they're operating, not as the goal.

**What the interviewer is looking for:**
A clear distinction, concrete ways they diverge, and how to use compliance to drive real security.

**Follow-ups:**
- What would you prioritise if the audit was fine but your threat model showed a big gap?
- How do you stop compliance work from crowding out security work?

**Red flags:**
- "We're SOC 2 compliant, so we're secure."
- Dismissing compliance as pure paperwork.

### When you run on a cloud provider, which controls are yours, and how do you rely on theirs? {#inherited-controls}

**Level:** Foundation

**Model answer:**
Under the **shared responsibility model** (see Cloud Fundamentals), the provider runs the controls for what it manages: physical data centres, hardware, the hypervisor, and for managed services the underlying platform. You run the controls for what you configure and build: identities and access, network rules, data classification, encryption settings, application security, logging and backups.

**Relying on the provider's controls in an audit:**
- Use the provider's own **SOC 2 report, ISO 27001 certificate or PCI DSS attestation** (available from their compliance portals). Your auditor treats those controls as performed by a **subservice organisation**.
- **Review those reports every year**, including any exceptions and the period they cover, and record that review. It's a control in its own right.
- Implement the **complementary user entity controls (CUECs)** listed in the provider's report: the things the provider assumes customers do, such as enabling MFA, managing keys and reviewing access.
- For PCI DSS, use the provider's **responsibility matrix** to see which requirements are the provider's, yours or shared, for each service.
- For HIPAA, sign the provider's **business associate agreement** and only put PHI in services the provider lists as eligible.

**The same applies to every SaaS vendor:** your identity provider, CI system, logging service and support desk tool all hold data or run controls you rely on.

**What the interviewer is looking for:**
Which side owns what, using providers' reports as subservice organisation evidence, annual review of those reports, CUECs, and the same approach for SaaS vendors.

**Follow-ups:**
- What would you do if a critical vendor's SOC 2 report had a serious exception?
- How do you handle a small vendor with no report at all?

**Red flags:**
- "We're on AWS, so we're compliant."
- Never reading a vendor's report.

### You're a 40-person startup and a big customer needs SOC 2. How do you get there? {#first-soc2}

**Level:** Senior

**Model answer:**
**1. Agree scope and timing with the customer and sales:**
- Which product and systems are in scope (the production SaaS platform, not the whole company's IT).
- Which criteria: **Security** only, plus Availability or Confidentiality if customers care.
- The timeline: a **Type I** in about 2–3 months to unblock the deal, then a **Type II** period of 3–6 months for the first report.

**2. Gap assessment:** compare current practice with the criteria. A compliance automation platform or a readiness assessment from an audit firm speeds this up. Typical gaps for a startup: no written policies, no access reviews, shared admin accounts, no formal vendor list, no incident response plan, no background checks, no security awareness training.

**3. Fix the engineering basics**, which are most of the real work:
- Single sign-on and MFA everywhere, no shared accounts, least-privilege roles for production.
- Branch protection and pipeline-only deployments.
- Infrastructure as code, with logging and alerting turned on.
- Encryption at rest and in transit (mostly defaults on modern cloud).
- Vulnerability scanning and a patching process with time targets.
- Backups with a tested restore.
- Joiner, mover and leaver processes connected to HR.

**4. Write policies that match reality:** about 15–20 short policies (information security, access control, change management, incident response, vendor management, and so on). Templates help, but edit them to describe what you actually do.

**5. Automate evidence collection** from cloud, identity, source control and HR systems.

**6. Choose an audit firm** with SaaS experience, do the Type I, run the Type II period with the controls operating every day, then the Type II audit.

**Budget:** audit fees, a compliance platform, a penetration test, and the time of one person leading it part-time plus engineering work. Costs vary widely with scope and firm.

**What the interviewer is looking for:**
Narrow scope, Type I then Type II, engineering basics as the main work, policies that reflect reality, automation, and realistic timelines.

**Follow-ups:**
- The customer needs the report in 6 weeks. What do you offer instead?
- Which controls would you automate first?

**Red flags:**
- Scoping the whole company on day one.
- Copying policy templates without changing them.

### How do you meet several frameworks without running several compliance programmes? {#common-control-framework}

**Level:** Senior

**Model answer:**
Build **one set of controls** and **map** each control to every framework requirement it satisfies:

1. **Collect the requirements** from each framework in scope (SOC 2 criteria, ISO 27001 Annex A, PCI DSS requirements, HIPAA Security Rule safeguards, customer contract clauses).
2. **Start from a common control framework**, such as the Secure Controls Framework or Adobe's open-source Common Controls Framework, or from NIST CSF or CIS Controls as a baseline. They already map to the major frameworks.
3. **Write your controls once**, specific to your environment, each with an owner, frequency and evidence source.
4. **Map** each control to the requirements it meets. One control (MFA for all production access) often satisfies requirements in four frameworks.
5. **Add framework-specific controls** only where a framework is stricter. PCI DSS, for example, has specific rules for retaining logs, scanning and testing segmentation.
6. **Collect evidence once**, and let each audit use it. Schedule audits so periods line up where possible.

**Benefits:** less duplicated work for engineers, one consistent way of doing things, and a new framework becomes a mapping exercise plus a few extra controls.

**Watch out for:** the strictest requirement wins. If ISO allows yearly access reviews but PCI DSS requires every 6 months for the cardholder environment, the common control should satisfy the stricter rule for that scope.

**What the interviewer is looking for:**
A single control set with mappings, using an existing common control framework, owners and evidence per control, and handling stricter requirements.

**Follow-ups:**
- How would you add HIPAA to an existing SOC 2 and ISO 27001 programme?
- Who should own the control mapping?

**Red flags:**
- A separate team, spreadsheet and evidence set per framework.
- Lowering a control to the weakest framework's requirement.

### How do you automate compliance evidence? {#automated-evidence}

**Level:** Senior

**Model answer:**
**Principle:** evidence should be a **by-product of systems doing their normal work**, collected continuously, not something people create for the audit.

**Sources and examples:**

| Control area | Evidence source |
|---|---|
| Change management | Source control (pull requests, approvals, branch protection settings) and pipeline deployment logs |
| Access | Identity provider (users, groups, MFA status), access-request tool approvals, access review records |
| Joiners and leavers | HR system compared with identity provider and SaaS accounts: was access removed within the agreed time? |
| Configuration | Cloud APIs and policy engines (encryption on, logging on, no public buckets), infrastructure-as-code checks |
| Vulnerability management | Scanner results and ticket timestamps against fix-time targets |
| Backups | Backup job logs and records of restore tests |
| Training and policies | The training platform and policy acceptance records |

**How to build it:**
- Start with a **compliance automation platform** if your stack is standard. It has connectors for the common cloud, identity and source-control systems.
- Add **custom collectors** for what it can't see: internal tools, deploy pipelines, databases.
- Store evidence with timestamps in **write-once storage**, linked to the control it supports.
- **Check the whole population**, not samples: every deployment, every leaver. Auditors sample, but you should know your real pass rate.
- **Alert on failures** to the control owner, so exceptions are fixed within days and explained.

**What the interviewer is looking for:**
Evidence as a by-product of systems, concrete sources per control, whole-population checks, tamper-resistant storage, and alerting on control failures.

**Follow-ups:**
- How would you evidence that leavers lost access within 24 hours?
- What can't be automated, and how do you evidence it?

**Red flags:**
- A shared folder of screenshots.
- Collecting evidence only once a year.

### What do compliance frameworks require from logging and audit trails? {#audit-logging-requirements}

**Level:** Senior

**Model answer:**
**What to log** (common to SOC 2, ISO 27001, PCI DSS and HIPAA):
- Authentication: logins, failures, MFA events, session starts and ends.
- Access to sensitive data, especially by administrators and support staff.
- Administrative and privileged actions: user and role changes, configuration changes, key management.
- Changes to the logging itself: logging turned off, logs deleted.
- Security events from infrastructure: network, cloud control plane (CloudTrail, Azure Activity Log), endpoints.

**What each entry needs:** who (user or service identity), what, when (synchronised time), where (system, source address) and the result.

**Protecting the logs:**
- Send them to a **central store** in a separate account or project that application administrators can't change.
- Make them **tamper-evident or immutable**: write-once storage, integrity checks.
- Restrict and log **access to the logs**.

**Retention:** depends on the framework and contracts. **PCI DSS** requires at least **12 months**, with the **most recent 3 months immediately available** for analysis. Others are less specific, and set retention by your policy and risk assessment. Balance it with privacy: logs often hold personal data, so minimise and mask it (the Data Privacy topic covers keeping personal data out of logs).

**Review:** logs nobody looks at don't satisfy "monitoring". Frameworks expect **automated alerting** on defined events (repeated failed logins, privilege changes, logging disabled) and a record that alerts were triaged.

**What the interviewer is looking for:**
What to log and what each entry needs, protection and immutability, PCI's retention numbers, privacy balance, and monitoring with evidence of response.

**Follow-ups:**
- How would you prove to an auditor that logs weren't altered?
- How do you log support staff access to customer data without logging the data itself?

**Red flags:**
- Logs stored only on the servers that produce them.
- "We log everything" with no alerting or retention policy.

### How do you run access reviews and joiner, mover and leaver processes that pass an audit? {#access-reviews}

**Level:** Senior

**Model answer:**
**Joiners, movers and leavers** are where access goes wrong:
- **Joiners:** access granted by **role**, through groups in the identity provider, approved by the manager. No direct grants on individual systems.
- **Movers:** a role change triggers removal of the old role's access, not just addition of the new one. Without this, long-serving staff collect access.
- **Leavers:** the HR system's termination event disables the identity account automatically, which cuts access to every system behind single sign-on. Systems **outside** SSO (local accounts, API keys, shared secrets) need a checklist and a check. Set a target, such as access removed within 24 hours, and measure it against HR dates.

**Access reviews:**
- **Who reviews:** the **owner of the system or data**, or the manager, not the IT team rubber-stamping everything.
- **How often:** quarterly for production and sensitive systems is common. PCI DSS requires user accounts and privileges to be reviewed at least every 6 months.
- **What they review:** a list generated from the system itself (not a spreadsheet someone edited), showing who has what and when they last used it.
- **Outcome:** each entry is kept or removed, removals are carried out and confirmed, and the review is recorded with date and reviewer.

**Making it real, not ceremonial:** highlight unused access and privileged roles rather than presenting 2,000 rows, revoke unused access automatically after a period, and prefer **just-in-time** access to production, which shrinks what needs reviewing.

**What the interviewer is looking for:**
Role-based access, HR-driven automation for leavers, the mover problem, owners reviewing system-generated lists, recorded outcomes, and JIT access to reduce standing privilege.

**Follow-ups:**
- How do you handle service accounts and API keys in reviews?
- An auditor finds a leaver whose account stayed active for 9 days. What do you do?

**Red flags:**
- Reviews where the reviewer approves everything in one click.
- No process for systems outside single sign-on.

### How do you handle security questionnaires from customers efficiently? {#security-questionnaires}

**Level:** Senior

**Model answer:**
Enterprise customers send security questionnaires during **procurement** (their buying process), often hundreds of questions, in their own format or a standard one (the **SIG**, Standardized Information Gathering questionnaire, from Shared Assessments, or the Cloud Security Alliance's **CAIQ**, Consensus Assessments Initiative Questionnaire). Answering each from scratch doesn't scale.

**Build a reusable system:**
- **An answer library:** approved, current answers to common questions, each with an owner and a review date, plus links to evidence. Many tools can suggest answers from the library automatically.
- **Pre-completed standard questionnaires** (SIG Lite, CAIQ) that you share proactively.
- **A trust centre:** a public page with your certifications and reports (SOC 2 and penetration test summaries behind an NDA click-through), key policies, the sub-processor list, data locations, and security contact details. Many reviews end there.
- **Your reports do the heavy lifting:** a SOC 2 Type II or ISO 27001 certificate answers most control questions. Offer it first and answer only the remaining specifics.

**Answer well:**
- **Accurate over impressive.** Answers become contractual commitments. Saying "yes" to something you don't do creates a liability.
- **Explain, don't just tick:** "Yes, with qualification" plus a short description is better than a bare no when the control is met another way.
- **Route the hard ones** (custom contract terms, unusual requirements) to security and legal together.

**Use them as input:** questions that come up often and that you answer "no" show you which controls customers value, which helps prioritise the security roadmap.

**What the interviewer is looking for:**
An answer library, standard questionnaires, a trust centre, leading with reports, accuracy because answers become commitments, and feeding gaps into the roadmap.

**Follow-ups:**
- A strategic customer insists on a control you don't have. What do you do?
- Who in the company should be allowed to answer questionnaires?

**Red flags:**
- Answering "yes" to everything to close the deal.
- Engineers answering each questionnaire from scratch.

### How do you reduce PCI DSS scope? {#pci-scope}

**Level:** Senior

**Model answer:**
PCI DSS applies to the **cardholder data environment (CDE)**: every system that stores, processes or transmits card data, plus every system **connected to it** or able to affect its security. Shrinking that is the most valuable PCI work, because each system out of scope needs none of the controls or the assessment.

**Techniques, roughly by impact:**
1. **Don't touch card data at all.** Use the payment provider's **hosted payment page or iframe fields**, so card numbers go from the customer's browser straight to the provider. A merchant whose e-commerce payments are fully outsourced this way can often use the shortest self-assessment (SAQ A), although the page that loads the payment form still needs protecting.
2. **Tokenise** (replace card numbers with random tokens; see Applied Cryptography). Systems that only hold provider or vault tokens hold no card data. Recurring billing and refunds use tokens.
3. **Isolate** what must remain: a separate network segment, cloud account or subscription for the CDE, with tightly controlled connections. **Segmentation must be tested** (at least yearly for merchants, more often for service providers) to count.
4. **Keep card data out of everything else:** logs, analytics, support tools, call recordings, email and test data. Discovery scans find stray card numbers.
5. **Use PCI-compliant providers** for the parts you can't avoid, and get their attestation and responsibility matrix.

**Payment pages still matter:** even with an iframe, an attacker who changes your page's scripts can steal card details as they're typed. PCI DSS v4 added requirements to inventory and authorise scripts on payment pages and detect unauthorised changes. Content Security Policy and integrity monitoring help.

**What the interviewer is looking for:**
The definition of the CDE including connected systems, hosted fields and tokenisation as the biggest levers, tested segmentation, discovery of stray data, and awareness of payment-page script risks.

**Follow-ups:**
- Why is a jump box into the CDE itself in scope?
- How would you find card numbers that have leaked into logs?

**Red flags:**
- "We encrypt card data, so we're out of scope."
- Treating the whole production environment as the CDE by default.

### What does it take to build an ISO 27001 information security management system? {#iso27001-isms}

**Level:** Senior

**Model answer:**
ISO 27001 certifies a **management system**, not just a set of controls. The main parts (clauses 4–10 of the 2022 standard):

1. **Context and scope:** what's in the ISMS (products, locations, teams), and the interested parties and their requirements.
2. **Leadership:** an information security policy, roles and responsibilities, and visible management commitment.
3. **Risk assessment and treatment:** a defined method to identify risks to confidentiality, integrity and availability, assess likelihood and impact, and decide treatment: reduce (controls), avoid, transfer or accept. Risk owners formally accept residual risk.
4. **Statement of Applicability (SoA):** for each of the **93 Annex A controls**, whether it applies, why or why not, and whether it's implemented. Auditors read it closely.
5. **Support and operation:** resources, competence and awareness, documented information, and running the risk treatment plan.
6. **Performance evaluation:** metrics, **internal audits** and **management reviews** at planned intervals.
7. **Improvement:** handling nonconformities and corrective actions.

**Certification:** a **stage 1** audit (documentation and readiness) and a **stage 2** audit (whether it operates), then yearly surveillance audits and recertification every 3 years.

**Engineering's part:** most technological controls in Annex A (secure configuration, logging, monitoring, backups, secure development, change management, vulnerability management, cryptography). It's also a source of risks for the risk register, and an owner of many controls.

**Compared with SOC 2:** ISO is risk-driven and about the management system, with a certificate. SOC 2 is control-driven with a detailed report of tests and exceptions. A common control set serves both.

**What the interviewer is looking for:**
The management-system nature of ISO 27001, the risk assessment and SoA at its centre, internal audit and management review, the certification cycle, and engineering's role.

**Follow-ups:**
- How would you justify excluding an Annex A control in the SoA?
- What does an internal audit look like for engineering?

**Red flags:**
- Treating ISO 27001 as "just implement Annex A".
- No risk assessment behind the chosen controls.

### You're adding a feature that handles US patients' health data. What does HIPAA mean for the architecture? {#hipaa-engineering}

**Level:** Architect

**Model answer:**
**First, work out your role.** If your customers are covered entities (clinics, hospitals, health plans) and you handle **protected health information (PHI)** on their behalf, you're a **business associate**. You must sign a **business associate agreement (BAA)** with each customer, and you need BAAs with every vendor that touches PHI for you (your cloud provider, email or SMS provider, support desk, logging service).

**Architecture decisions:**
- **Data flow and minimisation:** map exactly where PHI enters, is stored and leaves. Keep it in a small set of services. Don't send it to analytics, logs, error trackers or LLM providers unless they're covered by a BAA and the use is necessary.
- **Eligible services only:** cloud providers publish lists of **HIPAA-eligible** services covered by their BAA. PHI may only go into those.
- **Isolation:** a separate account or subscription, or at least clear tenancy boundaries, for PHI workloads. It simplifies scope, access control and evidence.
- **Security Rule safeguards** in technical terms:
  - **Access control:** unique user ids, role-based access, emergency access procedures, automatic logoff.
  - **Audit controls:** record who viewed or changed which patient's records.
  - **Integrity:** protect PHI from improper change.
  - **Authentication** of people and systems.
  - **Transmission security:** encryption in transit.
  - **Encryption at rest:** technically "addressable", but in practice expected. Encrypted data that's lost may not count as a reportable breach.
- **Risk analysis:** HIPAA requires a documented risk analysis and risk management. Threat modelling the feature contributes directly.
- **Breach readiness:** the Breach Notification Rule requires notifying affected individuals without unreasonable delay and no later than 60 days after discovery. Business associates must tell the covered entity. Logging and audit trails decide whether you can work out who was affected.
- **Non-production:** no real PHI in test or staging. Use synthetic data.

**What the interviewer is looking for:**
The business associate role and BAAs throughout the vendor chain, data-flow mapping and minimisation, eligible services, isolation, the Security Rule safeguards in engineering terms, and breach readiness.

**Follow-ups:**
- The product team wants to send support transcripts containing PHI to an LLM to summarise them. What do you check?
- How would you design audit logging for "who viewed this patient's record"?

**Red flags:**
- "Our cloud provider is HIPAA compliant, so we are."
- PHI in application logs or a third-party error tracker without a BAA.

### A large EU customer requires that their data never leaves the EU. How do you design for it? {#residency-architecture}

**Level:** Architect

**Model answer:**
**Clarify the requirement first**, because "never leaves the EU" can mean very different things:
- Where **customer content** is stored at rest (databases, files, backups)?
- Where it's **processed** (compute, AI model inference, search indexes)?
- Where **support staff** who can access it are located?
- Whether **metadata, logs and telemetry** count?
- Whether the concern is location, or **legal access** by non-EU authorities (which location alone doesn't fully solve)?

(For the legal basis of international data transfers, see Data Privacy.)

**Architecture options:**
- **Regional deployment (cells or stamps):** a full copy of the stack in an EU region, with the customer's tenant placed there. Data stays in the region by construction. A global layer holds only routing information.
- **Find everything that copies data:** backups and replicas, logs and traces, analytics pipelines, search indexes, caches and CDNs, email and notification providers, error trackers, AI and LLM providers, support tools. Each needs an EU option or must not receive the data.
- **Global services carefully designed:** sign-in, billing and the admin console often run globally. Keep personal data in them to a minimum, or make them regional too.
- **Support access:** restrict access to EU-based staff for these tenants, or use just-in-time access with approval and logging.
- **Keys:** customer-managed keys held in the EU, where the customer wants control over access.

**Making it provable:** a data-flow inventory per region, policy as code that blocks resources outside approved regions for those accounts, sub-processor lists by region, and evidence in the trust centre.

**Trade-offs:** more environments to run and deploy to, cost of duplicated infrastructure, features that are hard to make regional (global search, cross-tenant analytics), and slower feature rollout to the regional cell. Charge for it, or make it the standard architecture if many customers need it.

**What the interviewer is looking for:**
Clarifying what residency means, regional cells, a full inventory of data copies (especially logs, AI and support tools), support access, enforcement and evidence, and honest trade-offs.

**Follow-ups:**
- How do you keep an EU cell on the same release as the rest of the platform?
- What would you tell the customer about access by US authorities?

**Red flags:**
- "We'll deploy the database in Frankfurt" and nothing else.
- Forgetting logs, backups and third-party processors.

### The auditor finds exceptions in your SOC 2 Type II testing. How do you respond? {#audit-exceptions}

**Level:** Architect

**Model answer:**
**Understand each exception precisely:** which control, which samples, what was missing. Common examples: two changes deployed without approval, an access review a month late, a leaver whose account stayed active for 9 days.

**Investigate with evidence:**
- **Root cause:** a bypass (admins exempt from branch protection), a process gap (a system outside single sign-on), or a one-off human slip?
- **Population, not just sample:** if 2 of 25 sampled changes lacked approval, how many of all 10,000 did? Automated evidence answers this in minutes.
- **Impact:** did anything bad happen? For unapproved changes, were they reviewed afterwards, and were they harmless? For the late leaver, was the account used?

**Respond in the report:** management writes a **response** to each exception, which appears in the report customers read. A good response states the facts, the cause, the impact (ideally none found, with evidence) and the fix. A defensive or vague response worries customers more than the exception itself.

**Fix the control, not the instance:**
- Remove the bypass, add the missing system to the leaver automation, automate the review reminder with escalation.
- Add **monitoring**, so the control failing again is caught within a day, not by the next audit.
- Re-test the fixed control and keep evidence that it operated after the fix.

**Talk to customers:** sales and customer success should be ready to explain the exceptions. Customers who read SOC 2 reports expect a few exceptions. Unexplained or repeated ones damage trust.

**What the interviewer is looking for:**
Precise understanding, root cause, population-wide analysis, impact assessment, a clear management response, structural fixes with monitoring, and preparing customer-facing teams.

**Follow-ups:**
- The same exception appeared last year. How does that change your response?
- When would you push back on an auditor's finding?

**Red flags:**
- Arguing with the auditor before understanding the facts.
- Fixing the specific cases without changing the process.

### Design continuous compliance monitoring for 30 engineering teams. {#continuous-compliance}

**Level:** Architect

**Model answer:**
**Goal:** know at any time whether each control is operating, across every team's systems, without teams doing audit work by hand.

**Components:**
- **Control catalogue:** the common control set, each control with an owner, the systems it applies to, the automated check, and the frameworks it maps to.
- **Asset inventory:** every production account, repository, database, cluster and SaaS tool, with its owning team and whether it's in scope. Compliance fails most often on assets nobody knew about. Build it from cloud APIs and the service catalogue, not a spreadsheet.
- **Collectors and checks:** scheduled jobs (or a compliance platform's connectors) that test each control on each in-scope asset: branch protection on, MFA enforced, encryption on, logging to the central store, backups recent, vulnerabilities fixed within targets, leavers removed.
- **Preventive guardrails:** policy as code in the platform (cloud policies, infrastructure-as-code checks, admission control), so most failures can't happen on the paved path (see Platform Engineering).
- **Evidence store:** results with timestamps in write-once storage, linked to controls and assets, ready for auditor sampling.
- **Exceptions workflow:** failures go to the owning team's backlog with a due date based on severity. Approved exceptions have an owner, a reason, compensating controls and an expiry date (the DevSecOps topic covers managing security exceptions).
- **Dashboards:** pass rates per control, per team and per framework, ageing of open failures, and coverage (how many assets are checked).

**Operating model:** a small **GRC** (governance, risk and compliance) engineering team owns the catalogue, checks and tooling. Platform teams own the guardrails. **Product teams own fixing their failures.** Audit readiness becomes a dashboard, not a project.

**Measures of success:** fewer audit exceptions, time to fix control failures, coverage of the asset inventory, and engineering hours spent on audit preparation.

**What the interviewer is looking for:**
A control catalogue linked to an accurate asset inventory, automated checks, preventive guardrails, an evidence store, an exceptions process with expiry, clear ownership, and outcome metrics.

**Follow-ups:**
- How do you get teams to fix failures without it feeling like policing?
- How do you handle a new acquisition's systems?

**Red flags:**
- A central team fixing every team's failures for them.
- Checks that only cover the assets someone remembered to register.

### How do you manage third-party and vendor risk as an engineering organisation? {#third-party-risk}

**Level:** Architect

**Model answer:**
Every SaaS tool, library vendor, API provider and contractor that touches your data or systems extends your attack surface and your compliance scope. Frameworks require you to manage them (SOC 2 vendor management criteria, ISO 27001 supplier relationship controls, PCI DSS requirements on third-party service providers, HIPAA business associate agreements).

**A proportionate process:**
1. **Inventory:** every vendor, what data and access it has, and who owns the relationship. Finance and single sign-on logs find the ones nobody registered.
2. **Tier by risk:** a vendor holding customer data or with production access is high risk. A design tool with no customer data is low.
3. **Due diligence by tier:** for high-risk vendors, review their SOC 2 or ISO 27001 reports, penetration test summaries, data locations, sub-processors and breach history. Use a short questionnaire for medium risk. For low risk, a quick check is enough.
4. **Contract terms:** data processing agreements, BAAs where relevant, breach notification times, the right to audit or receive reports, data return and deletion at exit, sub-processor change notices.
5. **Technical controls on your side:** single sign-on and least-privilege scopes for the vendor's access, separate credentials per vendor, monitoring of their API use, and limits on the data shared.
6. **Ongoing review:** yearly report reviews for high-risk vendors, reassessment when their use changes, and watching for their security incidents.
7. **Exit plans** for critical vendors.

**Engineering's role:** tell security before adopting a tool that will hold company data, design integrations with minimal data and scoped credentials, and support the inventory with SSO and network data.

**Also covers software supply chain:** open-source dependencies and build tools are third parties too (see OWASP & Threat Modelling for supply-chain security).

**What the interviewer is looking for:**
Inventory, risk tiering, proportionate due diligence, contract terms, technical controls on the integration, ongoing review and exit plans.

**Follow-ups:**
- A critical vendor announces a breach. What do you do in the first 24 hours?
- How do you stop teams signing up for SaaS tools with company data without review?

**Red flags:**
- The same 300-question questionnaire for every vendor.
- No inventory of which vendors hold customer data.

### How do you achieve segregation of duties in a team that deploys continuously? {#segregation-of-duties}

**Level:** Architect

**Model answer:**
**What the frameworks want:** no single person can make and release a harmful change (or approve their own access, or move money) without someone else knowing. SOX IT general controls, PCI DSS and SOC 2 all look for this. The traditional answer, separate developers and operators with a change board, conflicts with teams that build and run their own services.

**Modern equivalents that satisfy auditors:**
- **Two-person review in code:** branch protection requires an approval from someone other than the author before merge, and approvals are dismissed when new commits are pushed. This is the "second person".
- **Only the pipeline deploys:** engineers have no standing write access to production. The pipeline's identity deploys only commits from protected branches. Pipeline definitions are themselves protected and reviewed.
- **Automated tests and checks** as part of the approval evidence.
- **Just-in-time production access** with approval and logging for debugging, read-only by default.
- **Separation in the platform:** the people who can change branch protection, pipeline definitions or IAM are a small, audited group, and their changes are reviewed too.
- **Break-glass access** for emergencies, with alerting and a mandatory review afterwards.
- **Detective controls:** a nightly check that every production deployment had an approved pull request, with exceptions investigated.

**Why it's stronger than a change board:** every change is reviewed by someone who understands the code, the evidence is automatic and complete, and changes are small. See `cab-vs-automated-change` in Release Management for the process side.

**Edge cases to design for:** a one-person team or out-of-hours fix (use break-glass plus review afterwards), infrastructure and database changes (same pull request and pipeline rules), and administrators (no bypass, or bypass that's alerted on and reviewed).

**What the interviewer is looking for:**
The intent of segregation of duties, mapping it to pull request approvals, pipeline-only deploys, protected pipeline definitions, JIT and break-glass access, detective checks, and handling edge cases.

**Follow-ups:**
- How would you convince a sceptical SOX auditor that pull request approvals are enough?
- What stops an engineer from approving a friend's harmful change?

**Red flags:**
- Developers with permanent admin access to production.
- Administrators exempt from branch protection, with no monitoring.

### How do you use policy as code to enforce and evidence compliance controls? {#policy-as-code-controls}

**Level:** Architect

**Model answer:**
**Policy as code** expresses rules as machine-checked policies that run automatically. For compliance it gives **prevention** (a non-compliant change can't happen) and **continuous evidence** (the rule was enforced all period).

**Where it runs:**

| Layer | Tool examples | Example rules |
|---|---|---|
| Organisation and cloud | AWS SCPs and Config rules, Azure Policy, Google Cloud organisation policies | Only approved regions, encryption required, no public storage, logging can't be turned off |
| Infrastructure as code (before apply) | OPA/Conftest, Checkov, Sentinel | Databases encrypted and private, required tags (owner, data classification), backups on |
| Kubernetes (admission) | OPA Gatekeeper, Kyverno | No privileged containers, images only from the approved registry, signed images |
| Source control and CI | Branch protection rules, required checks | Approvals required, secret scanning, dependency scanning |

**Designing it well:**
- **Map each policy to a control** in the catalogue, so a policy's results become that control's evidence.
- **Start in audit mode** (report, don't block), fix existing violations, then switch to enforcement. Blocking on day one breaks teams and leads to blanket exemptions.
- **An exception mechanism:** a reviewed, time-limited exemption recorded in code, with an owner and reason, rather than turning the policy off.
- **Test policies like code:** unit tests with compliant and non-compliant examples, versioned and reviewed.
- **Clear failure messages** that tell the engineer what to change, ideally with a link to the paved-path module that's compliant by default.
- **Keep the evidence:** policy evaluation logs and violation history, stored centrally.

**Limits:** policy as code handles configuration and technical rules. Controls that need judgement (risk assessments, vendor reviews, incident post-mortems) still need human processes, evidenced in workflow tools.

**What the interviewer is looking for:**
Prevention plus evidence, layers and tools, mapping policies to controls, audit mode before enforcement, time-limited exceptions, testing policies, and knowing the limits.

**Follow-ups:**
- How would you roll out a "no public buckets" policy across 200 existing accounts?
- How do you stop exceptions becoming permanent?

**Red flags:**
- Turning on hundreds of blocking policies at once.
- Policies that exist but don't map to any control or evidence.

## Cheat Sheet

### Frameworks
- **SOC 2** — CPA firm's attestation on Trust Services Criteria. Security required, four other criteria optional.
- **Type I vs Type II** — designed at a date vs operating effectively over a period (often 6–12 months), with sampling and exceptions.
- **ISO 27001** — certified ISMS: risk assessment, Statement of Applicability over 93 Annex A controls, 3-year cycle with yearly surveillance.
- **PCI DSS** — card data standard. Scope is the CDE plus connected systems. Shrink it with hosted fields, tokenisation and segmentation.
- **HIPAA** — US law for PHI. Covered entities and business associates, BAAs down the vendor chain, no official certification.
- **PCI log retention** — at least 12 months, the last 3 immediately available.

### Engineering practice
- **Good control** — specific, real, owned, preventive where possible, evidenced by systems.
- **Common controls** — one control set mapped to every framework. The strictest requirement wins for its scope.
- **CUECs** — controls a vendor's report says the customer must do. Inheriting vendor controls requires them.
- **Automated evidence** — a by-product of systems: source control, pipelines, identity, cloud APIs, HR. Check the whole population.
- **Segregation of duties in CD** — approval by someone else, pipeline-only deploys, protected pipeline config, JIT and break-glass.
- **Policy as code** — audit mode first, then enforce, with time-limited exceptions and policies mapped to controls.

### Revisit
- **Compliant means secure?** — no: compliance is a sampled minimum against a framework. Security is resistance to your actual threats.
- **SOC 2 "certification"** — doesn't exist: it's an attestation report.
- **Encrypted card data and PCI scope** — still in scope wherever the key can be reached. Tokens without vault access can be out.
- **Residency checklist** — storage, processing, backups, logs, analytics, AI providers, support access, keys.
- **Responding to an exception** — facts, root cause, whole population, impact, fix the control, monitor, clear management response.
- **Leaver control** — HR event disables the identity account, separate checks for systems outside SSO, measured against a target.
- **Bridge letter** — covers the gap between the end of a SOC 2 period and today.

## Further Reading

- [AICPA: SOC 2 overview](https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2) — what a SOC 2 examination covers and the Trust Services Criteria behind it.
- [ISO/IEC 27001:2022](https://www.iso.org/standard/27001) — the official page for the standard, with a summary of its structure.
- [PCI Security Standards Council: document library](https://www.pcisecuritystandards.org/document_library/) — the PCI DSS standard, self-assessment questionnaires and guidance on scoping and segmentation.
- [HHS: Summary of the HIPAA Security Rule](https://www.hhs.gov/hipaa/for-professionals/security/laws-regulations/index.html) — the administrative, physical and technical safeguards, from the US regulator.
- [NIST Cybersecurity Framework 2.0](https://www.nist.gov/cyberframework) — a widely used baseline for organising security controls.
- [Secure Controls Framework](https://securecontrolsframework.com/) — a free common control framework with mappings to SOC 2, ISO 27001, PCI DSS, HIPAA and many more.
- [Cloud Security Alliance: CAIQ](https://cloudsecurityalliance.org/artifacts/star-level-1-security-questionnaire-caiq-v4) — the standard cloud security questionnaire many vendors pre-complete.
- [Open Policy Agent documentation](https://www.openpolicyagent.org/docs/latest/) — the general-purpose policy engine behind Conftest and Gatekeeper.
