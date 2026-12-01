# Requirements: Design Challenges and content round 2

This is the working backlog for the next round of LevelUp Engineer. It covers a new feature (Design Challenges), 9 new topics and 13 challenges, delivered over 8 PRs. Tick items off here as they merge.

- **Agreed:** 2026-11-28
- **Status:** complete (PRs 0–7 merged, 2026-11-30)

## Contents

1. [Delivery plan](#1-delivery-plan)
2. [Feature: Design Challenges](#2-feature-design-challenges)
3. [New topics](#3-new-topics)
4. [Challenge catalogue](#4-challenge-catalogue)
5. [Standards and definition of done](#5-standards-and-definition-of-done)
6. [Decisions and open questions](#6-decisions-and-open-questions)

---

## 1. Delivery plan

We ship one PR at a time, squash-merged to `main`. Every merge to `main` deploys to production automatically through the Vercel Git integration. Topics come before the challenges that depend on them, so every challenge can link to its theory.

| PR | Scope | Contents | Status |
|---|---|---|---|
| 0 | Chore | Remove the never-run Azure Static Web Apps step from `.github/workflows/ci-deploy.yml`. This also confirms Git auto-deploy works on a trivial change. | ✅ |
| 1 | Feature | Design Challenges (section 2) plus challenges C1–C4 | ✅ |
| 2 | Topics | T1 enterprise-architecture, T2 integration-patterns, T3 applied-cryptography | ✅ |
| 3 | Challenges | C5 monolith-to-cloud migration, C6 retail integration tender, C7 fintech mobile threat model | ✅ |
| 4 | Topics | T4 transactions-concurrency-control, T5 ai-evaluation-engineering, T6 compliance-governance | ✅ |
| 5 | Challenges | C8 news feed, C9 public API platform, C10 AI support assistant | ✅ |
| 6 | Topics | T7 engineering-planning, T8 design-systems-frontend-architecture, T9 gcp | ✅ |
| 7 | Challenges | C11 org design 20→80, C12 GCP analytics platform, C13 design-system rollout | ✅ |

When this round is done there will be 78 topics (9 × 20 = 180 more questions, 1,560 in total) and 13 challenges.

---

## 2. Feature: Design Challenges

### 2.1 Goal

Today the app teaches and tests recall. Challenges add practice: you take a realistic brief, produce a design and submit it. You then get feedback against a published rubric, by reviewing it yourself and by asking Claude for a review.

### 2.2 User stories

- **US1:** As a learner, I can browse challenges by area, level and estimated time, and see which ones I've attempted.
- **US2:** As a learner, I can open a challenge and read the brief, requirements, constraints, deliverables and rubric before I start.
- **US3:** As a learner, I can start an attempt in **timed** mode (a countdown, 45 minutes by default) or **take-home** mode (no timer).
- **US4:** As a learner, I can write my answer in a section per deliverable, including diagrams, and it saves automatically as I go.
- **US5:** As a learner, I can reveal hints one at a time, and each hint I reveal is recorded on the attempt.
- **US6:** As a learner, I can submit an attempt. Submitting locks the attempt and reveals the reference solution and the rubric guidance.
- **US7:** As a learner, I can score myself 1–4 on each rubric dimension and add a reflection.
- **US8:** As a learner, I can ask Claude (in Claude Code) to review a submitted attempt, and see the review in the app: a score per dimension, strengths, gaps and suggested next topics.
- **US9:** As a learner, I can keep several attempts at the same challenge and compare my scores over time.
- **US10:** As a learner, I can follow links from a challenge to its related topics and interview questions.

### 2.3 Challenge content format

Challenges are authored as Markdown files in `content/challenges/<id>.md`. The content pipeline validates them the same way it validates topics.

Frontmatter fields:

| Field | Type | Notes |
|---|---|---|
| `id` | string | kebab-case and unique |
| `title` | string | |
| `area` | enum | `cloud-platform`, `system-design`, `migration`, `solution-architecture`, `security`, `ai`, `leadership`, `data`, `frontend` |
| `level` | enum | `senior`, `staff`, `principal` |
| `timedMinutes` | number | The timed-mode default, usually 45 |
| `takeHomeHours` | number | The suggested take-home effort |
| `relatedTopics` | string[] | Topic ids that the pipeline validates |
| `relatedQuestions` | string[] | Optional question ids in the form `topic#question-id`, validated |
| `paths` | string[] | The learning paths it fits |

Body sections, in this order. The pipeline enforces their presence.

1. `## Scenario`: the business context, written as a client or employer would brief you.
2. `## Requirements`: functional requirements, then non-functional ones with numbers (scale, latency, availability, recovery-time and data-loss targets, cost).
3. `## Constraints`: budget, team, compliance, existing systems and deadlines.
4. `## Deliverables`: a numbered `### ` heading per deliverable, each with a one-line prompt. Each heading becomes an editor section.
5. `## Rubric`: 5–6 dimensions. Each has a short description and the anchors for scores 1 (weak) and 4 (strong).
6. `## Hints`: 3–5 hints, from a gentle nudge to a strong one.
7. `## Reference Solution`: a full worked answer per deliverable, with at least one Mermaid diagram. It is hidden until the attempt is submitted.
8. `## Common Mistakes`: what weak answers usually miss.

### 2.4 Attempt storage

Attempts live in the existing Neon Postgres database, behind the existing passphrase gate. They follow the pattern the notes section uses (`api/_lib/repo.ts`, `api/router.ts`).

`challenge_attempts`: `id`, `challenge_id`, `mode` (`timed` | `take-home`), `status` (`draft` | `submitted` | `reviewed`), `started_at`, `submitted_at`, `time_limit_min` (null for take-home), `elapsed_sec`, `hints_revealed` (int[]), `sections` (jsonb: deliverable key → HTML/Markdown, diagrams inline as in notes), `self_scores` (jsonb: dimension → 1–4), `reflection` (text), `created_at`, `updated_at`.

`challenge_reviews`: `id`, `attempt_id`, `reviewer` (`claude`), `scores` (jsonb: dimension → 1–4 plus a comment), `summary`, `strengths` (text[]), `gaps` (text[]), `next_topics` (string[]), `created_at`.

Rules:

- A submitted attempt is read-only. Only its self-score and reflection can still be edited.
- In timed mode, time runs out by auto-submitting the current draft. The UI warns at 10 minutes and at 2 minutes left.
- Deleting an attempt uses `useConfirm()` and cascades to its reviews.
- A schema change means running `npm run notes -- migrate`, or a matching `challenges migrate`.

### 2.5 Claude review workflow (US8)

There's a CLI in the style of `npm run notes`: `npm run challenges -- <command>`.

| Command | Does |
|---|---|
| `list [--status submitted]` | List attempts with challenge, mode, date and status |
| `show <attemptId>` | Print the brief, rubric, reference solution and the submitted answer as Markdown, ready to review |
| `review <attemptId> --file review.json` | Validate the review against the challenge's rubric dimensions, store it and set status to `reviewed` |
| `delete-review <reviewId>` | Remove a review |

Review procedure (for Claude):

1. Run `show` on the attempt.
2. Score each rubric dimension 1–4 against its anchors and cite the submission.
3. List 3–5 strengths and 3–5 gaps, and recommend related topic ids to revisit.
4. Store the review with `review`.
5. Don't penalise the user for not matching the reference solution. Score against the rubric.

In-app review through the Claude API is **out of scope** for now (see 6.2).

### 2.6 Screens

- **`/challenges` catalogue:** cards with area icon/colour (from `ui/hues.ts`), level, time, and a tick for completed or a best score. Filters for area, level and status. Empty state for first use.
- **`/challenges/:id` brief:** scenario, requirements, constraints, deliverables and rubric (dimension names only before submission). Shows past attempts and has a "Start" button with a mode picker.
- **`/challenges/:id/attempts/:attemptId` workspace:** a sticky brief summary, the timer (timed mode), a deliverable section list with completion ticks, the editor (reusing the notes editor, with draw.io and Mermaid support), a hints drawer, and save status. Submitting asks for confirmation.
- **Results view (same route, submitted):** the answer side by side with the reference solution per deliverable (stacked on mobile), the self-score form, and the Claude review panel. The panel shows "not reviewed yet" with the exact phrase to ask Claude.
- **Navigation:** a "Challenges" item in the sidebar, top nav and the mobile "More" drawer. Dashboard card: "Continue challenge" for a draft, plus the latest review.

### 2.7 Non-functional requirements

- Follows the design system (`docs/prompts/redesign-ui.md`, `src/components/ui/`) and all 7 themes. AA contrast, keyboard operable, reduced-motion respected.
- Works at phone width. The workspace is usable on mobile, though desktop is the main target.
- Autosave is debounced (about 1.5 s) and survives a reload. If saving fails, a toast says so and the draft is kept in memory until a retry succeeds.
- Challenge routes are lazy-loaded, so the main bundle doesn't grow noticeably.
- The service worker doesn't cache the attempts API (it's behind the gate and only works online). The workspace shows an offline banner when the network drops.
- Search (Ctrl/Cmd+K) indexes challenge titles and scenarios. Reference solutions are excluded from search before submission.

### 2.8 Acceptance criteria (PR 1)

- [x] The pipeline validates challenge files: frontmatter, required sections, deliverables ≥ 3, rubric 5–6 dimensions with 1 and 4 anchors, hints 3–5, and that related topic and question ids exist. A broken file fails the build.
- [x] Catalogue, brief, workspace and results screens work in all 7 themes, on mobile and desktop.
- [x] Timed and take-home attempts can be started, autosaved, reloaded and submitted. The timer auto-submits on expiry.
- [x] Before submission, the reference solution is not in the page, the network responses or the search index.
- [x] Self-scores and the reflection save after submission.
- [x] The CLI `list`, `show`, `review` and `delete-review` work against the database. `review` rejects unknown dimensions or out-of-range scores.
- [x] A Claude review appears in the results view.
- [x] Unit tests cover the parser and validation, attempt state rules and the CLI review validation. A component test covers the workspace flow.
- [x] Mermaid diagrams in reference solutions render (`data-state=rendered`).
- [x] C1–C4 are written to the standard in section 5.2.

---

## 3. New topics

Every topic meets the enriched standard (section 5.1). The overlap notes list the existing question ids each topic must **not** repeat. It should link to them or build on them instead.

### T1 `enterprise-architecture` (architecture-design)

- **Scope:** what enterprise architecture is (and isn't) next to solution and technical architecture. TOGAF ADM in practice, without the dogma. Business capability maps and heat maps. Current, target and transition architectures. Application portfolio rationalisation (TIME: tolerate/invest/migrate/eliminate). Architecture principles. Architecture review boards that don't become bottlenecks. Reference architectures. Technology radars.
- **Paths:** Solution Architect (core), Staff (optional).
- **Overlap to avoid:** `capability-roadmap` (dora-metrics), `standards-at-scale`, `build-vs-buy` (technical-strategy), `strangler-migration` (architecture-patterns).

### T2 `integration-patterns` (backend-apis)

- **Scope:** integration styles (file transfer, shared database, RPC, messaging) and why the choice matters. Point-to-point vs hub/ESB vs iPaaS. API-led connectivity (system, process and experience APIs). Canonical data models and their trap. ETL vs ELT vs CDC vs streaming. Integrating SaaS (rate limits, webhooks, polling, bulk APIs). Legacy and mainframe integration (anti-corruption layers, adapters). Error handling and reconciliation. Integration testing with contracts.
- **Paths:** Solution Architect (core).
- **Overlap to avoid:** `webhook-design` (api-styles), `outbox-pattern` (messaging, architecture-patterns), `domain-vs-integration-events`, `integration-requirements` and `legacy-system-requirements` (business-requirement-gathering).

### T3 `applied-cryptography` (quality-security)

- **Scope:** primitives (symmetric/asymmetric encryption, hashes, MACs, signatures, KDFs) and which one solves which problem. Authenticated encryption (AES-GCM, ChaCha20-Poly1305) and nonce misuse. Envelope encryption and key hierarchies. KMS vs HSM. Key rotation and re-encryption. Tokenisation vs encryption (PCI scope). Encryption in use, at rest and in transit. Crypto agility and post-quantum migration. Common mistakes (rolling your own crypto, ECB, static IVs, comparisons that leak timing).
- **Paths:** Solution Architect, Staff (optional).
- **Overlap to avoid:** `secrets-management` (owasp-threat-modelling), `key-vault-design` (azure), `cloud-encryption` (cloud-fundamentals), `certificate-lifecycle` and `tls13-handshake` (networking-fundamentals), `passwords-mfa-passkeys` (authentication-authorisation), `config-and-secrets` (nodejs).

### T4 `transactions-concurrency-control` (data)

- **Scope:** ACID honestly explained. Anomalies: lost update, dirty/non-repeatable reads, phantoms, write skew. MVCC and how Postgres implements it. Optimistic (version columns, ETags) vs pessimistic locking (`SELECT … FOR UPDATE`, `SKIP LOCKED` queues). Deadlocks and lock ordering. Advisory locks. Distributed transactions: 2PC and why it's avoided, compared with sagas. Idempotent writes and unique constraints as concurrency control. Testing for races.
- **Paths:** Staff (core), Solution Architect.
- **Overlap to avoid:** `isolation-levels` (databases-sql-nosql), `outbox-pattern`, sagas in architecture-patterns, `fencing-tokens` (distributed-systems-fundamentals), `lock-queue` (zero-downtime-migrations), `idempotency-keys`/`http-idempotency`.

### T5 `ai-evaluation-engineering` (ai)

- **Scope:** the narrower discipline of evaluating and shipping LLM features. Building golden datasets. Offline vs online evaluation. LLM-as-judge (calibration, bias, agreement with humans). Regression gates in CI. Prompt and model versioning. Model migration playbooks. Latency/cost/quality trade-off curves. Monitoring production quality drift. Human feedback loops.
- **Paths:** Staff (optional), Solution Architect (optional).
- **Overlap to avoid (substantial: keep the scope tight):** `rag-evaluation`, `agent-evaluation`, `llmops`, `hallucinations`, `support-agent-design` (llms-rag-agents), `guardrail-architecture` (responsible-ai), `ai-costs` (finops).
- **Check before writing:** if the non-overlapping material is too thin for 20 good questions, swap in a different topic (see 6.3).

### T6 `compliance-governance` (quality-security)

- **Scope:** what SOC 2 (Type I vs II), ISO 27001, PCI DSS and HIPAA actually require from engineering. Controls and control mapping. Collecting audit evidence automatically (compliance as code). Policy-as-code. Security questionnaires and trust centres. Data residency. Shared responsibility. Building compliance into delivery without a change board.
- **Paths:** Solution Architect (core), Engineering Manager.
- **Overlap to avoid:** `gdpr-principles` and data-privacy topic, `regulators-auditors` (stakeholder-management), `review-compliance` (code-review), CAB questions in release-management, `guardrails-vs-gates` and `platform-guardrails`.

### T7 `engineering-planning` (leadership-people)

- **Scope:** annual and quarterly planning cycles. OKRs done well (and badly). Capacity models (keeping the lights on, roadmap work, tech debt, interrupts). Headcount planning and business cases for hiring. Engineering budgets (opex/capex, cloud and tooling lines). Managing cross-team dependencies in planning. Re-planning mid-quarter. Communicating plans upward.
- **Paths:** Engineering Manager (core), Staff (optional).
- **Overlap to avoid:** `outcome-roadmaps` (prioritisation), `tech-product-roadmap` (product-management), `strategy-vs-roadmap` (technical-strategy), `cross-team-dependencies`, estimation topic questions, `scaling-hiring`.

### T8 `design-systems-frontend-architecture` (languages-frontend)

- **Scope:** design tokens and theming. Component library API design. Versioning and distribution (monorepo packages, semver, codemods). Adoption and governance (contribution models). Visual regression testing. Documentation (Storybook). Frontend architecture at scale: module boundaries, shared kernel and dependency rules. Measuring design-system adoption.
- **Paths:** Staff (optional).
- **Overlap to avoid:** `design-system-accessibility` (accessibility), `rendering-strategies`/`server-components` (reactjs), micro-frontends topic, `css-isolation`, `react-performance-at-scale`.

### T9 `gcp` (cloud-devops)

- **Scope:** the GCP resource hierarchy (org, folders, projects) and IAM. VPC (global VPC, Shared VPC). GKE vs Cloud Run vs App Engine. Cloud SQL, Spanner, Firestore and Bigtable. BigQuery as a platform. Pub/Sub and Dataflow. Landing zones / Cloud Foundation Toolkit. Cost model (sustained and committed use discounts). Mapping AWS and Azure services to GCP equivalents.
- **Paths:** Solution Architect.
- **Overlap to avoid:** `aws-landing-zone`, `azure-landing-zone`, `landing-zone` and `multi-region` (cloud-fundamentals). Mirror the shape of the aws/azure topics without repeating their generic questions.

---

## 4. Challenge catalogue

Every challenge follows section 2.3 and the standard in 5.2. Several briefs have a matching interview question already. The challenge is the hands-on, deeper version: it must link to that question via `relatedQuestions` and go well beyond its model answer.

| # | id | Area | Level | Brief (one line) | Key deliverables | Related |
|---|---|---|---|---|---|---|
| C1 | `azure-landing-zone-40-teams` | cloud-platform | staff | Design an Azure landing zone for a company moving 40 product teams to Azure over a year. | Management-group/subscription hierarchy, hub-spoke networking, identity and PIM, policy guardrails, cost management, team onboarding flow | azure, cloud-fundamentals, finops, platform-engineering · `azure-landing-zone` |
| C2 | `payments-multi-region-dr` | cloud-platform | principal | Multi-region DR for a payments API on AWS: recovery time 15 min, data-loss window 1 min, 2k TPS. | DR strategy choice, data replication design, failover/failback runbook, DNS/traffic design, test plan, cost | aws, resilience-patterns, adrs-nfrs · `aws-multi-region-dr`, `rto-rpo-design` |
| C3 | `internal-developer-platform` | cloud-platform | staff | Design an IDP for 300 engineers with slow, inconsistent delivery. | Golden paths, portal and service catalogue, platform team shape, adoption plan, success metrics | platform-engineering, dora-metrics, org-design-team-topologies · `design-idp` |
| C4 | `payments-ledger` | system-design | staff | Double-entry ledger for a wallet product: 50M accounts, exact balances, audit. | Data model, write path and concurrency, idempotency, reconciliation, reporting, scaling | data-modelling, databases-sql-nosql, transactions (T4 later) · `ledger-model` |
| C5 | `monolith-oracle-to-cloud` | migration | principal | Move a 15-year-old Java monolith on Oracle to the cloud with no more than a 2-hour outage. | Target architecture, migration strategy (6Rs per component), data migration, cutover plan, rollback, risk register | zero-downtime-migrations, cutover-go-live-planning, architecture-patterns, cloud-fundamentals · `strangler-migration`, `large-scale-migrations` |
| C6 | `retail-integration-rfp` | solution-architecture | staff | Answer a tender for a retailer integrating ERP, online shop, warehouse and 3 SaaS systems. | Requirement clarifications, integration architecture, NFR responses, delivery plan, assumptions and exclusions, cost ranges | integration-patterns (T2), enterprise-architecture (T1), business-requirement-gathering · `rfp-requirements` |
| C7 | `fintech-mobile-threat-model` | security | staff | Threat-model a mobile banking app with P2P payments and open-banking links. | Data-flow diagram, STRIDE threats, prioritised mitigations, crypto/key design, residual risk statement | owasp-threat-modelling, applied-cryptography (T3), authentication-authorisation · `threat-model-payments` |
| C8 | `news-feed-50m` | system-design | staff | A news feed for 50M daily users with ranking and real-time updates. | Capacity estimates, fan-out strategy, storage, ranking pipeline, caching, failure modes | system-design, caching, messaging-event-streaming · `design-news-feed` |
| C9 | `public-api-platform` | system-design | staff | A public developer API: keys, quotas, rate limits, versioning, webhooks and a developer portal. | API gateway design, rate limiting and quotas, versioning policy, webhook delivery, developer experience, abuse handling | api-styles, resilience-patterns · `design-rate-limiter`, `api-key-design`, `webhook-design` |
| C10 | `ai-support-assistant` | ai | staff | An LLM support assistant over 20k help articles and order data, with measurable quality. | RAG/agent architecture, evaluation suite and gates, guardrails, cost/latency budget, rollout and monitoring | llms-rag-agents, ai-evaluation-engineering (T5), responsible-ai · `support-agent-design` |
| C11 | `org-design-20-to-80` | leadership | principal | You're Head of Engineering. Grow from 20 to 80 engineers in 18 months without delivery collapsing. | Team topology over time, hiring plan, leadership layer, planning cadence, risks, metrics | org-design-team-topologies, engineering-planning (T7), hiring-interviewing · `scaling-organisation`, `team-size` |
| C12 | `gcp-analytics-platform` | data | staff | An analytics platform on GCP for clickstream and orders, self-serve for 15 analysts. | Ingestion, BigQuery modelling, governance and access, cost controls, data quality | gcp (T9), data-engineering-basics, data-modelling |
| C13 | `design-system-rollout` | frontend | staff | Create and roll out a design system across 6 product teams with 3 front-end stacks. | Token and component architecture, distribution and versioning, governance, migration plan, adoption metrics | design-systems-frontend-architecture (T8), accessibility, micro-frontends |

---

## 5. Standards and definition of done

### 5.1 Topics (as for the 2026-11 enrichment pass)

- [ ] All 9 sections, written from the template (`content/_template.md`).
- [ ] 20 questions: 5 fundamentals / 8 senior / 7 advanced (`TARGET_QUESTION_MIX`), with unique `{#ids}` and no overlap with the ids listed in section 3.
- [ ] A worked example, plus a step-through sequence diagram whose `%% step:` lines match the player's step count.
- [ ] A cheat sheet of 10–15 bullets plus a `### Revisit` group of 7 flashcards formatted `- **Front** — back`.
- [ ] Glossary terms added to `content/glossary.json`, and the topic placed on the right learning path in `content/paths.json`.
- [ ] Further Reading links checked with curl.
- [ ] Every `.mermaid-diagram` reaches `data-state=rendered` against the dev server.
- [ ] `npm test` and the build pass in CI.

### 5.2 Challenges

- [ ] All sections from 2.3. Numbers in the requirements are realistic and consistent.
- [ ] 3–7 deliverables, each answerable in timed mode at a sketch level.
- [ ] Rubric of 5–6 dimensions with concrete 1 and 4 anchors, covering at least: requirements and assumptions, core design, trade-offs, operability/failure modes, and cost or delivery.
- [ ] The reference solution covers every deliverable, has at least one diagram, and names the trade-offs it took.
- [ ] `relatedTopics` and `relatedQuestions` are valid, and the challenge goes beyond any related model answer.

---

## 6. Decisions and open questions

### 6.1 Decided

- Feedback is self-review plus review by Claude through the CLI (2.5).
- Challenges are Markdown in `content/challenges/`, validated by the pipeline. Attempts live in Neon behind the passphrase gate.
- Topics ship 3 per PR, and challenges ship 3 per PR after the first feature PR.
- A backend language track (Python, Java or Go) is out of scope unless requested.
- **T5 keeps its scope (2026-11-30).** The overlapping questions (`rag-evaluation`, `llmops`, `agent-evaluation`) each give golden sets, judge calibration, CI gates and versioning one bullet. T5 makes each a full question (judge design and validation, eval statistics, regression gates, model migration, drift, A/B tests, labelling programmes) and links back to them, so `serverless-event-driven-compute` isn't needed.

### 6.2 Later, if wanted

- In-app "Get feedback" button calling the Claude API. It needs an Anthropic API key and is billed per review.
- ~~Challenge-level learning-path steps (a challenge as a capstone at the end of a path).~~ Done in #115: each path lists `capstones` in `content/paths.json`, shown after the steps on the path page and as a "Learning paths" card on the brief. The pipeline checks each capstone exists and lists the path in its `paths` frontmatter.
- Exporting an attempt as Markdown or PDF to share with a mentor.

### 6.3 Open

- **Preview deployments share the production Neon database.** Test attempts created on a PR preview will appear in production. Use a Neon branch for Preview if this becomes a problem.
