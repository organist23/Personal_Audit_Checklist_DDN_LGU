"""Builds src/data/seed.json, the starting Offices and Employees loaded once into a new database.

Usage: python -I scripts/build_seed.py "<ATTENDANCE DAILY MONITORING SHEETS.xlsx>" "<LIST OF EMPLOYEES (JO,COS) JAN 2026.xlsx>"

- Offices: the attendance file's 21 tabs in tab order, then any new OFFICE ASSIGNMENT from the 2026 list.
- Permanent, Co-terminous, Casual and Contract Employees: from the attendance file.
- Job Order Employees: only from the 2026 list's OCTOBER tab, with Position (user decision 2026-12-07).
"""
import json
import pathlib
import re
import sys

import openpyxl

STATUSES = ["PERMANENT", "CO-TERMINOUS", "CASUAL", "CONTRACT", "JOB ORDER"]
# These tabs' "LGU/Office:" headers are copy-paste errors (they say GSO and LCR).
NAME_FROM_TAB = {"RHU", "SUB OFFICE"}
LIST_TAB = "OCTOBER"
# The 2026 list's spellings of Offices the attendance file already has (user decision 2026-12-07).
OFFICE_ALIAS = {
    "MAYORS OFFICE": "MAYOR'S OFFICE",
    "MHO": "RHU",
    "MTO/MARKET": "MARKET",
    "MCRO": "LCR",
    "DILG": "DTI,PNP,DILG",
}
EXT = {"JR": "JR.", "SR": "SR.", "II": "II", "III": "III", "IV": "IV"}


def clean(v) -> str:
    return re.sub(r"\s+", " ", str(v)).strip().upper() if v is not None else ""


def attendance(xlsx: str) -> list:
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
                status = c.strip().upper() if isinstance(c, str) and c.strip() and c.strip() != "☐" else "JOB ORDER"
                assert status in STATUSES, (ws.title, emp_name, status)
                if (emp_name, status) in seen:
                    continue
                seen.add((emp_name, status))
                employees.append({"name": emp_name, "status": status})
        offices.append({"name": name, "employees": employees})
    return offices


def job_orders(xlsx: str) -> tuple[list, list]:
    """Rows of the 2026 list's tab as (office, employee), and rows left out for having no Office."""
    ws = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)[LIST_TAB]
    rows, skipped = [], []
    for r in ws.iter_rows(values_only=True):
        r = list(r) + [None] * 13
        # Data rows start with their number: No., Last, First, Middle, Ext, Position, Rate, From, To, Office, Fund, Station, Contract.
        if not isinstance(r[0], (int, float)) or not isinstance(r[1], str):
            continue
        last, first, middle, ext = clean(r[1]), clean(r[2]), clean(r[3]).rstrip("."), clean(r[4]).rstrip(".")
        office = clean(r[9])
        if not office:
            skipped.append(f"{first} {middle} {last}".replace("  ", " "))
            continue
        rows.append((
            OFFICE_ALIAS.get(office, office),
            {
                "last": last,
                "first": first,
                "middle": "" if middle == "N/A" else middle,
                "ext": EXT.get(ext, ""),
                "position": clean(r[5]),
                "status": "JOB ORDER",
            },
        ))
    return rows, skipped


def main(attendance_xlsx: str, list_xlsx: str) -> None:
    offices = attendance(attendance_xlsx)
    for o in offices:
        o["employees"] = [e for e in o["employees"] if e["status"] != "JOB ORDER"]
    by_name = {o["name"]: o for o in offices}
    rows, skipped = job_orders(list_xlsx)
    for office, e in rows:
        if office not in by_name:
            by_name[office] = {"name": office, "employees": []}
            offices.append(by_name[office])
        by_name[office]["employees"].append(e)

    out = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "seed.json"
    out.write_text(json.dumps({"statuses": STATUSES, "offices": offices}, indent=1, ensure_ascii=False), encoding="utf-8")
    for o in offices:
        print(f"{o['name']}: {len(o['employees'])}")
    print("TOTAL", sum(len(o["employees"]) for o in offices))
    print(f"Left out, no OFFICE ASSIGNMENT in {LIST_TAB}:", *skipped, sep="\n  ")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
