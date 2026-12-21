"""Build the existing Firefox witness changes from the pinned browser sources."""

from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile


def sha(data):
    return sha256(data).hexdigest()


REFERENCE_OMNI_DIGEST = "f975f204199e40fcb5a7545b44b90ca4e365c1344825c0a2248d1556b35951a3"
RUNTIME_ENTRY = "chrome/juggler/content/content/Runtime.js"
PARENT_ENTRY = "chrome/juggler/content/components/Juggler.js"
HANDLER_ENTRY = "chrome/juggler/content/protocol/BrowserHandler.js"
REFERENCE_SOURCE_DIGESTS = {
    RUNTIME_ENTRY: "1c937f34bddea816bc0c7877a89da456071f56232b45d92d1017f36649d9c401",
    PARENT_ENTRY: "787be0f948bb4c0338a88bd14e943d82d87c028534a60475b1f0ff7771d67a3d",
    HANDLER_ENTRY: "8963a31c877509cde244bfb978910775c0d8bef0cf7d0a510aca12727a2bcfa5",
}
REFERENCE_METHOD = Path(__file__).with_name("firefox-gc-reference-method.txt")
REFERENCE_PARENT_METHOD = Path(__file__).with_name("firefox-gc-reference-parent.txt")


def instrument_reference(original: ZipFile, postfailure_only=False):
    method = REFERENCE_METHOD.read_text()
    parent_method = REFERENCE_PARENT_METHOD.read_text()
    texts = {entry: original.read(entry).decode() for entry in REFERENCE_SOURCE_DIGESTS}
    for entry, text in texts.items():
        assert sha(text.encode()) == REFERENCE_SOURCE_DIGESTS[entry], "Unexpected Juggler source: " + entry
    if postfailure_only:
        anchor = "      version: 10,\n      requestID,"
        assert method.count(anchor) == 1
        method = method.replace(
            anchor,
            "      version: 10,\n      contentPID: Services.appinfo.processID,\n      requestID,",
        )
    runtime = texts[RUNTIME_ENTRY]
    needle = "  getObjectProperties(objectId) {"
    assert runtime.count(needle) == 1
    runtime = runtime.replace(needle, method + "\n" + needle)
    needle = "    const obj = this._remoteObjects.get(objectId);\n    for (const propertyName"
    replacement = """    const obj = this._remoteObjects.get(objectId);
    if (obj instanceof Debugger.Object) {
      let marked = false;
      try { marked = obj.getOwnPropertyDescriptor('__codexHeap')?.value === true; } catch (_) {}
      if (marked) return this._codexHeapPaths(obj).then(graph => [{name:'__codex_heap_paths',value:{value:JSON.stringify(graph)}}]);
    }
    for (const propertyName"""
    assert runtime.count(needle) == 1
    runtime = runtime.replace(needle, replacement)
    needle = "return {properties: executionContext.getObjectProperties(objectId)};"
    assert runtime.count(needle) == 1
    parent = texts[PARENT_ENTRY] + "\n" + parent_method + """
Services.ppmm.addMessageListener('codex-heap-state', ({data}) => { const before=ChromeUtils.isDevToolsOpened(); if(data.action==='open')ChromeUtils.notifyDevToolsOpened();else if(data.action==='close')ChromeUtils.notifyDevToolsClosed(); return {before,after:ChromeUtils.isDevToolsOpened()}; });
"""
    if postfailure_only:
        runtime = runtime.replace(needle, """const properties = executionContext.getObjectProperties(objectId);
    if (properties instanceof Promise)
      return {properties: await properties};
    return {properties};""")
        return {RUNTIME_ENTRY: runtime.encode(), PARENT_ENTRY: parent.encode()}
    runtime = runtime.replace(needle, "return {properties: await executionContext.getObjectProperties(objectId)};")
    runtime += """
try {
  if (!Services.cpmm.__codexJitOptionsRecorded) {
    Services.cpmm.__codexJitOptionsRecorded = true;
    dump('codex-content-jit-options '+JSON.stringify(Components.utils.getJSTestingFunctions().getJitCompilerOptions())+'\\n');
  }
} catch (error) { dump('codex-content-jit-options-error '+String(error)+'\\n'); }
"""
    parent += "dump('codex-jit-prefs '+JSON.stringify(Object.fromEntries(['javascript.options.blinterp','javascript.options.baselinejit','javascript.options.ion'].map(key=>[key,Services.prefs.getBoolPref(key)])))+'\\n');\n"
    handler = texts[HANDLER_ENTRY]
    pos = handler.index("    this._eventListeners = [", handler.index("async ['Browser.enable']"))
    handler = handler[:pos] + "    dump('codex-post-enable-jit-prefs '+JSON.stringify(Object.fromEntries(['javascript.options.blinterp','javascript.options.baselinejit','javascript.options.ion'].map(key=>[key,Services.prefs.getBoolPref(key)])))+'\\n');\n" + handler[pos:]
    return {RUNTIME_ENTRY: runtime.encode(), PARENT_ENTRY: parent.encode(), HANDLER_ENTRY: handler.encode()}
