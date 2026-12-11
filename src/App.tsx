import { CameraControls } from './components/controls/CameraControls'
import { Header } from './components/Header'
import { InfoPanel } from './components/info/InfoPanel'
import { ExposureMeter } from './components/preview/ExposureMeter'
import { SimulatorView } from './components/preview/SimulatorView'

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 gap-4 p-4 lg:grid-cols-[300px_minmax(0,1fr)_300px]">
        <div className="order-2 lg:order-1">
          <CameraControls />
        </div>
        <div className="order-1 space-y-3 lg:order-2">
          <SimulatorView />
          <ExposureMeter />
        </div>
        <div className="order-3">
          <InfoPanel />
        </div>
      </main>
    </div>
  )
}
