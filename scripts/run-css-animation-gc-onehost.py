"""One runner, default four cases or one declared --case, each `pnpm test` once.

No browser or production options change. Nonzero test exits are retained while
later cases proceed; identity/restore/cleanup failures stop the experiment.
"""
from pathlib import Path
from zipfile import ZipFile
import ast
import argparse
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import time

CASES = (("01-unpatched-hook0", "0", "0"),
         ("02-patched-hook0", "1", "0"),
         ("03-unpatched-hook1", "0", "1"),
         ("04-patched-hook1", "1", "1"))
TOOL = "scripts/css-animation-gc-witness/firefox-gc-reference-probe.py"
CLEAN_PATHS = ("node_modules/.vite", "node_modules/.vite-temp", ".vitest/attachments")
INPUT_PATHS = ("src", "test", "scripts", "vitest.browser.config.mts",
               "playwright.config.ts", "rollup.config.js", "tsconfig.json",
               "tsconfig.browser-tests.json", "eslint.config.mjs", "package.json",
               "pnpm-lock.yaml", ".github/workflows/css-animation-gc-witness.yml")


def utc():
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def sha(data):
    return hashlib.sha256(data).hexdigest()


def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2) + "\n")


def clean_generated(root):
    # Refuse aliases; only these exact generated paths may be removed. Never
    # remove node_modules itself, its .pnpm packages/store, source, or coverage.
    paths = [root / name for name in CLEAN_PATHS]
    for path in paths:
        if any(parent.is_symlink() for parent in (path, *path.parents)
               if parent == root or root in parent.parents):
            raise RuntimeError("Generated cache path is a symlink: " + str(path))
        if path.exists() and not path.is_dir():
            raise RuntimeError("Generated cache path is not a directory: " + str(path))
    for path in paths:
        if path.exists():
            shutil.rmtree(path)
    return list(CLEAN_PATHS)


def archive_attachments(root, folder):
    source = root / ".vitest/attachments"
    if source.exists():
        if source.is_symlink() or any(p.is_symlink() for p in source.rglob("*")):
            raise RuntimeError("Refuse to follow an attachment symlink")
        shutil.copytree(source, folder / "attachments")


def stage_receipt(log):
    text = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", log.read_text(errors="replace")) if log.exists() else ""
    starts = list(re.finditer(r"^> \S+ test:(coverage|browser:source)(?:\s|$)", text, re.M))
    stages = {name: {"started": False, "terminalTestsLine": None}
              for name in ("coverage", "browser:source")}
    for index, match in enumerate(starts):
        section = text[match.end():starts[index + 1].start() if index + 1 < len(starts) else len(text)]
        counts = re.findall(r"^\s*Tests\s+(.+)$", section, re.M)
        stages[match[1]] = {"started": True, "terminalTestsLine": counts[-1].strip() if counts else None}
    return stages


def observer_constants(source):
    """Read the copied installer's declared data; never execute its code."""
    entries = {"runtime_entry", "parent_entry", "handler_entry"}
    allowed = entries | {"expected_omni", "expected"}
    strings, expected = {}, None
    for node in ast.parse(source).body:
        if isinstance(node, (ast.AnnAssign, ast.AugAssign)) and isinstance(node.target, ast.Name) and node.target.id in allowed:
            raise RuntimeError("Unsupported observer constant assignment")
        if not isinstance(node, ast.Assign):
            continue
        names = [target.id for target in node.targets if isinstance(target, ast.Name)]
        if not allowed.intersection(names):
            continue
        if len(node.targets) != 1 or len(names) != 1:
            raise RuntimeError("Unsupported observer constant assignment")
        name = names[0]
        if name == "expected":
            if expected is not None or set(strings) != entries | {"expected_omni"}:
                raise RuntimeError("Missing, duplicate or late observer bindings")
            if not isinstance(node.value, ast.Dict) or len(node.value.keys) != 3:
                raise RuntimeError("Expected exactly three observer source entries")
            expected = {}
            for key, value in zip(node.value.keys, node.value.values):
                if not isinstance(key, ast.Name) or key.id not in entries:
                    raise RuntimeError("Unknown observer source entry name")
                if not isinstance(value, ast.Constant) or not isinstance(value.value, str) or not re.fullmatch(r"[0-9a-f]{64}", value.value):
                    raise RuntimeError("Observer source SHA must be a literal SHA256")
                entry = strings[key.id]
                if entry in expected:
                    raise RuntimeError("Duplicate observer source entry")
                expected[entry] = value.value
        else:
            if name in strings or expected is not None or not isinstance(node.value, ast.Constant) or not isinstance(node.value.value, str):
                raise RuntimeError("Observer bindings must be unique literal strings")
            strings[name] = node.value.value
    if expected is None or len(expected) != 3 or not re.fullmatch(r"[0-9a-f]{64}", strings.get("expected_omni", "")):
        raise RuntimeError("Incomplete observer constants")
    return {"expected_omni": strings["expected_omni"], "expected": expected}


class Executor:
    def __init__(self, root):
        self.root = root

    def command(self, args, env, log):
        log.parent.mkdir(parents=True, exist_ok=True)
        with log.open("wb") as stream:
            process = subprocess.Popen(args, cwd=self.root, env=env,
                                       stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            try:
                for line in process.stdout:
                    stream.write(line)
                    stream.flush()
                    sys.stdout.buffer.write(line)
                    sys.stdout.buffer.flush()
                return process.wait()
            finally:
                if process.poll() is None:
                    process.terminate()
                    try:
                        process.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        process.kill()
                        process.wait()
                process.stdout.close()

    def inputs(self):
        paths = subprocess.check_output(["git", "ls-files", "-z", "--", *INPUT_PATHS],
                                        cwd=self.root).decode().split("\0")
        return {p: sha((self.root / p).read_bytes()) for p in paths if p}

    def browser_bytes(self, env, folder, patched=False):
        constants = observer_constants((self.root / TOOL).read_text())
        executable = Path(subprocess.check_output([
            "node", "-e", "process.stdout.write(require('playwright').firefox.executablePath())"
        ], cwd=self.root, env=env, text=True))
        cache = (self.root / ".witness-browsers-onehost").resolve()
        if cache not in executable.resolve().parents:
            raise RuntimeError("Firefox is outside the job-owned cache")
        omni = executable.parent / "omni.ja"
        with ZipFile(omni) as archive:
            sources = {name: sha(archive.read(name)) for name in constants["expected"]}
        actual = sha(omni.read_bytes())
        expected_omni, expected_sources = constants["expected_omni"], constants["expected"]
        if patched:
            manifest = json.loads((executable.parent / ".codex-gc-reference/manifest.json").read_text())
            if manifest["originalSHA256"] != expected_omni:
                raise RuntimeError("Observer manifest has an unexpected original")
            expected_omni, expected_sources = manifest["patchedSHA256"], manifest["patchedSourceSHA256"]
        receipt = {"UTC": utc(), "patched": patched, "omniPath": str(omni),
                   "omniSHA256": actual, "sourceSHA256": sources,
                   "expectedOmniSHA256": expected_omni, "matches": actual == expected_omni and sources == expected_sources}
        save(folder, receipt)
        if not receipt["matches"]:
            raise RuntimeError("Firefox whole archive or Juggler source bytes do not match")
        return receipt

    def processes(self, env):
        cache = env["PLAYWRIGHT_BROWSERS_PATH"]
        lines = subprocess.check_output(["ps", "-eo", "pid,ppid,args"], text=True).splitlines()
        return [line.strip() for line in lines if cache in line]


def one_case(executor, root, output, base_env, baseline, case):
    name, installed, hook = case
    folder = output / name
    folder.mkdir(exist_ok=False)
    env = {**base_env, "CSS_ANIMATION_GC_OBSERVER_INSTALLED": installed,
           "CSS_ANIMATION_GC_WITNESS": hook, "CSS_ANIMATION_GC_WITNESS_FACTOR": name}
    result = {"case": name, "observerInstalled": installed, "hookEnabled": hook,
              "browserStdoutDebug": env.get("DEBUG"),
              "startedUTC": utc(), "command": ["pnpm", "test"], "testInvocations": 0,
              "testExitCode": None, "harnessErrors": [], "observerInstallStarted": False}
    save(folder / "receipt.json", result)
    prepared = False
    coverage = root / "test/coverage/lcov.info"
    result["lcovBefore"] = ({"sha256": sha(coverage.read_bytes()), "mtimeNs": coverage.stat().st_mtime_ns}
                            if coverage.is_file() else None)
    try:
        remaining = executor.processes(env)
        if remaining:
            raise RuntimeError("Job-owned browser processes remain before case: " + repr(remaining))
        result["clearedGeneratedPaths"] = clean_generated(root)
        prepared = True
        before = executor.inputs()
        save(folder / "inputs-before.json", before)
        if before != baseline:
            raise RuntimeError("Source/test/tool inputs changed before case")
        executor.browser_bytes(env, folder / "firefox-original-before.json")
        if installed == "1":
            result["observerInstallStarted"] = True
            code = executor.command(["python3", TOOL, "install", "--output", str(folder / "installation")],
                                    env, folder / "install.log")
            result["observerInstallExitCode"] = code
            if code:
                raise RuntimeError("Observer installation failed")
            executor.browser_bytes(env, folder / "firefox-patched-before.json", patched=True)
        attachments = root / ".vitest/attachments/css-animation-gc-witness"
        save(attachments / "factor.json", {"case": name, "observerInstalled": installed, "hookEnabled": hook})
        result["testInvocations"] = 1
        save(folder / "receipt.json", result)
        result["testExitCode"] = executor.command(["pnpm", "test"], env, folder / "test.log")
        (folder / "test-exit-code.txt").write_text(str(result["testExitCode"]) + "\n")
        save(folder / "receipt.json", result)
    except BaseException as error:
        result["harnessErrors"].append(type(error).__name__ + ": " + str(error))
    finally:
        if prepared:
            try:
                archive_attachments(root, folder)
                coverage = root / "test/coverage/lcov.info"
                if coverage.is_file():
                    shutil.copyfile(coverage, folder / "lcov.info")
                    result["lcovObservation"] = {"sha256": sha(coverage.read_bytes()),
                                                  "mtimeNs": coverage.stat().st_mtime_ns,
                                                  "changedSinceBefore": result["lcovBefore"] != {"sha256": sha(coverage.read_bytes()), "mtimeNs": coverage.stat().st_mtime_ns},
                                                  "mayPrecedeCaseIfCoverageDidNotWrite": True}
            except Exception as error:
                result["harnessErrors"].append("archive: " + repr(error))
        if result["observerInstallStarted"]:
            try:
                result["observerRestoreExitCode"] = executor.command([
                    "python3", TOOL, "restore", "--output", str(folder / "installation")
                ], env, folder / "restore.log")
                if result["observerRestoreExitCode"]:
                    raise RuntimeError("Strict observer restore failed")
            except Exception as error:
                result["harnessErrors"].append("restore: " + repr(error))
        try:
            executor.browser_bytes(env, folder / "firefox-original-after.json")
            after = executor.inputs()
            save(folder / "inputs-after.json", after)
            result["inputsUnchanged"] = after == baseline
            if not result["inputsUnchanged"]:
                raise RuntimeError("Source/test/tool inputs changed after case")
            result["browserProcessesAfter"] = executor.processes(env)
            if result["browserProcessesAfter"]:
                raise RuntimeError("Job-owned browser processes remain after case")
        except Exception as error:
            result["harnessErrors"].append("postcondition: " + repr(error))
        result["stages"] = stage_receipt(folder / "test.log")
        result["primaryRecords"] = []
        for path in sorted(folder.glob("attachments/css-animation-gc-witness/*/primary.json")):
            primary = {"path": str(path.relative_to(folder))}
            try:
                primary["primary"] = json.loads(path.read_text())
            except Exception as error:
                primary["observationError"] = repr(error)
            result["primaryRecords"].append(primary)
        result["phaseFiles"] = []
        for path in sorted(folder.glob("attachments/css-animation-gc-witness/*/phase.jsonl")):
            entry = {"path": str(path.relative_to(folder)), "sha256": sha(path.read_bytes()),
                     "bytes": path.stat().st_size, "records": 0, "incompleteLines": 0}
            for line in path.read_text(errors="replace").splitlines():
                try:
                    json.loads(line)
                    entry["records"] += 1
                except (ValueError, TypeError):
                    entry["incompleteLines"] += 1
            result["phaseFiles"].append(entry)
        result["finishedUTC"] = utc()
        save(folder / "receipt.json", result)
    return result


def experiment(executor, root, output, env, cases=CASES):
    cases = tuple(cases)
    if cases != CASES and cases not in [(case,) for case in CASES]:
        raise RuntimeError("Select the fixed four-case sequence or exactly one declared condition")
    output.mkdir(parents=True, exist_ok=True)
    if (output / "summary.json").exists():
        raise RuntimeError("Refuse to overwrite an earlier one-host experiment")
    baseline = executor.inputs()
    save(output / "baseline-inputs.json", baseline)
    summary = {"caseOrder": [list(case) for case in cases], "cases": [],
               "topology": "fixed-four-case-sequence" if tuple(cases) == CASES else "single-selected-case",
               "limits": ["One ordered sequence on one runner image; time/order effects remain",
                          "Different historical runner images are not a matched observer comparison",
                          "The original three primary GC requests, assertions, skips, test timeouts and browser flags are unchanged",
                          "Postfailure snapshots/Debugger/GC-CC can perturb ownership; cached primary wins"],
               "startedUTC": utc()}
    save(output / "summary.json", summary)
    for case in cases:
        result = one_case(executor, root, output, env, baseline, case)
        summary["cases"].append(result)
        save(output / "summary.json", summary)
        if result["harnessErrors"]:
            break  # Never advance from unconfirmed original bytes or cleanup.
    summary["finishedUTC"] = utc()
    summary["harnessComplete"] = len(summary["cases"]) == len(cases) and not any(c["harnessErrors"] for c in summary["cases"])
    summary["exitCode"] = (2 if not summary["harnessComplete"] else
                           1 if any(c["testExitCode"] != 0 for c in summary["cases"]) else 0)
    save(output / "summary.json", summary)
    return summary["exitCode"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--case", choices=[case[0] for case in CASES],
                        help="Run exactly one selected condition; omitted retains the original four-case sequence")
    args = parser.parse_args()
    if platform.system() != "Linux" or os.environ.get("GITHUB_ACTIONS") != "true":
        raise RuntimeError("Only the owned GitHub Linux job may run this experiment")
    root = Path.cwd().resolve()
    env = dict(os.environ)
    cache = root / ".witness-browsers-onehost"
    if env.get("PLAYWRIGHT_BROWSERS_PATH") != str(cache) or cache.is_symlink():
        raise RuntimeError("A fresh job-owned engine cache is required")
    output = root / ".vitest/css-animation-gc-onehost"
    if (output / "summary.json").exists():
        raise RuntimeError("Refuse to overwrite an earlier one-host experiment")
    save(output / "shared-environment.json", {"UTC": utc(), "platform": platform.platform(),
         "osRelease": Path("/etc/os-release").read_text(),
         "environment": {key: env.get(key) for key in ("ImageOS", "ImageVersion", "RUNNER_OS", "RUNNER_ARCH", "RUNNER_NAME", "GITHUB_RUN_ID", "GITHUB_SHA", "PLAYWRIGHT_BROWSERS_PATH", "DEBUG", "PWDEBUG")},
         "versions": {name: subprocess.check_output(args, cwd=root, env=env, text=True).strip()
                      for name, args in {"node": ["node", "--version"], "pnpm": ["pnpm", "--version"],
                                         "playwright": ["node", "-p", "require('playwright/package.json').version"]}.items()}})
    cases = CASES if args.case is None else tuple(case for case in CASES if case[0] == args.case)
    return experiment(Executor(root), root, output, env, cases)


if __name__ == "__main__":
    sys.exit(main())
