// JPEG SOI and a JFIF 1.02 APP0 segment without a thumbnail.
const emptyJfifHeader = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0, 16,
  0x4a, 0x46, 0x49, 0x46, 0, 1, 2,
  1, 0, 0, 0, 0, 0, 0,
])

export async function setJpegDpi(blob: Blob | null, dpi: number) {
  if (blob?.type !== 'image/jpeg') return blob
  if (!Number.isInteger(dpi) || dpi < 1 || dpi > 65535)
    throw new RangeError('JPEG DPI must be an integer between 1 and 65535')

  const prefix = new Uint8Array(
    await blob.slice(0, emptyJfifHeader.length).arrayBuffer(),
  )
  const original = new DataView(prefix.buffer)
  if (prefix.length < 2 || original.getUint16(0) !== 0xffd8)
    throw new TypeError('Cannot set DPI on an invalid JPEG')

  const hasJfif =
    prefix.length === emptyJfifHeader.length &&
    original.getUint16(2) === 0xffe0 &&
    original.getUint16(4) >= 16 &&
    original.getUint16(4) + 4 <= blob.size &&
    original.getUint32(6) === 0x4a464946 &&
    prefix[10] === 0
  const header = hasJfif ? prefix : emptyJfifHeader.slice()
  const metadata = new DataView(header.buffer)
  // Units 1 means pixels per inch. Both axes are unsigned 16-bit values.
  metadata.setUint8(13, 1)
  metadata.setUint16(14, dpi)
  metadata.setUint16(16, dpi)
  const remainder = blob.slice(hasJfif ? header.length : 2)
  return new Blob([header, remainder], { type: blob.type })
}
