import CityScene from '../scene/CityScene'
import { features } from '../registry'
import Hud from './Hud'
import Sidebar from './Sidebar'
import TopBar from './TopBar'

const bottom = features.filter((f) => f.placement === 'bottom')

export default function Workspace() {
  return (
    <div className="h-full flex flex-col">
      <TopBar />
      <div className="flex-1 flex min-h-0">
        <div className="relative flex-1 min-w-0">
          <CityScene />
          <Hud />
          {bottom.map(({ id, Panel }) => (
            <div key={id} className="panel absolute left-3 right-3 bottom-3 rounded-lg">
              <Panel />
            </div>
          ))}
        </div>
        <Sidebar />
      </div>
    </div>
  )
}
