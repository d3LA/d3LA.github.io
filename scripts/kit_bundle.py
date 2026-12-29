"""Copies the triage kit into the site, so visitors can run it in the browser.

    python3 scripts/kit_bundle.py export <kit clone> [commit]
    python3 scripts/kit_bundle.py check <kit clone>

`export` reads one commit of the kit, `origin/main` by default. It writes the
code and the sample files to src/data/kit-bundle.json. It also runs every
sample with normal Python and saves the output in scripts/kit-expected.json,
so `npm run verify` can compare it with what the browser prints.

`check` does the same for the commit named in the bundle and fails when a file
differs. The clone itself is only read.
"""

from __future__ import annotations

import io
import json
import os
import re
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
SAMPLES = SITE / "src/modules/trykit/samples.json"
BUNDLE = SITE / "src/data/kit-bundle.json"
EXPECTED = SITE / "scripts/kit-expected.json"
KIT = "https://github.com/d3LA/gpu-node-triage-kit"


def git(clone: Path, *args: str) -> bytes:
    return subprocess.run(["git", "-C", str(clone), *args], check=True, capture_output=True).stdout


def input_files(argv: list[str]) -> list[str]:
    return [arg for arg in argv if arg.startswith("fixtures/")]


def apply_edit(text: str, edit: dict) -> str:
    """The same rule as applyEdit in src/modules/trykit/edits.ts."""
    start = text.find(edit["after"]) if "after" in edit else 0
    at = text.find(edit["find"], start) if start >= 0 else -1
    if at < 0:
        raise SystemExit(f"FAIL  a change looks for text that is not in the file: {edit['find']!r}")
    if edit.get("all"):
        return text.replace(edit["find"], edit["replace"])
    return text[:at] + edit["replace"] + text[at + len(edit["find"]) :]


def run(kit: Path, argv: list[str], files: dict[str, str]) -> dict:
    for path, text in files.items():
        (kit / path).write_text(text, encoding="utf-8")

    def once(*extra: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, "-m", "gpu_triage", *argv, *extra],
            cwd=kit,
            env={**os.environ, "PYTHONPATH": "src", "PYTHONDONTWRITEBYTECODE": "1"},
            capture_output=True,
            text=True,
        )

    report, as_json = once(), once("--json")
    if "Traceback" in report.stderr + as_json.stderr:
        raise SystemExit(f"FAIL  the kit crashed on {argv}:\n{report.stderr}{as_json.stderr}")
    return {
        "code": report.returncode,
        "report": report.stdout + report.stderr,
        "json": as_json.stdout + as_json.stderr,
    }


def build(clone: Path, commit: str) -> dict[Path, str]:
    samples = json.loads(SAMPLES.read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory() as folder:
        kit = Path(folder)
        with tarfile.open(fileobj=io.BytesIO(git(clone, "archive", commit))) as archive:
            archive.extractall(kit, filter="data")

        # The fault library builds sample output for tests. The command line does not use it.
        code = {
            path.relative_to(kit).as_posix(): path.read_text(encoding="utf-8")
            for path in sorted((kit / "src/gpu_triage").glob("*.py"))
        }
        names = sorted({name for sample in samples for name in input_files(sample["argv"])})
        files = {name: (kit / name).read_text(encoding="utf-8") for name in names}

        expected = {}
        for sample in samples:
            inputs = input_files(sample["argv"])
            if any(sample.get("look", "") not in files[name] for name in inputs):
                raise SystemExit(f"FAIL  {sample['id']} opens at text that is not in every file: {sample['look']!r}")
            expected[sample["id"]] = run(kit, sample["argv"], {name: files[name] for name in inputs})
            for index, change in enumerate(sample["changes"]):
                changed = {name: files[name] for name in inputs}
                for edit in change["edits"]:
                    name = inputs[edit["file"]]
                    changed[name] = apply_edit(changed[name], edit)
                expected[f"{sample['id']}/{index}"] = run(kit, sample["argv"], changed)
                for name in inputs:
                    (kit / name).write_text(files[name], encoding="utf-8")

    def text(data: dict) -> str:
        return json.dumps(data, indent=1, ensure_ascii=False) + "\n"

    return {
        BUNDLE: text({"commit": commit, "url": f"{KIT}/tree/{commit}", "code": code, "files": files}),
        EXPECTED: text({"commit": commit, "runs": expected}),
    }


def main() -> None:
    if len(sys.argv) not in (3, 4) or sys.argv[1] not in ("export", "check"):
        raise SystemExit(__doc__)
    action, clone = sys.argv[1], Path(sys.argv[2])
    if action == "export":
        wanted = sys.argv[3] if len(sys.argv) == 4 else "origin/main"
        commit = git(clone, "rev-parse", f"{wanted}^{{commit}}").decode().strip()
    else:
        commit = json.loads(BUNDLE.read_text(encoding="utf-8"))["commit"]
    # Checked before any kit code runs.
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise SystemExit(f"FAIL  not a full commit id: {commit}")
    try:
        git(clone, "merge-base", "--is-ancestor", commit, "origin/main")
    except subprocess.CalledProcessError:
        raise SystemExit(f"FAIL  kit commit {commit} is not on the kit's main branch") from None

    result = build(clone, commit)
    runs = len(json.loads(result[EXPECTED])["runs"])
    if action == "export":
        for path, text in result.items():
            path.write_text(text, encoding="utf-8")
        print(f"Copied the kit at {commit[:7]} and saved the output of {runs} runs")
        return
    stale = [path.relative_to(SITE) for path, text in result.items() if path.read_text(encoding="utf-8") != text]
    if stale:
        raise SystemExit(f"FAIL  {' and '.join(map(str, stale))} do not match the kit. Export them again.")
    print(f"PASS  the kit copy and the output of {runs} runs match the kit at {commit[:7]}")


if __name__ == "__main__":
    main()
