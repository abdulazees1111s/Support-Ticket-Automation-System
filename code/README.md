# HackerRank Orchestrate Support Triage Agent

This folder contains a deterministic, terminal-based support triage agent for the HackerRank Orchestrate challenge.

## Run

From the repository root:

```bash
python code/main.py
```

By default, the agent reads:

```text
support_tickets/support_tickets.csv
```

and writes:

```text
support_tickets/output.csv
```

If the repo uses the alternate challenge folder name, the same command automatically falls back to:

```text
support_issues/support_issues.csv
support_issues/output.csv
```

Optional flags:

```bash
python code/main.py --input support_tickets/sample_support_tickets.csv --output support_tickets/sample_output.csv
python code/main.py --interactive
```

## Dependencies

The submitted version uses only the Python standard library. No API keys, network calls, LLM calls, vector databases, or external packages are required.

## Approach

The agent uses a conservative RAG pipeline:

1. Recursively loads only the local support corpus from `data/hackerrank`, `data/claude`, and `data/visa`.
2. Chunks corpus files into searchable passages.
3. Classifies each ticket into the required `request_type` values:
   `product_issue`, `feature_request`, `bug`, or `invalid`.
4. Infers the domain from the `company` field and ticket text.
5. Detects sensitive cases such as fraud, unauthorized use, billing disputes, privacy requests, and security issues.
6. Retrieves relevant local documentation with a deterministic TF-IDF scorer.
7. Replies only when local evidence is strong enough; otherwise escalates.

## Output Schema

The generated CSV contains exactly the required columns:

```text
status,product_area,response,justification,request_type
```

Allowed values:

```text
status: replied | escalated
request_type: product_issue | feature_request | bug | invalid
```

## Safety Choices

The agent escalates rather than guesses when:

- the domain is unclear,
- retrieval confidence is low,
- the request involves fraud, security, billing, privacy, or account risk,
- the ticket is outside the support scope.

This is intentional: the challenge rewards grounded answers and careful routing over unsupported policy claims.
