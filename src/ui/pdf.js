// pdf.js is loaded on demand so the room itself stays light.
let docPromise = null

export function loadPdf(url) {
  if (!docPromise) {
    docPromise = (async () => {
      const pdfjs = await import('pdfjs-dist')
      const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      return pdfjs.getDocument({ url }).promise
    })().catch((e) => {
      docPromise = null
      throw e
    })
  }
  return docPromise
}

export async function renderPage(doc, pageNumber, canvas, cssWidth) {
  const page = await doc.getPage(pageNumber)
  const base = page.getViewport({ scale: 1 })
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
  // render a little above screen resolution so text stays sharp
  const scale = (cssWidth / base.width) * dpr * 1.25
  const vp = page.getViewport({ scale })
  const off = document.createElement('canvas')
  off.width = Math.floor(vp.width)
  off.height = Math.floor(vp.height)
  await page.render({ canvasContext: off.getContext('2d'), viewport: vp }).promise
  canvas.width = off.width
  canvas.height = off.height
  canvas.getContext('2d').drawImage(off, 0, 0)
  return { width: base.width, height: base.height }
}
