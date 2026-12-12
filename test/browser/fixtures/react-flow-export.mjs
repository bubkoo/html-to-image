// Reduced viewport from https://reactflow.dev/examples/misc/download-image.
// Keep the SVG path styled by the host page, outside the captured viewport.
export async function checkReactFlowExport(toPng) {
  const style = document.createElement('style')
  style.textContent = `
    .flow-export {
      position: relative;
      width: 360px;
      height: 120px;
      --xy-edge-stroke-default: #b1b1b7;
      --xy-edge-stroke-width-default: 2;
    }
    .flow-export .react-flow__viewport {
      position: absolute;
      inset: 0;
      transform: translate(24px, 10px) scale(.75);
      transform-origin: 0 0;
    }
    .flow-export .react-flow__edges,
    .flow-export .react-flow__edges svg {
      position: absolute;
      overflow: visible;
    }
    .flow-export .react-flow__edge-path {
      stroke: var(--xy-edge-stroke, var(--xy-edge-stroke-default));
      stroke-width: var(--xy-edge-stroke-width, var(--xy-edge-stroke-width-default));
      stroke-dasharray: 5;
      fill: none;
    }
    .flow-export .react-flow__node {
      position: absolute;
      width: 64px;
      height: 28px;
    }
  `
  const flow = document.createElement('div')
  flow.className = 'flow-export'
  flow.innerHTML = `
    <div class="react-flow__viewport">
      <div class="react-flow__edges">
        <svg width="100" height="100">
          <g class="react-flow__edge">
            <path class="react-flow__edge-path" fill="none"
              d="M 80,48 H 125 Q 130,48 130,53 V 83 Q 130,88 135,88 H 230"></path>
          </g>
        </svg>
      </div>
      <div class="react-flow__node"
        style="transform:translate(16px,34px);background:#bee3f8"></div>
      <div class="react-flow__node"
        style="transform:translate(230px,74px);background:#4299e1"></div>
    </div>
  `
  document.head.append(style)
  document.body.append(flow)
  try {
    const viewport = flow.querySelector('.react-flow__viewport')
    const width = 1024
    const height = 768
    const png = await toPng(viewport, {
      width,
      height,
      pixelRatio: 1,
      backgroundColor: '#1a365d',
      style: { width, height, transform: 'translate(80px, 100px) scale(1.5)' },
    })
    const image = new Image()
    image.src = png
    await image.decode()
    if (image.naturalWidth !== width || image.naturalHeight !== height)
      throw new Error(
        `Unexpected PNG dimensions: ${image.naturalWidth}x${image.naturalHeight}`,
      )

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, width, height)
    const at = (x, y) => {
      const imageX = Math.floor(80 + x * 1.5)
      const imageY = Math.floor(100 + y * 1.5)
      const offset = 4 * (imageY * width + imageX)
      return Array.from(data.subarray(offset, offset + 4)).join(',')
    }

    if (at(36, 45) !== '190,227,248,255' || at(252, 85) !== '66,153,225,255')
      throw new Error('Export transform did not preserve both nodes')
    if (at(145, 77) !== '26,54,93,255')
      throw new Error(
        'The open edge path was filled instead of preserving fill:none',
      )

    const stroke = '177,177,183,255'
    const background = '26,54,93,255'
    const edge = Array.from({ length: 30 }, (_, x) => at(90 + x, 48))
    const overflowEdge = Array.from({ length: 60 }, (_, x) => at(155 + x, 88))
    if (
      !edge.includes(stroke) ||
      !edge.includes(background) ||
      !overflowEdge.includes(stroke)
    ) {
      throw new Error(
        'The CSS-styled dashed edge did not survive the PNG export',
      )
    }
  } finally {
    flow.remove()
    style.remove()
  }
}
