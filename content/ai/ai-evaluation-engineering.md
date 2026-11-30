---
id: ai-evaluation-engineering
title: "AI Evaluation Engineering"
group: ai
tags: [llm, evaluation, evals, llm-as-judge, regression-testing, model-migration, ai-quality]
level: Senior
estimatedMinutes: 75
related: [llms-rag-agents, responsible-ai, ai-ml-fundamentals, testing-strategy, observability-sre, finops]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Evals** (evaluations) **are the test suite for behaviour you can't check with an exact assertion.** A feature built on an **LLM** (large language model) changes whenever its prompt, model, retrieval or data changes. Without evals, every one of those changes ships on gut feel.
- **Start from real failures, not a menu of metrics.** Read a few hundred **production traces** (records of real requests and the model's responses), write down what goes wrong, and turn each kind of failure into a check. Generic scores ("helpfulness 4.2") rarely find the bugs that matter.
- **Use the cheapest grader that's reliable.** A **grader** is whatever scores an output. Use code checks first (format, citations, forbidden content), **LLM judges** (a model scoring outputs against a rubric) for judgement calls, and humans to calibrate both. A judge you haven't measured against human labels is an opinion, not a metric.
- **Treat scores as noisy measurements.** With 200 cases, a pass rate has a 95% **confidence interval** (the range the true value probably lies in) of about ±5 points. Compare versions on the same cases, repeat runs where outputs vary, and block releases only on drops bigger than the noise.
- **Evaluation continues in production.** Offline test suites catch known failures. Live signals, sampled human review and **drift** monitoring (watching for gradual change in inputs or quality) catch new ones, which then go back into the dataset.

## Core Concepts

### Why this matters

A team improves a prompt so the assistant handles refund questions better. Nobody notices that it now ignores the second question in multi-part emails, until complaints arrive two weeks later. Or the team switches to a cheaper model and can't tell whether quality dropped, because "it seemed fine on the five examples we tried". Ordinary unit tests can't catch this, because there's no single correct output to compare against. Evaluation engineering builds the datasets, graders and statistics to measure quality reliably, so AI features can change safely.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Eval | An automated evaluation: run the system on a set of inputs and score the outputs. |
| Dataset / golden set | The inputs used for evaluation, often with reference answers or required properties. |
| Grader | Code, a model or a person that scores an output. |
| LLM-as-judge | Using a language model, with a rubric, to grade another model's output. |
| Rubric | Written criteria for what counts as a good or bad answer. |
| Trace | A recorded production request: inputs, retrieved context, tool calls, output, versions and cost. |
| Pass rate | The share of cases that pass all graders. |
| Confidence interval | A range that the true value probably falls within, given the sample size. |
| Regression | A change that makes previously correct behaviour worse. |
| Offline / online evaluation | **Offline**: on a fixed dataset before release. **Online**: on real production traffic. |
| Calibration | Checking a grader's verdicts against human judgements to see how often they agree. |

### What an eval is made of

| Part | What it is | Example |
|---|---|---|
| **Dataset** | Inputs, plus whatever you know about a good output (a reference answer, required facts, or just the properties it must have) | 300 real customer emails, each tagged with intent and the facts a reply must contain |
| **Task** | The system under test: prompt, model, tools, retrieval, settings | "Draft a reply" pipeline at version `reply-v14` |
| **Graders** | Code or models that score each output | JSON schema valid, no promise of a refund, judge says "answers the question" |
| **Metrics and report** | Aggregates per grader and per slice, compared with a baseline | Pass rate 87% (±4), down 6 points on "billing" emails |

This builds on the LLMs, RAG & Agents topic, whose interview questions cover *what* to measure for RAG systems and agents, and the production practice around them (often called **LLMOps**). This topic is about engineering the evaluation itself, so you can trust it.

### Kinds of graders

| Grader | Good for | Weak at | Cost |
|---|---|---|---|
| **Code-based** (exact match, **regex** pattern matching, schema validation, unit tests on generated code, numeric tolerance) | Format, structure, required fields, forbidden content, anything verifiable | Meaning, tone, quality of reasoning | Almost free, **deterministic** (same result every time) |
| **Reference-based model grading** (does the output contain the facts in the reference?) | Factual correctness when you have good references | Open-ended tasks with many valid answers | One model call per case |
| **LLM-as-judge with a rubric** | Judgement: relevance, faithfulness to sources, policy compliance, tone | Subtle domain correctness. It also has biases | One model call per case, plus calibration work |
| **Pairwise judge** (which of A or B is better?) | Comparing two versions, especially for style and helpfulness | Absolute quality ("is either good enough?") | One call per pair, run in both orders |
| **Human review** | Ground truth, new failure types, calibration of everything else | Scale, consistency, speed | Expensive. Use it where it buys the most |

### Offline and online evaluation

- **Offline** evaluation runs a fixed dataset against a candidate version before release: in CI on every change, and in deeper suites before model or prompt releases. It's repeatable and comparable, but only covers what's in the dataset.
- **Online** evaluation measures real traffic: user signals (accepts, edits, retries, escalations), graders run on sampled production traces, **A/B tests** (showing two versions to different users and comparing results) and human review queues. It finds what the dataset misses, but it's noisy and arrives after users are affected.

Mature teams use both, and connect them: production failures become new offline cases.

### Error analysis comes first

Before choosing metrics, **read outputs**. Take 100–200 real traces, note what's wrong with each in free text, then group the notes into a **failure taxonomy** ("invents an order number", "ignores the customer's second question", "too formal for chat"). Count how often each happens. The top categories become your graders and your dataset slices. This step is skipped more than any other, and it's the one that makes evals measure what matters.

### Treat scores as measurements with error

- **Sampling error:** a pass rate *p* on *n* independent cases has a **standard error** (the typical size of the random error) of about √(p(1−p)/n). At p = 0.85 and n = 200 that's 2.5 points, so the 95% interval is about ±5 points.
- **Run-to-run variation:** at a non-zero **temperature** (the setting that makes the model's word choices less predictable), or with agents, the same case can pass on one run and fail on the next. Run each case several times, or at temperature 0 where the product allows, and report the variation.
- **Grader error:** a judge with 90% agreement with humans adds its own noise and bias.
- **Paired comparison:** comparing two versions on the **same cases** removes most of the case-to-case variation. Look at the cases that flipped, not just the two averages.

### Versioning everything that affects behaviour

The output depends on: the prompt template, the system prompt, tool definitions, the model id and version, sampling settings, retrieval settings and index version, and any post-processing. Each production trace should record all of these, and each eval run should name them, so you can say exactly what changed between two scores.

### Worked example: a regression gate for a reply-drafting feature

An insurer's claims team uses an LLM to draft replies to customer emails. A human edits and sends each draft. The team wants to change the prompt and move to a cheaper model without making drafts worse.

**Dataset:** 400 real emails (anonymised), chosen from error analysis to cover 8 intents and the 6 most common failure types, plus 40 tricky cases (angry customers, two questions in one email, a request the insurer can't grant).

**Graders:**
1. Code: the draft has no promise of payment (regex and a list of phrases), mentions the claim reference, and is under 250 words.
2. Judge, binary pass/fail with a short rubric: "answers every question the customer asked, using only facts in the claim record".
3. Calibration: two claims handlers labelled 120 drafts. The judge agreed with them on 91% of passes and 86% of failures, which the team accepted, with a monthly re-check.

**The gate**, in TypeScript: compare the candidate and the **baseline** (the current version) on the same cases, and fail if the candidate is worse by more than 2 points with reasonable confidence. It uses a **bootstrap**: resampling the cases thousands of times to estimate how much the difference could vary by chance.

```ts
type CaseResult = { id: string; baseline: 0 | 1; candidate: 0 | 1 }; // 1 = passed all graders

// Paired bootstrap: resample cases, and recompute the difference in pass rate each time.
export function regressionGate(results: CaseResult[], margin = 0.02, samples = 5000) {
  const n = results.length;
  const diffs = results.map((r) => r.candidate - r.baseline); // -1, 0 or +1 per case
  const observed = diffs.reduce((a, b) => a + b, 0) / n;
  const boot: number[] = [];
  for (let s = 0; s < samples; s++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += diffs[Math.floor(Math.random() * n)];
    boot.push(sum / n);
  }
  boot.sort((a, b) => a - b);
  const lower = boot[Math.floor(samples * 0.05)]; // one-sided 95% lower bound
  return { observed, lower, pass: lower > -margin, flipped: results.filter((r) => r.baseline !== r.candidate) };
}
```

**What the numbers showed:**
- Candidate pass rate 89.25%, baseline 89.0%: an observed change of +0.25 points. The one-sided lower bound of the difference was about −1.5 points, inside the 2-point margin, so the gate passed.
- Only 17 of 400 cases **flipped** (8 got worse, 9 got better), because most cases pass or fail with both versions. Reading those 17 took 15 minutes, and 5 of the 8 that got worse were emails with two questions. The team added 15 more such cases and a prompt fix before release.
- Comparing the two averages without pairing would have had an interval of about ±4 points on the difference, too wide to tell anything. Pairing is what made 400 cases enough.
- The cheaper model cut cost per draft by 60%, which is why a "no worse than 2 points" margin, rather than "must improve", was the right test.

## How It Works

The evaluation loop: production traces feed error analysis, failures become dataset cases and graders, every change is gated on the eval suite, and new production failures go back into the dataset.

### The evaluation loop, from a prompt change to production and back

```mermaid
sequenceDiagram
  participant Dev as Engineer
  participant CI as CI pipeline
  participant Sys as LLM feature
  participant G as Graders
  participant Prod as Production
  participant Rev as Human review
  %% step: An engineer opens a pull request that changes the prompt, the model id or the retrieval settings. All of these are versioned files, so the change is reviewable like code.
  %% step: CI runs the candidate version over the offline dataset: hundreds of real, anonymised cases chosen through error analysis. Where outputs vary, each case runs more than once.
  %% step: The outputs go to the graders. Cheap code checks run first, then the calibrated LLM judge on the judgement-based criteria.
  %% step: CI compares the scores with the baseline on the same cases, per slice, and lists every case that flipped from pass to fail. The gate fails only if a regression is larger than the noise.
  %% step: Once merged, the new version goes to a small share of production traffic as a canary or an A/B test, with the old version as the control.
  %% step: Production traces are sampled and graded by the same judges, alongside user signals such as edits, retries and escalations.
  %% step: Low-scoring and flagged traces go to a human review queue. Reviewers label them and note any new failure type.
  %% step: New failure types become new dataset cases and, where needed, new graders. The next change is tested against them, so the offline suite keeps up with reality.
  Dev->>CI: Pull request changes prompt or model
  CI->>Sys: Run candidate on the offline dataset
  Sys->>G: Outputs to code checks and judge
  G-->>CI: Scores, paired comparison and flipped cases
  CI->>Prod: Merge and release as a canary
  Prod->>G: Sampled traces graded online
  G->>Rev: Low scores and flagged traces
  Rev-->>CI: New cases and graders added to the dataset
```

### Validating a judge before trusting it

```mermaid
flowchart TD
  T["Sample 100–200 real outputs"] --> H["Domain experts label pass or fail with a written rubric"]
  H --> A{"Do the experts agree with each other?"}
  A -->|No| R["Sharpen the rubric and relabel"]
  R --> H
  A -->|Yes| J["Run the judge on the same outputs"]
  J --> M{"Judge agreement with experts, on passes and on failures"}
  M -->|Too low| P["Fix the judge prompt, add examples or split the criterion"]
  P --> J
  M -->|Good enough| U["Use the judge, re-check monthly and after model changes"]
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| Code-based graders | The property is verifiable: format, schema, required content, tests passing | The criterion needs judgement | Cheap and exact, but narrow |
| LLM-as-judge, binary pass/fail | A clear criterion that experts can agree on | You haven't checked it against human labels | Scales judgement, but adds bias and cost |
| LLM-as-judge, 1–5 scale | Rarely. Only with well-defined anchors for each score | You need a release decision | Looks precise. In practice adjacent scores are noisy and hard to act on |
| Pairwise comparison | Choosing between two versions, especially style and helpfulness | You need to know whether either is good enough | Sensitive to small differences. Must be run in both orders |
| Human review | Calibration, new failure types, high-stakes domains | Every CI run | The ground truth, but slow and costly |
| Synthetic test cases | Covering rare or dangerous inputs you lack data for | They replace real data entirely | Coverage, at the risk of unrealistic, uniform cases |
| Large offline suite in CI | Prompt and model changes on a mature feature | Early prototypes still finding their shape | Catches regressions. Slow and costly per run, so split into fast and full tiers |
| A/B test online | Changes whose effect on users is uncertain | Low traffic, or changes with safety risk | Real impact, but slow, noisy and needs guardrail metrics |

## Common Pitfalls & Anti-patterns

- **Metrics before error analysis** — adopting a library's default metrics (helpfulness, coherence) without reading outputs. The scores move, the real failures don't.
- **An uncalibrated judge** — trusting an LLM judge without measuring its agreement with domain experts. It may pass exactly the failures you care about.
- **Likert scores as release criteria** — "average 4.1 out of 5" hides which cases failed and why, and small changes are noise.
- **Comparing averages from different case sets** — scores from different datasets, or different runs of a varying system, aren't comparable. Compare paired results on the same cases.
- **Ignoring noise** — celebrating a 2-point gain on 100 cases. The confidence interval is wider than the change.
- **Teaching to the test** — tuning the prompt against the same eval set until it passes. Keep a held-out set, and refresh the dataset from production.
- **A stale dataset** — built at launch and never updated, while users, products and failure modes change.
- **Judging with the same model you're testing** — models tend to prefer their own outputs. Use a different or stronger judge, and calibrate.
- **Not versioning the eval itself** — changing the dataset or judge prompt between runs makes trend lines meaningless. Version datasets, graders and rubrics, and re-run the baseline when they change.
- **Only measuring quality** — a version that's 1 point better but twice as slow or three times the cost may be a worse product.
- **No owner for labels** — engineers guess what "good" means instead of domain experts defining it.

## Real-world Scenario

**Context:** a software company's in-app assistant answered product questions using its documentation. The team had a 50-question eval set built at launch, scored by an LLM judge on a 1–5 "quality" scale. Scores had stayed above 4.3 for six months while support tickets about wrong answers doubled.

**Constraints:** two engineers, no data science team, and a planned move to a newer model within the quarter.

**Decision:**
- **Error analysis:** the engineers and two support leads read 300 recent conversations and found that 70% of failures fell into 4 types. The most common was answers about features from the wrong product plan, which the 50 launch questions never asked about.
- **Rebuilt the dataset:** 350 cases from real conversations, sliced by product area, plan and failure type, with 20% held out and never used while tuning prompts.
- **Replaced the 1–5 score** with four binary graders: two code checks (cites a doc page, no mention of retired features) and two judges (answers the question, correct for the customer's plan). Support leads labelled 150 outputs. The plan-correctness judge agreed with them only 72% of the time on failures at first. Adding the customer's plan and two worked examples to the judge prompt raised it to 89%.
- **A CI gate** with paired comparison, and weekly online grading of 200 sampled conversations.

**Outcome:** the new suite showed the real pass rate was 71%, not "4.3 out of 5". Three prompt and retrieval changes brought it to 86%, and wrong-answer tickets fell by half. The model migration ran through the same suite: the new model scored 2 points higher overall but 9 points lower on one product area, which a targeted prompt change fixed before release.

**What they'd do differently:** start with error analysis and binary criteria at launch, and give support leads ownership of the labels from day one.

## Interview Questions

### Why do LLM features need evals, and how are evals different from unit tests? {#evals-vs-tests}

**Level:** Foundation

**Model answer:**
An LLM feature's behaviour changes whenever its prompt, model, retrieval, tools or input data change, and many of those changes come from outside your code (a provider updates a model, users start asking new things). Evals are how you know whether a change made it better or worse.

| | Unit tests | Evals |
|---|---|---|
| Expected result | Exact and deterministic | Often a range of acceptable outputs, judged against criteria |
| Result | Pass or fail, every time | A pass rate over many cases, with noise |
| What a failure means | A bug to fix now | A signal to weigh: one case failing may be acceptable |
| Run on | Every commit, in seconds | Fast tier on every change, full suite before releases |
| Built from | The specification | Real usage, error analysis and expert judgement |

**They complement each other.** Ordinary tests still cover the deterministic parts: parsing, tool execution, permissions, the code around the model. Evals cover what the model does with them.

**Why "it looked good when I tried it" isn't enough:** a handful of manual tries can't show the effect on hundreds of input types, can't detect a 5-point regression, and can't be repeated by the next person who changes the prompt.

**What the interviewer is looking for:**
Why behaviour shifts without code changes, how evals differ (criteria, rates, noise), and that both kinds of test are needed.

**Follow-ups:**
- What would you put in a fast eval tier that runs on every commit?
- Can you have an eval with no reference answers?

**Red flags:**
- "We tested it manually before launch."
- Expecting exact string matches for free-text output.

### How do you build the first evaluation dataset for a new LLM feature? {#first-eval-dataset}

**Level:** Foundation

**Model answer:**
**Before launch (no real traffic yet):**
- Collect **realistic inputs**: historical tickets, emails or documents the feature will handle, internal dogfooding, and examples written with domain experts.
- **Cover the dimensions that matter**: the main intents or task types, easy and hard cases, short and long inputs, different user types, and known tricky cases (ambiguous questions, out-of-scope requests, adversarial inputs).
- For each case, record **what a good output must do**: a reference answer where one exists, or required facts and properties ("mentions the claim reference", "refuses to promise payment").
- Start small but real: **50–100 well-chosen cases** beat 1,000 generated ones you've never read.

**After launch:**
- Run **error analysis** on production traces, and add cases for each failure type you find.
- Sample production inputs regularly so the dataset reflects current usage.
- Keep a **held-out set** you never tune prompts against.

**Practical details:** anonymise personal data, give every case a stable id, tag cases with slices (intent, difficulty, failure type), and version the dataset like code.

**Who should be involved:** domain experts define what "good" means. Engineers build the harness. Neither can do the other's job well.

**What the interviewer is looking for:**
Realistic inputs, deliberate coverage, explicit criteria per case, starting small, growing from production failures, and expert involvement.

**Follow-ups:**
- How would you decide when the dataset is big enough?
- How do you handle cases where experts disagree about the right answer?

**Red flags:**
- Asking an LLM to generate 1,000 test questions and nothing else.
- No criteria for what makes an output good.

### When do you use code checks, an LLM judge or human review to grade outputs? {#grader-types}

**Level:** Foundation

**Model answer:**
Use the **cheapest grader that's reliable for each criterion**, and usually several graders per case:

- **Code checks** for anything verifiable: valid JSON against a schema, required fields present, a citation that points to a real document, no forbidden phrases, numeric answers within tolerance, generated code passing tests, length limits. Deterministic, fast and free, so run them first.
- **LLM-as-judge** for criteria that need judgement but that experts can describe clearly: "answers every question asked", "only uses facts from the provided context", "doesn't give legal advice". Write a specific rubric, prefer a **binary** verdict per criterion, and **calibrate against human labels** before trusting it.
- **Human review** for ground truth: labelling calibration sets, reviewing flagged production cases, finding new failure types, and high-stakes decisions such as launch approval in regulated domains.

**A typical stack for a support-reply feature:**
1. Code: schema valid, cites an article, no refund promise. Failing here is an automatic fail.
2. Judge: answers the question, and is consistent with the cited article.
3. Humans: label 100 outputs a month to re-check the judge, and review every reply a customer complained about.

**What the interviewer is looking for:**
Matching grader to criterion, layering cheap checks before expensive ones, and calibration as a condition for using judges.

**Follow-ups:**
- What makes a judge rubric reliable?
- Where would a code check give false confidence?

**Red flags:**
- Using an LLM judge for things a regex or schema check could verify.
- No human labels anywhere in the process.

### What's the difference between offline and online evaluation, and why do you need both? {#offline-vs-online-evals}

**Level:** Foundation

**Model answer:**
| | Offline | Online |
|---|---|---|
| Inputs | A fixed, curated dataset | Real production traffic |
| When | Before release: CI and release suites | After release: continuously |
| Strengths | Repeatable, comparable between versions, safe | Real behaviour, new input types, real user impact |
| Weaknesses | Only covers what's in the dataset, which goes stale | Noisy, delayed, and users have already been affected |
| Typical signals | Grader pass rates, per slice, against a baseline | Sampled grading of traces, accepts and edits, retries, escalations, complaints, A/B test results |

**Why both:** offline evaluation stops known regressions from shipping. Online evaluation tells you whether the feature works for real users and finds failure types nobody anticipated.

**The link between them** is what makes the system improve: production failures, found through online signals and review, become new offline cases. Over time the offline suite becomes a record of everything that has gone wrong before.

**What the interviewer is looking for:**
The strengths and blind spots of each, and the feedback loop from online findings into the offline dataset.

**Follow-ups:**
- Which online signals would you trust most for a drafting feature, and why?
- How do you grade production traces without labels?

**Red flags:**
- Only offline evals, with no idea how the feature does in production.
- Only thumbs-up rates, with no offline gate.

### How do you choose metrics for an LLM feature? {#choosing-eval-metrics}

**Level:** Foundation

**Model answer:**
Start from **what the product must achieve and how it fails**, not from a list of available metrics:

1. **Define success for the user and the business:** "the agent sends the draft with only minor edits", "the customer's issue is resolved without a human".
2. **Do error analysis** to find the ways outputs fall short of that.
3. **Turn each important failure type into a specific, ideally binary criterion:** "includes the claim reference", "answers every question asked", "doesn't invent policy terms".
4. **Add the non-quality dimensions:** latency (p50 and p95), cost per request, and safety and policy checks.
5. **Connect to outcome metrics** measured online: edit distance on drafts, resolution rate, escalation rate, complaints.

**Avoid as primary metrics:**
- Text-overlap scores (**BLEU** and **ROUGE**, which count shared words with a reference answer) for open-ended generation: they reward wording, not correctness.
- A single overall "quality" score from a judge: it hides what failed.
- Generic library metrics nobody has checked against real failures.

**Report by slice** (intent, customer type, language, difficulty), because an average can hide a slice that's badly broken.

**What the interviewer is looking for:**
Metrics derived from product goals and real failures, specific binary criteria, cost and latency alongside quality, slicing, and a link to online outcomes.

**Follow-ups:**
- How would you weigh a gain in quality against a rise in cost?
- Which metric would tell you a summarisation feature is actually saving time?

**Red flags:**
- ROUGE as the main metric for a chat assistant.
- One average score with no breakdown.

### How do you design a reliable LLM-as-judge? {#judge-design}

**Level:** Senior

**Model answer:**
**One criterion per judge.** "Is this a good answer?" mixes correctness, tone and completeness, and the score can't tell you what's wrong. Separate judges for "answers every question", "uses only facts from the context" and "follows the tone guide" are each easier to get right and to calibrate.

**Binary verdicts, with a written definition.** Pass or fail, with a precise rubric: what counts as a pass, what counts as a fail, and how to handle edge cases. Experts agree far more on binary decisions than on "3 versus 4 out of 5", and a pass rate is easier to act on.

**Give the judge what it needs:** the user's input, the output, and the reference material (retrieved documents, the customer's record, a reference answer). A judge asked whether an answer is "correct" without the facts is guessing.

**Ask for reasoning before the verdict**, in a structured output (`{"reasoning": "...", "verdict": "pass"}`). It tends to improve accuracy, and the reasoning makes disagreements easy to debug.

**Include examples** of passes and failures from your own data, especially the borderline ones experts discussed.

**Reduce known biases:**
- **Position bias** in pairwise comparisons: run both orders and only count consistent preferences.
- **Verbosity bias**: judges tend to prefer longer answers. Say in the rubric that length isn't a merit, and check scores against length.
- **Self-preference**: models may favour outputs like their own. Use a different model family, or a stronger model, as the judge where possible.

**Pin the judge's model version and prompt**, version them with the dataset, and re-calibrate when either changes.

**What the interviewer is looking for:**
Single-criterion binary judges with explicit rubrics and context, reasoning before verdict, examples, awareness of the main biases, and versioning.

**Follow-ups:**
- When would a pairwise judge be better than pass/fail?
- How would you judge an output where the reference answer itself might be wrong?

**Red flags:**
- One judge scoring "overall quality 1–10".
- A judge with no access to the facts it's meant to check.

### How do you know whether your LLM judge can be trusted? {#judge-validation}

**Level:** Senior

**Model answer:**
Measure it against **human labels from domain experts**, the same way you'd validate any classifier:

1. **Label a calibration set:** 100–200 real outputs, chosen to include plenty of failures (random sampling of a 90%-pass feature gives too few). Two experts label each one with the same rubric.
2. **Check that the experts agree with each other.** Use raw agreement plus **Cohen's kappa**, which corrects for agreement by chance. If experts don't agree, the criterion is unclear, and no judge can do better. Fix the rubric first.
3. **Run the judge on the same outputs** and compare with the experts' agreed labels. Report:
   - **True positive rate**: of outputs experts passed, how many the judge passed.
   - **True negative rate**: of outputs experts failed, how many the judge failed. This is usually the important one, because a judge that misses failures gives false confidence.
   - Raw agreement and kappa.
4. **Read the disagreements.** They show whether the judge misunderstands the rubric, lacks context, or is fooled by style.
5. **Iterate** on the judge prompt and examples using one part of the labelled set, and confirm the final numbers on another part, so you don't overfit the judge to its own test.

**Correcting the estimate:** knowing the judge's true positive and true negative rates, you can estimate the true pass rate from the judge's measured rate, rather than reporting the raw judge score as fact.

**Keep it valid:** re-check on fresh labels every month or quarter, and whenever the judge model, the feature's model or the input mix changes.

**What the interviewer is looking for:**
Expert labels, inter-annotator agreement before judge agreement, both error rates (especially on failures), a held-out check, and ongoing recalibration.

**Follow-ups:**
- What would you do if experts only agree 70% of the time?
- Why is accuracy alone misleading when 90% of outputs pass?

**Red flags:**
- "The judge is a frontier model, so it's accurate."
- Checking agreement on 20 examples once and never again.

### How do you do error analysis on an LLM feature? {#error-analysis}

**Level:** Senior

**Model answer:**
Error analysis turns a pile of outputs into a ranked list of problems to fix and test for:

1. **Sample traces:** 100–200 recent production conversations (or test outputs before launch), including some flagged ones and some random ones. Look at the full trace: input, retrieved context, tool calls and output.
2. **Open coding:** for each trace, write a short free-text note on the first and most important thing that went wrong, if anything. Don't use a fixed list of categories yet, so you see what's actually there.
3. **Group into a taxonomy (axial coding):** cluster the notes into failure types: "retrieved the wrong plan's docs", "ignored the second question", "made up an order number", "too long for mobile".
4. **Count and rank** by frequency and severity. Usually a few types make up most failures.
5. **Find the cause of each:** retrieval, prompt, missing data, the model's ability, or the product design itself.
6. **Turn each type into a grader and dataset slice**, then fix the most important ones and confirm the fix with the eval.

**Who does it:** at least one domain expert with the engineers. Experts spot wrong-but-plausible answers that engineers miss.

**How often:** before launch, after launch every week or two at first, then regularly and after major changes. It's never finished, because new failure types appear as usage changes.

**Tooling:** a simple trace viewer with a notes column and tags is enough to start. Spreadsheets work.

**What the interviewer is looking for:**
Reading real traces, open then grouped coding, ranking by frequency and severity, root causes, and the link from failure types to graders.

**Follow-ups:**
- How would you prioritise a rare but severe failure against a common, mild one?
- How do you avoid seeing only the failures you already expect?

**Red flags:**
- Choosing metrics before reading any outputs.
- Only looking at aggregate scores.

### How do you set up evaluation regression gates in CI? {#eval-regression-gates}

**Level:** Senior

**Model answer:**
**Trigger on everything that changes behaviour:** prompts, model ids, tool definitions, retrieval settings, and the code that builds context. Keep these in the repository so a change is a pull request.

**Tiered suites:**
- **Fast tier** on every pull request: 50–150 cases, code checks plus the key judges, a few minutes and a few pounds per run.
- **Full tier** before release or nightly: the whole dataset, repeated runs where outputs vary, every slice.
- **Targeted tiers** for specific risks: safety and policy cases, and a held-out set used only for release decisions.

**Gate rules:**
- **Hard gates** on must-not-fail checks: safety, policy and format. Any failure blocks.
- **Regression gates** on quality: compare with the baseline **on the same cases**, and block if the drop is larger than the noise (a non-inferiority margin, such as 2 points with 95% confidence). Gate per important slice as well as overall.
- **Budgets** for latency and cost per request.

**Make the result useful:** the pull request comment shows pass rates against the baseline, the slices that moved, and links to **the cases that flipped**, so a reviewer can read them in minutes.

**Handling noise:** cache outputs where inputs and versions are unchanged, use temperature 0 where the product allows, repeat runs for varying systems, and refresh the baseline after each release so comparisons stay current.

**What the interviewer is looking for:**
Versioned behaviour-changing files, tiered suites, hard versus statistical gates, per-slice checks, reviewable flipped cases, and noise control.

**Follow-ups:**
- How do you stop the gate from being bypassed when it's "probably noise"?
- What should happen when the baseline itself was wrong?

**Red flags:**
- A fixed threshold ("must be above 85%") with no comparison to a baseline.
- Running the full, expensive suite on every commit until people turn it off.

### Version B scores 2 points higher than version A. Is it really better? {#eval-significance}

**Level:** Senior

**Model answer:**
Maybe. It depends on the **size of the dataset**, **whether the comparison was paired**, and **how much the outputs vary between runs**.

**Sampling error:** a pass rate on *n* cases has a standard error of about √(p(1−p)/n). At 85% on 200 cases, that's 2.5 points, so each score is ±5 points at 95% confidence. Two independent scores 2 points apart are well within the noise.

**Use a paired comparison.** Run A and B on the same cases and look at the per-case differences. Most cases pass or fail with both, so only the cases that **flip** carry information. A paired bootstrap of the differences, or McNemar's test on the flip counts, gives a much tighter interval than comparing two averages.

**Account for run-to-run variation.** If the system isn't deterministic, run each case several times per version and use the per-case pass rate. Otherwise a version can "improve" just by getting lucky.

**Account for clustered cases.** If many cases come from the same document or conversation, they aren't independent, and the real uncertainty is larger. Resample by cluster.

**Then look at the flipped cases.** Statistics tell you whether a change is real. Reading the 15 cases that flipped tells you whether it matters: B might win on easy cases and lose on the ones customers care most about.

**Decide in advance** what difference matters (for example "not worse by more than 2 points", or "better by at least 3"), rather than testing until something looks significant.

**What the interviewer is looking for:**
The standard error intuition, paired comparison and flipped cases, repeated runs for varying systems, clustering, and pre-set decision rules.

**Follow-ups:**
- How many cases would you need to detect a 3-point improvement reliably?
- Why is "not worse" often the right test for a cheaper model?

**Red flags:**
- Treating any increase as an improvement.
- Comparing scores from different datasets or different days without re-running the baseline.

### How do you version prompts and model configuration? {#prompt-versioning}

**Level:** Senior

**Model answer:**
Treat everything that shapes the model's behaviour as **configuration that's reviewed, versioned and deployed**, like code:

**What to version together** (as one "behaviour version" or prompt bundle):
- The system prompt and prompt templates.
- Tool and function definitions, and output schemas.
- The **exact model id**, including a dated snapshot where the provider offers one, rather than an alias that moves.
- Sampling settings: temperature, maximum tokens, stop sequences.
- Retrieval settings and the index version, for RAG features.
- Post-processing and guardrail settings.

**Where it lives:**
- **In the repository**, next to the code, is the simplest and works well for most teams. Changes go through pull requests and the eval gate.
- A **prompt registry** or management tool suits teams where non-engineers edit prompts often. It must still give immutable versions, an audit trail, a link to eval results, and promotion between environments, not live edits in production.

**Traceability:** every production request logs the behaviour version (and model id) that produced it. Every eval run records the versions it tested. Then "why did quality drop on Tuesday?" has an answer.

**Releasing a new version:** run the eval suite, release to a canary share of traffic with the version as a flag, compare online signals, then promote. Rollback means switching the flag back.

**What the interviewer is looking for:**
A complete list of what affects behaviour, pinned model versions, immutable versions with traceability in logs and evals, and controlled rollout and rollback.

**Follow-ups:**
- How would you let the support team edit prompt wording safely?
- What happens if a provider retires the model snapshot you pinned?

**Red flags:**
- Prompts edited directly in a production admin screen.
- Using a "latest" model alias in production.

### How do you use user feedback signals to evaluate an LLM feature? {#feedback-signals}

**Level:** Senior

**Model answer:**
**Kinds of signal:**

| Signal | Example | Strength | Weakness |
|---|---|---|---|
| Explicit | Thumbs up or down, star ratings, written comments | Direct | Few users respond (often a few per cent), mostly when annoyed or delighted |
| Implicit | Draft sent unchanged or with small edits, answer copied, user rephrases and retries, session abandoned | Available for every interaction | Ambiguous: a retry may mean a bad answer or a follow-up question |
| Downstream outcome | Ticket resolved without escalation, customer contacts support again within 7 days, refund requested | Closest to business value | Delayed, influenced by many other factors |
| Edits | The difference between the draft and what the human sent | Rich and specific | Needs analysis to interpret |

**Using them well:**
- **Don't treat them as ground truth.** Explicit feedback is biased towards strong reactions and certain user types. Use it to **find** cases to review, not to score versions alone.
- **Route negative signals into review:** thumbs-down, heavy edits and escalations go to a queue where experts label the failure type, which feeds error analysis and the dataset.
- **Track rates per version and per slice**, which makes them useful for comparing versions in A/B tests, where biases affect both arms equally.
- **Make feedback cheap and specific**: a thumbs-down with optional reasons ("wrong", "incomplete", "tone") gives far more than a bare rating.
- **Mind privacy:** feedback often includes personal data, so apply the same retention and access rules as the traces.

**What the interviewer is looking for:**
The range of explicit, implicit and outcome signals, their biases, using them to find cases and compare versions rather than as absolute truth, and closing the loop into review.

**Follow-ups:**
- Which signal would you trust most for a code-completion feature?
- How could a change raise thumbs-up rates while making answers worse?

**Red flags:**
- "Our thumbs-up rate is 92%, so quality is fine."
- Collecting feedback that nobody reviews.

### When and how do you use synthetic data in evaluation? {#synthetic-eval-data}

**Level:** Senior

**Model answer:**
**When it helps:**
- **Before launch**, when there's little real data.
- **Rare but important cases**: abuse, safety, edge cases, unusual languages, very long inputs.
- **Systematic coverage** of combinations real data doesn't hit (each product × each customer type × each intent).
- **Privacy**, where real data can't be used.

**How to generate it well:**
1. **Define the dimensions first** (intent, persona, difficulty, product, language), and generate tuples of values that cover them, rather than asking a model for "100 test questions", which gives similar, generic cases.
2. **Generate inputs from each tuple** with a model, using real examples as style references.
3. **Read and filter:** humans review a sample (or all of it for small sets), and remove unrealistic or duplicated cases.
4. **Label expected properties** for each case, as with real data.
5. **Tag synthetic cases**, report their scores separately from real ones, and replace them with real cases as production data arrives.

**Risks:**
- **Unrealistic inputs:** synthetic users are often too polite, too clear and too well-formatted.
- **Same-model blind spots:** generating cases with the same model family you're testing can produce cases that model finds easy.
- **False confidence:** a high score on synthetic data says little about real users.

**What the interviewer is looking for:**
Clear reasons for synthetic data, dimension-driven generation, human review, separate reporting, and replacing it with real data over time.

**Follow-ups:**
- How would you generate realistic adversarial prompts for a customer-facing bot?
- How do you check whether synthetic cases are representative?

**Red flags:**
- An eval set made entirely of unreviewed generated questions.
- Mixing synthetic and real results in one headline number.

### Your provider is retiring the model you use. How do you migrate to a new one safely? {#model-migration}

**Level:** Architect

**Model answer:**
Model changes are among the riskiest changes an LLM feature goes through: the new model may be better on average and worse on exactly your use case. Run it as a planned migration:

**1. Prepare (weeks before the deadline):**
- Check the retirement date and the provider's suggested replacements. Plan to finish well before the date.
- Make sure the eval suite is current: refresh it from recent production traffic, and check the judges are still calibrated.
- Record the baseline on the **current** model: quality per slice, latency (p50, p95), cost per request and refusal rates.

**2. Evaluate candidates:**
- Run each candidate on the full suite **with the current prompt unchanged** first, to see the raw difference.
- Then adapt the prompt for the new model. Different models respond differently to the same instructions, formats and examples. Re-run.
- Compare per slice, read the flipped cases, and check behaviour that evals may not capture: output length, formatting, tone, tool-calling patterns, refusals, latency under load.
- **Re-check the judges.** If the judge used the old model, or a model from the same family as the new candidate, its biases may change.

**3. Roll out:**
- Shadow traffic (run the new model on real inputs without showing users), then a canary of 1–5% of traffic, then an A/B test with online metrics and guardrails.
- Keep the old model available as a fallback until the retirement date, with a flag to switch back.

**4. Afterwards:**
- Remove workarounds that were specific to the old model, and update the baseline.
- Write down what changed, for the next migration.

**Make it routine:** abstract model access behind an internal gateway or interface, keep per-model prompt variants in versioned files, and treat migrations as expected every 6–12 months.

**What the interviewer is looking for:**
A refreshed eval and baseline, testing with and without prompt changes, per-slice and behavioural comparison, judge re-checks, staged rollout with fallback, and making migrations routine.

**Follow-ups:**
- The new model is better overall but 8 points worse for one customer segment. What do you do?
- How would you migrate 30 features across 10 teams before one deadline?

**Red flags:**
- Changing the model id in config and watching the error rate.
- Assuming a newer model is better for every task.

### How do you choose between options that trade quality, latency and cost? {#quality-cost-frontier}

**Level:** Architect

**Model answer:**
Every configuration (model, prompt length, retrieval depth, number of agent steps, reasoning effort) gives a point with three coordinates: **quality** on your eval suite, **latency** (p95, and time to first token for streaming), and **cost per request**. Plot them.

**The Pareto frontier:** configurations where nothing else is better on every dimension. Anything behind the frontier can be discarded. The choice *along* the frontier is a product decision, not a technical one:
- A drafting tool that a human reviews may accept slightly lower quality for half the cost.
- A real-time voice assistant needs a strict latency budget first.
- A legal-review feature needs the highest quality regardless of cost.

**Moving the frontier, not just choosing on it:**
- **Routing:** a cheap classifier or small model decides which requests need the large model. Often most traffic is simple.
- **Cascades:** try the cheap model first, check its output with a grader or confidence signal, and escalate only when it fails.
- **Prompt caching** of long, stable prefixes (system prompts, documents), which cuts cost and latency where the provider supports it.
- **Shorter context:** better retrieval instead of more chunks.
- **Batch processing** for work that isn't interactive, which providers often price lower.

**Evaluate the whole system,** not just the model: a cascade's quality depends on how well the router or checker decides when to escalate, so evaluate that decision too.

**What the interviewer is looking for:**
Thinking in three dimensions, the Pareto frontier, choosing by product need, and techniques (routing, cascades, caching) that improve the frontier, each evaluated end to end.

**Follow-ups:**
- How would you evaluate a router's escalation decisions?
- What cost per request would make this feature unprofitable?

**Red flags:**
- Always using the biggest model "for quality".
- Choosing on cost alone without measuring quality.

### How do you detect quality drift in production? {#quality-drift}

**Level:** Architect

**Model answer:**
Quality can fall with **no deploy on your side**. The causes:

- **Input drift:** users ask about a new product, a new customer segment arrives, a marketing campaign changes the mix of questions.
- **Data drift:** documents, prices or policies the system retrieves have changed, or the index has gone stale.
- **Provider changes:** a model behind an alias is updated, or a provider-side change alters behaviour.
- **Dependency changes:** a tool's API returns different fields, or a retrieval service degrades.

**Monitoring:**
- **Online grading:** run the code checks and calibrated judges on a **sample** of production traces every day, and track pass rates per slice with control limits.
- **Input monitoring:** track the distribution of intents, topics (embedding clusters), languages and input lengths. New clusters with low scores are where to look first.
- **Behaviour signals:** output length, refusal rate, tool-call patterns, retrieval hit rates, fallback and error rates.
- **User and outcome signals:** edits, retries, escalations, complaints.
- **Canary prompts:** a small fixed set of known inputs run on a schedule. A change in their outputs with no change in your versions points to the provider or a dependency.

**Responding:** an alert opens an investigation using the traces behind it. Confirmed new failure types go through error analysis into the dataset. Version pinning and the trace record of model and prompt versions make it possible to tell your changes from external ones.

**What the interviewer is looking for:**
The different sources of drift, sampled online grading per slice, input-distribution monitoring, canary prompts, and the loop back into the dataset.

**Follow-ups:**
- How large a daily sample do you need to detect a 5-point drop within a week?
- How would you tell input drift from a provider-side change?

**Red flags:**
- Monitoring only latency and errors.
- "Nothing changed on our side, so quality can't have changed."

### How do you A/B test a change to an LLM feature? {#llm-ab-tests}

**Level:** Architect

**Model answer:**
Offline evals tell you a change isn't worse on known cases. An A/B test tells you whether it helps **real users**.

**Design:**
- **Primary metric:** a user or business outcome the change is meant to move: resolution without escalation, drafts sent with minimal edits, task completion, conversion.
- **Guardrail metrics** that must not get worse: complaint rate, safety and policy flags from online graders, latency p95, cost per request, escalation to humans.
- **Diagnostic metrics:** online grader pass rates and per-slice breakdowns, to explain the result.
- **Randomise by user or account**, not by request, so one person doesn't see both behaviours and the conversation stays consistent.
- **Calculate the sample size** for the smallest effect worth detecting, and fix the duration in advance. Many LLM outcome metrics are noisy and need more traffic than teams expect.

**LLM-specific issues:**
- **Novelty effects:** users react to a different style at first. Run for at least a week or two.
- **Delayed outcomes:** "contacted support again within 7 days" needs a 7-day window after the last exposure.
- **Interference:** if the feature affects shared resources (a support queue), the arms aren't independent.
- **Low traffic:** for small products, an A/B test may never reach significance. Rely on offline evals, a staged rollout and qualitative review instead.
- **Safety first:** changes with safety risk get offline red-team evaluation and a small canary before any A/B exposure.

**Decision:** ship if the primary metric improves (or holds, for a cost-saving change) and no guardrail breaks. Read a sample of conversations from both arms before deciding, because metrics can move for the wrong reason.

**What the interviewer is looking for:**
Outcome and guardrail metrics, user-level randomisation, sample size planning, LLM-specific problems (novelty, delay, low traffic), and reading conversations alongside numbers.

**Follow-ups:**
- The new version improves resolution but raises cost by 40%. How do you decide?
- How would you test a change for a feature with 200 users a day?

**Red flags:**
- Randomising by request in a multi-turn assistant.
- Stopping the test as soon as the result looks good.

### How would you set up a human review and labelling programme for LLM features? {#human-review-programme}

**Level:** Architect

**Model answer:**
Human labels are the ground truth that judges, datasets and release decisions all depend on, so they need to be run like a product, not an afterthought.

**Who labels:**
- **Domain experts** (claims handlers, support leads, clinicians, lawyers) for correctness and policy. They define what "good" means.
- **Trained general reviewers** for clear criteria at volume, following written guidelines.
- **Engineers** for error analysis alongside experts, not as the only labellers.

**What they label:**
- **Calibration sets** for each judge, refreshed regularly.
- **Flagged production cases:** low judge scores, negative feedback, escalations.
- **Random samples**, to catch failures no flag picks up.
- **New dataset cases** with their expected properties.

**Quality of labels:**
- **Written guidelines** with examples of passes, failures and edge cases, updated when disagreements reveal gaps.
- **Overlap:** a share of items (for example 10–20%) labelled by two people, with agreement (Cohen's kappa) tracked per criterion and per labeller.
- **Adjudication:** a senior expert settles disagreements, and the resolution goes back into the guidelines.

**Operations:**
- A **review tool** that shows the full trace and the context the model had, with structured fields and free-text notes.
- **Throughput and cost:** budget the expert hours explicitly. Experts' time is scarce, so use it for calibration and hard cases, and use judges for volume.
- **Privacy:** reviewers see real user data, so control access, minimise what's shown, and log access.
- **Feedback into the system:** labels feed error analysis, the dataset and judge calibration on a fixed cadence.

**What the interviewer is looking for:**
Experts defining quality, written guidelines, measured agreement and adjudication, smart use of scarce expert time, privacy, and a closed loop into datasets and judges.

**Follow-ups:**
- How do you keep expert labellers engaged over months?
- What would you do if two senior experts consistently disagree?

**Red flags:**
- Engineers labelling medical or legal outputs alone.
- No measurement of agreement between labellers.

### Design an evaluation platform for 20 product teams building LLM features. {#eval-platform-design}

**Level:** Architect

**Model answer:**
**Goals:** every team can evaluate changes quickly and consistently, results are comparable and auditable, and nobody builds the basics 20 times. Teams keep ownership of their own datasets, criteria and decisions.

**Components:**

| Component | What it provides |
|---|---|
| **Tracing** | Every LLM call and agent step logged with inputs, outputs, context, tool calls, versions, latency and cost, through a shared SDK or the **LLM gateway** (a central service all model calls pass through, covered in LLMs, RAG & Agents) |
| **Dataset store** | Versioned datasets with case ids, slices, expected properties and provenance (production, expert-written, synthetic). Tools to add a production trace as a case in one click. Access controls for personal data |
| **Grader library** | Shared code checks (schema, citations, **PII** (personal data), banned content), judge templates with calibration tooling, and team-specific graders in the same framework |
| **Runner** | Runs a version against a dataset with caching, parallelism, repeated runs and rate-limit handling. Callable from CI |
| **Comparison and reporting** | Paired comparisons with confidence intervals, per-slice results, flipped cases, cost and latency. Pull request comments and release reports |
| **Online evaluation** | Sampled grading of production traces, drift dashboards, alerts |
| **Review tool** | Queues for human labelling, guidelines, overlap and agreement tracking |
| **Governance views** | For risk and compliance: which evals each release passed, with links to evidence |

**Build or buy:** several open-source frameworks and commercial platforms cover tracing, datasets and runners. A common pattern is to adopt one for those, and build the organisation-specific parts: the gateway integration, shared graders, governance reports and data-access controls.

**Operating model:** a small platform team (3–5 people) owns the tools, templates, calibration methods and training. **Teams own their datasets, criteria and release decisions.** A community of practice shares graders and lessons. Minimum standards (an eval gate in CI, calibrated judges, online sampling) are required for customer-facing features, proportionate to risk.

**Adoption:** start with two teams, make the CI integration a few lines of config, and measure success by regressions caught before release and time from change to decision.

**What the interviewer is looking for:**
Tracing, datasets, graders, runner, statistical comparison, online evaluation and review as connected parts, clear ownership between platform and product teams, build-versus-buy reasoning, and risk-based minimum standards.

**Follow-ups:**
- How would you stop teams' eval costs from growing out of control?
- What would you show a regulator about a release's evaluation?

**Red flags:**
- A central team that decides quality criteria for every product.
- A dashboard of generic scores with no link to traces or cases.

### Eval scores keep improving, but users keep complaining. What's going on? {#evals-vs-reality}

**Level:** Architect

**Model answer:**
The evals have stopped measuring what users experience. Common causes, and how to check each:

1. **The dataset is stale.** It reflects launch-time usage. Compare the topic and intent distribution of the dataset with recent production traffic, and look for production clusters with no cases.
2. **Overfitting to the eval (Goodhart's law).** Prompts have been tuned against the same cases until they pass, without generalising. Check the **held-out set**: if it hasn't improved, the gains are fake.
3. **The judge has drifted or is being gamed.** Changes made outputs longer or more confident, which the judge rewards. Re-check judge agreement with fresh human labels, and plot scores against output length.
4. **The wrong criteria.** Evals measure correctness, but users are unhappy about latency, verbosity, tone or missing actions. Read the complaints and do error analysis on them.
5. **Aggregate hides a slice.** The average rose while one segment (a language, a product, an enterprise customer) got worse. Look at per-slice results.
6. **The eval tests a different system.** The production path differs from the eval harness: different context assembly, missing tools, a different retrieval index, a different model alias. Replay real production traces through the harness and compare outputs.
7. **The complaints come from somewhere else:** the product design, an upstream data problem, or user expectations, which the eval can't see.

**Fix:** do fresh error analysis on the complaints, rebuild or extend the dataset from current traffic, re-calibrate the judges, enforce the held-out set for release decisions, and add online grading on sampled traffic so the gap shows up sooner.

**What the interviewer is looking for:**
A structured set of hypotheses (stale data, overfitting, judge problems, wrong criteria, hidden slices, harness mismatch), how to test each, and process changes that prevent it.

**Follow-ups:**
- How often should the dataset be refreshed?
- How would you show leadership that the old scores were misleading?

**Red flags:**
- "The evals say it's fine, so users are wrong."
- Adding more of the same kind of cases.

## Cheat Sheet

### Building evals
- **Eval parts** — dataset, task (the versioned system), graders, and a report compared with a baseline.
- **Error analysis first** — read 100–200 traces, note failures freely, group them into a taxonomy, rank, then build graders.
- **Grader order** — code checks first, calibrated LLM judges for judgement, humans for ground truth.
- **Judge design** — one criterion per judge, binary verdict, rubric with examples, context included, reasoning before verdict.
- **Judge validation** — expert labels, inter-annotator agreement first, then judge true positive and true negative rates.
- **Judge biases** — position (run both orders), verbosity, self-preference.

### Deciding with evals
- **Standard error of a pass rate** — √(p(1−p)/n). About ±5 points at 95% for 85% on 200 cases.
- **Paired comparison** — same cases, both versions. Only flipped cases carry information. Read them.
- **Regression gate** — hard gates for safety and format, non-inferiority margins for quality, per slice.
- **Offline vs online** — offline stops known regressions, online finds new ones. Production failures become new cases.
- **Version everything** — prompts, tools, pinned model snapshot, sampling settings, retrieval and graders.
- **Quality, latency, cost** — keep the Pareto frontier, choose by product need, improve it with routing, cascades and caching.

### Revisit
- **Why binary over 1–5 scores?** — experts agree more, results are actionable, and noise between adjacent scores disappears.
- **Most important judge error rate** — true negative rate: missed failures give false confidence.
- **Held-out set** — never tuned against, used for release decisions, so prompt tuning can't overfit it.
- **Model migration** — refresh dataset and baseline, test with and without prompt changes, re-check judges, shadow then canary.
- **Drift without a deploy** — input mix, changed data, provider updates or dependencies. Detect with sampled online grading and canary prompts.
- **A/B test randomisation unit** — the user or account, not the request.
- **Scores up, complaints up** — stale dataset, overfitting, judge drift, wrong criteria, hidden slice or harness mismatch.

## Further Reading

- [Hamel Husain: Your AI Product Needs Evals](https://hamel.dev/blog/posts/evals/) — a practical guide to error analysis, unit-test-style checks and LLM judges, from real projects.
- [Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena (Zheng et al., 2023)](https://arxiv.org/abs/2306.05685) — the study that measured judge agreement with humans and named position, verbosity and self-enhancement bias.
- [Who Validates the Validators? (Shankar et al., 2024)](https://arxiv.org/abs/2404.12272) — aligning LLM-based evaluators with human preferences, and how criteria change as people grade outputs.
- [Adding Error Bars to Evals (Miller, 2024)](https://arxiv.org/abs/2411.00640) — standard errors, clustering and paired comparisons for model evaluations.
- [Eugene Yan: Evaluating the Effectiveness of LLM-Evaluators](https://eugeneyan.com/writing/llm-evaluators/) — a survey of judge approaches, their failure modes and when they work.
- [Inspect, from the UK AI Security Institute](https://inspect.aisi.org.uk/) — an open-source framework for building and running LLM evaluations.
- [promptfoo documentation](https://www.promptfoo.dev/docs/intro/) — an open-source tool for prompt and model evals in CI, including red-teaming.
- [FrugalGPT (Chen et al., 2023)](https://arxiv.org/abs/2305.05176) — cascades and routing to cut LLM cost while keeping quality.
