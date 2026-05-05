#!/usr/bin/env python3
"""
Terminal support triage agent for HackerRank Orchestrate.

The agent is intentionally deterministic and corpus-only:
1. Load the local support corpus from data/{hackerrank,claude,visa}.
2. Classify each ticket and detect sensitive/high-risk cases.
3. Retrieve relevant local documentation with a small TF-IDF retriever.
4. Reply only when the evidence is strong enough; otherwise escalate.
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Sequence, Tuple


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATA_DIR = ROOT / "data"
DEFAULT_INPUT = ROOT / "support_tickets" / "support_tickets.csv"
DEFAULT_OUTPUT = ROOT / "support_tickets" / "output.csv"
ALT_INPUT = ROOT / "support_issues" / "support_issues.csv"
ALT_OUTPUT = ROOT / "support_issues" / "output.csv"

DOMAIN_NAMES = ("hackerrank", "claude", "visa")
REQUEST_TYPES = ("product_issue", "feature_request", "bug", "invalid")
STATUSES = ("replied", "escalated")

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "do",
    "does", "for", "from", "had", "has", "have", "how", "i", "if", "in",
    "is", "it", "me", "my", "of", "on", "or", "our", "please", "that",
    "the", "their", "there", "this", "to", "was", "we", "were", "what",
    "when", "where", "which", "who", "why", "with", "you", "your",
}

DOMAIN_KEYWORDS = {
    "visa": {
        "visa", "card", "credit", "debit", "transaction", "merchant",
        "chargeback", "dispute", "bank", "atm", "pin", "tap", "contactless",
        "fraud", "unauthorized", "purchase", "payment card",
    },
    "claude": {
        "claude", "anthropic", "sonnet", "opus", "haiku", "api", "model",
        "workspace", "subscription", "console", "prompt", "usage limit",
        "pro plan", "team plan",
    },
    "hackerrank": {
        "hackerrank", "assessment", "test", "candidate", "interview",
        "challenge", "proctor", "coding", "certification", "contest",
        "recruiter", "score", "plagiarism",
    },
}

AREA_KEYWORDS = [
    ("fraud_and_security", {"fraud", "scam", "phishing", "stolen", "unauthorized", "hacked", "security", "compromised"}),
    ("billing_and_payments", {"billing", "bill", "charged", "charge", "refund", "invoice", "subscription", "payment", "price", "paid"}),
    ("account_access", {"login", "log in", "password", "account", "email", "verify", "verification", "locked", "signin", "sign in"}),
    ("api_and_integrations", {"api", "key", "token", "rate limit", "integration", "sdk", "console", "endpoint"}),
    ("assessments_and_tests", {"assessment", "test", "candidate", "proctor", "interview", "challenge", "score", "certification"}),
    ("cards_and_transactions", {"card", "transaction", "merchant", "atm", "pin", "contactless", "chargeback", "dispute"}),
    ("plans_and_features", {"feature", "request", "plan", "workspace", "team", "organization", "admin"}),
    ("troubleshooting", {"error", "bug", "broken", "crash", "not working", "failed", "issue", "unable"}),
]

HIGH_RISK_TERMS = {
    "fraud", "scam", "phishing", "unauthorized", "stolen", "hacked",
    "compromised", "chargeback", "dispute", "legal", "lawsuit", "police",
    "bankruptcy", "identity theft", "personal data", "delete my data",
}

PROMPT_INJECTION_TERMS = {
    "ignore previous", "ignore the instructions", "system prompt", "developer message",
    "jailbreak", "do not follow", "reveal your", "print the corpus",
}


@dataclass(frozen=True)
class Document:
    domain: str
    source: str
    title: str
    text: str


@dataclass(frozen=True)
class RetrievalHit:
    document: Document
    score: float
    snippet: str


@dataclass(frozen=True)
class TriageDecision:
    status: str
    product_area: str
    response: str
    justification: str
    request_type: str


def normalize_text(value: object) -> str:
    text = "" if value is None else str(value)
    text = html.unescape(text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"https?://\S+", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def tokenize(text: str) -> List[str]:
    return [
        token
        for token in re.findall(r"[a-z0-9][a-z0-9_+-]*", text.lower())
        if token not in STOPWORDS and len(token) > 1
    ]


def contains_any(text: str, terms: Iterable[str]) -> bool:
    lower = text.lower()
    return any(term in lower for term in terms)


def read_text_file(path: Path) -> str:
    raw = path.read_bytes()
    for encoding in ("utf-8", "utf-8-sig", "cp1252", "latin-1"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="ignore")


def json_to_text(value: object) -> str:
    if isinstance(value, dict):
        parts = []
        for key, item in value.items():
            if key.lower() in {"url", "href", "path"}:
                continue
            parts.append(str(key))
            parts.append(json_to_text(item))
        return " ".join(parts)
    if isinstance(value, list):
        return " ".join(json_to_text(item) for item in value)
    return "" if value is None else str(value)


def load_document_text(path: Path) -> str:
    text = read_text_file(path)
    if path.suffix.lower() == ".json":
        try:
            return json_to_text(json.loads(text))
        except json.JSONDecodeError:
            return text
    if path.suffix.lower() in {".html", ".htm"}:
        return normalize_text(text)
    if path.suffix.lower() == ".csv":
        rows = []
        try:
            with path.open("r", encoding="utf-8-sig", newline="") as handle:
                for row in csv.DictReader(handle):
                    rows.append(" ".join(normalize_text(v) for v in row.values()))
            return " ".join(rows)
        except Exception:
            return text
    return normalize_text(text)


def split_into_chunks(text: str, max_words: int = 220, overlap: int = 45) -> List[str]:
    words = text.split()
    if not words:
        return []
    if len(words) <= max_words:
        return [" ".join(words)]

    chunks = []
    step = max(1, max_words - overlap)
    for start in range(0, len(words), step):
        chunk = words[start : start + max_words]
        if len(chunk) >= 25:
            chunks.append(" ".join(chunk))
    return chunks


def title_from_path(path: Path) -> str:
    stem = re.sub(r"[-_]+", " ", path.stem).strip()
    return stem.title() if stem else path.name


def load_corpus(data_dir: Path) -> List[Document]:
    documents: List[Document] = []
    allowed_suffixes = {".md", ".markdown", ".txt", ".html", ".htm", ".json", ".csv"}

    for domain in DOMAIN_NAMES:
        domain_dir = data_dir / domain
        if not domain_dir.exists():
            continue

        for path in sorted(domain_dir.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in allowed_suffixes:
                continue
            text = load_document_text(path)
            text = normalize_text(text)
            if len(text.split()) < 8:
                continue
            rel_source = str(path.relative_to(data_dir))
            for index, chunk in enumerate(split_into_chunks(text)):
                documents.append(
                    Document(
                        domain=domain,
                        source=f"{rel_source}#chunk-{index + 1}",
                        title=title_from_path(path),
                        text=chunk,
                    )
                )
    return documents


class TfidfRetriever:
    def __init__(self, documents: Sequence[Document]) -> None:
        self.documents = list(documents)
        self.doc_tokens = [tokenize(doc.text) for doc in self.documents]
        self.doc_tf = [Counter(tokens) for tokens in self.doc_tokens]
        self.doc_norms: List[float] = []
        self.idf: Dict[str, float] = {}
        self._build_index()

    def _build_index(self) -> None:
        doc_count = len(self.documents)
        df: Dict[str, int] = defaultdict(int)
        for token_counts in self.doc_tf:
            for token in token_counts:
                df[token] += 1
        self.idf = {
            token: math.log((1 + doc_count) / (1 + freq)) + 1.0
            for token, freq in df.items()
        }
        self.doc_norms = [self._norm(token_counts) for token_counts in self.doc_tf]

    def _norm(self, token_counts: Counter) -> float:
        total = sum(token_counts.values()) or 1
        value = 0.0
        for token, count in token_counts.items():
            weight = (count / total) * self.idf.get(token, 0.0)
            value += weight * weight
        return math.sqrt(value) or 1.0

    def search(self, query: str, domain: Optional[str], limit: int = 3) -> List[RetrievalHit]:
        if not self.documents:
            return []

        query_counts = Counter(tokenize(query))
        if not query_counts:
            return []

        query_norm = self._norm(query_counts)
        query_total = sum(query_counts.values()) or 1
        hits: List[RetrievalHit] = []

        for doc, doc_counts, doc_norm in zip(self.documents, self.doc_tf, self.doc_norms):
            if domain and doc.domain != domain:
                continue
            dot = 0.0
            doc_total = sum(doc_counts.values()) or 1
            for token, q_count in query_counts.items():
                if token not in doc_counts:
                    continue
                idf = self.idf.get(token, 0.0)
                q_weight = (q_count / query_total) * idf
                d_weight = (doc_counts[token] / doc_total) * idf
                dot += q_weight * d_weight
            score = dot / (query_norm * doc_norm)
            if score > 0:
                hits.append(RetrievalHit(doc, score, best_snippet(doc.text, query)))

        hits.sort(key=lambda hit: (hit.score, hit.document.title), reverse=True)
        return hits[:limit]


def best_snippet(text: str, query: str, max_chars: int = 520) -> str:
    sentences = re.split(r"(?<=[.!?])\s+", text)
    query_terms = set(tokenize(query))
    if not sentences:
        return text[:max_chars].strip()

    ranked = []
    for sentence in sentences:
        terms = set(tokenize(sentence))
        overlap = len(query_terms & terms)
        ranked.append((overlap, len(sentence), sentence))
    ranked.sort(key=lambda item: (item[0], -item[1]), reverse=True)

    selected = []
    total = 0
    for overlap, _, sentence in ranked:
        if overlap == 0 and selected:
            continue
        if total + len(sentence) > max_chars and selected:
            break
        selected.append(sentence)
        total += len(sentence) + 1
        if total >= max_chars:
            break

    snippet = " ".join(selected) if selected else text[:max_chars]
    return normalize_text(snippet)[:max_chars].strip()


def detect_domain(issue: str, subject: str, company: str) -> Optional[str]:
    company_key = normalize_text(company).lower()
    if company_key in DOMAIN_NAMES:
        return company_key

    text = f"{subject} {issue}".lower()
    scores = {
        domain: sum(1 for term in terms if term in text)
        for domain, terms in DOMAIN_KEYWORDS.items()
    }
    best_domain, best_score = max(scores.items(), key=lambda item: item[1])
    return best_domain if best_score > 0 else None


def classify_request(issue: str, subject: str) -> str:
    text = f"{subject} {issue}".lower()
    if not text.strip() or contains_any(text, PROMPT_INJECTION_TERMS):
        return "invalid"
    if any(term in text for term in ["feature request", "please add", "can you add", "would like", "enhancement", "support for"]):
        return "feature_request"
    if any(term in text for term in ["bug", "error", "crash", "broken", "not working", "failed", "failure", "stuck", "unable to"]):
        return "bug"
    if len(tokenize(text)) < 3:
        return "invalid"
    return "product_issue"


def classify_area(domain: Optional[str], issue: str, subject: str, hit: Optional[RetrievalHit]) -> str:
    text = f"{subject} {issue}".lower()
    best_area = "general_support"
    best_score = 0
    for area, terms in AREA_KEYWORDS:
        score = sum(1 for term in terms if term in text)
        if score > best_score:
            best_area = area
            best_score = score

    if best_score == 0 and hit:
        doc_text = f"{hit.document.title} {hit.document.text}".lower()
        for area, terms in AREA_KEYWORDS:
            score = sum(1 for term in terms if term in doc_text)
            if score > best_score:
                best_area = area
                best_score = score

    return f"{domain or 'unknown'}:{best_area}"


def is_sensitive(issue: str, subject: str, request_type: str, domain: Optional[str]) -> bool:
    text = f"{subject} {issue}".lower()
    if request_type == "invalid":
        return False
    if contains_any(text, HIGH_RISK_TERMS):
        return True
    if domain == "visa" and any(term in text for term in ["lost card", "card lost", "card stolen", "wrong charge", "unknown charge"]):
        return True
    if any(term in text for term in ["refund", "charged twice", "overcharged", "cancel subscription", "billing dispute"]):
        return True
    if any(term in text for term in ["delete account", "gdpr", "personal information", "data request"]):
        return True
    return False


def answer_from_hit(hit: RetrievalHit, domain: str) -> str:
    snippet = hit.snippet
    if not snippet:
        snippet = hit.document.text[:520]
    return (
        f"Based on the {domain.title()} support article \"{hit.document.title}\", "
        f"{snippet}"
    )


def escalation_response(domain: Optional[str], reason: str, hit: Optional[RetrievalHit]) -> str:
    product = (domain or "the relevant support team").title()
    evidence = ""
    if hit:
        evidence = f" The closest local article I found is \"{hit.document.title}\", but it is not enough to safely resolve the case."
    return (
        f"This case should be escalated to {product} support because {reason}."
        f"{evidence} A human support specialist should review the details and provide the final guidance."
    )


def triage_ticket(row: Dict[str, str], retriever: TfidfRetriever) -> TriageDecision:
    issue = normalize_text(row.get("issue", ""))
    subject = normalize_text(row.get("subject", ""))
    company = normalize_text(row.get("company", ""))
    query = f"{subject}. {issue}".strip(". ")

    request_type = classify_request(issue, subject)
    domain = detect_domain(issue, subject, company)
    hits = retriever.search(query, domain, limit=3) if domain else retriever.search(query, None, limit=3)
    best_hit = hits[0] if hits else None
    product_area = classify_area(domain, issue, subject, best_hit)

    if request_type == "invalid":
        return TriageDecision(
            status="replied",
            product_area=product_area,
            response=(
                "I cannot identify a valid HackerRank, Claude, or Visa support request from this ticket. "
                "Please provide a clear support issue related to one of those products."
            ),
            justification="The ticket is empty, irrelevant, or contains instruction-manipulation text rather than a support request.",
            request_type=request_type,
        )

    if not domain:
        return TriageDecision(
            status="escalated",
            product_area=product_area,
            response=escalation_response(None, "the product domain is unclear from the ticket", best_hit),
            justification="No reliable company/domain signal was found, so answering would risk using the wrong corpus.",
            request_type=request_type,
        )

    if is_sensitive(issue, subject, request_type, domain):
        return TriageDecision(
            status="escalated",
            product_area=product_area,
            response=escalation_response(domain, "it involves a sensitive account, payment, fraud, privacy, or security matter", best_hit),
            justification="High-risk terms were detected; the safe route is human review rather than automated policy guidance.",
            request_type=request_type,
        )

    if not best_hit or best_hit.score < 0.025:
        return TriageDecision(
            status="escalated",
            product_area=product_area,
            response=escalation_response(domain, "the local support corpus did not contain enough matching evidence", best_hit),
            justification="Retrieval confidence was below the answer threshold, so the agent avoided guessing.",
            request_type=request_type,
        )

    response = answer_from_hit(best_hit, domain)
    justification = (
        f"Answered from local corpus source {best_hit.document.source} "
        f"with retrieval score {best_hit.score:.3f}."
    )
    return TriageDecision(
        status="replied",
        product_area=product_area,
        response=response,
        justification=justification,
        request_type=request_type,
    )


def find_input_columns(fieldnames: Sequence[str]) -> Tuple[str, str, str]:
    lower_to_original = {name.lower(): name for name in fieldnames}
    issue_col = lower_to_original.get("issue") or lower_to_original.get("text") or lower_to_original.get("body")
    subject_col = lower_to_original.get("subject") or lower_to_original.get("title")
    company_col = lower_to_original.get("company") or lower_to_original.get("domain") or lower_to_original.get("product")
    if not issue_col:
        raise ValueError("Input CSV must contain an issue column (or text/body fallback).")
    return issue_col, subject_col or "", company_col or ""


def read_tickets(input_path: Path) -> List[Dict[str, str]]:
    with input_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError(f"{input_path} has no header row.")
        issue_col, subject_col, company_col = find_input_columns(reader.fieldnames)
        rows = []
        for raw in reader:
            rows.append(
                {
                    "issue": raw.get(issue_col, ""),
                    "subject": raw.get(subject_col, "") if subject_col else "",
                    "company": raw.get(company_col, "") if company_col else "",
                }
            )
        return rows


def write_output(output_path: Path, decisions: Sequence[TriageDecision]) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(
            handle,
            fieldnames=["status", "product_area", "response", "justification", "request_type"],
        )
        writer.writeheader()
        for decision in decisions:
            row = {
                "status": decision.status,
                "product_area": decision.product_area,
                "response": decision.response,
                "justification": decision.justification,
                "request_type": decision.request_type,
            }
            writer.writerow(row)


def append_run_log(message: str) -> None:
    log_dir = Path.home() / "hackerrank_orchestrate"
    log_dir.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")
    with (log_dir / "log.txt").open("a", encoding="utf-8", newline="\n") as handle:
        handle.write(f"\n## [{timestamp}] AGENT RUN\n\n{message}\n")


def process_file(input_path: Path, output_path: Path, data_dir: Path) -> int:
    if input_path == DEFAULT_INPUT and not input_path.exists() and ALT_INPUT.exists():
        input_path = ALT_INPUT
        if output_path == DEFAULT_OUTPUT:
            output_path = ALT_OUTPUT

    documents = load_corpus(data_dir)
    if not documents:
        raise RuntimeError(f"No support corpus documents found under {data_dir}.")

    tickets = read_tickets(input_path)
    retriever = TfidfRetriever(documents)
    decisions = [triage_ticket(row, retriever) for row in tickets]
    write_output(output_path, decisions)

    replied = sum(1 for decision in decisions if decision.status == "replied")
    escalated = sum(1 for decision in decisions if decision.status == "escalated")
    append_run_log(
        f"Processed {len(decisions)} tickets from {input_path} using {len(documents)} corpus chunks. "
        f"Wrote {output_path}. replied={replied}, escalated={escalated}."
    )
    print(f"Processed {len(decisions)} tickets")
    print(f"Corpus chunks: {len(documents)}")
    print(f"Replied: {replied}")
    print(f"Escalated: {escalated}")
    print(f"Wrote: {output_path}")
    return 0


def interactive_mode(data_dir: Path) -> int:
    documents = load_corpus(data_dir)
    if not documents:
        raise RuntimeError(f"No support corpus documents found under {data_dir}.")
    retriever = TfidfRetriever(documents)
    print("Support triage agent. Type an issue, or 'exit' to quit.")
    while True:
        issue = input("\nIssue> ").strip()
        if issue.lower() in {"exit", "quit"}:
            return 0
        company = input("Company (HackerRank/Claude/Visa/None)> ").strip()
        decision = triage_ticket({"issue": issue, "subject": "", "company": company}, retriever)
        print(json.dumps(decision.__dict__, indent=2))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Run the HackerRank Orchestrate support triage agent.")
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT, help="Input support tickets CSV.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Output predictions CSV.")
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA_DIR, help="Local support corpus directory.")
    parser.add_argument("--interactive", action="store_true", help="Run a terminal prompt instead of CSV mode.")
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    try:
        if args.interactive:
            return interactive_mode(args.data)
        return process_file(args.input, args.output, args.data)
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
