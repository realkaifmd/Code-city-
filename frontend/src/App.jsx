import { useCity } from './store/useCity'
import Landing from './components/Landing'
import Workspace from './components/Workspace'

export default function App() {
  const hasCity = useCity((s) => !!s.city)
  return hasCity ? <Workspace /> : <Landing />
}
