"""Write Python engine answers so the site can prove it matches."""

from __future__ import annotations

import json
import sys
from datetime import timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2] / "codebase" / "adaptive-temporal-rag"
sys.path.insert(0, str(ROOT))

from src.team_memory import DEFAULT_REFERENCE, TeamMemory, _parse_iso  # noqa: E402

PHRASE = {
    "deploy_window": "deploy window",
    "sla_target": "SLA target",
    "retention_period": "retention period",
    "rollback_owner": "rollback owner",
    "escalation_channel": "escalation channel",
    "approval_required": "approval required",
    "rotation_length": "rotation length",
    "primary_tool": "primary tool",
}

OUT = Path(__file__).resolve().parents[1] / "data" / "parity.json"
GROUND = json.loads((ROOT / "data" / "kestrel" / "ground_truth.json").read_text(encoding="utf-8"))
MEMORY = TeamMemory.from_kestrel(ROOT / "data" / "kestrel")


def long_date(day) -> str:
    return f"{day.day} {day.strftime('%B')} {day.year}"


def questions() -> list[str]:
    found = [
        "What is Docker?",
        "What is Kubernetes?",
        "How many hours are in a day?",
        "",
        "   ",
        "What is Docker now?",
        "What happened in March 2020?",
        "What is the deploy window for payments-api now?",
        "what is the SLA target for payments api now?",
        "WHAT IS THE DEPLOY WINDOW FOR PAYOUTS-API NOW?",
        "What's the process now?",
        "What is the deploy window now?",
        "What is the deploy window for payments-api and payouts-api now?",
        "What is the deploy window for ledger-db and ledger-cache now?",
        "What is the SLA target for ledger-db now?",
        "What was the deploy window for payments-api on 31 February 2026?",
        "What was the deploy window for payments-api on 29 February 2025?",
        "What was the deploy window for payments-api on 29 February 2024?",
        "What is the deploy window for payments-api on 1 December 2026?",
        "What was the deploy window for payments-api last March?",
        "What was the deploy window for payments-api in June 2024?",
        "What was the deploy window for payments-api in 2024?",
        "What was the rollback owner for ledger-db last November?",
        "Who may approve expense reimbursement now?",
        "How did we handle the payments outage INC-0412?",
        "How did we handle the outage last March?",
        "How did we handle the cloud migration for corp-vpn?",
        "How did we handle the ledger split?",
        "How did we handle the reorganization?",
        "What was the deploy window for payments-api during the reorg?",
        "What was the primary tool for corp-vpn on 1 June 2023?",
        "What was the primary tool for corp-vpn on 1 July 2023?",
        "What was the primary tool for corp-vpn in May 2026?",
        "What was the deploy window for payouts-api on 15 August 2022?",
        "What was the deploy window for payouts-api on 16 August 2022?",
        "What was the deploy window for payments-api on 16 August 2022?",
        "What was the retention period for ledger-cache on 19 November 2023?",
        "What was the retention period for expense-reimbursement on 15 November 2026?",
        "What was the retention period for expense-reimbursement on 16 November 2026?",
        "What was the retention period for expense-reimbursement on 20 November 2026?",
        "What was the retention period for ledger-db on 20 November 2026?",
        "Who is the rollback owner for risk-engine on 31 October 2026?",
        "Who is the rollback owner for risk-engine on 1 November 2026?",
        "What was the approval required for code-review-policy on 1 March 2026?",
        "What was the approval required for code-review-policy on 2 March 2026?",
        "What was the primary tool for code-review-policy on 31 August 2026?",
        "What was the primary tool for code-review-policy on 1 September 2026?",
        "What was the primary tool for password-manager on 7 April 2026?",
        "What was the primary tool for password-manager on 8 April 2026?",
        "What was the SLA target for payouts-api on 31 August 2026?",
        "What was the SLA target for payouts-api on 1 September 2026?",
        "What was the approval required for expense-reimbursement on 1 September 2022?",
        "What was the escalation channel for oncall-rotation on 19 August 2026?",
        "What was the deploy window for payments-api on 29 November 2026?",
        "What was the SLA target for payments-api on 10 July 2023?",
        "What is the deploy window for payments-api on 1 June 2023?",
    ]
    for entity in GROUND["entities"]:
        for attribute in entity["attributes"]:
            phrase = PHRASE[attribute["attribute"]]
            found.append(f"What is the {phrase} for {entity['entity_id']} now?")
            for index, version in enumerate(attribute["versions"]):
                start = _parse_iso(version["valid_from"])
                end = _parse_iso(version["valid_to"]) if version["valid_to"] else DEFAULT_REFERENCE
                days = {start, end, start - timedelta(days=1)}
                if index:
                    days.add(start + (end - start) // 2)
                for day in sorted(days):
                    found.append(f"What was the {phrase} for {entity['entity_id']} on {long_date(day)}?")
                    found.append(f"What was the {phrase} for {entity['entity_id']} on {day.isoformat()}?")
    return found


def row(question: str) -> dict:
    answer = MEMORY.ask(question)
    return {
        "question": question,
        "skipped": answer.skipped,
        "mode": answer.mode,
        "answer": answer.answer,
        "entity_id": answer.entity_id,
        "attribute": answer.attribute,
        "as_of": answer.as_of,
        "chosen_doc_id": answer.chosen_doc_id,
        "chosen_edited": answer.chosen_edited,
        "chosen_source": answer.chosen_source,
        "note": answer.note,
        "text": answer.text,
        "flagged": [
            {"doc_id": item.doc_id, "value": item.value, "edited": item.edited, "reason": item.reason}
            for item in answer.flagged_older
        ],
    }


def main() -> None:
    seen: set[str] = set()
    rows = []
    for question in questions():
        if question in seen:
            continue
        seen.add(question)
        rows.append(row(question))
    OUT.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {len(rows)} to {OUT}")


if __name__ == "__main__":
    main()
