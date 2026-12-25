// Makes the Android signing key inside the owner's own browser. Nothing is sent or stored by this page.
import forge from 'node-forge'
import { makeKey } from './keymaker'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const say = (s: string) => { $('state').textContent = s }
let base64 = '', password = ''
const values: Record<string, () => string> = { n1: () => 'KEYSTORE_BASE64', v1: () => base64, n2: () => 'KEYSTORE_PASSWORD', v2: () => password }
const copy = async (b: HTMLElement, text: string) => {
  const was = b.textContent
  try { await navigator.clipboard.writeText(text); b.textContent = 'تم النسخ ✓' } catch { b.textContent = 'لم يُنسخ، حاول مرة ثانية' }
  setTimeout(() => { b.textContent = was }, 1800)
}
$<HTMLButtonElement>('make').onclick = async () => {
  if (base64 && !confirm('عندك مفتاح في هذه الصفحة. تصنع غيره؟')) return
  const b = $<HTMLButtonElement>('make'); b.disabled = true; say('نصنع المفتاح... قد يأخذ دقيقة.')
  await new Promise(r => setTimeout(r, 60))
  try {
    const k = await makeKey(); base64 = forge.util.encode64(k.file); password = k.password
    $('save').hidden = false; $('hub').hidden = true; $('end').hidden = true; $('v2').hidden = false; $('oldnote').hidden = true; $<HTMLInputElement>('ok').checked = false; say('المفتاح جاهز. احفظ نسخة عندك أولًا.')
    $('file').onclick = () => {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([Uint8Array.from(k.file, c => c.charCodeAt(0))], { type: 'application/octet-stream' }))
      a.href = url; a.download = 'captain-key.keystore'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000)
    }
  } catch { say('لم ينجح. حدّث الصفحة وحاول مرة ثانية.') }
  b.disabled = false
}
$('pass').onclick = () => void copy($('pass'), password)
$<HTMLInputElement>('ok').onchange = e => { const on = (e.target as HTMLInputElement).checked; $('hub').hidden = !on; $('end').hidden = !on }
$<HTMLInputElement>('old').onchange = async e => {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f || f.size > 100000) return
  base64 = forge.util.encode64(forge.util.binary.raw.encode(new Uint8Array(await f.arrayBuffer()))); password = ''
  $('save').hidden = true; $('hub').hidden = false; $('end').hidden = false; $('v2').hidden = true; $('oldnote').hidden = false; say('الملف جاهز.')
}
document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach(b => { b.onclick = () => void copy(b, values[b.dataset.copy!]()) })
