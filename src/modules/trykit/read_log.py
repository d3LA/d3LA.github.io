"""Reads what someone pasted with the triage kit and returns one answer for the drawing.

The kit makes every call. This file only finds out which tool printed the text,
and it can read a health list or a wiring list on its own.
"""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

from gpu_triage.cli import build_parser
from gpu_triage.completeness import gpu_count_findings, node_verdict
from gpu_triage.engine import build_report
from gpu_triage.errors import ParseError
from gpu_triage.models import NodeVerdict
from gpu_triage.nvlink import build_nvlink_report
from gpu_triage.nvlink_parser import parse_nvlink
from gpu_triage.nvlink_report import render_nvlink_human, render_nvlink_json
from gpu_triage.pci_parser import compare_nics, parse_lspci
from gpu_triage.query_parser import parse_attached, parse_query
from gpu_triage.report import _finding, render_human, report_to_dict
from gpu_triage.thermal_ecc import classify_gpus
from gpu_triage.throttle import build_throttle_report
from gpu_triage.throttle_parser import parse_telemetry_csv
from gpu_triage.throttle_report import render_throttle_human, throttle_report_to_dict
from gpu_triage.topo_parser import parse_topo
from gpu_triage.topology import classify_topology

COLOR = re.compile(r"\x1b\[[0-9;]*m")
METRICS = (
    "gpu_temp_c",
    "power_draw_w",
    "power_limit_w",
    "volatile_dram_uncorrectable",
    "aggregate_dram_uncorrectable",
    "remapped_rows_uncorrectable",
    "remapping_failure",
)
NODE = "your-server"


def split_parts(text: str) -> dict[str, list[str]]:
    """Cut the text where another tool starts to print."""
    parts: dict[str, list[list[str]]] = {"health": [], "wiring": [], "links": [], "hour": []}
    kind = None
    last_gpu = -1
    for line in COLOR.sub("", text).replace("\r", "").split("\n"):
        new = None
        gpu = re.match(r"GPU (\d+): ", line)
        if "NVSMI LOG" in line:
            new = "health"
        elif re.match(r"\s+GPU0\b", line):
            new = "wiring"
        elif gpu and (kind != "links" or int(gpu[1]) <= last_gpu):
            new = "links"
        elif line.count(",") >= 4 and "temperature" in line and "clocks" in line:
            new = "hour"
        if gpu:
            last_gpu = int(gpu[1])
        if new:
            kind = new
            parts[kind].append([])
        if kind:
            parts[kind][-1].append(line)
    found = {name: ["\n".join(lines) + "\n" for lines in blocks] for name, blocks in parts.items()}
    # `nvlink -e` prints the error counters of the reading before it.
    readings: list[str] = []
    for block in found["links"]:
        if readings and "Error" in block and "GB/s" not in block:
            readings[-1] += block
        else:
            readings.append(block)
    found["links"] = readings
    return found


def _gpus(gpus: list[dict]) -> list[dict]:
    keep = ("index", "status", "reasons")
    return [
        {**{key: gpu[key] for key in keep}, **{key: gpu["metrics"].get(key) for key in METRICS}}
        for gpu in gpus
    ]


def answer(
    health: str | None = None,
    wiring: str | None = None,
    links: list[str] | None = None,
    hour: str | None = None,
    pci=None,
    seconds: float | None = None,
) -> dict:
    """Run the kit on every part that is there."""
    out: dict = {"health": None, "wiring": None, "links": None, "hour": None, "report": []}
    # An empty log still goes to the kit, which refuses it. Only None means that a log was not given.
    if health is not None and wiring is not None:
        report = build_report(NODE, health, wiring, pci)
        full = report_to_dict(report)
        out["health"] = {"verdict": full["verdict"], "gpus": _gpus(full["gpus"]), "findings": full["findings"]}
        out["wiring"] = full["topology"]
        out["report"].append(render_human(report))
    elif health is not None:
        records = parse_query(health)
        gpus = classify_gpus(records)
        findings = gpu_count_findings(records, parse_attached(health), len(records))
        statuses = ["FAIL" if gpu.status.value.startswith("DRAIN") else gpu.status.value for gpu in gpus]
        verdict = node_verdict(statuses + [str(finding.severity) for finding in findings])
        shown = [
            {"index": gpu.index, "status": gpu.status.value, "reasons": gpu.reasons, "metrics": gpu.metrics}
            for gpu in gpus
        ]
        out["health"] = {
            "verdict": NodeVerdict(verdict).value,
            "gpus": _gpus(shown),
            "findings": [_finding(finding) for finding in findings],
        }
        out["report"].append(
            "\n".join(f"GPU {gpu.index}  {gpu.status.value}  {'; '.join(gpu.reasons)}" for gpu in gpus) + "\n"
        )
    elif wiring is not None:
        topology = classify_topology(parse_topo(wiring), pci)
        out["wiring"] = {
            "status": topology.status,
            "findings": [_finding(finding) for finding in topology.findings],
            "rail_map": topology.rail_map,
        }
        out["report"].append(
            "\n".join(f"[{finding.code}] {finding.message}" for finding in topology.findings) + "\n"
        )
    if links:
        readings = [parse_nvlink(text) for text in links[:2]]
        second = readings[1] if len(readings) > 1 else None
        report = build_nvlink_report(NODE, readings[0], second, seconds if second else None, None)
        full = json.loads(render_nvlink_json(report))
        out["links"] = {key: full[key] for key in ("verdict", "readings", "gpus", "findings")}
        out["report"].append(render_nvlink_human(report))
    if hour is not None:
        rows = parse_telemetry_csv(hour)
        report = build_throttle_report(rows)
        full = throttle_report_to_dict(report)
        head, *body = [row for row in csv.reader(hour.splitlines()) if row]
        names = [name.strip().lower() for name in head]
        at = next((names.index(name) for name in ("index", "gpu_index") if name in names), None)
        gpu = body[0][at].strip() if at is not None and at < len(body[0]) else ""
        keep = ("temperature_gpu_c", "power_draw_w", "power_limit_w", "clocks_sm_mhz")
        slim = [
            {**{key: sample[key] for key in keep}, "classification": sample["classification"]}
            for sample in full["samples"]
        ]
        worst = full["worst_classification"]
        bad = [sample for sample in slim if sample["classification"] == worst]
        good = [sample for sample in slim if sample["classification"] == "HEALTHY"]
        out["hour"] = {
            "gpu": int(gpu) if gpu.isdigit() else None,
            "verdict": full["verdict"],
            "worst": worst,
            "drain": any(window["action"] == "DRAIN" for window in full["incident_windows"]),
            "readings": full["sample_count"],
            "now": min(bad, key=lambda sample: sample["clocks_sm_mhz"]) if bad else slim[-1],
            "before": good[0] if good else None,
            "why": full["triage_steps"].get("UNKNOWN", {}).get("summary"),
        }
        out["report"].append(render_throttle_human(report))
    out["report"] = "\n".join(out["report"])
    return out


def read_log(text: str) -> str:
    parts = split_parts(text)
    if not any(parts.values()):
        return json.dumps({"problem": "not-a-log"})
    try:
        found = answer(
            health=parts["health"][0] if parts["health"] else None,
            wiring=parts["wiring"][0] if parts["wiring"] else None,
            links=parts["links"],
            hour=parts["hour"][0] if parts["hour"] else None,
        )
    except ParseError as error:
        return json.dumps({"problem": str(error)})
    return json.dumps(found)


def look(argv: list[str]) -> dict:
    """The same answer for a command and the files it names."""

    def text(path: str | None) -> str | None:
        return Path(path).read_text(encoding="utf-8") if path else None

    args = build_parser().parse_args(argv)
    try:
        if args.command == "throttle":
            return answer(hour=text(args.csv_path))
        if args.command == "nvlink":
            return answer(links=[text(path) for path in (args.first, args.second) if path], seconds=args.seconds)
        pci = None
        if args.pci and args.pci_baseline:
            pci = compare_nics(parse_lspci(text(args.pci_baseline)), parse_lspci(text(args.pci)))
        return answer(health=text(args.query), wiring=text(args.topo), pci=pci)
    except ParseError as error:
        return {"problem": str(error)}


def look_json(argv) -> str:
    return json.dumps(look(list(argv)))
