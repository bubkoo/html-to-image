"""Generate the original synthetic variable-font fixture (requires fonttools)."""
from pathlib import Path
from io import BytesIO
from fontTools.ttLib import TTFont
from fontTools.designspaceLib import DesignSpaceDocument, AxisDescriptor, SourceDescriptor
from fontTools.fontBuilder import FontBuilder
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.varLib import build

def rectangle(left, bottom, right, top):
    pen = TTGlyphPen(None)
    pen.moveTo((left, bottom))
    for point in ((left, top), (right, top), (right, bottom)):
        pen.lineTo(point)
    pen.closePath()
    return pen.glyph()

def master(path, axis):
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder([".notdef", "A", "A.alt"])
    fb.setupCharacterMap({65: "A"})
    fb.setupGlyf({
        ".notdef": TTGlyphPen(None).glyph(),
        "A": rectangle(100, 100, 300 + axis, 700),
        "A.alt": rectangle(100, 100, 300 + axis, 300),
    })
    fb.setupHorizontalMetrics({glyph: (1000, 100 if glyph != ".notdef" else 0)
                               for glyph in fb.font.getGlyphOrder()})
    fb.setupHorizontalHeader(ascent=800, descent=-200)
    fb.setupNameTable({"familyName": "Capture Variable", "styleName": "Regular",
                       "uniqueFontIdentifier": "Capture Variable Regular",
                       "fullName": "Capture Variable Regular", "psName": "CaptureVariable-Regular"})
    fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
    fb.setupPost()
    fb.font["head"].created = fb.font["head"].modified = 2082844800
    fb.font.recalcTimestamp = False
    addOpenTypeFeaturesFromString(fb.font, "feature ss01 { sub A by A.alt; } ss01;")
    fb.save(path)

if __name__ == "__main__":
    document = DesignSpaceDocument()
    axis = AxisDescriptor()
    axis.name, axis.tag = "Custom axis", "YTFI"
    axis.minimum, axis.default, axis.maximum = 0, 0, 500
    document.addAxis(axis)
    for value in (0, 500):
        path = BytesIO()
        master(path, value)
        source = SourceDescriptor()
        source.name = f"master-{value}"
        path.seek(0)
        source.font = TTFont(path)
        source.location = {axis.name: value}
        document.addSource(source)
    font, _, _ = build(document)
    font.recalcTimestamp = False
    font.save(Path(__file__).with_name("font-variable-settings.ttf"))
