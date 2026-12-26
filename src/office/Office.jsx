import { lazy, Suspense, Component } from 'react'
import { Building2, ArrowLeft } from 'lucide-react'
const Headquarters = lazy(() => import('./Headquarters.jsx'))

class OfficeBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="loading-screen" lang="ms">
        <Building2 size={32} />
        <h2>Tak dapat buka pejabat</h2>
        <p>Rekod jualan dan stok tak terjejas. Cuba masuk semula, ya.</p>
        <button className="button" onClick={this.props.onExit}>
          <ArrowLeft size={18} /> Kembali
        </button>
      </div>
    )
  }
}

export default function Office(props) {
  return (
    <OfficeBoundary onExit={props.onExit}>
      <Suspense
        fallback={
          <div className="loading-screen" lang="ms">
            <Building2 size={32} />
            Sekejap, lif tengah naik…
          </div>
        }
      >
        <Headquarters key={props.user.id} {...props} />
      </Suspense>
    </OfficeBoundary>
  )
}
