import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './styles.css'
import { SesionProvider, inicioDe, useSesion } from './auth'
import { Cargando } from './components/ui'
import Login, { CambiarClave } from './pages/Login'
import Cursos from './pages/Cursos'
import Estudiantes from './pages/Estudiantes'
import Actividad from './pages/Actividad'
import Textos from './pages/Textos'
import Revision from './pages/Revision'
import Panel from './pages/Panel'
import Admin from './pages/Admin'
import Progreso from './pages/Progreso'
import MisActividades from './pages/MisActividades'
import MomentoParte from './pages/MomentoParte'
import MomentosCurso from './pages/MomentosCurso'
import EditorMomentos from './pages/EditorMomentos'

// Sin `rol`, cualquier sesión entra. Con `rol` (uno o varios), quien tenga otro rol vuelve a su inicio.
// El administrador que eligió un profesor (modo supervisión) también entra a las pantallas del profesor.
type RolPantalla = 'administrador' | 'profesor' | 'estudiante'

function Privada({ children, rol }: { children: ReactNode; rol?: RolPantalla | RolPantalla[] }) {
  const { usuario, cargando, supervisado } = useSesion()
  const loc = useLocation()
  if (cargando) return <Cargando />
  if (!usuario) return <Navigate to="/login" replace />
  if (usuario.debe_cambiar_clave && loc.pathname !== '/cambiar-clave') return <Navigate to="/cambiar-clave" replace />
  const roles = rol === undefined ? null : Array.isArray(rol) ? rol : [rol]
  const adminSupervisando = !!roles?.includes('profesor') && usuario.rol === 'administrador' && !!supervisado
  if (roles && !roles.includes(usuario.rol as RolPantalla) && !adminSupervisando) return <Navigate to={inicioDe(usuario)} replace />
  return <>{children}</>
}

const Profe = ({ children }: { children: ReactNode }) => <Privada rol="profesor">{children}</Privada>

function App() {
  const { usuario } = useSesion()
  return (
    <Routes>
      <Route path="/login" element={usuario ? <Navigate to={inicioDe(usuario)} replace /> : <Login />} />
      <Route path="/cambiar-clave" element={<Privada><CambiarClave /></Privada>} />
      <Route path="/admin" element={<Privada rol="administrador"><Admin /></Privada>} />
      <Route path="/cursos" element={<Profe><Cursos /></Profe>} />
      <Route path="/cursos/:id" element={<Profe><Estudiantes /></Profe>} />
      <Route path="/cursos/:id/panel" element={<Profe><Panel /></Profe>} />
      <Route path="/cursos/:id/momentos" element={<Profe><MomentosCurso /></Profe>} />
      <Route path="/momentos" element={<Profe><EditorMomentos /></Profe>} />
      <Route path="/estudiantes/:id" element={<Profe><Progreso /></Profe>} />
      <Route path="/textos" element={<Profe><Textos /></Profe>} />
      <Route path="/textos/:id" element={<Profe><Revision /></Profe>} />
      <Route path="/mis-actividades" element={<Privada rol="estudiante"><MisActividades /></Privada>} />
      <Route path="/momentos/partes/:id" element={<Privada rol="estudiante"><MomentoParte /></Privada>} />
      {/* La actividad la abre el profesor (modo aula) o el estudiante con su cuenta */}
      <Route path="/actividad/:id" element={<Privada rol={['profesor', 'estudiante']}><Actividad /></Privada>} />
      <Route path="*" element={<Navigate to={usuario ? inicioDe(usuario) : '/login'} replace />} />
    </Routes>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SesionProvider><App /></SesionProvider>
    </BrowserRouter>
  </StrictMode>,
)
