# LENTE · Frontend

Interfaz web de **LENTE**, herramienta de alfabetización mediática para estudiantes de colegio basada en el análisis crítico del discurso de Teun A. van Dijk. Trabajo de grado, Programa de Ingeniería de Sistemas, Universidad de Manizales.

**Producción:** https://lente.interlabit.net

## Para qué sirve este repositorio

Contiene **las pantallas** que usan el administrador, el profesor y el estudiante. No guarda datos ni califica: para eso llama a la API del repositorio del backend.

| Repositorio | Contiene | Trabaje aquí para |
|---|---|---|
| **[maferamirezserna/lente-frontend](https://github.com/maferamirezserna/lente-frontend)** (este) | Interfaz web en React 18, TypeScript y Vite | Cambiar pantallas, textos visibles o diseño |
| [mvega09/lente](https://github.com/mvega09/lente) | API, base de datos PostgreSQL e inteligencia artificial | Cambiar reglas de calificación, permisos, rutas, datos o la IA |

## Puesta en marcha

**Requisito:** [Node.js 20 o más](https://nodejs.org).

```bash
git clone https://github.com/maferamirezserna/lente-frontend.git && cd lente-frontend
npm install
```

| Comando | Para qué |
|---|---|
| `npm run demo` | Ver la interfaz con datos de ejemplo, sin backend |
| `npm run dev` | Trabajar contra el backend real |
| `npm run build` | Comprobar los tipos y generar `dist/` |
| `npm run preview` | Ver localmente lo compilado |

`demo` y `dev` abren http://localhost:3000.

### Modo de demostración

Acepta cualquier clave. El usuario decide el rol: `admin` entra como administrador, `estudiante` como estudiante y cualquier otro como profesor. Los datos son ficticios y no salen del navegador.

### Con el backend real

Conecte la VPN de la universidad (FortiClient) y ejecute `npm run dev`. Las peticiones a `/api` se reenvían al backend. Para apuntar a otro, copie `.env.example` como `.env` y cambie `LENTE_BACKEND`. Use una cuenta de prueba; las claves se entregan por un canal privado.

## Pantallas

| Rol | Ruta | Pantalla |
|---|---|---|
| Todos | `/login`, `/cambiar-clave` | Entrada y cambio de clave |
| Administrador | `/admin` | Cuentas de profesores, estudiantes y modo supervisión |
| Profesor | `/cursos` | Mis cursos |
| Profesor | `/cursos/:id` | Estudiantes, cuentas y modo aula |
| Profesor | `/cursos/:id/panel` | Panel del curso y exportación de resultados |
| Profesor | `/cursos/:id/momentos` | Momentos del curso |
| Profesor | `/momentos` | Editor de momentos |
| Profesor | `/estudiantes/:id` | Progreso de un estudiante |
| Profesor | `/textos`, `/textos/:id` | Biblioteca y revisión de lo que preparó la IA |
| Estudiante | `/mis-actividades` | Momentos y actividades asignadas |
| Estudiante | `/momentos/partes/:id` | Una parte de un momento |
| Estudiante y profesor | `/actividad/:id` | Análisis de una noticia: idea principal, organización, palabras y resultado |

## Estructura

```text
src/
  main.tsx         rutas y control de acceso por rol
  auth.tsx         sesión
  api/client.ts    único cliente de la API (token y errores)
  api/types.ts     tipos según la API
  api/demo*.ts     datos de ejemplo del modo demostración
  components/      piezas compartidas (modo aula, ejercicios, exportación…)
  pages/           una pantalla por archivo
  styles.css       colores, botones y animaciones
public/            logo e imágenes de los momentos
deploy/            configuración de nginx
docs/diseno/       maquetas y capturas del diseño
```

Los colores se cambian en las variables del inicio de `src/styles.css`; la tipografía, en `index.html`.

## Antes de publicar un cambio

No hay pruebas automáticas. Ejecute `npm run build`, que falla si hay errores de tipos, y revise la pantalla en `npm run demo`, en computador y en tamaño de celular. Los datos de `api/demo.ts` deben usar los mismos valores que devuelve la API.

## Despliegue

El sitio se sirve con nginx desde `/var/www/lente` en la VM de aplicación. Con los cambios ya en `main`:

```bash
cd ~/lente-frontend
git pull --ff-only origin main
npm install
npm run build
cp -r dist/. /var/www/lente/
```

No borre `/var/www/lente/imagenes`. En una instalación nueva, copie [`deploy/nginx-lente.conf`](deploy/nginx-lente.conf) a `/etc/nginx/sites-available/lente` y enlácelo en `sites-enabled`: sirve la página, reenvía `/api` al backend en el puerto 8000 y bloquea la documentación de la API.

## Historial de cambios

El historial de versiones está en los [commits](https://github.com/maferamirezserna/lente-frontend/commits/main) y [pull requests](https://github.com/maferamirezserna/lente-frontend/pulls?q=is%3Apr). Cada cambio se hace en una rama, se integra en `main` con un pull request y después se despliega.

## Privacidad

Los estudiantes son menores de edad. No incluya nombres reales en el código, en los datos de ejemplo ni en capturas. Para probar en la plataforma use el prefijo «PRUEBA -».

## Equipo

| Integrante | Rol |
|---|---|
| María Fernanda Ramírez Serna | Product Owner · frontend |
| Mateo Vega Castaño | Tech Lead · backend, IA y GitHub |
| Juan Fernando Parra Rincón | Scrum Master · base de datos |

Docente solicitante: Julián Danilo Castro García. Dirección del trabajo de grado: Viviana Cardona Posada.
