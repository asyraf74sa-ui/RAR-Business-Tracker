import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../src/lib/supabase-public.js'
import { TEAM } from '../src/office/team.js'

// Vercel function only. No account identifier, bearer, sale line, notes, customer,
// item name, tracker credential or office save is attached to a model request.
const maxBody = 18 * 1024
const reply = (response, status, data) => {
  response.statusCode = status
  response.end(JSON.stringify(data))
}
function cleanMessages(list) {
  if (!Array.isArray(list) || !list.length || list.length > 8 || list.at(-1)?.role !== 'user') return
  if (
    list.some(
      (t) =>
        !t ||
        !['assistant', 'user'].includes(t.role) ||
        typeof t.content !== 'string' ||
        t.content.length > 800 ||
        !t.content.trim()
    )
  )
    return
  return list.map(({ role, content }) => ({ role, content: content.trim() }))
}
function summaryOf(stats) {
  if (!stats) return 'Tiada angka dikongsi.'
  const counts = ['today', 'recent', 'previous', 'mr', 'rar', 'short'].map((k) => stats[k])
  if (!counts.every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9)) return
  const [today, recent, previous, mr, rar, short] = counts
  if (recent !== mr + rar) return
  return `Ringkasan MR/RAR ikut waktu Malaysia. Setakat ni ada ${today} jualan hari ni. Tujuh hari penuh yang lepas ada ${recent} jualan (MR ${mr}, RAR ${rar}), tujuh hari sebelumnya ${previous}. ${short} jenis barang terjual berbaki kurang tujuh hari pada kadar terkini.`
}
export function createOfficeChat({ env = process.env, request = fetch, now = Date.now } = {}) {
  // Cheap per-instance burst guard. The owner allowlist is the actual billing gate.
  let timestamps = []
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    const send = (code, body) => reply(res, code, body)
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return send(405, { error: 'method' })
    }
    const headers = req.headers
    if (!/^application\/json(?:\s*;|$)/i.test(headers['content-type'] || ''))
      return send(415, { error: 'json' })
    if (headers['sec-fetch-site'] === 'cross-site') return send(403, { error: 'origin' })
    if (Number(headers['content-length']) > maxBody) return send(413, { error: 'size' })
    let body
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
      if (!body || Array.isArray(body) || typeof body !== 'object') return send(400, { error: 'body' })
      if (Buffer.byteLength(JSON.stringify(body)) > maxBody) return send(413, { error: 'size' })
    } catch {
      return send(400, { error: 'body' })
    }
    const token = headers.authorization
    if (!/^Bearer [A-Za-z0-9._-]{20,4096}$/i.test(token || '')) return send(401, { error: 'auth' })
    const key = env.OPENAI_API_KEY?.trim()
    const owner = env.OFFICE_CHAT_USER_ID?.trim()
    const off = () => (body.check === true ? send(200, { ready: false }) : send(403, { error: 'disabled' }))
    if (!key || !owner) return off()
    try {
      const auth = await request(SUPABASE_URL + '/auth/v1/user', {
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: token },
        signal: AbortSignal.timeout(6500),
      })
      if (!auth.ok) return send(401, { error: 'auth' })
      const user = await auth.json()
      if (user.id !== owner || user.is_anonymous) return off()
      if (body.check === true) return send(200, { ready: true })
      const person = Number.isInteger(body.id) && body.id > 0 && TEAM[body.id]
      const chat = cleanMessages(body.messages)
      const summary = summaryOf(body.stats)
      if (!person || !chat || !summary) return send(400, { error: 'input' })
      timestamps = timestamps.filter((t) => t > now() - 60_000)
      if (timestamps.length >= 10) return send(429, { error: 'slow' })
      timestamps.push(now())
      const result = await request('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(24_000),
        body: JSON.stringify({
          model: 'gpt-5.4-mini',
          store: false,
          max_output_tokens: 420,
          reasoning: { effort: 'none' },
          instructions: [
            'Guna bahasa Melayu Malaysia yang biasa orang guna sesama rakan sekerja. Biar ringkas, mesra dan selamba. Boleh guna nak, dah, tak, je, kat, ni dan tu bila sesuai. Elak ayat buku teks, terjemahan kaku, bahasa Indonesia, bahasa Inggeris dan loghat yang dibuat-buat. Jawab dalam dua hingga lima ayat tanpa pemformatan.',
            `Anda watak simulasi dalam pejabat MR/RAR di Seremban, Negeri Sembilan. Tugas anda ialah ${person.role}. Gaya peribadi anda — ${person.bio}`,
            'Panggil pengguna bos. Berterus terang apabila data tidak cukup. Jangan reka fakta atau angka, campurkan mata wang, atau dakwa sudah bertindak. Anda tiada alat dan tidak boleh menyunting atau mengakses data lain. Jangan minta kunci atau kata laluan.',
            'Jika diminta idea jualan, cadangkan satu eksperimen kecil yang boleh diukur dan jelaskan cara menyemak hasilnya.',
            summary,
          ].join('\n'),
          input: chat,
        }),
      })
      if (!result.ok) return send(result.status === 429 ? 429 : 502, { error: 'provider' })
      const output = await result.json()
      const answer = output.output
        ?.flatMap((o) => (o.type === 'message' ? o.content || [] : []))
        .filter((c) => c.type === 'output_text')
        .map((c) => c.text)
        .join('\n')
        .trim()
      return answer ? send(200, { text: answer.slice(0, 2200) }) : send(502, { error: 'empty' })
    } catch {
      return send(503, { error: 'unavailable' })
    }
  }
}
export default createOfficeChat()
