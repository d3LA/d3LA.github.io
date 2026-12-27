import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Learn } from './pages/Learn'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { NoteDetail, NotesIndex } from './pages/Notes'
import { Projects } from './pages/Projects'
import { Stack } from './pages/Stack'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/stack" element={<Stack />} />
          <Route path="/notes" element={<NotesIndex />} />
          <Route path="/notes/:slug" element={<NoteDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
