"""Observe the existing SVG owner collection requests in a disposable Firefox copy."""

import argparse
from copy import copy
from hashlib import sha256
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZipFile

from firefox_gc_reference_sources import RUNTIME_ENTRY, instrument_reference


ARCHIVE_DIGESTS = {
    "f975f204199e40fcb5a7545b44b90ca4e365c1344825c0a2248d1556b35951a3",
    "167f74eaecd516b31dcb22f6a27eb7fb9306e785f42f02385a1c2331a9af2559",
}
PAGE_HANDLER = "chrome/juggler/content/protocol/PageHandler.js"
PAGE_AGENT = "chrome/juggler/content/content/PageAgent.js"
COLLECT = '''    Services.obs.notifyObservers(null, "child-gc-request");
    Cu.forceGC();
    Services.obs.notifyObservers(null, "child-cc-request");
    Cu.forceCC();'''


def archive_sha(path):
    digest = sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Unexpected Juggler source near {old!r}")
    return text.replace(old, new)


def instrument_handler(handler):
    prelude = '''    const startedAt = Date.now();
    const mayHaveTester = this._pageTarget.linkedBrowser().browsingContext?.children.some(child => {
      const url = child.currentWindowGlobal?.documentURI?.spec;
      return url && new URL(url).searchParams.get('iframeId')?.endsWith('/test/browser-unit/svg-style-source-lifetime.test.ts');
    });
    const target = mayHaveTester ? await this._contentPage.send('svgOwnerCollectionArm') : null;
    const sentAt = Date.now();
'''
    observe = '''
    const report = (phase, data) => {
      dump('SVG_OWNER_COLLECTION ' + JSON.stringify({ phase, request: target?.request, ...data }) + '\\n');
    };
    report('parent-return', { target, startedAt, sentAt, returnedAt: Date.now() });
    if (!target) return;
    this._contentPage.send('svgOwnerCollectionReceipt', target.request).then(
      result => report('child-receipt', result),
      error => report('child-error', { error: String(error) }),
    );'''
    return replace_once(handler, COLLECT, prelude + COLLECT + observe)


def instrument_agent(agent):
    observer = Path(__file__).with_name("svg-owner-collection-child.txt").read_text()
    agent = replace_once(agent, "const helper = new Helper();", "const helper = new Helper();\n" + observer)
    return replace_once(agent, "        adoptNode: this._adoptNode.bind(this),", '''        svgOwnerCollectionArm: () => svgOwnerCollectionArm(this._frameTree),
        svgOwnerCollectionReceipt,
        adoptNode: this._adoptNode.bind(this),''')


def record_fixture_frames(agent):
    anchor = "    this._browserPage.emit('pageNavigationCommitted', {"
    capture = '''    if (frame.url() === 'about:srcdoc') {
      const parent = frame.parentFrame();
      const runner = parent?.url();
      const location = runner && new URL(runner);
      if (location && location.searchParams.get('iframeId')?.endsWith('/test/browser-unit/svg-style-source-lifetime.test.ts')) {
        dump('SVG_OWNER_COLLECTION ' + JSON.stringify({
          phase: 'fixture-frame-ready',
          at: Date.now(),
          pid: Services.appinfo.processID,
          testerId: String(parent.docShell()?.browsingContext?.id),
          runner: location.pathname + location.search,
          frameId: frame.id(),
          browsingContextId: String(frame.docShell()?.browsingContext?.id),
        }) + '\\n');
      }
    }
'''
    return replace_once(agent, anchor, capture + anchor)


def record_snapshot_process(runtime):
    return replace_once(
        runtime.decode(),
        '      version: 10,\n      requestID,',
        '      version: 10,\n      contentPID: Services.appinfo.processID,\n      requestID,',
    ).encode()


def install(original, destination, with_reference=False):
    if original.samefile(destination) or destination.is_symlink():
        raise ValueError("Specify a separate, disposable Firefox copy")
    before = archive_sha(original)
    if before not in ARCHIVE_DIGESTS or archive_sha(destination) != before:
        raise ValueError("The original and copied archives must match an installed Firefox 1555 archive")

    with NamedTemporaryFile(dir=destination.parent, delete=False) as temporary:
        staged = Path(temporary.name)
    try:
        with ZipFile(original) as stock, ZipFile(staged, "w") as observed:
            changes = {
                PAGE_HANDLER: instrument_handler(stock.read(PAGE_HANDLER).decode()).encode(),
                PAGE_AGENT: instrument_agent(stock.read(PAGE_AGENT).decode()).encode(),
            }
            if with_reference:
                reference = instrument_reference(stock)
                if changes.keys() & reference.keys():
                    raise ValueError("Collection and reference changes overlap")
                changes[PAGE_AGENT] = record_fixture_frames(changes[PAGE_AGENT].decode()).encode()
                reference[RUNTIME_ENTRY] = record_snapshot_process(reference[RUNTIME_ENTRY])
                changes.update(reference)
            for entry in stock.infolist():
                observed.writestr(copy(entry), changes.get(entry.filename, stock.read(entry)))
        with ZipFile(original) as stock, ZipFile(staged) as observed:
            if observed.testzip() is not None:
                raise ValueError("Instrumented archive failed its ZIP integrity check")
            if observed.namelist() != stock.namelist():
                raise ValueError("Browser archive entries changed")
            for name in stock.namelist():
                expected = changes[name] if name in changes else stock.read(name)
                if observed.read(name) != expected:
                    raise ValueError("Unexpected archive member contents: " + name)

        observed_sha = archive_sha(staged)
        staged.replace(destination)
        if archive_sha(original) != before:
            raise ValueError("Stock Firefox archive changed")
        return {
            "originalSHA256": before,
            "observedSHA256": observed_sha,
            "withPostfailureReference": with_reference,
            "entries": {name: sha256(data).hexdigest() for name, data in changes.items()},
        }
    finally:
        staged.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path)
    parser.add_argument("copy", type=Path)
    parser.add_argument("--with-reference", action="store_true")
    args = parser.parse_args()
    print(json.dumps(install(args.original, args.copy, args.with_reference), indent=2))
