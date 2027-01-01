import type { Respondent, SignedConsentForm } from '@data/respondents'
import { FORM_TEXT, consentDocTitle, consentEmail } from './consentFormText'

/*
 * A signed consent form as a PDF file: the same content as its page (ConsentFormPage), written by hand
 * because it is only text and lines. It uses Helvetica, which every PDF reader has, so it can only write
 * Western European characters; letters outside them lose their accent or become "?".
 */

const PAGE = { w: 595, h: 842 } // A4, in points
const MARGIN = 56
const WIDTH = PAGE.w - MARGIN * 2
const COLOR = { title: '#26004f', text: '#2e2e2e', muted: '#616161', line: '#d8d1df' }

/** Characters whose code in a PDF's Windows-1252 text isn't their Unicode one. */
const WIN_ANSI: Record<string, number> = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 }

const encodes = (c: string) => c in WIN_ANSI || (c >= ' ' && c <= '~') || (c >= '\u00a0' && c <= '\u00ff')
/** The text with only characters the font has. */
const printable = (text: string) =>
  [...text.normalize('NFC')].map((c) => (encodes(c) ? c : [...c.normalize('NFD')].find(encodes) ?? '?')).join('')

/** A PDF string: one byte per character, with the ones that mean something in PDF escaped. */
const literal = (text: string) =>
  `(${[...text].map((c) => (c in WIN_ANSI ? String.fromCharCode(WIN_ANSI[c]) : /[\\()]/.test(c) ? `\\${c}` : c)).join('')})`

const rgb = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ')

interface TextStyle {
  size?: number
  bold?: boolean
  color?: string
  x?: number
  width?: number
}

export function consentPdf(r: Respondent, form: SignedConsentForm, project: string): Blob {
  const text = FORM_TEXT[form.name]
  const pages: string[][] = [[]]
  /** Distance from the top of the page. */
  let y = MARGIN
  const draw = (op: string) => pages[pages.length - 1].push(op)
  const fit = (height: number) => {
    if (y + height <= PAGE.h - MARGIN) return
    pages.push([])
    y = MARGIN
  }

  // Arial has Helvetica's widths
  const ruler = document.createElement('canvas').getContext('2d')!
  const lines = (value: string, size: number, bold: boolean, width: number) => {
    ruler.font = `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`
    const out: string[] = []
    let line = ''
    for (let word of printable(value).split(/\s+/)) {
      if (line && ruler.measureText(`${line} ${word}`).width <= width) {
        line += ` ${word}`
        continue
      }
      if (line) out.push(line)
      // A word wider than the line, such as a long email, is cut
      while (ruler.measureText(word).width > width) {
        let n = word.length - 1
        while (n > 1 && ruler.measureText(word.slice(0, n)).width > width) n--
        out.push(word.slice(0, n))
        word = word.slice(n)
      }
      line = word
    }
    return [...out, line]
  }
  const write = (value: string, { size = 10.5, bold = false, color = COLOR.text, x = 0, width = WIDTH - x }: TextStyle = {}) => {
    const leading = size * 1.5
    for (const line of lines(value, size, bold, width)) {
      fit(leading)
      draw(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color)} rg ${MARGIN + x} ${(PAGE.h - y - size * 1.1).toFixed(2)} Td ${literal(line)} Tj ET`)
      y += leading
    }
  }

  write(project, { color: COLOR.muted })
  write(form.name, { size: 20, bold: true, color: COLOR.title })
  y += 14
  write(text.intro)
  text.terms.forEach((t, i) => {
    y += 12
    fit(48) // A title never stays alone at the bottom
    const top = y
    write(`${i + 1}.`, { bold: true })
    y = top
    write(t.title, { bold: true, x: 18 })
    write(t.text, { x: 18 })
  })

  y += 20
  fit(40)
  draw(`${rgb(COLOR.line)} RG 0.75 w ${MARGIN} ${PAGE.h - y} m ${PAGE.w - MARGIN} ${PAGE.h - y} l S`)
  y += 18
  for (const agreed of text.agreed) {
    fit(16)
    const base = PAGE.h - y
    draw(`${rgb(COLOR.text)} RG 1.2 w 1 J 1 j ${MARGIN + 1} ${base - 8} m ${MARGIN + 4} ${base - 11} l ${MARGIN + 10} ${base - 4} l S`)
    write(agreed, { x: 18 })
    y += 4
  }

  y += 16
  const facts: [string, string][] = [
    ['Name', r.name],
    ['Email', consentEmail(r)],
    ...(form.interview ? [['Interview', form.interview] as [string, string]] : []),
    ['Signed on', form.signedOn],
  ]
  const column = WIDTH / 2
  for (let i = 0; i < facts.length; i += 2) {
    fit(40)
    const top = y
    let bottom = y
    facts.slice(i, i + 2).forEach(([label, value], c) => {
      y = top
      write(label, { color: COLOR.muted, x: c * column, width: column - 16 })
      write(value, { bold: true, x: c * column, width: column - 16 })
      bottom = Math.max(bottom, y)
    })
    y = bottom + 10
  }

  return new Blob([pdfFile(pages.map((ops) => ops.join('\n')), consentDocTitle(r, form))], { type: 'application/pdf' })
}

/** The file around the pages' drawing: fonts, document title and the index of its objects. */
function pdfFile(contents: string[], title: string): Uint8Array<ArrayBuffer> {
  const pageId = (i: number) => 6 + i * 2
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R /Lang (en-US) /ViewerPreferences << /DisplayDocTitle true >> >>',
    `<< /Type /Pages /Count ${contents.length} /Kids [${contents.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`,
    font('Helvetica'),
    font('Helvetica-Bold'),
    `<< /Title ${literal(printable(title))} >>`,
    ...contents.flatMap((content, i) => [
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId(i) + 1} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ]),
  ]
  let file = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const at = file.length
    file += `${i + 1} 0 obj\n${object}\nendobj\n`
    return at
  })
  const index = file.length
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${index}\n%%EOF\n`
  // Every character is one byte by now
  return Uint8Array.from(file, (c) => c.charCodeAt(0))
}

/** Saves the signed form in the browser's downloads, named as its page: "General consent - Daniel Park.pdf". */
export function downloadConsentPdf(r: Respondent, form: SignedConsentForm, project: string) {
  const url = URL.createObjectURL(consentPdf(r, form, project))
  const link = document.createElement('a')
  link.href = url
  link.download = `${consentDocTitle(r, form)}.pdf`
  link.click()
  // The download has to start before its address goes away
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
