;(() => {
  const modes = ['system', 'light', 'dark', 'lagoon', 'orchid', 'sand']
  const scheme = matchMedia('(prefers-color-scheme: light)')
  const apply = (value) => {
    const theme = modes.includes(value) ? value : 'dark'
    const resolved = theme === 'system' ? (scheme.matches ? 'light' : 'dark') : theme
    const root = document.documentElement
    root.dataset.appearance = theme
    root.dataset.theme = resolved
    const colors = { light: '#f5f6fa', dark: '#0c0d11', lagoon: '#091818', orchid: '#15121f', sand: '#f8f4ec' }
    document.querySelector('meta[name="theme-color"]').content = colors[resolved]
  }
  window.applyAppearance = apply
  let theme
  try {
    theme = localStorage.getItem('tracker-appearance')
  } catch {}
  apply(theme)
  scheme.addEventListener('change', () => apply(document.documentElement.dataset.appearance))
  addEventListener('storage', (evt) => {
    if (evt.key === 'tracker-appearance') apply(evt.newValue)
  })
})()
