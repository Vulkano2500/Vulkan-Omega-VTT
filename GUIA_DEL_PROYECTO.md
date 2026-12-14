# Vulkan Omega — guía acumulativa de entregas

## Estado de la entrega

**11 de diciembre de 2026 · Etapa 1 · Aplicación 0.1.0 · «Sentando bases».**

Código preparado, pendiente de tus compilaciones, pruebas y validación. Esta
entrega no declara la etapa validada ni apta para sustituir producción. El
asistente no instaló dependencias, ejecutó el proyecto, lanzó pruebas, aplicó SQL,
configuró servicios, creó commits ni desplegó. Los comandos de esta guía son para
que tú los ejecutes cuando corresponda. No se inicia la etapa 2 sin tu resultado.

Las especificaciones aprobadas siguen siendo los seis documentos v2.3 incluidos.
La versión 0.1.0 identifica el código; no reemplaza la versión documental 2.3.

## Qué incluye la etapa 1

- Acceso con usuario y contraseña, sin correo real o ficticio y sin dominio comprado.
- Un administrador, creado mediante una herramienta local, sin alta pública administrativa.
- Invitaciones de registro: un enlace por amigo, un uso, una hora desde su creación y cancelación administrativa.
- Abrir o previsualizar el enlace no lo consume. Su uso se confirma junto con la creación de cuenta en PostgreSQL.
- Recuperación por enlace, previa comprobación de identidad fuera de Vulkan. Emitir otro invalida el anterior; cambiar la contraseña cierra todas las sesiones de esa cuenta.
- Recuperación administrativa de emergencia desde tu terminal, conservando la identidad del administrador y cancelando sus sesiones y enlaces pendientes.
- Passport, sesiones persistentes PostgreSQL, cookie HttpOnly, CSRF, comprobación de origen, límites de intentos compartidos entre instancias y contraseñas protegidas con scrypt.
- Vencimiento tras dos horas sin interacción y aviso cinco minutos antes. Las consultas automáticas no renuevan la sesión.
- Pantallas de acceso, registro, recuperación, cuenta y administración en CSS/JavaScript, con fondo e icono originales, paleta de fuego, superficies translúcidas y bordes cálidos.

Campañas, personajes, juego simultáneo, narración, chat, tablero, imágenes de
usuarios, importación y respaldos completos quedan en sus etapas. El original se
conserva en `referencia/vulkan-online/`, fuera del build y de Vercel. No activar
sus páginas ni su WebSocket como un atajo: todavía utilizan el acceso antiguo.

## Aplicar esta entrega y las siguientes

1. Conserva el proyecto original y sus datos por separado. No sobrescribas producción.
2. Descomprime `Vulkan_Omega_Etapa_1_Sentando_bases.zip` en una carpeta nueva. Su raíz contiene `package.json` y esta guía.
3. Esta primera entrega es completa: código activo, referencia original seleccionada y seis documentos. No incluye `.git`, credenciales, `node_modules`, `dist` ni un lockfile inventado para el proyecto nuevo.
4. En entregas posteriores, comprueba primero la versión de base indicada. Respalda o confirma tus cambios en Git; superpón únicamente los archivos entregados respetando rutas.
5. Los ZIP parciales no eliminan archivos. Cada retirada o cambio de nombre se indicará expresamente aquí. Esta entrega no exige eliminar archivos de una instalación anterior porque se aplica en carpeta nueva.
6. Lee cambios y pasos nuevos, aplica únicamente el SQL pendiente y ejecuta las validaciones de la fase. No repitas scripts de creación inicial ni restauraciones por rutina.
7. Comunica resultados y errores sin contraseñas, cookies ni enlaces privados. Las correcciones actualizarán esta misma guía.

## Dependencias y decisiones de implementación

Se conserva la arquitectura JavaScript + Vite + Express del original. Se añaden
Passport y un almacén PostgreSQL, sin React, Next.js, ORM ni proveedor externo de
identidad. El servidor nuevo usa Express 5 para manejar errores de rutas async;
el servidor Express 4 del original permanece aislado. Sus rutas se adaptarán
antes de incorporarlas, especialmente patrones de URL y WebSocket.

| Paquete | Versión fijada |
|---|---|
| express | 5.3.0 |
| passport | 0.7.0 |
| passport-local | 1.0.0 |
| express-session | 1.19.0 |
| connect-pg-simple | 10.0.0 |
| pg | 8.23.1 |
| vite | 8.4.2 |

Las versiones proceden de documentación/manifiestos oficiales consultados; no se
han descargado ni instalado sus paquetes. Falta comprobar resolución, auditoría
y compatibilidad real. Node objetivo: **24.x**. El primer `npm install` generará
el `package-lock.json` raíz: revísalo y consérvalo en Git. El lockfile dentro de
`referencia/` pertenece solo al original y no gobierna esta aplicación.

`.npmrc` deshabilita scripts de instalación. Si un paquete necesita un paso
adicional, revisa el script concreto antes de autorizarlo; no actives todos los
scripts sin revisión. Las órdenes `npm run build` y `npm test` siguen siendo
órdenes explícitas tuyas. No se instalaron fuentes externas: la interfaz usa
fuentes del sistema y recursos locales, evitando peticiones a Google Fonts.

## Preparar Supabase de pruebas

1. Crea un proyecto **Free** destinado a las pruebas de Vulkan. Guarda por separado las credenciales del proveedor. No uses una base con datos reales para las pruebas de integración.
2. En SQL Editor, revisa y ejecuta **una sola vez** `sql/001_cuentas.sql` completo. Crea el esquema privado `vulkan_auth`, cinco tablas, políticas para el servidor y el rol `vulkan_app`, inicialmente sin LOGIN. No crea usuarios de Supabase Auth.
3. Habilita LOGIN y asigna una contraseña aleatoria nueva al rol `vulkan_app` desde la administración de PostgreSQL. Si utilizas SQL, la operación es `ALTER ROLE vulkan_app WITH LOGIN PASSWORD 'TU_VALOR_PRIVADO';`. Introduce el valor solo en una sesión administrativa privada; no guardes esa sentencia con la contraseña real en el repositorio ni en esta guía. Trata el historial SQL del proveedor como sensible.
4. No agregues `vulkan_auth` a los esquemas expuestos por Data API. `anon` y `authenticated` no tienen acceso. Las políticas conceden DML al rol de servidor; la autorización de las cuentas Vulkan se realiza en Express, no mediante `auth.uid()`.
5. Copia la cadena **Transaction pooler** desde Connect. Usa el host y el puerto que muestre Supabase; no inventes el host a partir de la región. Sustituye el usuario por `vulkan_app.REFERENCIA_DEL_PROYECTO` y usa la contraseña de ese rol, codificada para URL cuando contenga caracteres especiales.
6. La conexión usa TLS con validación de certificado. Descarga la CA que indique Supabase y configura `DATABASE_CA` si la cadena no está en las autoridades de confianza de Node. No desactives `rejectUnauthorized` ni uses `NODE_TLS_REJECT_UNAUTHORIZED=0`.
7. No se necesitan buckets, claves `anon`/`service_role`, Realtime ni ajustes de Supabase Auth en esta etapa. La base privada es suficiente.

El SQL no es idempotente: si ya existe el rol/esquema, detente y revisa el estado;
no borres tablas para repetirlo. Es un script de instalación manual, no una
migración ya registrada en Supabase CLI. Se incorporará una estrategia de
migraciones incrementales antes de ampliar el esquema en las siguientes fases.

## Configuración local

Dentro de la carpeta nueva, con Node 24.x y npm disponibles:

```bash
cp .env.example .env
npm install
```

Edita `.env` en tu equipo:

| Variable | Configuración |
|---|---|
| `DATABASE_URL` | Transaction pooler con el rol `vulkan_app`; sin parámetros `sslmode`, `sslcert`, `sslkey` ni `sslrootcert` |
| `DATABASE_CA` | CA PEM del proveedor, si hace falta; admite saltos representados como `\n` |
| `SESSION_SECRET` | Secreto nuevo generado con al menos 32 bytes aleatorios |
| `APP_ORIGIN` | Exactamente `http://127.0.0.1:5173` para desarrollo |
| `NODE_ENV` | `development` |
| `PORT` | `3001` |

Puedes generar el secreto **en tu terminal privada**:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Guárdalo en `.env`; no lo pegues en el chat. En dos terminales separadas:

```bash
npm run server
```

```bash
npm run dev
```

Abre **http://127.0.0.1:5173**. No alternes `localhost` y `127.0.0.1`: cambia el
origen y la cookie. Vite pasa `/api` al servidor local. El servidor escucha solo
en loopback. Para probar el build local, ejecuta `npm run build`, cambia
`APP_ORIGIN` a `http://127.0.0.1:3001`, reinicia `npm start` y visita esa dirección.
Después restaura el origen de desarrollo si vuelves a Vite. No uses `vite preview`
como sustituto del backend.

## Crear el administrador y registrar amigos

Ejecuta en una terminal interactiva privada:

```bash
npm run admin:create
```

Solicita usuario, contraseña, repetición y confirmación. La contraseña no se
muestra ni se pasa como argumento. Solo puede existir un administrador; una
segunda ejecución debe rechazar la creación. Usa 3–32 letras ASCII, números o
guiones bajos para el usuario; se normaliza a minúsculas. La contraseña admite
frases y Unicode, entre 12 y 128 caracteres; no se recortan espacios.

Accede con esa cuenta. En Administración, crea una invitación con una referencia
del amigo. Copia el enlace que se muestra y envíalo tú por un canal privado. No
se envían correos ni mensajes automáticamente. El enlace se muestra completo
solo al crearlo; la base conserva únicamente su hash.

El secreto viaja en el fragmento `#register=…` o `#recover=…`, que no forma parte
de la petición HTTP inicial. La página lo retira de la barra de direcciones y
lo conserva en memoria hasta completar el formulario. Si recargas antes de
enviarlo, vuelve a abrir el enlace original. Un enlace reenviado puede usarlo
quien lo posea: la referencia del amigo no verifica su identidad.

## Recuperación y emergencia

Para un amigo: verifica su identidad fuera de Vulkan, selecciona su cuenta,
marca la comprobación y crea el enlace de recuperación. Emitir uno nuevo cancela
el anterior. Abrirlo no cambia nada; al guardar la nueva contraseña se consume y
se invalidan las sesiones previas de esa cuenta. El nombre y el identificador
de usuario se conservan.

Si pierdes el acceso administrativo, usa tu equipo de confianza con las variables
del **entorno que deseas recuperar**:

```bash
npm run admin:recover
```

Debes conocer el usuario administrador y tener acceso autorizado a PostgreSQL.
La herramienta mantiene su identidad, cambia la contraseña, invalida sus
sesiones y cancela todos los enlaces pendientes emitidos por él. No crea un
segundo administrador ni deja una puerta pública de recuperación. Recuperar
tus cuentas de GitHub, Vercel y Supabase sigue dependiendo de sus proveedores.

## Subir a GitHub

Después de revisar los archivos y realizar tus validaciones, crea un repositorio
privado vacío en GitHub. Desde la raíz local:

```bash
git init
git branch -M main
git add .
git diff --cached --stat
git diff --cached --name-only
```

Revisa que no estén `.env`, certificados privados, contraseñas, enlaces de
invitación, `node_modules`, `dist` o ZIP de entregas. El lockfile raíz generado
por tu instalación sí debe incluirse. La referencia original se conserva como
fuente, sin su historial Git anterior. Luego:

```bash
git commit -m "feat: Sentando bases"
git remote add origin URL_DE_TU_REPOSITORIO_PRIVADO
git push -u origin main
```

Sustituye la URL antes de ejecutar el comando. Si ya existe un repositorio, usa
su rama/remoto y revisa los cambios; no reinicialices ni fuerces un push.

## Configurar Vercel sin comprar dominio

1. Importa el repositorio en un proyecto **Hobby de pruebas**. No vincules todavía el despliegue de producción del original.
2. Usa la raíz con `package.json`, preset Vite, Node **24.x**, build `npm run build` y salida `dist`. `api/index.js` exporta Express como función; `vercel.json` encamina `/api/*` hacia ella.
3. Después de generar y subir el lockfile, configura instalación `npm ci --ignore-scripts`. El primer despliegue debe esperar a que existan las variables y la base preparadas.
4. En Variables de entorno, añade `DATABASE_URL`, `DATABASE_CA` si corresponde, `SESSION_SECRET`, `NODE_ENV=production` y `APP_ORIGIN=https://NOMBRE_ESTABLE.vercel.app`. No uses el prefijo `VITE_` para ninguna credencial.
5. Usa la dirección gratuita estable que Vercel asigne al proyecto. El origen no lleva ruta ni fragmento. No necesitas configurar un proveedor OAuth, un dominio comprado o correo de acceso.
6. Revisa que las variables correspondan al entorno elegido. No compartas base real y secretos con previews de ramas no confiables. Las URLs de preview diferentes al origen configurado no aceptarán formularios; no amplíes el origen a `*` para resolverlo.
7. Despliega tú y valida API, cookie, TLS, SQL y UI antes de invitar al grupo. Si cambias el origen o el secreto, vuelve a desplegar. Cambiar el secreto cierra el acceso de las cookies anteriores.

La cookie de producción es `__Host-vulkan.sid`: Secure, HttpOnly, SameSite=Lax,
Path=/ y sin Domain. HTTPS lo proporciona la dirección gratuita de Vercel. El
servidor no mantiene un WebSocket ni un almacén de cuentas en memoria. Los
recursos de `referencia/` quedan excluidos del despliegue.

## Pruebas que ejecutarás tú

### Instalación, código y compilación

```bash
npm test
npm run build
npm audit
```

`npm test` comprueba normalización, límites de contraseña, hashes con sal y
validación de tokens; no demuestra el funcionamiento de PostgreSQL ni Vercel.
Revisa avisos de seguridad y dependencias transitivas antes de publicar. No uses
`npm audit fix --force` sin revisar los cambios.

### Integración automatizada opcional en una base descartable

Prepara el servidor local y el administrador contra una base separada de pruebas.
Crea `.env.test` (ignorado por Git):

```dotenv
VULKAN_TEST_ISOLATED=YES
APP_ORIGIN=http://127.0.0.1:5173
TEST_ADMIN_USER=TU_ADMIN_DE_PRUEBAS
TEST_ADMIN_PASSWORD=TU_CONTRASENA_DE_PRUEBAS
```

Con ambos servidores locales activos y sin intentos recientes que hayan agotado
los límites, ejecuta:

```bash
npm run test:integration
```

La prueba crea una cuenta y enlaces, no los borra; usa el administrador solo de
pruebas. Comprueba formulario inválido sin consumo, dos registros simultáneos
con un enlace (uno gana), denegación de administración al jugador, consultas de
estado sin renovación y recuperación con revocación de sesión/contraseña previas.
Si acabas de realizar muchos intentos, espera a que venza la ventana del límite
antes de repetir; no desactives la protección para lograr un resultado verde.

### Validaciones manuales obligatorias de esta etapa

| Comprobación | Resultado esperado |
|---|---|
| Crear administrador dos veces | Solo la primera creación tiene éxito |
| Abrir/recargar un enlace y verlo desde Discord | No consume el registro; no revela el token en una URL enviada al servidor |
| Cancelar invitación y tratar de registrarse | Rechazado sin crear cuenta |
| Usar enlace tras una hora | Rechazado; abrirlo no reinicia la hora |
| Usuario ocupado con invitación válida | Error comprensible; invitación sin consumir |
| Emitir dos recuperaciones para una cuenta | La primera queda cancelada |
| Recuperar con sesiones en dos navegadores | Ambos accesos anteriores pierden autorización; la identidad se conserva |
| Reiniciar backend o redeploy sin cambiar secretos | La sesión válida sigue en PostgreSQL |
| Manipular rol/ID/token/CSRF/origen en peticiones | Sin elevación de permisos; origen/CSRF incorrectos reciben 403 |
| Consultar esquema privado por Data API | Sin acceso con anon ni authenticated |
| Bloquear PostgreSQL o desconectar red | Error visible, sin anunciar guardado exitoso |
| Navegar con teclado y a 320 px / zoom 200 % | Formularios utilizables, foco visible, sin desplazamiento horizontal necesario |
| Preferencia de movimiento reducido | Sin transiciones de pulsación |
| Recuperación administrativa de emergencia | Misma identidad, sesiones anteriores cerradas y enlaces pendientes cancelados |
| Vercel: `/api/auth/session` | JSON, no HTML ni 404; cookie Secure en HTTPS |

### Inactividad: validación separada

Haz la prueba con una cuenta descartable y comprueba `last_activity` en la base.
No cambies los intervalos del código de producción para simular resultados.

1. Inicia sesión y no interactúes. Las consultas de estado periódicas no deben cambiar `last_activity` ni `expiresAt`.
2. A los 115 minutos, debe aparecer el aviso. A los 120, ninguna API privada debe aceptar esa sesión. Las pestañas suspendidas muestran el estado al volver; el navegador no puede garantizar un aviso mientras está dormido.
3. Pulsa «Continuar conectado» durante el aviso: debe registrarse una interacción nueva y desaparecer el aviso después de la respuesta del servidor.
4. Escribe o navega: la actividad se envía agrupada, como máximo una petición cada 15 segundos, con un envío final pendiente. El tiempo se calcula con el reloj del servidor; la agrupación introduce hasta 15 segundos de diferencia respecto de la interacción física.
5. Dos pestañas del mismo navegador comparten cookie y plazo; un navegador/dispositivo diferente tiene su propia sesión. Deja uno inactivo y utiliza el otro: el inactivo debe vencer igualmente.
6. Repite con pestaña oculta, suspensión del equipo, reconexión y respuestas retrasadas. Un evento recibido o una consulta automática no deben revivir una sesión vencida. Una petición deliberada a `/activity` representa actividad declarada del cliente; no se pretende demostrar criptográficamente que hay una persona ante el teclado.

Para acelerar una revisión exploratoria, puedes mover `last_activity` de una
sesión de prueba desde SQL Editor y esperar a la próxima consulta. Eso no
sustituye la prueba real de dos horas, ni valida el vencimiento de la cookie.
No se incluye ningún endpoint de viaje temporal ni bypass de autenticación.

## Límites y operación ligera

- El pool del servidor tiene una conexión por instancia; no usa consultas preparadas con nombre ni estado PostgreSQL dependiente de una conexión persistente. Falta medir esperas y consumo reales.
- Límites iniciales: 180 peticiones por IP/minuto; 40 intentos de autenticación por IP/15 minutos; 10 por usuario/15 minutos; 8 operaciones de autenticación globales/10 segundos; 30 enlaces por administrador/hora. Pueden requerir ajuste tras tus pruebas, especialmente si compartís IP.
- scrypt usa N=65536, r=8, p=2 y sal aleatoria de 16 bytes. Falta medir latencia/memoria en Vercel. No se aplica una rebaja silenciosa de seguridad si hay problemas de rendimiento.
- El código aplica la inactividad en PostgreSQL además del vencimiento de cookie/almacén. Las consultas automáticas no actualizan la fila de actividad. Las cuentas revocadas se comprueban en cada petición; no se usa una copia de rol autoritativa en el navegador.
- No hay limpieza con temporizadores en funciones serverless. Ejecuta manualmente `npm run auth:cleanup` al finalizar las pruebas o periódicamente desde tu equipo con el entorno correcto. Elimina sesiones/contadores vencidos y enlaces vencidos hace más de 30 días; no borra cuentas. Es mantenimiento de acceso, no un respaldo.
- No hay duplicado del almacenamiento multimedia ni reproductor. La portada reutiliza `landing-7.jpg` del original (unos 147 KB), copiada como `public/landing-bg.jpg`; evita servir la portada original de 6,7 MB. Es un recurso estático del proyecto, no un bucket de contenido de usuarios.
- Las cuotas de imágenes y tres encuentros simultáneos siguen documentadas para sus etapas; esta entrega no verifica capacidad para 30 jugadores ni garantiza disponibilidad ilimitada gratuita.

## Orden de las fases y futuras actualizaciones

| Etapa | Entrega prevista | Antes de darla por cerrada |
|---|---|---|
| 1. Cuentas y acceso | Esta entrega | Tus pruebas de acceso, enlaces, persistencia, emergencia e inactividad |
| 2. Permisos y persistencia | Campañas, personajes, aislamiento y guardado | Validar permisos, notas privadas y revocación |
| 3. Encuentros | Tres plazas, pausa y reconexión | Concurrencia sin cuarta plaza y recuperación de estado |
| 4. Narración | Imágenes, presentaciones, chat y dados | Cuotas, privacidad, historial y consistencia |
| 5. Tablero | Adaptación del original, barra inferior, criaturas | Permisos, interacción, marcos y ausencia de header |
| 6. Importación y respaldo | Importación manual revisada y copias | Muestras reales, integridad y restauración aislada |
| 7. Validación conjunta | Uso real del grupo | Seguridad, móvil, accesibilidad y coste cero |

Las instrucciones concretas, scripts SQL y rutas modificadas de cada fase se
añadirán cuando exista su código. No ejecutes ahora operaciones de fases futuras.
Antes de aplicar cualquier corrección en pruebas: conserva tu versión, lee esta
guía, aplica el ZIP correspondiente, ejecuta los pasos que cambian y registra tu
commit real. No sustituyas un `.env` local con ejemplos de una entrega.

## Registro acumulativo de cambios y commits

| Entrega | Fecha | Base necesaria | Commit sugerido | Contenido | Validación |
|---|---|---|---|---|---|
| 0.1.0 — Etapa 1 completa | 2026-12-11 | Carpeta nueva; documentos v2.3 | `feat: Sentando bases` | Cuentas, enlaces, recuperación, administrador, sesiones persistentes e inactividad; interfaz de fuego/vidrio; SQL privado, configuración y pruebas para el usuario | Pendiente del usuario |

**Commit real:** pendiente de que lo crees tú. No hay un hash de commit inventado.
Las correcciones posteriores tendrán su propia fila, por ejemplo
`fix: Alineamiento de cuadrícula en la pantalla de inicio`, únicamente cuando
esa corrección se haya entregado. Cada fila indicará archivos retirados,
migraciones, instrucciones nuevas y resultado de tus pruebas.

## Fuentes técnicas consultadas

Consulta documental; no equivale a instalación ni validación de esta entrega.

- [Passport: sesiones](https://www.passportjs.org/concepts/authentication/sessions/).
- [Express: express-session](https://expressjs.com/en/resources/middleware/session/).
- [connect-pg-simple: opciones del almacén](https://github.com/voxpelli/node-connect-pg-simple).
- [Supabase: conexión PostgreSQL y transaction pooler](https://supabase.com/docs/guides/database/connecting-to-postgres).
- [Supabase: changelog](https://supabase.com/changelog).
- [node-postgres: TLS y parámetros de conexión](https://node-postgres.com/features/ssl).
- [OWASP: parámetros de scrypt](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- [Vercel: funciones Node.js](https://vercel.com/docs/functions/runtimes/node-js) y [configuración vercel.json](https://vercel.com/docs/project-configuration/vercel-json).

Pendientes técnicos explícitos: instalación y lockfile; auditoría de dependencias;
compatibilidad Node/Passport/Express; TLS y permisos del rol privado; rutas y
cookie tras proxy Vercel; consumo de scrypt; carreras en base real; inactividad y
sincronización de pestañas; revisión visual, teclado y móvil. Ninguno se presenta
como superado por haber escrito el código.
