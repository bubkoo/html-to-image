"""Match an instrumented Firefox request to its original test-frame fence."""

import argparse
import json
from pathlib import Path
import re


def read_events(log):
    events = []
    for line in log.read_text(errors="replace").splitlines():
        prefix, marker, text = line.partition("SVG_OWNER_COLLECTION {")
        if not marker:
            continue
        event = json.loads("{" + text)
        process = re.search(r"\[pid=(\d+)\]", prefix)
        if process:
            event["browserPID"] = int(process[1])
        events.append(event)
    return events


def compare(fence, parents, children):
    request = fence["request"]
    result = {"request": request, "timing": "unmatched"}
    matching_parents = [event for event in parents if event.get("request") == request]
    matching_children = [event for event in children if event.get("request") == request]
    if len(matching_parents) != 1 or len(matching_children) != 1:
        return result
    parent, child = matching_parents[0], matching_children[0]
    target = parent["target"]
    if (fence.get("frameRequest") != request or target["request"] != request or
            parent.get("browserPID") is None or parent["browserPID"] != child.get("browserPID") or
            any(target[key] != child[key] for key in ("pid", "testerId", "runner")) or
            target["runner"] != fence["runner"] or
            not fence["sentAt"] <= parent["startedAt"] <= parent["sentAt"] <= child["gcStarted"] or
            not parent["sentAt"] <= parent["returnedAt"] <= fence["at"]):
        return result

    operations = {key: child[key] for key in ("gcReturned", "ccCompleted", "ccReturned")}
    completed = max(operations.values())
    if any(event is not parent and event.get("browserPID") == parent["browserPID"] and
           event["startedAt"] <= completed and event["returnedAt"] >= parent["startedAt"]
           for event in parents):
        result["timing"] = "overlap"
        return result

    result.update(contentPID=target["pid"], testerId=target["testerId"],
                  remainingMs={key: round(fence["at"] - point, 3) for key, point in operations.items()})
    if completed < fence["at"]:
        result["timing"] = "before-fence"
    elif completed > fence["at"]:
        result["timing"] = "after-fence"
    else:
        result["timing"] = "same-tick"
    return result


def match_fixture_frames(fences, requests, frame_events):
    cases = []
    lower_bound = 0
    fixture_order = ((False, False), (True, False), (False, True), (True, True))
    for index, (font, opened) in enumerate(fixture_order):
        case_fences = fences[3 * index:3 * (index + 1)]
        case_requests = requests[3 * index:3 * (index + 1)]
        if len(case_fences) != 3:
            break
        first = case_fences[0]
        frames = sorted(
            (frame for frame in frame_events
             if frame["runner"] == first["runner"] and lower_bound < frame["at"] <= first["sentAt"]),
            key=lambda frame: frame["at"],
        )
        roles = ["native", "captured", "measurement"] if opened else ["native", "captured"]
        tester_ids = {request.get("testerId") for request in case_requests}
        tester_pids = {request.get("contentPID") for request in case_requests}
        matched = (
            len(frames) == len(roles)
            and len({frame["frameId"] for frame in frames}) == len(roles)
            and len({frame["browsingContextId"] for frame in frames}) == len(roles)
            and all(frame["browsingContextId"].isdigit() for frame in frames)
            and {frame["testerId"] for frame in frames} == tester_ids and len(tester_ids) == 1
            and {frame["pid"] for frame in frames} == tester_pids and len(tester_pids) == 1
        )
        cases.append({
            "font": font,
            "opened": opened,
            "matched": matched,
            "preCollectionFrames": dict(zip(roles, frames)) if matched else frames,
            "requests": [item["request"] for item in case_requests],
        })
        lower_bound = case_fences[-1]["at"]
    return cases


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", type=Path)
    parser.add_argument("--with-reference", action="store_true")
    args = parser.parse_args()
    events = read_events(args.log)
    fences = [event for event in events if event["phase"] == "original-barrier"]
    parents = [event for event in events if event["phase"] == "parent-return"]
    children = [event for event in events if event["phase"] == "child-receipt"]
    results = [compare(fence, parents, children) for fence in fences]
    expected = 12  # Four unchanged source cases, each with three GC requests.
    complete = (len(results) == expected and len({result["request"] for result in results}) == expected and
                all(result["timing"] in ("before-fence", "after-fence", "same-tick") for result in results))
    report = {"expected": expected, "complete": complete, "requests": results}
    if args.with_reference:
        frames = [event for event in events if event["phase"] == "fixture-frame-ready"]
        cases = match_fixture_frames(fences, results, frames)
        report["cases"] = cases
        report["frameMappingComplete"] = len(cases) == 4 and all(case["matched"] for case in cases)
        complete = complete and report["frameMappingComplete"]
    print(json.dumps(report, indent=2))
    raise SystemExit(0 if complete else 2)
