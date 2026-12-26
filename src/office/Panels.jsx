import { lazy, Suspense } from 'react'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Dialog } from '../components/ui.jsx'
import { Elevator } from './Headquarters.jsx'

import { Stats, Agenda, Tasks, Task, Report } from './Meetings.jsx'
import { Chat, Connection } from './Chat.jsx'
import { Team, Profile, Clock } from './Personnel.jsx'
import { Player, Guide, Settings, Sync, Nearby } from './Controls.jsx'
import { Cafe } from './Cafe.jsx'
import { PackPlanner } from './PackPlanner.jsx'
import { Books, Vision, Focus, Journal, Print, Awards, Garden, ObjectPanel, View } from './Activities.jsx'
import { Memory, Ping, Cinema } from './Play.jsx'
import { Press, CloudState } from './ui.jsx'

const Library = lazy(() => import('./Library.jsx'))
const ReadingRoom = ({ g }) => (
  <Suspense fallback={<p role="status">Opening your library…</p>}>
    <Library g={g} />
  </Suspense>
)

function Confirm({ g }) {
  const { page, workspace, query, type } = g.panel
  const meeting = type === 'leaveSession'
  const navigating = type === 'goTracker'
  const confirm = () => {
    if (meeting) {
      g.finish()
      g.close()
      return
    }
    if (navigating) g.exit(page, workspace, query)
    else g.exit()
  }
  return (
    <div className="hq-stack">
      <p>
        {meeting
          ? 'Kalau keluar sekarang, keputusan yang belum disimpan akan hilang. Semua orang akan sambung kerja macam biasa.'
          : navigating
            ? 'Kita keluar dari pejabat dan buka rekod MR/RAR. Kalau ada borang yang belum disimpan, isi borang tu mungkin hilang.'
            : 'Hari dan tingkat disimpan dalam akaun bos. Sembang dan pemasa akan tamat bila bos keluar.'}
      </p>
      {g.live.pending && <CloudState g={g} />}
      <div className="hq-inline">
        <Press onClick={g.close}>
          <ArrowLeft /> Kembali
        </Press>
        <Press primary onClick={confirm}>
          {meeting ? (
            'Tamatkan sesi'
          ) : navigating ? (
            <>
              <ExternalLink /> Buka MR/RAR
            </>
          ) : (
            'Keluar pejabat'
          )}
        </Press>
      </div>
    </div>
  )
}
const panels = {
  lift: ['Lif utama', Elevator],
  agenda: ['Agenda mesyuarat', Agenda],
  monitor: ['Skrin meja', Stats],
  stats: ['Prestasi perniagaan', Stats],
  packs: ['Kira stok untuk pakej', PackPlanner],
  tasks: ['Tugasan dan minit', Tasks],
  minutes: ['Minit mesyuarat', Tasks],
  mail: ['Peti masuk', Tasks],
  task: ['Susulan keputusan', Task],
  report: ['Laporan rakan', Report],
  team: ['Pasukan MR / RAR', Team],
  profile: ['Profil pasukan', Profile],
  clock: ['Masa dan jadual', Clock],
  chat: ['Sembang', Chat],
  cafe: ['Kafe Selera', Cafe],
  audio: ['Bunyi dan muzik', Player],
  connection: ['Sambungan AI', Connection],
  settings: ['Tetapan pejabat', Settings],
  sync: ['Status data', Sync],
  guide: ['Teroka pejabat', Guide],
  nearby: ['Sekitar saya', Nearby],
  vision: ['Papan impian', Vision],
  awards: ['Galeri pencapaian', Awards],
  focus: ['Masa fokus', Focus],
  journal: ['Catatan peribadi', Journal],
  library: ['Your library', ReadingRoom],
  books: ['Reading corner', Books],
  print: ['Cetak minit', Print],
  garden: ['Kebun herba', Garden],
  view: ['Di kaki bukit', View],
  object: ['Teroka', ObjectPanel],
  cinema: ['Pawagam kecil', Cinema],
  memory: ['Pasangan rasa', Memory],
  ping: ['Pingpong', Ping],
  leaveSession: ['Nak tamatkan mesyuarat?', Confirm],
  exit: ['Nak keluar dari pejabat?', Confirm],
  goTracker: ['Nak buka rekod MR/RAR?', Confirm],
}
export default function Panels({ g }) {
  const { type, item, id } = g.panel
  const [base, Content] = panels[type] || panels.guide
  const title =
    type === 'object'
      ? item.label
      : type === 'chat' || type === 'monitor'
        ? base + ' · ' + g.team[id].name
        : base
  const wide = ['team', 'cafe', 'cinema', 'stats', 'monitor', 'agenda', 'awards', 'nearby'].includes(type)
  const english = type === 'library' || type === 'books'
  return (
    <Dialog
      open
      lang={english ? 'en' : 'ms'}
      closeLabel={english ? 'Close' : 'Tutup'}
      onClose={() => (g.closeGuard.current ? g.closeGuard.current() : g.close())}
      title={title}
      className={`hq-dialog hq-dialog-${type} ${wide ? 'hq-wide' : ''}`}
    >
      <Content g={g} />
    </Dialog>
  )
}
