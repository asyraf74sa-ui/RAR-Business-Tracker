import { useState } from 'react'
import { Check, Monitor, Moon, Sun, Waves, Flower2, Sunset, Palette } from 'lucide-react'
import { Dialog, IconButton } from './ui.jsx'

const options = [
  ['system', 'System', Monitor, '#e8ecf4', '#1b1d22'],
  ['light', 'Light', Sun, '#f7f9ff', '#abd8ff'],
  ['dark', 'Dark', Moon, '#111217', '#535d83'],
  ['lagoon', 'Lagoon', Waves, '#054544', '#17baa4'],
  ['orchid', 'Orchid', Flower2, '#462d60', '#c499ff'],
  ['sand', 'Sand', Sunset, '#ffe5b9', '#d48758'],
]

export default function Appearance({ wide = false }) {
  const [open, setOpen] = useState(false)
  const [, redraw] = useState(0)
  function choose(value) {
    window.applyAppearance(value)
    try {
      localStorage.setItem('tracker-appearance', value)
    } catch {
      /* use for this tab */
    }
    redraw((v) => v + 1)
  }
  return (
    <>
      {wide ? (
        <button className="rail-link" onClick={() => setOpen(true)}>
          <Palette size={19} />
          Appearance
        </button>
      ) : (
        <IconButton label="Appearance" onClick={() => setOpen(true)}>
          <Palette size={19} />
        </IconButton>
      )}
      <Dialog
        open={open}
        title="Appearance"
        description="Choose a look for this device."
        onClose={() => setOpen(false)}
      >
        <div className="looks-grid">
          {options.map(([value, label, Icon, a, b]) => {
            const active = value === document.documentElement.dataset.appearance
            return (
              <button key={value} aria-pressed={active} onClick={() => choose(value)}>
                <i style={{ '--swatch': a, '--swatch2': b }}>
                  <Icon size={22} />
                </i>
                <span>
                  {label}
                  {active && <Check size={16} />}
                </span>
              </button>
            )
          })}
        </div>
      </Dialog>
    </>
  )
}
