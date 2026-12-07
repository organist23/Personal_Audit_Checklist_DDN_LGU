"""Builds src/data/seed.json from ATTENDANCE DAILY MONITORING SHEETS.xlsx.

Usage: python -I scripts/build_seed.py "<path to xlsx>"
"""
import json
import pathlib
import re
import sys

import openpyxl

STATUSES = ["PERMANENT", "CO-TERMINOUS", "CASUAL", "CONTRACT", "JOB ORDER"]
# These tabs' "LGU/Office:" headers are copy-paste errors (they say GSO and LCR).
NAME_FROM_TAB = {"RHU", "SUB OFFICE"}


def main(xlsx: str) -> None:
    wb = openpyxl.load_workbook(xlsx, data_only=True)
    offices = []
    for ws in wb.worksheets:
        name, employees, in_table, seen = ws.title.strip(), [], False, set()
        for row in ws.iter_rows(values_only=True):
            a, b, c = (row + (None, None, None))[:3]
            if isinstance(a, str) and a.startswith("LGU/Office:") and ws.title not in NAME_FROM_TAB:
                name = a.split(":", 1)[1].strip()
            if a == "No.":
                in_table = True
                continue
            if isinstance(a, str) and "Daily Summary" in a:
                break
            if in_table and isinstance(b, str) and b.strip():
                emp_name = re.sub(r"\s+", " ", b.strip())
                status = (c.strip().upper() if isinstance(c, str) and c.strip() and c.strip() != "☐" else "JOB ORDER")
                assert status in STATUSES, (ws.title, emp_name, status)
                if (emp_name, status) in seen:
                    print(f"  duplicate dropped: {name} / {emp_name}")
                    continue
                seen.add((emp_name, status))
                employees.append({"name": emp_name, "status": status})
        offices.append({"name": name, "employees": employees})

    out = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "seed.json"
    out.write_text(json.dumps({"statuses": STATUSES, "offices": offices}, indent=1, ensure_ascii=False), encoding="utf-8")
    for o in offices:
        print(f"{o['name']}: {len(o['employees'])}")
    print("TOTAL", sum(len(o["employees"]) for o in offices))
    print("No middle initial:")
    for o in offices:
        for e in o["employees"]:
            if not re.search(r"\b[A-Z]{1,2}\.", e["name"]):
                print(f"  {o['name']}: {e['name']}")


if __name__ == "__main__":
    main(sys.argv[1])
