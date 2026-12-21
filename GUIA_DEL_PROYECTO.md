# Vulkan Omega — guía acumulativa de entregas

## Estado de la entrega

**20 de diciembre de 2026 · Entrega 0.6.13 sobre 0.6.12.
Resumen de sala con distribución compartida, enlace a ficha, tarjetas compactas
 y visibilidad de personajes para el DM. Mantiene SQL 019.
Sin migración, variables de entorno ni dependencias nuevas.
Pendiente de compilación y validación del usuario.**

El usuario confirmó compilación y pruebas sin errores, configuración de Supabase,
acceso local y en Vercel, persistencia al recargar, cierre/reingreso e invitaciones;
después confirmó satisfactoriamente las restantes pruebas de cierre de la etapa 1.
Se registra ese cierre como **validado por el usuario**, no como pruebas ejecutadas
por el asistente. Se resolvieron en configuración la CA TLS de Supabase y la
coincidencia exacta del dominio gratuito con APP_ORIGIN.

El usuario confirmó las pruebas de la etapa 2, el commit y el funcionamiento en
Vercel. Solicitó corregir su presentación antes de continuar: escritorio demasiado
centrado, bienvenida sobredimensionada, ausencia de navegación superior y ficha
con demasiado desplazamiento. La distribución 0.2.3 recibió su aprobación visual;
los controles de 0.2.4 fueron después validados por el usuario, que confirmó que todo funciona.
El asistente solo leyó fuentes, editó archivos y preparó el ZIP: no instaló paquetes,
compiló, ejecutó pruebas, aplicó SQL ni modificó GitHub, Vercel o Supabase.
Las instrucciones son para que tú las ejecutes. Las etapas anteriores conservan sus validaciones registradas; la confirmación más reciente valida los cambios solicitados en 0.5.6. La etapa 5 continúa en pruebas.

Las especificaciones de base siguen siendo los seis documentos v2.3 de entregas anteriores.
Esta guía conserva los acuerdos y el historial de las etapas anteriores y documenta ahora la etapa 5; este ZIP incremental no vuelve a incluir los seis documentos v2.3.
La versión 0.6.1 identifica el código; no reemplaza la versión documental 2.3.

**Para aplicar esta entrega lee «0.6.13 · Resumen y controles compactos», al final.
Es incremental sobre 0.6.12 con SQL 019 aplicado. No vuelvas a ejecutar SQL.
Actualiza cliente y servidor juntos como de costumbre.**

**Forma de trabajo acordada:** funcionalidad e interfaz se construyen y revisan
juntas en cada fase. No se pospone el diseño a una etapa estética posterior.
La validación de cada entrega incluye su composición de escritorio, densidad,
navegación, estados, móvil y teclado, además de los permisos y el guardado.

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

La etapa 2 incorpora campañas y personajes según el apartado nuevo al final.
Juego simultáneo, narración, chat, tablero, imágenes de usuarios, importación y
respaldos completos quedan en sus etapas. El original se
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

Las versiones se seleccionaron mediante fuentes oficiales y el usuario instaló
y validó la etapa 1. Node objetivo: **24.x**. La etapa 2 reutiliza el lockfile raíz
de esa instalación, cambiando solo sus dos metadatos de versión a 0.2.0; no añade
ni actualiza dependencias. El lockfile dentro de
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
| 1. Cuentas y acceso | 0.1.0, validada por el usuario el 14-12-2026 | Cierre confirmado por el usuario |
| 2. Permisos y persistencia | Funcionalidad 0.2.0 validada por el usuario el 15-12-2026; interfaz y creador acumulativos 0.2.2 entregados | Validación visual y regresión de las correcciones pendientes |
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
| 0.1.0 — Etapa 1 completa | 2026-12-11 | Carpeta nueva; documentos v2.3 | `feat: Sentando bases` | Cuentas, enlaces, recuperación, administrador, sesiones persistentes e inactividad; interfaz de fuego/vidrio; SQL privado, configuración y pruebas para el usuario | Validada por el usuario el 2026-12-14 |
| 0.2.0 — Etapa 2 | 2026-12-14 | Etapa 1 validada, cuentas y rol vulkan_app existentes | `feat: Campañas y personajes persistentes` | Mesas, membresías por aceptación, archivo/reactivación, transferencia de GM, fichas, notas privadas, biblioteca, revisiones, versiones y reintentos | Funcionalidad validada por el usuario el 2026-12-15; presentación corregida en 0.2.1 |
| 0.2.1 — Interfaz de escritorio | 2026-12-15 | 0.2.0 y SQL 002 ya aplicado | `fix: Navegación de escritorio y ficha por pestañas` | Header con navegación y menú de usuario, búsqueda autorizada, diseño ancho con panel lateral, ficha por pestañas y competencias compactas | Pendiente de las pruebas del usuario |
| 0.2.2 — Creador de tres hojas | 2026-12-15 | 0.2.0 o 0.2.1 y SQL 002 ya aplicado | `feat: Creador de tres hojas con revisión final` | Creación guiada, distribución de la referencia, atributos con modificador grande y óvalo, ataques y conjuros por nivel, creación final con notas privadas | Pendiente de las pruebas del usuario; incluye la interfaz 0.2.1 |
| 0.2.3 — Corregir carga y layout | 2026-12-15 | Código 0.2.2 instalado | `fix: Restaurar estilos y alinear el creador` | Recupera CSS ausentes, estilos como dependencias de Vite, cuatro pasos horizontales sin lista duplicada, cabecera con nombre/raza/clase/nivel alineados | Pendiente del usuario; revisión estática y ZIP preparados |

**Commits reales:** el usuario gestiona GitHub; sus hashes no se han consultado ni
se inventan en esta guía. Registra aquí el hash real después de confirmar cada entrega.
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

Las validaciones de cierre de la etapa 1 se registran arriba según la confirmación
del usuario. Las nuevas operaciones de la etapa 2 requieren sus propias pruebas
de permisos, concurrencia, consumo, interfaz y recuperación; no quedan validadas
por el funcionamiento del acceso ni por haber escrito el código.

## Etapa 2: contenido y límites de esta entrega

- Cualquier cuenta activa puede crear una campaña y convertirse en su GM. La función de administrador técnico no concede acceso automático a ninguna campaña ajena.
- Mesas propias/autorizadas; edición por el GM; archivo y reactivación sin borrar datos. Una campaña archivada permite consulta, salida, retirada aprobada, cancelar invitaciones/solicitudes, retirar compartición y duplicar personajes propios, sin ediciones ordinarias.
- Invitaciones internas dirigidas al usuario exacto de una cuenta existente: aceptar, rechazar, cancelar y caducidad de siete días. No son enlaces de registro ni incorporan fichas automáticamente.
- Participantes, expulsión por el GM y abandono por el jugador. Salir o ser expulsado deja sus personajes sin campaña, retira la compartición y cancela las solicitudes pendientes; conserva ficha y notas.
- Propuesta y aceptación/rechazo de transferencia de GM a un miembro activo. El GM anterior continúa como miembro y puede abandonar después de la aceptación. No puede abandonar mientras siga dirigiendo.
- Fichas D&D 5e 2014 con identidad, raza, clase, nivel, seis atributos, competencias/salvaciones, PG, combate, monedas, inventario editable, recursos, rasgos, historia, apariencia y conjuros. Los campos reutilizan nombres del original; ataques, salvaciones de muerte y conjuros/espacios se editan como texto manual. No hay motor automático de reglas ni cálculo de progresión.
- Guardado explícito, por cambios de campo y versión. Un parche de PG no sustituye el equipo o los recursos. El servidor valida valores y no acepta campos adicionales de permisos.
- Notas privadas separadas: solo el propietario, incluso si quien intenta acceder es GM o administrador técnico. No van en proyecciones de ficha ni en solicitudes.
- Presentar versión guardada al GM para incorporación. Mientras esté pendiente se bloquea la edición de ficha; cancelar, editar y volver a presentar. Las notas tienen guardado separado.
- Un personaje solo puede estar vinculado a una campaña. El propietario puede duplicarlo con nueva identidad, sin vínculo, solicitudes ni compartición. La copia incluye sus notas propias.
- Para personajes vinculados de jugadores, raza, clase y nivel se proponen al GM. Aprobar conserva PG, equipo y recursos actuales. Una edición directa posterior del GM prevalece solo en los campos estructurales conflictivos, con motivo visible en el historial. Rechazar exige un motivo.
- Retirada individual mediante solicitud y aprobación del GM, conservando la membresía. Si el GM también es propietario, resuelve expresamente su propia solicitud desde la campaña.
- Biblioteca: acción expresa del propietario, solo miembros de su campaña. Se proyectan únicamente propietario, retrato y descripción; un ID opaco concilia el listado. No se envían nombre de ficha, nivel, estadísticas ni notas y no se habilita copiar/editar personajes ajenos.
- Las cargas de retratos/imágenes y sus cuotas corresponden a la etapa 4. En esta entrega el retrato es NULL y se muestra un emblema; el servidor rechaza URLs/base64 de retrato. El vínculo de retrato se habilitará con Storage y permisos, no con enlaces externos sin control. PNJ, enemigos y mascotas controlables se adaptan en la etapa del tablero.
- Todo el acceso de esta etapa pasa por Express y el rol privado de PostgreSQL. No se añade acceso directo del navegador a Supabase, SDK, JWT, Realtime, bucket o clave service_role. Por ello no quedan canales de datos privados abiertos que haya que revocar.
- Cada lectura y cambio vuelve a comprobar sesión y permisos. Las vistas abiertas comprueban revisiones cada 30 segundos cuando la pestaña está visible y al volver a ella; esos sondeos no renuevan inactividad. Una revocación impide inmediatamente nuevas lecturas autorizadas; el navegador retira contenido en la siguiente comprobación, sin prometer borrado de lo descargado previamente.
- Un conflicto 409 conserva el formulario y exige actualizar expresamente. Si el resultado de una escritura es desconocido, Reintentar conserva su ID para no duplicarla. Las confirmaciones persistidas contienen únicamente IDs/resultado, no copias de fichas o notas. Sobreviven a nuevos despliegues.
- No hay borrado definitivo de personajes/campañas, importación de localStorage/JSON, encuentros, pausa o tres plazas todavía. Ese trabajo no se simula con datos de demostración.

## Etapa 2: aplicar el ZIP

1. Base necesaria: el proyecto 0.1.0 que validaste, con su administrador y esquema `vulkan_auth` funcionando. No vuelvas a ejecutar `001_cuentas.sql` ni admin:create.
2. Guarda tus cambios actuales en Git y conserva una copia privada de tu entorno/datos antes de actualizar. No mezcles modificaciones locales del mismo archivo sin revisar las diferencias.
3. Descomprime `Vulkan_Omega_Etapa_2_Campanas_y_personajes.zip` sobre la raíz que contiene `package.json`. El ZIP es incremental: solo contiene los archivos enumerados abajo. Activa mostrar archivos ocultos (Ctrl+H) para comprobar `.npmrc` y `.vercelignore`.
4. Tu `.env`, `.gitignore`, secretos, certificado local, producción y datos de acceso no se incluyen ni sustituyen. **No se elimina ningún archivo en esta entrega.**
5. En Supabase SQL Editor del entorno de pruebas, abre una consulta nueva, pega TODO `sql/002_campanas_personajes.sql` y ejecútalo una sola vez. No pegues el ZIP ni los archivos JavaScript en SQL Editor.
6. La transacción crea el esquema privado `vulkan_game`, ocho tablas, restricciones e índices, políticas para el rol de servidor y la marca de versión 2. Si falla, la transacción no publica la instalación a medias. Conserva el primer error y no borres tablas para forzar una repetición.
7. No añadas `vulkan_game` a los esquemas expuestos por Data API. No necesita LOGIN nuevo: usa el mismo rol `vulkan_app` y DATABASE_URL/CA que ya validaste.
8. Comprueba tú con las consultas de más abajo; después reinicia el servidor y Vite. El backend necesita el esquema antes de usar los nuevos menús.
9. Ejecuta las pruebas y compilación; no marques esta etapa validada hasta completar su matriz de aceptación.
10. Después de validarla localmente, confirma los archivos y sube a GitHub. Si tu rama está conectada a Vercel, el push puede disparar el despliegue: prepara primero el SQL del entorno al que apunte Vercel y conserva el despliegue anterior para volver atrás.

Si necesitas volver al código de la etapa 1, restaura su versión con tu historial
Git y vuelve a desplegarla conservando las variables. Deja `vulkan_game` y sus datos
intactos: el código anterior simplemente no los utiliza. No ejecutes DROP SCHEMA,
no repitas 001 y no restaures encima de los datos de acceso para revertir la UI.

Archivos nuevos:

```text
.npmrc                         (restaura la política si faltaba al copiar archivos ocultos)
.vercelignore                  (excluye referencia, pruebas, SQL y .env del envío a Vercel)
shared/sheet.json
server/game-rules.js
server/game.js
src/game.js
src/styles/workspace.css
sql/002_campanas_personajes.sql
tests/game.test.js
tests/game.integration.js
```

Archivos modificados:

```text
GUIA_DEL_PROYECTO.md
index.html
src/access.js
server/app.js
package.json
package-lock.json
```

Los scripts de acceso existentes siguen intactos. La integración en `server/app.js`
añade el router autenticado y amplía el cuerpo JSON máximo a 192 KB para fichas.
No se añaden dependencias. El package-lock se tomó de la instalación del usuario;
solo se editaron las versiones raíz del proyecto, sin regenerar resoluciones.

## Etapa 2: consultas de instalación que ejecutarás tú

En SQL Editor, después de aplicar `002`:

```sql
SELECT version FROM vulkan_game.schema_versions;

SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'vulkan_game'
ORDER BY tablename;
```

Debe aparecer versión **2** y estas ocho tablas, todas con `rowsecurity=true`:
`campaigns`, `characters`, `invitations`, `members`, `private_notes`, `receipts`,
`requests`, `schema_versions`. Ninguna requiere políticas para `anon` o
`authenticated`; no las crees para resolver un fallo del servidor.

El archivo se instala completo y en una única transacción. Si lo repites tras una
instalación correcta, devuelve «La etapa 2 ya fue aplicada» y cancela esa segunda
transacción. La marca no sustituye una futura herramienta de migraciones: en esta
etapa se conserva el procedimiento SQL manual, ordenado y con versión explícita.

## Etapa 2: configuración local y Vercel

Usa la misma carpeta donde ya trabajas y Node 24.x. No ejecutes los comandos desde
su carpeta superior. No es necesario instalar paquetes nuevos; para una instalación
limpia repetible puedes ejecutar tú `npm ci --include=dev --ignore-scripts`.

En terminales separadas:

```text
npm run server
npm run dev
```

Abre `http://127.0.0.1:5173`. Tras entrar, verás Mesas, Personajes y Cuenta.
La administración de enlaces de registro/recuperación queda dentro de Cuenta.
Tu usuario puede crear una mesa y ser GM aunque no sea administrador técnico.

Comprobaciones:

```text
npm test
npm run build
```

Vercel conserva Node 24.x, preset Vite, `dist`, `npm run build` e instalación
`npm ci --include=dev --ignore-scripts`. **No hay variables nuevas.** Conserva
DATABASE_URL, DATABASE_CA y SESSION_SECRET y `APP_ORIGIN=https://vulkan-omega.vercel.app`
si esa sigue siendo tu dirección estable. NODE_ENV debe ser `production`.
El `.env` local continúa con el origen local; en el Dashboard de Vercel el PEM
se pega sin comillas exteriores, completo y con saltos de línea. Un cambio de
variables exige Redeploy; no cambies secretos para actualizar las campañas.

Para confirmar los archivos después de tu revisión (Fish admite estos comandos):

```text
git status
git check-ignore .env node_modules dist
git add .npmrc .vercelignore shared server/game.js server/game-rules.js server/app.js src/game.js src/access.js src/styles/workspace.css sql/002_campanas_personajes.sql tests/game.test.js tests/game.integration.js index.html package.json package-lock.json GUIA_DEL_PROYECTO.md
git diff --cached --stat
git diff --cached --name-only
git commit -m "feat: Campañas y personajes persistentes"
git push origin main
```

No se ejecutaron estos comandos por el asistente. Anota aquí el hash real del
commit y los resultados cuando los tengas. La etapa 1 queda validada por tu
confirmación anterior; no se atribuyen al asistente las comprobaciones manuales.

## Etapa 2: pruebas de integración preparadas, sin ejecutar

Las pruebas unitarias nuevas entran en `npm test`. Para la integración HTTP usa
una **base descartable distinta**, con los SQL 001 y 002, tres cuentas diferentes
y el servidor local apuntando a ella. No ejecutes la integración contra los datos
reales del grupo: crea campañas, fichas y revisiones y no las elimina al terminar.

Prepara `.env.test`, ignorado por Git, con tus valores privados:

```dotenv
VULKAN_TEST_ISOLATED=YES
APP_ORIGIN=http://127.0.0.1:5173
TEST_ADMIN_USER=ADMIN_DE_PRUEBAS
TEST_ADMIN_PASSWORD=CONTRASENA_ADMIN
TEST_GM_USER=GM_DE_PRUEBAS
TEST_GM_PASSWORD=CONTRASENA_GM
TEST_PLAYER_USER=JUGADOR_DE_PRUEBAS
TEST_PLAYER_PASSWORD=CONTRASENA_JUGADOR
```

El administrador es una tercera cuenta, ajena inicialmente a la mesa. Las otras
dos se crean mediante invitación en la instalación de pruebas. `.env.test` solo
es la configuración del cliente de pruebas; la base usada depende del servidor
que ya tengas abierto, por lo que debes comprobar su `.env` antes de arrancarlo.

Con servidor y Vite activos:

```text
npm run test:game
```

Comprueba consumo de invitación, falta de acceso antes de aceptar, admin sin
permisos de campaña, notas invisibles al GM, biblioteca filtrada, propuesta
estructural con un campo conflictivo, PG/equipo actuales, conflicto de versión,
archivo, copia propia, transferencia aceptada, salida y reintento idempotente.
Los límites de autenticación de la etapa 1 siguen activos: no ejecutes muchas
pruebas de acceso consecutivas sin esperar a que se renueve su ventana.

## Etapa 2: matriz manual de aceptación

Prueba con GM A, jugador B y una tercera cuenta C (puede ser el administrador
técnico). Usa ventanas/perfiles distintos y conserva los resultados.

| Prueba | Resultado necesario |
|---|---|
| A crea una mesa; C no pertenece | C no la ve ni puede abrirla por ID/API, incluso siendo administrador |
| A invita a B | B ve la invitación en Mesas, pero no la campaña hasta aceptar |
| B rechaza; A cancela otra; esperar siete días o simular vencimiento en base de prueba | Ninguna invitación rechazada/cancelada/vencida permite incorporarse |
| B acepta y recarga/usa otro dispositivo | Se conserva la membresía; no hay personaje incorporado automáticamente |
| B crea y edita ficha, PG, recursos e inventario | Reaparecen idénticos desde otra sesión; no dependen de localStorage |
| B guarda notas; A/C intentan leer por UI y URL/API | Solo B puede leerlas, tampoco aparecen en revisiones ni biblioteca |
| B solicita incorporación | A revisa la versión guardada; editar ficha pendiente exige cancelar y presentar otra |
| A rechaza sin motivo / con motivo | Sin motivo se rechaza la operación; con motivo queda visible para B |
| A aprueba y B intenta otra campaña con el mismo personaje | Se impide el doble vínculo; duplicar crea otra identidad sin vínculo |
| B comparte; otro miembro consulta Compartidos | Solo propietario, retrato y descripción; sin ficha, nombre interno, nivel, notas ni botón de copiar |
| B retira compartición o deja la campaña | Nuevas lecturas no incluyen el contenido; la vista se limpia en el próximo sondeo visible (intervalo de 30 s más latencia de red) |
| C no miembro intenta consultar personaje compartido por ID | Rechazado; conocer el ID no concede ficha, notas ni copia |
| B propone raza y nivel; A edita solo raza y PG/equipo antes de aprobar | Se aplica el nivel, se conserva la raza del GM y los PG/equipo actuales; se informa el conflicto parcial |
| Dos pestañas editan la misma versión | Una guarda, la otra recibe conflicto sin sobrescribir ni borrar su borrador |
| B edita ficha y notas en formularios distintos | Guardar otro formulario pide confirmar si se perderían cambios pendientes |
| Cortar red al enviar y volver a Reintentar | No se anuncia éxito incierto ni se duplica la operación si ya llegó al servidor |
| B solicita retirada; A la aprueba | B sigue siendo miembro, el personaje queda sin campaña y conserva sus datos |
| A expulsa a B | B pierde acceso; sus personajes quedan propios y sin vínculo; solicitudes/compartición se cancelan |
| A propone transferencia a B | No cambia GM hasta aceptar; A no puede abandonar antes |
| B acepta; A intenta editar una ficha ajena | A pierde el permiso de GM y no recibe notas; la vista anterior se retira al comprobar acceso |
| Archivar | Consulta disponible, escrituras ordinarias bloqueadas, excepciones descritas funcionando |
| Reactivar | Mismas identidades, relaciones y fichas; sin pérdida de datos |
| Otra sesión revoca acceso mientras la vista está abierta | Nuevas peticiones denegadas; UI visible se limpia en la comprobación periódica y al volver a la pestaña |
| Sondeos automáticos | No modifican last_activity ni evitan la expiración de la etapa 1 |
| Vercel recarga/redeploy con las mismas variables | Campañas y fichas persistentes; sin secretos ni notas privadas en respuestas de terceros |
| Teclado, pantalla estrecha y zoom 200 % | Formularios, foco, botones y mensajes de error utilizables; se conserva la paleta de fuego |

## Etapa 2: decisiones técnicas y pendientes de validación

El esquema es privado y utiliza RLS como defensa adicional para el rol de
servidor. Las políticas no representan usuarios de Supabase Auth: el control
por propietario/campaña se realiza en cada operación Express autenticada.

Las lecturas de juego comparten un bloqueo transaccional y los cambios toman su
versión exclusiva. Es una elección simple para el grupo privado y evita carreras
entre membresías, revisiones e incorporación única. Falta medir latencia y esperas
en el entorno real; no demuestra los objetivos de 30 participantes ni 500 ms.

Las peticiones de escritura llevan ID de operación. Las confirmaciones se guardan
sin caducidad automática para no repetir un cambio al reintentarlo; solo contienen
resultado/IDs y huella de solicitud. Su consumo se revisa en el panel de Supabase,
sin activar pago ni añadir monitorización. Las notas y fichas no se guardan como
respuestas reutilizables en ese registro.

Los formularios conservan borradores solo en memoria de la pestaña; no se guardan
en localStorage ni sobreviven al cierre, recarga o expiración de acceso. El navegador
avisa al salir si hay cambios; la pérdida de acceso retira contenido privado.
Esto no sustituye un respaldo. Los reintentos deben hacerse desde la misma vista;
después de una recarga, consulta el estado confirmado antes de repetir una acción.

La nueva hoja reutiliza claves y organización del original, con presentación y
persistencia nuevas. No importa automáticamente fichas antiguas ni simula una
compatibilidad ya comprobada: el traslado con revisión sigue en la etapa 6.
Los retratos e imágenes autorizadas no quedan validados por esta entrega; aún no
se habilita su carga. Cuando se incorporen se probarán Storage, cuotas y revocación.

Fuentes de la revisión técnica: [conexión PostgreSQL de Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres),
[RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) y
[changelog](https://supabase.com/changelog). No se aplicaron cambios a servicios.

## 0.2.1: interfaz funcional de escritorio

Esta corrección responde a las capturas y observaciones del usuario. Se mantiene
Ponytail, CSS/JavaScript del proyecto, la paleta de fuego y las superficies de
vidrio oscuro. No incorpora otro framework, biblioteca de animación ni fuentes
remotas. Funcionalidad y presentación se desarrollan en la misma entrega.

- Header de ancho completo al entrar: marca, Campañas, Personajes, búsqueda y botón de usuario a la derecha. Se elimina del área de trabajo la bienvenida grande que desplazaba todo el contenido.
- Menú de usuario con identidad/rol, Configuración de cuenta, Buscar mis personajes, Buscar mis campañas y Cerrar sesión. Puede cerrarse con Escape, al salir con el foco y al pulsar fuera.
- Configuración de cuenta muestra la identidad y el procedimiento de recuperación existente; no simula edición de usuario ni nuevos ajustes que no tienen backend. La administración de invitaciones de registro/recuperación continúa dentro de Cuenta.
- Búsqueda real mediante el listado autorizado de `/api/game/home`; no consulta otras cuentas, personajes ajenos ni notas. Filtra por palabras y sin distinguir tildes. Al seleccionar abre el recurso, que vuelve a validar permisos en el servidor.
- El área autenticada aprovecha el ancho disponible, con tarjetas de campaña/personaje a la izquierda y creación/gestión contextual en un panel lateral. Se conserva un diseño adaptativo para pantallas pequeñas.
- La ficha se organiza en Resumen, Combate, Competencias, Equipo y recursos, Conjuros, Historia, Notas privadas (solo propietario), y Gestión y revisiones. Ya no requiere desplegar todas las secciones en una página larga.
- Cambiar de pestaña conserva los datos escritos. Guardar ficha envía los cambios de todas sus pestañas de datos; las notas privadas mantienen su formulario y versión independientes. Si un campo oculto no es válido, se abre su pestaña para corregirlo.
- Cabecera compacta del personaje, PG, armadura, iniciativa y competencia; seis atributos en una fila en escritorio. Bonos visuales de atributos, habilidades y salvaciones a partir de los valores actuales, sin cambiar datos ni tirar dados.
- Competencias en filas compactas, con checkbox a la izquierda, nombre y bono alineado a la derecha. Las áreas de pulsación siguen teniendo 44 px; se eliminan los márgenes que hacían ocupar casi una pantalla por grupo.
- Las propuestas, retirada, compartición, duplicación e historial se agrupan en Gestión y revisiones. Se conservan bloqueo por incorporación pendiente, archivo, diferencias de rol, control de versión y reintentos.

## 0.2.1: aplicar el ZIP de interfaz

Base: la etapa 2 (0.2.0) ya instalada y probada, con SQL 002 aplicado. Este ZIP es
una actualización de interfaz de **nueve archivos**, sin archivos retirados:

```text
index.html                         modificado
src/access.js                      modificado
src/game.js                        modificado
src/styles/desktop.css             nuevo
shared/workspace-ui.mjs            nuevo
tests/workspace-ui.test.js         nuevo
package.json                       versión 0.2.1
package-lock.json                  solo metadatos raíz de versión
GUIA_DEL_PROYECTO.md                actualizado
```

1. Conserva tu commit actual como punto de regreso.
2. Descomprime `Vulkan_Omega_0.2.1_Interfaz_escritorio.zip` sobre la raíz del proyecto. Mantén los demás archivos de 0.2.0, incluidos `shared/sheet.json` y los CSS anteriores.
3. **No ejecutes SQL 001 ni 002 otra vez. No hay migración, dependencias o variables nuevas.** Se conservan el acceso y tus datos.
4. Reinicia Vite y el servidor local. Ejecuta tú `npm test` y `npm run build` y realiza las comprobaciones siguientes. No fueron ejecutadas por el asistente.
5. Cuando lo valides, confirma únicamente los cambios de esta entrega y sube a GitHub. Vercel recompilará si mantienes la integración automática con main. Comprueba el despliegue Ready y el dominio estable.

Comandos compatibles con Fish, desde la raíz del proyecto:

```text
git status
git add index.html src/access.js src/game.js src/styles/desktop.css shared/workspace-ui.mjs tests/workspace-ui.test.js package.json package-lock.json GUIA_DEL_PROYECTO.md
git diff --cached --stat
git commit -m "fix: Navegación de escritorio y ficha por pestañas"
git push origin main
```

Registra el hash real y tus resultados; no se inventa un commit en esta guía.
Para volver atrás, revierte ese commit y vuelve a desplegar: esta actualización
no cambia la base de datos.

## 0.2.1: validación de la interfaz que ejecutarás tú

| Comprobación | Resultado esperado |
|---|---|
| Escritorio de 1366 y 1920 px | Header ancho, contenido desde márgenes moderados, tarjetas y panel lateral; sin bienvenida que consuma media pantalla |
| Navegación superior | Campañas y Personajes abren sus vistas y muestran el área activa |
| Usuario y Cuenta | Menú a la derecha, opciones reales, cierre con Escape/clic exterior/Tab y cierre de sesión funcionando |
| Búsqueda | Encuentra por nombre/clase/campaña y tildes; filtra el tipo desde el menú; solo devuelve datos autorizados |
| Ficha: cambiar pestañas | Conserva campos escritos sin guardar; no guarda ni descarta por cambiar de sección |
| Guardar desde otra pestaña | Guarda todos los cambios ordinarios de la ficha; al recargar reaparecen |
| Campo numérico inválido o nombre vacío | Abre la pestaña correspondiente; muestra la validación sin perder el resto de la ficha |
| Competencias | Salvaciones y habilidades compactas, legibles, checkbox pulsable por su fila y bonos correctos |
| Notas privadas | Solo propietario; guardado separado y sin mezclar con Guardar ficha |
| Gestión | Incorporación, propuestas, retirada, compartición, copia e historial siguen accesibles |
| Conflicto en otra pestaña/dispositivo | Conserva el borrador y rechaza la versión antigua, sin sobrescritura silenciosa |
| Expiración/cierre de sesión | Header privado, menús, búsqueda y contenido se retiran; las consultas automáticas no renuevan actividad |
| Pantalla estrecha, teclado y zoom | Header se reorganiza, panel lateral baja y tabs pueden recorrerse con flechas/Home/End; foco visible y sin desplazamiento horizontal de toda la página |
| Movimiento reducido | Sin animaciones de pulsación, según el CSS existente |

`tests/workspace-ui.test.js` comprueba que la distribución no omita campos,
la búsqueda limitada al listado recibido y los bonos visuales. No sustituye las
pruebas de navegador ni acredita contraste o adaptación visual. No se ejecutaron
compilaciones, tests, servidor ni navegador durante la preparación del ZIP.

## 0.2.2: creador de tres hojas y revisión final

El usuario solicitó que la creación siguiera las tres hojas de personaje adjuntas.
Esta entrega incorpora ese recorrido con la identidad visual propia de Vulkan:
fuego, vidrio oscuro y bordes cálidos, usando la distribución de campos de las
referencias. No se usan sus imágenes como fondos de formulario ni se copian logos.

El flujo es **Hoja 1 → Siguiente → Hoja 2 → Siguiente → Hoja 3 → Siguiente →
Resumen completo → Crear personaje**. Desde el resumen se puede volver a editar
cada hoja o regresar a la tercera con «Volver a editar». No se crea una ficha vacía
al pulsar Comenzar ni se envía un POST de creación al avanzar de hoja.

Las hojas son tres pantallas del mismo creador, sin recargar el documento. Se
conservan sus controles y valores al avanzar y retroceder. El paso de revisión se
reconstruye con los valores actuales cada vez que se abre, sin mantener un resumen
antiguo tras editar. Los pasos aún no visitados no permiten saltarse la secuencia;
al volver a un paso visitado se validan las hojas anteriores si se avanza.

**Hoja 1 — Identidad y aventura:** nombre a la izquierda de la cabecera; clase,
nivel, trasfondo, jugador, raza, alineamiento y experiencia a la derecha. Cuerpo de
tres columnas: atributos en una columna vertical con inspiración, competencia,
salvaciones, habilidades, percepción e idiomas a su lado; combate, PG, dados de
golpe, salvaciones de muerte, ataques, monedas, equipo y recursos en el centro;
personalidad, ideales, vínculos, defectos y rasgos a la derecha.

**Hoja 2 — Apariencia e historia:** nombre repetido en lectura y edad, altura,
peso, ojos, piel y cabello en cabecera. Apariencia e historia en el bloque
izquierdo; aliados/organizaciones y símbolo en la parte superior derecha, rasgos
adicionales en el centro y tesoro debajo. La apariencia se describe con texto;
los retratos siguen pendientes de Storage en la etapa de imágenes. También están
la descripción compartible y las notas privadas, identificadas expresamente.

**Hoja 3 — Conjuros:** clase lanzadora y atributo, CD y ataque de conjuros. Se
muestran CD/ataque calculados y se permiten ajustes manuales opcionales. Las
columnas siguen 0–2, 3–5 y 6–9: trucos y niveles 1/2 a la izquierda; niveles 3/4/5
en el centro; niveles 6/7/8/9 a la derecha. Cada nivel tiene espacios totales,
gastados, nombres y casillas de preparación. Se pueden añadir filas hasta 24 por
nivel, con 240 caracteres por nombre. No se añade catálogo de conjuros ni motor
automático de reglas.

**Atributos:** los seis usan el nombre arriba, el modificador grande y en negrita
en el cuerpo del recuadro y el valor base en el óvalo inferior. Por ejemplo, 20
produce +5, 10 produce +0 y 8 produce -1. Se actualizan al escribir. Esta forma
visual también se aplica a los atributos al editar una ficha existente; el
creador los dispone verticalmente como la referencia.

**Resumen:** presenta los campos de las tres hojas, incluidos ceros y estados
de competencia, ataques, rasgos, apariencia, equipo, conjuros/preparación,
descripción y notas privadas. Los vacíos se identifican sin inventar valores.
Los botones «Editar esta hoja» regresan sin descartar datos. El personaje se crea
solo al confirmar, bajo el usuario autenticado, sin campaña ni compartición
automáticas. El campo Nombre del jugador es descriptivo; no cambia al propietario.

## 0.2.2: compatibilidad y guardado

Se amplía `shared/sheet.json` con campos para ataques separados, casillas de
salvaciones de muerte, espacios y conjuros de nivel 1–9, preparación, apariencia
textual, símbolo, jugador y ajustes manuales de iniciativa/percepción/CD/ataque.
Los nombres de campos compatibles reutilizan los del original cuando existían.

El backend valida esos campos y agrega valores iniciales a la lectura de fichas
anteriores sin modificarlas en la base. Un guardado aplica cambios sobre la ficha
actual, conservando equipo, PG, notas, propietario, vínculos e identidad. Los
textos antiguos `spells`, `attacks_notes` y `death_saves` siguen disponibles como
anotaciones: no se intenta interpretar ni convertir automáticamente su contenido.

En las fichas ya creadas, los nuevos conjuros por nivel se editan en su pestaña
Conjuros, con filas y marcas de preparación; los campos actuales no se sustituyen
por una copia del resumen. Las fichas y notas privadas siguen teniendo versiones
y permisos independientes. Las nuevas entradas iniciales de notas se crean junto
con la ficha dentro de la misma transacción; si falla una parte no queda una ficha
creada a medias.

No se permite PG actual mayor que máximo, espacios gastados mayores que totales
ni marcar como preparado un conjuro sin nombre. Los campos opcionales se pueden
dejar vacíos, incluyendo toda la información de lanzamiento para un personaje
sin magia. El nombre es obligatorio y los números se validan con sus rangos.

Durante el envío final se bloquea el creador para evitar cambios del borrador
mientras se comprueba el resultado. Si la respuesta es incierta, el botón
Reintentar del espacio de trabajo reutiliza la operación; no se vuelve a crear
con un ID distinto. Al expirar o cerrar el acceso, el borrador privado se retira.
Sigue siendo un borrador en memoria: no sobrevive a recargar, cerrar la pestaña
o vencer la sesión; el navegador avisa si hay cambios sin guardar.

## 0.2.2: aplicar el creador de tres hojas

Este ZIP es **acumulativo para las correcciones de interfaz**: puede aplicarse
directamente sobre la etapa 2 (0.2.0) o sobre 0.2.1. Incluye los archivos de la
interfaz 0.2.1 para no depender de que ya hubieras aplicado el ZIP anterior.
Requiere la etapa 2 y SQL 002 ya instalados. No es el proyecto completo inicial.

1. Guarda tu commit anterior como punto de regreso.
2. Superpón `Vulkan_Omega_0.2.2_Creador_tres_hojas.zip` sobre la raíz con package.json.
3. **No ejecutes SQL, no cambies variables y no crees otra cuenta administradora.** La tabla de fichas ya guarda los datos en JSONB y la tabla de notas ya existe.
4. Reinicia ambos servidores locales. Esta actualización cambia cliente y servidor: no basta con sustituir solo el CSS.
5. Ejecuta tus compilaciones y pruebas y comprueba el recorrido completo antes de subirlo al grupo.
6. Confirma y sube todos los archivos juntos a GitHub. Vercel reconstruirá el proyecto si mantienes el despliegue automático; espera Ready y repite el recorrido en el dominio estable.

Archivos nuevos respecto a 0.2.1:

```text
src/character-creator.js
src/spell-rows.js
src/styles/creator.css
shared/creator-model.mjs
tests/creator.test.js
```

Archivos modificados respecto a 0.2.1:

```text
index.html
src/game.js
shared/sheet.json
server/game.js
server/game-rules.js
tests/game.integration.js
package.json
package-lock.json
GUIA_DEL_PROYECTO.md
```

También se incluyen `src/access.js`, `src/styles/desktop.css`,
`shared/workspace-ui.mjs` y `tests/workspace-ui.test.js` procedentes de 0.2.1.
No se elimina ningún archivo, no se incluyen secretos y no se añaden paquetes.
Los metadatos de versión del lockfile pasan a 0.2.2, sin regenerar dependencias.

Comprobaciones que ejecutarás tú:

```text
npm test
npm run build
```

En la base descartable preparada para la integración, con sus cuentas y .env.test:

```text
npm run test:game
```

Esa prueba ahora también comprueba que una nota inválida no cree un personaje a
medias y que notas iniciales, ataques, atributos, conjuros, preparación y espacios
sean recuperables. El asistente no ejecutó ninguna de estas pruebas.

Commit sugerido, después de tu revisión (desde la raíz, compatible con Fish):

```text
git add index.html src/access.js src/game.js src/character-creator.js src/spell-rows.js src/styles/desktop.css src/styles/creator.css shared/sheet.json shared/workspace-ui.mjs shared/creator-model.mjs server/game.js server/game-rules.js tests/workspace-ui.test.js tests/creator.test.js tests/game.integration.js package.json package-lock.json GUIA_DEL_PROYECTO.md
git diff --cached --stat
git commit -m "feat: Creador de tres hojas con revisión final"
git push origin main
```

No se ha creado un commit real ni aplicado cambios en tus servicios. Si vuelves
al código anterior, conserva la base y los personajes; no borres tablas. Las
versiones antiguas del cliente no muestran los campos nuevos, pero no hay que
eliminar sus datos para revertir la interfaz.

## 0.2.2: pruebas manuales de aceptación

| Prueba | Resultado esperado |
|---|---|
| Pulsar Comenzar creación y consultar la lista desde otra pestaña | No existe ningún personaje nuevo todavía |
| Hoja 1 y Siguiente | Valida nombre y números; abre la hoja 2 conservando datos |
| Hoja 2 y Siguiente | Abre la hoja 3 con historia, apariencia y notas conservadas |
| Hoja 3 y Siguiente | Abre el resumen, sin crear ni guardar todavía |
| Volver desde resumen a cada hoja | Conserva todos los datos, con el resumen actualizado al regresar |
| Fuerza 20, Destreza 8 | Recuadros muestran +5 y -1, con 20 y 8 en sus óvalos; seis atributos verticales en la hoja 1 |
| Distribución de escritorio | Hoja 1: atributos/competencias, combate/equipo y rasgos; hoja 2: apariencia/historia y aliados/rasgos/tesoro; hoja 3: columnas 0–2, 3–5, 6–9 |
| Ataques, monedas y salvaciones de muerte | Se muestran por separado, se conservan en el resumen y tras crear/recargar |
| Preparar un conjuro, editar nombre, agregar fila | Nombre y preparación se mantienen vinculados, incluso con una fila vacía intermedia |
| Gastados mayores que totales o preparado sin nombre | Bloquea el avance/guardado y enfoca el campo indicado |
| Personaje sin magia | Puede avanzar dejando los textos de conjuros vacíos y espacios a cero |
| Crear al final, doble clic o reintento tras corte | Un solo personaje; resultado incierto no se anuncia como guardado; reintento usa la misma operación |
| Notas privadas iniciales | Las lee el propietario; no aparecen en la ficha del GM ni en la biblioteca |
| Abrir una ficha de 0.2.0/0.2.1 | Identidad, campos antiguos, PG, inventario, vínculos y textos conservados; nuevos campos con valores iniciales |
| Nueva creación en Vercel | Mismo flujo y persistencia usando la configuración existente |
| Teclado y móvil/zoom | Foco visible, paso inválido accesible y columnas reorganizadas sin desplazamiento horizontal de toda la página |
| Abandonar/recargar antes de crear | Avisa si hay cambios; no crea fichas vacías; el borrador no se presenta como persistido |

Los tests nuevos comprueban asignación completa de campos, preparación por filas,
20 → +5, valores anteriores y validación de nuevos datos. La revisión del código
fue estática. No se ejecutó la aplicación ni se verificó visualmente en navegador
durante esta entrega: esas comprobaciones siguen a cargo del usuario.

## 0.2.3: restaurar estilos y alinear el creador

Las capturas recibidas mostraban la lista nativa numerada además de los números
de los botones, campos de ancho completo apilados, título de accesibilidad visible
y ausencia de los recuadros de atributos. La lectura de la carpeta del proyecto
confirmó que `index.html` referenciaba `src/styles/desktop.css` y
`src/styles/creator.css`, pero esos archivos no estaban presentes. No se atribuye
la causa de esa ausencia a una acción concreta: el ZIP anterior contenía las rutas,
pero la copia observada del proyecto carecía de ambos CSS.

Esta entrega restaura esos archivos en su carpeta correcta y cambia la entrada
de estilos a importaciones estáticas desde `src/access.js`, en este orden:
variables, acceso, workspace, desktop y creador. Se retiran los enlaces CSS
duplicados del HTML. Las importaciones pasan a formar parte del grafo de módulos
de Vite, evitando depender de URLs de estilos ausentes que dejen el formulario
sin su distribución. No se añade una biblioteca ni un cargador manual de estilos.
Referencia: [importación de CSS con Vite](https://vite.dev/guide/features.html#css).

La estructura corregida es:

- Header de escritorio con navegación y controles de usuario en línea; se aplica de nuevo el ancho completo y se oculta visualmente el título destinado a lectores de pantalla.
- Cuatro pasos de tamaño uniforme en una fila de escritorio. Se cambia la lista ordenada por navegación, con una sola numeración visible dentro de los botones. En móvil se reorganizan en dos columnas.
- Cabecera de hoja 1: **Nombre del personaje | Raza | Clase y especialización | Nivel** en una misma fila. Trasfondo, jugador, alineamiento y experiencia en la siguiente fila, con cuatro columnas. En móvil se adapta sin mantener campos demasiado estrechos.
- Cuerpo de hoja 1: atributos verticales y competencias a la izquierda, combate/equipo en el centro y personalidad/rasgos a la derecha, según las referencias del usuario.
- Hoja 2: apariencia/historia en el bloque izquierdo y aliados/símbolo, rasgos adicionales y tesoro en el derecho.
- Hoja 3: niveles 0–2, 3–5 y 6–9 en sus tres columnas.
- Los atributos recuperan recuadro alto, modificador grande y en negrita y óvalo inferior para el valor base.

Se conserva el flujo de tres hojas y resumen, los borradores al retroceder,
validaciones y creación al final. No cambian servidor, tablas, permisos ni datos.

## 0.2.3: aplicar y comprobar la copia

Base necesaria: el código 0.2.2 ya instalado. Este ZIP contiene nueve archivos:

```text
index.html
src/access.js
src/character-creator.js
src/styles/desktop.css
src/styles/creator.css
tests/style-assets.test.js
package.json
package-lock.json
GUIA_DEL_PROYECTO.md
```

1. Guarda tu commit actual.
2. Superpón `Vulkan_Omega_0.2.3_Correccion_layout.zip` sobre la raíz donde está package.json, conservando las carpetas. No copies los CSS a la raíz ni a `src/`: deben quedar en `src/styles/`.
3. No ejecutes SQL ni cambies variables de Supabase/Vercel. No hay dependencias nuevas ni archivos que retirar del proyecto.
4. Antes de compilar, comprueba en tu terminal:

```text
ls -l src/styles/desktop.css src/styles/creator.css
```

Ambos deben aparecer con contenido. Si falta alguno, la extracción está incompleta;
no subas solo el HTML o JavaScript para intentar continuar.

5. Ejecuta tú:

```text
npm test
npm run build
```

La nueva prueba `tests/style-assets.test.js` verifica presencia, contenido e
importación de los cinco CSS obligatorios. No arranca un servidor ni sustituye
la revisión visual. Las importaciones también hacen que el módulo del cliente
dependa de esos archivos durante la compilación. El asistente no ejecutó esas
pruebas ni compiló durante esta entrega.

6. Reinicia Vite y vuelve a abrir el creador. En Vercel espera a Ready después del push y recarga la dirección estable para recibir la versión nueva.

Commit sugerido, desde la raíz y compatible con Fish:

```text
git add index.html src/access.js src/character-creator.js src/styles/desktop.css src/styles/creator.css tests/style-assets.test.js package.json package-lock.json GUIA_DEL_PROYECTO.md
git diff --cached --stat
git commit -m "fix: Restaurar estilos y alinear el creador"
git push origin main
```

## 0.2.3: aceptación visual a cargo del usuario

Comprueba en escritorio (por ejemplo 1366 px):

1. No aparece «Tu espacio en Vulkan» como un encabezado grande ni hay una segunda numeración fuera de los botones.
2. Los cuatro pasos están alineados horizontalmente y tienen la misma altura.
3. Nombre, raza, clase y nivel comparten fila; nivel usa un campo corto.
4. El cuerpo muestra las tres columnas de la hoja 1 y los seis atributos verticales, con 20 en el óvalo y +5 grande en el recuadro al escribir ese valor.
5. Las hojas 2 y 3 mantienen las posiciones descritas y se puede avanzar, retroceder y crear tras el resumen sin pérdida de datos.
6. Header y menú de usuario no se superponen; en móvil se reorganizan y el documento no requiere desplazamiento horizontal.

La distribución está escrita y las rutas de los archivos del ZIP se inspeccionaron.
No se afirma una comprobación visual en navegador ni una compilación realizada
por el asistente. El resultado de tus pruebas se anotará al recibirlo.


## 0.2.4: ataques ampliables y retratos recortados

El usuario aprobó la distribución y el estilo de 0.2.3 y solicitó estos dos cambios.
Se conservan el diseño de fuego, los pasos y la tercera hoja. No se inicia la etapa 3.
El retrato adelanta únicamente esa parte del almacenamiento de imágenes de la etapa 4.
Se aplicaron Ponytail y Make Interfaces Feel Better sobre JavaScript y CSS existentes.

### Cambios incluidos

- Ataques y conjuros ofensivos empiezan con tres filas. Al escribir en cualquier campo
  de la última aparece otra vacía: no necesitas completar daño o bonificador para añadirla.
  No hay un máximo de tres. Se conservan todos los ataques al avanzar, revisar, crear,
  abrir, editar y duplicar. Las filas totalmente vacías no se guardan. Para quitar un
  ataque borra sus tres campos. Se mantienen los ataques anteriores; el límite general
  de 192 KB por solicitud sigue vigente, por lo que no se promete almacenamiento infinito.
- La tarjeta de la segunda hoja tiene el nombre más pequeño, centrado, y el selector
  de retrato. Admite selección o arrastre de JPG, PNG y WebP de hasta 8 MB y 8192 px
  por lado. La imagen original se procesa en el navegador, no se sube a Storage.
- Antes de subir se abre un editor cuadrado: arrastrar, zoom y controles horizontal y
  vertical accesibles con teclado. Cancelar antes de guardar no sube el original.
  Se guarda solo WebP cuadrado de 1024 × 1024 px, máximo 2 MB. El servidor decodifica
  y vuelve a codificar los píxeles con Sharp para validar y quitar metadatos.
- La imagen elegida aparece en la revisión final, la ficha, tus tarjetas y la biblioteca
  compartida autorizada. `characters.portrait` guarda un único ID de imagen: será la
  referencia que utilizará el futuro token. **El tablero y su token aún no se implementan
  en esta entrega.** Duplicar una ficha propia reutiliza ese ID sin duplicar el archivo.
- También puedes cambiar o quitar el retrato de una ficha propia existente en Historia.
  Este cambio se confirma por separado y conserva los demás campos que estés editando.
  En una campaña archivada o una incorporación pendiente no puedes cambiar el retrato.
- «Gestionar retratos guardados» permite elegir un retrato propio y eliminar manualmente
  los que no utiliza ninguna ficha. No hay papelera. Quitar el retrato solo desvincula
  esa ficha; no elimina el archivo. Eliminar un retrato compartido por copias se bloquea
  mientras alguna lo use. Los retratos subidos antes de cancelar la creación quedan
  privados y se pueden reutilizar o eliminar desde otro creador.
- Cuotas: 20 MB por usuario y 800 MB globales, contadas por archivo, incluyendo reservas
  de subidas interrumpidas y eliminaciones no confirmadas. Aviso al 80 %. No se almacenan
  imágenes en las filas PostgreSQL, solo metadatos. Los 200 MB por campaña siguen siendo
  para los mapas y escenas futuros; los retratos personales no consumen esa cuota.
- Bucket privado. Las imágenes se sirven por el servidor después de comprobar sesión y
  permisos actuales: propietario, GM de la campaña vinculada o miembros de esa campaña
  si el propietario compartió la ficha. No se envían claves secretas ni URLs públicas al
  navegador. La biblioteca sigue compartiendo únicamente propietario, retrato y descripción.

### Aplicar en este orden

1. Guarda tu copia del proyecto. Extrae el contenido de este ZIP **dentro de la carpeta que
   contiene package.json**, sustituyendo los archivos incluidos y conservando los demás.
   No reemplaces tu `.env` con `.env.example`: el ejemplo solo documenta nombres nuevos.
   Esta entrega es incremental sobre 0.2.3; no contiene el proyecto completo.
2. En Supabase > SQL Editor, abre y ejecuta completo `sql/003_retratos.sql` una sola vez,
   después de 001 y 002 ya aplicados. Conserva RLS habilitado y sus políticas para
   `vulkan_app`. No deshabilites RLS ni añadas permisos a anon/authenticated. La migración
   conserva cuentas, campañas, personajes y notas. El campo portrait anterior solo admitía
   NULL; ahora referencia la nueva tabla privada. Un segundo intento avisa y revierte.
3. Supabase > Storage > New bucket: nombre e ID exactos **vulkan-portraits**.
   **Public bucket desactivado**. Restringe el tamaño a 2 MB y MIME a **image/webp**.
   Mantén versionado desactivado para que las cuotas correspondan a los archivos actuales.
   No crees políticas públicas ni políticas para usuarios Supabase Auth: Vulkan utiliza
   Passport y comprueba los permisos en Express. No subas originales manualmente al bucket.
4. Supabase > Settings > API Keys: crea una **Secret key** para el servidor de Vulkan,
   cuyo valor empieza por `sb_secret_`. No uses una publishable key, anon, contraseña de
   PostgreSQL ni token personal de Supabase. No compartas la clave en el chat ni GitHub.
5. Añade a tu `.env` local, conservando las variables existentes:

```dotenv
SUPABASE_URL=https://TU_PROJECT_REF.supabase.co
SUPABASE_SECRET_KEY=TU_CLAVE_SECRET_DEL_SERVIDOR
```

   Es la URL HTTPS del proyecto, no la del pooler PostgreSQL ni una URL MCP. En Vercel >
   Project > Settings > Environment Variables añade esos mismos dos nombres y valores
   para **Production**. Solo configura Preview si debe usar ese mismo entorno; para
   pruebas aisladas utiliza otro proyecto y otras variables. Nunca uses prefijo `VITE_`.
   No cambies APP_ORIGIN ni SESSION_SECRET para esta entrega.
6. Desde la raíz del proyecto ejecuta tú:

```text
npm install --ignore-scripts
npm test
npm run build
```

   `package.json` añade **sharp 0.35.6** y actualiza Vulkan a 0.2.4. Como el asistente no
   instala paquetes, el ZIP **no incluye un package-lock.json regenerado**. El primer
   comando actualiza el tuyo: debes subirlo junto con package.json. No ejecutes npm ci
   con el lock anterior. No uses `--omit=optional`: Sharp usa paquetes nativos opcionales.
   Conserva Node 24 y las opciones de instalación existentes. Si Sharp no se instala o
   no carga, detente y comparte el error sin publicar una versión incompleta.
7. Reinicia el servidor local con las variables nuevas y Vite. Realiza las pruebas de
   aceptación de abajo. Para integración de permisos de la etapa 2, usa exclusivamente
   tu entorno descartable y sus instrucciones anteriores; requiere también migración 003.
8. Tras validar, sube los archivos del ZIP y **tu package-lock.json actualizado**. Antes
   de confirmar revisa que `.env` siga ignorado. Ejemplo compatible con Bash y Fish:

```text
git check-ignore .env
git add package.json package-lock.json .env.example GUIA_DEL_PROYECTO.md src/access.js src/game.js src/character-creator.js src/attack-rows.js src/portrait-picker.js src/styles/creator.css shared/sheet.json shared/creator-model.mjs server/app.js server/game.js server/game-rules.js server/portraits.js server/portrait-rules.js sql/003_retratos.sql tests/portraits-attacks.test.js
git diff --cached --stat
git commit -m "feat: Ataques ampliables y retratos recortados"
git push origin main
```

   GitHub/Vercel no ejecutan la migración ni crean el bucket por ese push. Esos pasos son
   manuales y deben estar listos antes del despliegue. Espera a Ready y abre la dirección
   estable de Production. Las variables nuevas se aplican en un despliegue nuevo; si
   las añadiste después del último despliegue, haz Redeploy.

### Pruebas de aceptación a cargo del usuario

1. Personaje antiguo: sus tres ataques se conservan. Añade un cuarto, quinto y más;
   deja bonificador o daño vacíos y comprueba que sigue apareciendo una fila libre.
   Guarda, recarga, duplica y verifica que persisten todos. Borrar un ataque completo
   debe quitarlo de los datos guardados. No debe aparecer «[object Object]» en la revisión.
2. Creador nuevo: avanza y retrocede por las tres hojas; la tercera conserva su diseño.
   Selecciona y arrastra imágenes verticales y horizontales. Ajusta zoom y posición con
   ratón y teclado. Cancelar no cambia el retrato. Solo el recorte confirmado debe aparecer
   en la segunda hoja y en el resumen. Crea y recarga: el mismo retrato debe persistir.
3. En Historia de una ficha existente cambia el retrato; los campos sin guardar deben
   conservarse. Guarda esos campos después y recarga. Prueba también quitar el retrato,
   reutilizar uno guardado y duplicar la ficha: no debe duplicarse el archivo de Storage.
4. En Storage comprueba que el bucket sea privado y solo haya el WebP recortado, sin el
   original. Abrir una URL pública debe fallar. En una ventana sin sesión el endpoint
   de imagen tampoco debe entregar el retrato. Los secretos no deben estar en los JS.
5. Con otra cuenta: antes de vincular/compartir no puede leer ni elegir un retrato ajeno.
   Como GM vinculado puede verlo. Un jugador de la misma campaña lo ve cuando está
   compartido, pero no la ficha completa. Al dejar de compartir o retirar al miembro,
   una petición nueva a la imagen deja de estar autorizada. Un admin ajeno tampoco accede.
6. Prueba permisos de edición: solo propietario cambia retrato; GM no cambia el ajeno.
   Campaña archivada e incorporación pendiente bloquean el cambio. Si otra pestaña modifica
   la ficha debe producirse un conflicto, conservando tus datos para que revises la versión.
7. Gestionar retratos: uno en uso no se puede eliminar. Quita sus referencias de todas las
   copias y elimínalo: desaparece del listado y las nuevas peticiones dejan de servirlo.
   Cierra un creador después de subir sin crear: puedes recuperar/eliminar esa imagen desde
   otro creador. Eliminar requiere confirmación y es definitivo.
8. Simula una respuesta perdida durante la subida: Reintentar utiliza el mismo recorte y
   operación. No crea otra reserva ni otro archivo. Si no puedes terminarla, cancela y
   elimina la carga pendiente desde Gestión de retratos. La cuota no se libera hasta que
   Storage confirma la eliminación. Si Storage no responde, no debe aparecer «guardado».
9. En entorno descartable comprueba límites y avisos de cuota, JPEG/PNG/WebP válidos,
   archivos falsos o excesivos, 2 MB de salida y recorte cuadrado. Repite los flujos básicos
   de sesión, ficha y biblioteca compartida en local y en la dirección estable de Vercel.

### Registro y límites de verificación

- **0.2.3:** distribución aprobada por el usuario antes de esta petición.
- **0.2.4 · Ataques ampliables y retratos recortados:** nuevo control reutilizado por
  creador y editor, compatibilidad con ataques anteriores, retrato privado, recorte,
  persistencia, cuotas y eliminación protegida. Commit sugerido arriba; el hash real se
  registrará después de que el usuario lo cree, no se inventa uno.
- Se añadieron pruebas para normalización y persistencia de más de tres ataques, límites
  y formato de los campos, cuotas y decodificación de imágenes. **No ejecutadas por el
  asistente**. La integración de Storage, permisos reales, instalación nativa de Sharp,
  compilación y revisión visual quedan pendientes del usuario, como acordamos.
- El ZIP solo contiene fuentes nuevas/modificadas. No incluye secretos, dependencias
  instaladas, compilados ni el proyecto completo. El repositorio de trabajo del usuario
  y los servicios remotos no fueron modificados por el asistente.
- Las operaciones de Storage se serializan brevemente con los cambios de juego para
  evitar carreras entre guardar, enlazar y eliminar; cada petición remota tiene timeout
  de ocho segundos. Adecuado para el grupo pequeño actual; una caída puede dejar una
  reserva contabilizada que se resuelve mediante reintento o eliminación manual.
- El editor no conserva un proyecto de recorte: para cambiar el encuadre debes seleccionar
  de nuevo el original. El borrador de ficha permanece solo en memoria hasta crear/guardar.
- Fuentes técnicas consultadas: [Storage privado y subida estándar](https://supabase.com/docs/guides/storage/uploads/standard-uploads),
  [claves secretas solo en servidor](https://supabase.com/docs/guides/getting-started/api-keys),
  [Sharp 0.35.6](https://sharp.pixelplumbing.com/changelog/v0.35.6/)
  e [instalación de Sharp](https://sharp.pixelplumbing.com/install/).


## 0.3.0: etapa 3 — encuentros, pausa y reconexión

### Validación anterior y alcance

El usuario confirmó que **0.2.4 funciona correctamente** después de configurar SQL,
Storage, URL y clave de servidor. Se registra como validada **por el usuario**,
incluyendo los ataques ampliables y los retratos recortados. El asistente no ejecutó
esas pruebas. Las instrucciones y pendientes históricos anteriores se conservan como
registro de cada entrega; el estado vigente es el de esta sección y la cabecera.

Se mantienen las mejoras de interfaz aprobadas: navegación de escritorio y menú de
usuario, distribución ancha, creador de tres hojas y resumen, atributos con modificador
grande y valor en óvalo, filas compactas, ataques ampliables y retratos con recorte.
No se reemplazan estos componentes por otra interfaz. Se añaden controles de encuentro
con la misma paleta de fuego, superficies oscuras y bordes cálidos. Ponytail y Make
Interfaces Feel Better guían los cambios sobre el JavaScript y CSS existentes.

Esta etapa implementa encuentros y presencia. La sala narrativa completa, sus fondos y
presentaciones, chat, dados y tablero continúan en las etapas 4 y 5. No se presentan
como funciones ya construidas. Las notas privadas actuales sí siguen disponibles.

### Comportamiento entregado

- Cada campaña dispone de **Encuentro de campaña**. El GM inicia con título opcional;
  el servidor asigna número consecutivo y fecha/hora. Solo hay uno abierto por campaña.
- Máximo de **tres encuentros abiertos en toda la instalación**. La reserva es atómica,
  con bloqueo transaccional e índices únicos adicionales. Una cuarta campaña puede
  seguir consultándose y preparándose, pero no iniciar otro encuentro.
- Pausar, salir, cerrar el navegador o vencer el acceso **conserva la plaza**. Finalizar
  la libera y conserva personajes, notas, retratos y datos de campaña. El guardado sigue
  siendo continuo; Finalizar no actúa como botón de guardar ficha.
- El GM puede pausar inmediatamente. Reanudar requiere una acción explícita del GM,
  conectado al encuentro desde esa pestaña. Volver o recargar no reanuda una pausa.
- «Entrar al encuentro» incorpora la conexión de esta pestaña. Una barra compacta permite
  volver a la campaña o salir mientras consultas personajes. Salir del encuentro no
  cierra la cuenta ni abandona la campaña. Cada pestaña puede estar en un encuentro;
  para participar en varias campañas usa pestañas distintas.
- La presencia agrupa las pestañas/dispositivos por persona. **Otra conexión válida del
  mismo GM evita la pausa por ausencia.** Un jugador o un admin ajeno no sustituye al GM.
- Si se pierde la última conexión válida del GM se abre un margen de **60 segundos**.
  Al vencer se aplica la pausa por ausencia. Se vuelve a comprobar cuenta activa,
  membresía y sesión de acceso, no solo el ID enviado por el navegador.
- Durante la pausa se consultan fichas y se editan notas privadas. El guardado de ficha,
  PG, recursos, equipo y cambio de retrato vinculado queda bloqueado en el servidor,
  también para el GM. La interfaz conserva los campos sin guardar y permite acceder
  a Notas privadas. No se añade un bloqueo al personaje privado sin campaña ni a otras
  campañas que estén activas. Publicar escenas y tirar dados deberán usar la misma
  regla cuando esas funciones se implementen.
- Los cambios de raza/clase/nivel aprobados por el GM y las incorporaciones nuevas no
  se aplican durante pausa. La gestión de miembros, cancelación de solicitudes, retirada
  y duplicación de fichas propias conserva sus permisos anteriores.
- Al transferir la dirección, el encuentro queda pausado para que el nuevo GM entre y
  reanude. Una campaña con encuentro abierto debe finalizarlo antes de archivarse.
- El historial conserva número, título e inicio/cierre, con carga progresiva de 20
  encuentros. No se borra ni se reinicia al abrir otro. La próxima sesión recibe otro ID
  y número; una conexión antigua no se incorpora silenciosamente al encuentro nuevo.
- En Configuración de cuenta, el administrador ve solo los datos necesarios de las plazas
  abiertas y puede finalizar un encuentro olvidado. No obtiene fichas, notas ni contenido
  de campañas ajenas por ese permiso técnico.
- Iniciar, pausar, reanudar, finalizar y el cierre administrativo reutilizan las operaciones
  idempotentes existentes. Un reintento confirmado devuelve la misma operación. Las
  señales de presencia usan una secuencia creciente para ignorar mensajes antiguos y
  no generan un recibo permanente por cada señal.

### Presencia y reconexión: precisión y límites

Se usan peticiones HTTPS a Express y PostgreSQL; no se añade un servidor permanente,
un cron ni un canal Supabase accesible desde el navegador. Es compatible con el esquema
actual de Passport en Vercel. La elección evita introducir claves o credenciales
Realtime nuevas en esta fase. La sala narrativa se conectará después a este estado.

Cada conexión envía una señal aproximadamente cada **15 segundos**, con validez de
**30 segundos**, limitada además por las dos horas de inactividad de la sesión. Las
señales, consultas y reintentos automáticos **no renuevan la actividad del usuario**.
No hay una garantía de detección física instantánea: un cierre con aviso inicia la
salida enseguida; si la red cae sin aviso, primero vence la señal de hasta 30 segundos
restantes y después corren los 60 segundos aprobados. La siguiente consulta puede
mostrar el resultado hasta 15 segundos más tarde. Suspender una pestaña o dispositivo
mucho tiempo puede invalidar su conexión aunque el navegador siga abierto.

La aplicación comprueba y confirma la pausa al recibir peticiones autorizadas. Si nadie
está conectado no hay un proceso permanentemente ejecutándose; **la primera petición
posterior comprueba la ausencia antes de permitir cambios**, por lo que reconectar tarde
no reactiva el juego. La reserva no caduca automáticamente. Las comprobaciones usan el
reloj de PostgreSQL. Estas condiciones deben probarse en Vercel y con pestañas reales.

La dirección puede incluir `#encuentro=ID_CAMPAÑA/ID_ENCUENTRO` para retomar después de
recargar. Son identificadores, nunca credenciales: el servidor vuelve a autorizar el
acceso. No se guardan fichas, notas, contraseñas ni borradores en localStorage. Tras
cerrar sesión o perder permisos puede ser necesario volver a entrar desde Campañas.
Las pestañas se identifican de forma independiente; cerrar una no cierra las otras.

### Aplicar la entrega

1. Conserva tu versión 0.2.4 validada. Extrae este ZIP **dentro de la raíz del proyecto**,
   donde está package.json, sustituyendo solo los archivos incluidos. Es incremental
   sobre 0.2.4: conserva todos los demás archivos y estilos. No extraigas el ZIP dentro
   de una subcarpeta adicional del proyecto ni reemplaces tu `.env`.
2. En Supabase > SQL Editor, ejecuta completo **sql/004_encuentros.sql** una sola vez.
   Requiere las migraciones 001–003 ya aplicadas. Mantén RLS y las políticas incluidas
   para `vulkan_app`; no añadas acceso anon/authenticated ni expongas `vulkan_game`.
   Conserva todas las tablas y datos existentes. No repitas 001, 002 ni 003.
3. **No hay variables nuevas, bucket nuevo ni dependencia nueva.** Conserva las claves,
   CA, URL de Supabase, APP_ORIGIN y configuración de Vercel que ya funcionan.
   package.json pasa a 0.3.0 y añade el comando test:encounters. El ZIP no sustituye tu
   lockfile validado: actualízalo tú sin reinstalar dependencias, desde la raíz:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   Estos comandos son para ti. El asistente no los ejecutó. No continúes al push si
   fallan. Conserva Node 24 y las dependencias opcionales de Sharp de 0.2.4.
4. Reinicia `npm run server` y `npm run dev` en sus terminales. Realiza la aceptación
   manual de esta sección. El SQL nuevo debe estar aplicado antes de ejecutar el backend
   nuevo: todas las rutas de juego comprueban el estado de los encuentros.
5. Las pruebas de integración necesitan tu **proyecto y base de datos descartables**,
   con 001–004 aplicados, un servidor local que use esa base y tres cuentas de prueba
   diferentes: TEST_GM, TEST_PLAYER y TEST_ADMIN (esta última con rol admin). Usa el archivo
   `.env.test` privado de las etapas anteriores con esas variables y APP_ORIGIN local,
   DATABASE_URL/DATABASE_CA de pruebas y `VULKAN_TEST_ISOLATED=YES`. No copies la conexión
   de producción. Cierra encuentros de pruebas anteriores antes de comenzar.

```text
npm run test:integration
npm run test:game
npm run test:encounters
```

   La prueba nueva crea cuatro campañas de prueba, hace inicios concurrentes, prueba las
   notas y los permisos, y adelanta relojes **solo de su encuentro** para comprobar los
   60 segundos sin esperar un minuto real. También verifica que una sesión revocada
   deje de contar como presencia. Intenta cerrar únicamente sus encuentros al terminar;
   conserva las campañas/personajes de prueba y puede dejarlos si hay un fallo de red.
   Nunca ejecutes estos comandos sobre la base real ni abras producción con esos datos.
6. Tras validar, sube los archivos del ZIP **y package-lock.json actualizado**. Ejemplo
   compatible con Bash y Fish, desde la raíz del repositorio:

```text
git check-ignore .env
git add package.json package-lock.json GUIA_DEL_PROYECTO.md sql/004_encuentros.sql server/game.js server/encounters.js server/encounter-rules.js src/access.js src/game.js src/encounter-connection.js src/encounters-ui.js src/styles/encounters.css tests/encounters.test.js tests/encounters.integration.js tests/style-assets.test.js
git diff --cached --stat
git commit -m "feat: Encuentros persistentes con pausa y reconexion"
git push origin main
```

   GitHub/Vercel no aplican el SQL por el push. Aplícalo antes del despliegue nuevo.
   Espera a Ready y repite la aceptación en la dirección estable de Production. No hace
   falta cambiar el dominio ni crear otro proyecto de Vercel.

### Aceptación manual

| Comprobación | Resultado esperado |
|---|---|
| Regresión de interfaz 0.2.4 | Header, navegación, ficha de escritorio, tres hojas/resumen, atributos, ataques ampliables y retrato con recorte se mantienen |
| Inicio del GM | Un encuentro con título opcional, número e inicio; puede entrar y verlo al recargar |
| Tres campañas, en pestañas distintas | Tres reservas; pausar o salir conserva la plaza; una cuarta no inicia |
| Dos inicios simultáneos de la misma campaña | Solo uno abierto; no dos números o reservas por doble clic/reintento |
| Cuatro inicios simultáneos | Exactamente tres confirmados y uno rechazado por capacidad |
| Pausa manual | Inmediata en servidor; otras pestañas la ven en el siguiente refresco; ficha consultable y notas privadas editables |
| Editar PG/equipo/recursos durante pausa | No se guarda; tampoco mediante petición directa ni por ser GM; borrador conservado |
| Otra campaña activa | Su ficha sigue pudiendo guardarse; la pausa no bloquea toda la instalación |
| Dos pestañas/dispositivos válidos del mismo GM | Cerrar uno no produce ausencia mientras el otro continúe conectado a ese encuentro |
| Cerrar la última conexión con aviso | Comienza el margen de 60 segundos; no pausa antes; después queda pausado |
| Cortar la red sin aviso | Vence primero la señal de hasta 30 segundos y luego se aplica el margen de 60; no libera la plaza |
| Volver antes del margen | Continúa activo si no llegó a pausar; mantiene el mismo encuentro y datos |
| Volver después de la pausa | Permanece pausado hasta que el GM pulse Reanudar desde una conexión válida |
| Recargar y volver desde historial del navegador | Recupera el mismo encuentro autorizado; no duplica personajes, reservas ni operaciones |
| Vencimiento a dos horas / recuperación de contraseña | Las conexiones de ese acceso dejan de contar; otro acceso válido del GM sigue contando; las señales no prolongan el acceso |
| Quitar a un miembro | Ya no puede consultar el encuentro ni emitir presencia o cambiar juego; se retira el contenido privado |
| Transferir GM | Se pausa; el anterior pierde controles; el nuevo entra y reanuda expresamente |
| Finalizar | Libera la plaza; conserva PG, inventario, retrato y notas; aparece en historial |
| Abrir de nuevo la misma campaña | Otro ID y número consecutivo, sin sustituir personajes ni sesiones anteriores |
| Archivar con encuentro abierto | Se rechaza hasta finalizar; una campaña archivada no inicia |
| Administrador ajeno | Puede cerrar la reserva olvidada desde Cuenta, pero no abrir la campaña ni leer fichas/notas |
| Estado administrativo antiguo | Conflicto por versión; debe actualizar antes de cerrar un encuentro que cambió |
| Fallo de conexión al confirmar una acción | No se anuncia guardado; Reintentar verifica la misma operación sin duplicar |
| Historial de más de 20 encuentros | Cargar anteriores añade otra página sin repetir ni borrar encuentros |
| Móvil, teclado y zoom | Controles legibles sin solaparse; foco visible; Notas privadas accesibles en pausa |

### Registro, revisión y pendientes técnicos

- **0.2.4:** validada por el usuario; registro actualizado sin atribuir pruebas al asistente.
- **0.3.0:** encuentros con tres plazas, presencia autorizada por conexión, pausa manual/
  por ausencia, reanudación explícita, historial, continuidad, cierre de emergencia e
  interfaz integrada. Commit sugerido arriba; el hash real lo generas tú.
- Pruebas nuevas escritas: reglas de plazas y margen, varias conexiones, reconexión sin
  reanudar, transferencia del GM; integración de concurrencia, reintentos, notas, cambios
  bloqueados, señal antigua y revocación; presencia del CSS en la entrada de Vite.
- Revisión de fuentes realizada: límites de confianza, sesiones, membresías, operaciones
  repetidas, permisos de notas e imágenes, reserva/liberación y rutas de escritura de
  fichas. No se usó navegador ni se ejecutaron instalaciones, builds, pruebas, SQL,
  despliegues o commits. No se modificaron servicios remotos ni el repositorio del usuario.
- **Etapa 3 pendiente de validación del usuario.** No se marca completa por haber escrito
  el código. La capacidad real de tres campañas de diez personas y el consumo gratuito
  siguen pendientes de medición; no se garantizan por el límite de tres plazas.
- Las consultas y señales se serializan para evitar carreras de presencia/permisos y
  reservas. La latencia, consumo y funcionamiento con pestañas suspendidas deben medirse
  en la infraestructura real. Realtime, chat, dados, mapas y la sala narrativa se abordan
  en sus etapas, con el mismo guardado y regla de pausa.
- Fuentes técnicas: [índices parciales únicos en PostgreSQL](https://www.postgresql.org/docs/current/indexes-partial.html),
  [bloqueos transaccionales](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)
  y [limitaciones del aviso al abandonar una página](https://developer.mozilla.org/en-US/docs/Web/API/Window/pagehide_event).


## 0.3.1: carga progresiva y sesiones

El usuario confirmó que la etapa 3 funciona y pidió mejorar la percepción de carga,
aclarar la capacidad y usar «Sesión» como nombre de la partida. Esta confirmación no
se registra como medición automática de carga/concurrencia ni como pruebas ejecutadas
por el asistente. Las entradas anteriores quedan como historial; el estado actual es
el de esta sección y la cabecera.

### Capacidad: campañas frente a personas

El máximo aprobado es **tres campañas con sesión abierta simultáneamente**, no tres
jugadores. Una campaña con **cuatro jugadores y un GM tiene cinco integrantes y consume
una sola reserva**. Otras dos campañas pueden abrir sus respectivas sesiones. Una
cuarta debe esperar a que una finalice. Pausar o desconectarse conserva la reserva.

El panel ahora distingue «Sesiones abiertas · X / 3» de los integrantes de la campaña
y las personas conectadas a esa sesión, con el GM incluido. Abrir varias pestañas no
cuenta a la misma persona varias veces en ese total; sí indica sus conexiones. Los
integrantes de campaña incluyen también a quienes todavía no están conectados.
El objetivo anterior de diez personas por campaña sigue pendiente de medición: no se
convierte en un límite de tres personas ni en una garantía de capacidad del plan gratuito.

### Cambios de interfaz

- Barra carmesí bajo todo el ancho del header, con una punta luminosa que recorre el
  borde mientras hay trabajo solicitado por el usuario. No muestra porcentajes ficticios.
  Sigue activa si coinciden solicitudes y termina cuando se resuelven o fallan.
- Al navegar se presenta primero un esqueleto. Después se revela el contenido en grupos:
  títulos, botones, imágenes disponibles y resto de campos/texto, con pequeñas demoras
  visuales de 0, 70, 110 y 170 ms y una entrada suave de 180 ms. No se añade una espera
  artificial al servidor ni se retrasa el guardado para mostrar una animación.
- Las imágenes que aún están llegando conservan un espacio de carga y entran al estar
  disponibles. Una imagen lenta no bloquea la lectura ni obliga a esperar todo el cuerpo
  de la página. La barra sigue las solicitudes de la aplicación, no la descarga de cada
  imagen nativa que pueda estar fuera de pantalla y cargar al desplazarse.
- «Entrar a la sesión» muestra «Entrando…», desactiva el botón y espera confirmación de
  la conexión. También hay etiquetas temporales al iniciar, pausar, reanudar, finalizar,
  guardar y cargar historial. Si falla, se conserva un estado de error/reintento.
- Se corrigió la presentación inicial del panel: antes, sus controles se creaban visibles
  antes de recibir el estado. Ahora muestra un esqueleto y oculta las acciones hasta
  conocer los permisos y estado de esa sesión. Si la consulta falla, ofrece Reintentar.
- Los refrescos automáticos de presencia, permisos e inactividad no hacen parpadear la
  barra ni vuelven a animar la página cada 15 segundos. Se ignoran respuestas de estado
  más antiguas que la última mostrada.
- Botones, mensajes, historial, barra de conexión y errores visibles usan «Sesión».
  Los identificadores técnicos y tablas se conservan para no migrar datos. Los enlaces
  nuevos usan #sesion; los #encuentro anteriores siguen siendo aceptados.
- Se mantienen la estética de fuego, los bordes cálidos, las tres hojas del creador,
  atributos, ataques ampliables y retratos. La preferencia del dispositivo de reducir
  movimiento desactiva el barrido, el shimmer y las entradas escalonadas, manteniendo
  las indicaciones de carga y el foco de teclado.

### Aplicar

1. Conserva tu copia 0.3.0. Extrae este ZIP sobre la raíz del proyecto, donde está
   package.json, sustituyendo solo sus archivos y conservando los demás.
2. **No ejecutes SQL, no crees buckets y no cambies variables.** La migración 004 de
   sesiones ya aplicada sigue siendo la correcta. No cambian permisos ni almacenamiento.
3. Desde la raíz, ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   No hay dependencias nuevas. El primer comando actualiza la versión en tu lockfile;
   debes subir ese package-lock.json actualizado. El asistente no instaló paquetes ni
   ejecutó estos comandos. Reinicia el servidor y Vite para revisar los cambios locales.
4. Comprueba la aceptación siguiente. Después, desde la raíz, puedes registrar la entrega:

```text
git check-ignore .env
git add package.json package-lock.json GUIA_DEL_PROYECTO.md server/game.js server/encounters.js server/encounter-rules.js shared/loading-model.mjs src/access.js src/game.js src/loading.js src/encounter-connection.js src/encounters-ui.js src/styles/loading.css tests/loading.test.js tests/style-assets.test.js
git diff --cached --stat
git commit -m "fix: Carga progresiva y nombres de sesiones"
git push origin main
```

   Espera a Ready en Vercel y recarga la dirección estable. No hay configuración remota
   adicional. El ZIP es incremental sobre 0.3.0 y no incluye dependencias, compilados,
   secretos ni un lockfile generado por el asistente.

### Aceptación a cargo del usuario

1. Navega entre Campañas, Personajes, una ficha y Cuenta: esqueleto inicial, barra bajo
   el header y entrada breve por grupos, conservando foco de teclado y distribución.
2. Prueba con red lenta y red desconectada desde las herramientas del navegador. El
   indicador debe mantenerse mientras se espera, y mostrar error/reintento al fallar;
   no debe quedarse una pantalla vacía o una barra perpetua después del timeout.
3. Abre una campaña: antes de recibir su estado no deben verse simultáneamente Iniciar,
   Entrar, Salir, Pausar, Reanudar y Finalizar. Tras cargar, solo las acciones pertinentes.
4. Pulsa Entrar: debe aparecer «Entrando…», evitar doble pulsación y cambiar a los
   controles de conexión solo después de confirmarse. Verifica pausa y reconexión previas.
5. Comprueba que «Sesiones abiertas · X / 3» corresponda a campañas. En una campaña
   de cinco integrantes deben figurar cinco integrantes, aunque haya menos conectados.
6. Deja la página abierta: los heartbeats no deben disparar animaciones repetidas ni
   prolongar la sesión de acceso. Pausar y finalizar conservan las reglas de 0.3.0.
7. Abre fichas con retratos, comprueba las imágenes con red lenta y cambia rápidamente
   de vista mientras carga. No debe aparecer contenido de una navegación anterior.
8. Activa reducir movimiento y navega con teclado: contenido accesible, carga indicada,
   sin barrido ni secuencia animada. Revisa también móvil y zoom.
9. Comprueba una acción fallida, Reintentar y dos cargas simultáneas: no debe anunciarse
   una confirmación falsa ni ocultarse la barra mientras sigue otra solicitud pendiente.

### Registro y verificación

- 0.3.0: funcionamiento confirmado por el usuario; mantiene las comprobaciones técnicas
  de concurrencia, latencia, seguridad y consumo que aún no se hayan realizado.
- 0.3.1: barra de carga, esqueleto, aparición progresiva, estados de botones y panel,
  terminología Sesión y separación clara entre reservas de campañas y participantes.
- Pruebas añadidas para cargas concurrentes, finalización repetida y exclusión de
  señales automáticas del indicador. La prueba de estilos exige el nuevo CSS importado.
- Se revisaron fuentes y composición del ZIP. **Sin compilación, pruebas ni navegador
  ejecutados por el asistente**, conforme al reparto acordado. La revisión visual y
  las pruebas de funcionamiento quedan a cargo del usuario. No se aplicó SQL ni se
  modificaron GitHub, Vercel o Supabase. El hash del commit real lo registrarás al crearlo.


## 0.3.2: consulta de sesión en Vercel

El usuario confirmó que los cambios visuales de 0.3.1 funcionan y notificó el fallo
«La solicitud contiene campos no permitidos» al consultar la sesión. Confirmó que
**ocurre solo en Vercel**. El panel 0.3.1 muestra correctamente la consulta fallida y
oculta las acciones hasta conocer su estado; no es una ausencia de permisos del GM.

La revisión localiza la validación estricta `R.exact(req.query, ['before'])` en la
lectura de sesión y otra equivalente en /game/access. El proyecto reescribe
/api/:path* hacia /api; un parámetro de enrutamiento path puede llegar junto a los
filtros de la consulta y causar ese rechazo. La combinación del código y el fallo
exclusivo de Vercel respalda este diagnóstico, pendiente de confirmar con el despliegue
corregido; el asistente no inspeccionó una captura del objeto req.query real ni ejecutó
la aplicación.

### Corrección

- Lectura común de parámetros de consulta para sesión e inspección de permisos.
- Solo en el entorno Vercel se admite el metadato path de la reescritura, y únicamente
  si coincide exactamente con la ruta /api atendida por Express. Nunca se usa para
  elegir campaña, usuario ni permisos. La membresía sigue validándose por req.params
  y por la cuenta autenticada.
- Se conservan before, campaignId y characterId según el contrato de cada endpoint.
  Cualquier otro parámetro desconocido sigue rechazándose; no se desactiva R.exact.
- Los cuerpos de iniciar, pausar, reanudar y finalizar mantienen sus validaciones,
  protección CSRF y permisos. No cambian las tres reservas ni el guardado.
- Se conserva íntegramente la interfaz 0.3.1: barra carmesí, esqueletos, transiciones,
  nombres de Sesión, integrantes y retratos. No hay cambios de base de datos.

### Aplicar

1. Extrae el ZIP 0.3.2 sobre la raíz del proyecto, sustituyendo solo sus archivos.
   No ejecutes SQL ni cambies .env, APP_ORIGIN, claves, buckets o vercel.json.
2. Desde esa raíz ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   El primer comando actualiza tu lockfile a 0.3.2; no hay dependencias nuevas. El
   asistente no generó un lockfile ni ejecutó las pruebas/compilación.
3. Registra y sube la corrección, incluyendo tu package-lock.json actualizado:

```text
git check-ignore .env
git add package.json package-lock.json GUIA_DEL_PROYECTO.md server/game-rules.js server/game.js server/encounters.js tests/query.test.js
git diff --cached --stat
git commit -m "fix: Consulta de sesion compatible con Vercel"
git push origin main
```

4. Espera a que **el nuevo despliegue** aparezca Ready. Abre la dirección estable de
   Production y recarga. No basta con recargar un despliegue anterior o conservar una
   pestaña con la versión antigua del servidor.
5. Abre la campaña: debe resolverse la carga del panel sin «campos no permitidos».
   Si no hay sesión abierta, el GM debe ver Iniciar sesión. Si ya existe una, debe ver
   sus acciones correspondientes, sin crear otra reserva por accidente.
6. Comprueba Iniciar, Entrar, Pausar, Reanudar y Finalizar, más la consulta de ficha y
   el refresco de permisos. Verifica también el historial y su página anterior si existe.
   El comportamiento local debe conservarse.

### Registro y límites

- 0.3.1: presentación confirmada por el usuario; incidencia funcional de consulta en
  Vercel registrada por separado, sin atribuirla a SQL o credenciales.
- 0.3.2: compatibilidad de parámetros de transporte en dos consultas, con comprobación
  de coincidencia de ruta y conservación de las validaciones del cuerpo y permisos.
- Se añadieron pruebas de consultas locales, path de Vercel como cadena/lista, cursor,
  comprobación de acceso, rutas ajenas y campos desconocidos. No ejecutadas.
- Sin instalación, compilación, ejecución del proyecto, navegador, SQL, commit, push
  o despliegue por el asistente. Posteriormente el usuario confirmó el funcionamiento correcto
  en Vercel; queda registrado como validación del usuario en la entrega siguiente.
- Referencias consultadas: [reescrituras de Vercel](https://vercel.com/docs/routing/rewrites)
  y [tratamiento de query en el adaptador Node de Vercel](https://github.com/vercel/vercel/blob/main/packages/node/src/serverless-functions/helpers.ts).


## 0.3.2 validada · cierre de etapa 3

El usuario confirmó que la sesión ya funciona correctamente en Vercel y que la barra
carmesí y la carga progresiva funcionan bien. Se registra **0.3.2 validada por el
usuario**, conservando el cierre previo de 0.2.4. El asistente no ejecutó esas pruebas.
La interfaz se desarrolla junto a cada función: se conservan navegación superior,
menú de cuenta, distribución de escritorio, creador de tres hojas con revisión final,
atributos con modificadores, ataques ampliables, retrato recortable y estética de fuego.

## 0.4.0 · Sala narrativa, imágenes, chat, dados y portadas

### Alcance de esta entrega

- Sala narrativa accesible desde la campaña y después de Iniciar/Entrar en una sesión.
  El chat queda a la izquierda, sobre paneles oscuros semitransparentes; la escena ocupa
  el espacio central. La barra carmesí y la carga progresiva anteriores se conservan.
- Fondo de ubicación con título y descripción, y presentación independiente de lugares
  o PNJ con imagen, título y descripción. Una presentación no sustituye el fondo.
- Preparación privada del GM: guardar, editar, mostrar explícitamente y reutilizar
  escenas y presentaciones. Editar una preparación no altera lo que ya está publicado:
  se guarda una copia de sus campos al pulsar Mostrar.
- Galería privada de imágenes por campaña, optimización, cuotas y eliminación manual
  con protección de archivos en uso. No se incorporan documentos, audio, vídeo ni
  reproductor multimedia; la música continúa en Discord.
- Chat persistente y tiradas confirmadas en un mismo historial, con autor real,
  personaje propio opcional, fecha y número de sesión. Se conservan al finalizarla.
- Tarjetas de campaña anchas: texto y botón a la izquierda; portada en el 50 % derecho,
  desvanecida hacia el centro. Sin portada, el contenido dispone de todo el ancho.

### Aplicación sobre 0.3.2: orden obligatorio

1. Conserva tu copia manual de los archivos y datos actuales. Extrae el ZIP en la raíz
   donde está package.json, reemplazando los archivos incluidos y respetando carpetas.
   Es una entrega incremental: requiere el proyecto 0.3.2 completo. No contiene .env,
   node_modules, dist, credenciales ni un package-lock.json generado por el asistente.
2. En Supabase, abre SQL Editor y ejecuta **sql/005_narracion.sql completo una sola vez**.
   Requiere las migraciones 001–004 ya aplicadas. No repitas 004 ni crees tablas a mano.
   La migración añade imágenes, preparaciones, estado narrativo, chat, escritura y
   portada; no borra personajes, campañas, sesiones ni retratos existentes.
3. Si el editor ofrece «Run without RLS» o «Run and enable RLS», elige **Run without RLS**
   para ejecutar el script original. El propio SQL activa RLS y crea las políticas
   server_only para vulkan_app; revoca acceso a PUBLIC, anon y authenticated.
   Este paso no significa desactivar la protección: no cambies las políticas del script.
4. En Storage crea exactamente el bucket **vulkan-campaign-images**:

   | Ajuste | Valor |
   |---|---|
   | Public bucket | Desactivado: privado |
   | Límite de archivo | 4 MB; 4 000 000 bytes si admite bytes |
   | MIME permitido | image/webp |
   | Versionado, si está disponible | Desactivado |

   No añadas políticas de lectura/escritura pública ni para anon/authenticated. El
   servidor utiliza la clave secreta. Conserva **vulkan-portraits** privado con su
   configuración anterior; el servidor comprueba que ambos buckets sean privados al subir.
5. **No hay variables nuevas ni dependencias nuevas.** Se reutilizan SUPABASE_URL,
   SUPABASE_SECRET_KEY, DATABASE_URL, DATABASE_CA, SESSION_SECRET, APP_ORIGIN y la
   configuración de producción existentes. No cambies APP_ORIGIN ni añadas prefijos
   VITE_ o NEXT_PUBLIC_ a secretos. Mantén NODE_ENV=production en Vercel.
6. En tu terminal, desde la raíz del proyecto, ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   Actualiza el lockfile a 0.4.0 sin añadir dependencias. Si una comprobación falla,
   conserva el mensaje y resuélvelo antes del despliegue. Reinicia tu servidor local y
   Vite para recoger los nuevos archivos. No se ha ejecutado ningún comando npm aquí.
7. Haz las comprobaciones manuales de esta sección. Después registra los archivos y
   sube a la rama conectada a Production. Supabase debe estar preparado **antes** de
   que el nuevo código atienda peticiones: los retratos también consultan la cuota global
   de la nueva tabla. No es una actualización exclusivamente visual.

### Usar portadas, fondos y presentaciones

En la campaña, el GM abre **Portada e imágenes de campaña**, sube o arrastra una imagen
seleccionada y pulsa **Usar como portada**. Quitar portada solo rompe ese vínculo;
no elimina el archivo. Una misma imagen puede usarse como portada y en una preparación
sin ocupar espacio otra vez. La portada es visible para los miembros de esa campaña.

En **Abrir sala narrativa**, el GM abre **Preparación privada del GM**, elige Fondo /
ubicación o Presentación, rellena título y descripción y selecciona una imagen desde
Imágenes de esta campaña. También puede guardar texto sin imagen. **Guardar preparación**
solo guarda un borrador privado. En el historial, **Mostrar** lo publica para los miembros.
Los jugadores no pueden consultar borradores ni sus imágenes mediante sus identificadores.
La preparación y el historial privado pasan al nuevo GM si se transfiere la campaña.

**Cerrar presentación** la oculta solo para quien pulsa ese botón. **Retirar presentación
visible** la retira para todos. Mostrar de nuevo una presentación guardada vuelve a
abrirla; no duplica su imagen. Usar fondo de Vulkan retira el fondo publicado actual.
Para eliminar una preparación activa, primero retírala de la escena/presentación.

### Chat y dados

Selecciona **Toda la campaña**, **Privado al GM** o **Solo yo**. El privado al GM queda
vinculado al GM que lo recibe en ese momento: otro GM futuro no hereda ese mensaje.
El administrador técnico no tiene acceso especial a los privados ni a campañas ajenas.
El nombre del personaje es opcional y solo puede corresponder a una ficha propia
incorporada a esa campaña; el usuario real aparece siempre.

El texto admite negrita, cursiva, subrayado, tachado, spoilers, títulos, subtexto,
listas sencillas, citas, enlaces HTTP/HTTPS y código. Es un subconjunto inspirado en
Discord, sin interpretar HTML ni cargar imágenes incrustadas, adjuntos o previsualizaciones.
El propietario puede editar/eliminar sus textos; el GM puede eliminar los textos que
puede consultar, pero no editar los de otros ni ver los privados «Solo yo».
La eliminación deja una marca; no se mantiene una papelera.

Usa el formulario de dados o escribe `/roll 1d20+3` (también `/r 1d20+3`). Ejemplos:
`2d6+4`, `2d20kh1` para ventaja y `2d20kl1` para desventaja. El servidor genera cada dado
con crypto.randomInt y devuelve fórmula, desglose y total: no acepta un total enviado
por el cliente ni ejecuta fórmulas como código. Límites: 160 caracteres, 100 dados,
20 términos, caras de 2 a 1000 y modificador entero de hasta 100000 por término.
Las tiradas son inmutables, incluso por el GM; una corrección requiere otra tirada.
No hay aplicación automática de daño ni dados 3D en esta entrega.

**Mi ficha** abre una consulta rápida de retrato, PG, armadura, recursos y equipo,
con pruebas de las seis características y acceso a la ficha completa existente.
Enviar y tirar desde la sala requiere conexión confirmada a la sesión en la interfaz.
En pausa se permite texto y consulta de ficha/notas; se bloquean tiradas y publicación.
El GM puede preparar borradores durante la pausa y antes de iniciar una sesión.
Sin sesión abierta permanece el historial; para enviar actividad nueva hay que iniciar
otra. Editar o eliminar textos anteriores sigue sujeto a permisos y versiones.
Una campaña archivada solo permite consulta.

### Imágenes, cuotas y fallos de conexión

Solo JPEG, PNG y WebP estáticos como originales: máximo 16 MB y 8192 píxeles por lado.
El navegador optimiza a WebP de hasta **4 MB y 2560 píxeles en su lado mayor**, conservando
proporción y transparencia. El servidor vuelve a validar y codificar la imagen; no
confía en la extensión. No se almacenan originales ni imágenes base64 dentro de fichas.
El recorte cuadrado de retratos de 0.2.4 continúa igual; las escenas no se fuerzan a cuadrado.

Las cuotas son decimales: **200 MB por campaña, 20 MB de retratos por usuario y 800 MB
globales**, incluyendo ambos tipos de imagen y las reservas pendientes. La galería avisa
al alcanzar el 80 %. No equivale a una garantía sobre todas las cuotas gratuitas del proveedor.
Una carga o borrado sin confirmar sigue contando: reintentar la misma operación no duplica
el archivo. Si descartas el reintento local, actualiza la galería para revisar cualquier
reserva antes de iniciar otra carga. No se liberan bytes solo porque haya un error de red.

No se puede borrar una imagen usada como portada, en una preparación guardada o en el
fondo/presentación publicados. Retira esos vínculos primero; editar el borrador no retira
la copia publicada. La eliminación es definitiva y manual, sin papelera. Los mapas
propios del tablero táctico y sus límites específicos corresponden a la etapa 5.

Los archivos se entregan a través de rutas autenticadas sin caché pública. Cambiar un
bucket a público desde Supabase invalidaría esa protección; mantenlo privado.
Las respuestas perdidas de texto, dados y publicación se reintentan con el mismo ID;
se conservan los borradores mientras espera la confirmación, sin generar tiradas duplicadas.

### Sincronización y límites técnicos pendientes

Esta entrega usa **consultas HTTPS cada 3 segundos mientras la pestaña está visible**,
con autorización actualizada y deltas del chat. La actividad automática no renueva las
2 horas de inactividad de autenticación. No se retransmite el estado de escenas sin
cambios ni se sustituye su imagen en cada consulta. El indicador de escritura dura hasta
8 segundos, solo envía una señal y su audiencia; nunca envía el borrador escrito.

La propagación habitual depende de la siguiente consulta (hasta unos 3 segundos más red).
**No se declara cumplido el objetivo original de latencia p95 inferior a 500 ms.** Validar
Supabase Realtime u otra sincronización, ese objetivo y la capacidad con 30 participantes
sigue pendiente. No se añadieron JWT públicos o WebSockets para aparentar ese cumplimiento.
Las consultas periódicas consumen peticiones y transferencia en los planes gratuitos;
las cuotas reales y el comportamiento con varias pestañas deben medirse antes de ampliar uso.

Las rutas narrativas tienen un presupuesto de 1200 peticiones/minuto por IP para las
consultas compartidas; otras rutas conservan 180 y el inicio de sesión sus límites previos.
Enviar actividad tiene además un límite de 20 entradas por autor en 10 segundos. Esto
no demuestra capacidad para 30 personas bajo una misma IP: presencia y otras rutas aún
necesitan esa prueba. La integración operativa, rendimiento, accesibilidad visual y
consumo gratuito quedan pendientes de tus comprobaciones. El tablero táctico, tokens,
protección por regiones y demás funciones posteriores no forman parte de 0.4.0.

### Pruebas que debes realizar

1. **Continuidad:** entrar, recargar, salir y volver a entrar; campañas, fichas de tres
   hojas, ataques ampliables y retratos anteriores sin pérdida. Iniciar, entrar, pausar,
   reanudar y finalizar; máximo tres campañas abiertas, sin limitar personas a tres.
2. **Portada:** subir, aplicar y quitar; revisar tarjeta a 1366 px, pantalla ancha, móvil
   y zoom. La mitad derecha muestra el desvanecido y el texto queda legible a la izquierda.
3. **Privacidad:** con GM, jugador y otro usuario, comprobar portada para miembros,
   preparación privada, URL de imagen no publicada inaccesible al jugador y revocación
   al quitarle membresía. Administrador fuera de campaña sin acceso implícito.
4. **Escenas:** guardar sin mostrar, publicar, editar borrador sin modificar publicación,
   mostrar sus cambios, cerrar localmente, retirar para todos y volver a mostrar la misma
   presentación. Recargar conserva estado e historial. No se duplican archivos al reutilizar.
5. **Chat:** formato, HTML como texto, enlaces seguros, spoilers, indicador de escritura,
   consulta de mensajes anteriores y edición/eliminación propias. Audiencias públicas,
   GM y Solo yo; un GM nuevo no hereda privados dirigidos al anterior.
6. **Dados:** fórmula y desglose, ventaja/desventaja, dos usuarios recibiendo el mismo
   resultado, rechazo de fórmulas inválidas y de edición/borrado de tiradas. Prueba también
   desde Mi ficha; no debe modificar PG automáticamente.
7. **Pausa/permisos:** texto permitido, dados y Mostrar bloqueados; preparar borradores
   permitido. Archivo de campaña, cambio de GM y expulsión deben bloquear escrituras y
   retirar preparaciones privadas de quien perdió permiso al actualizarse el estado.
8. **Conexión:** respuesta perdida, reintento sin duplicar y conservación del borrador;
   desconexión del GM, pausa por ausencia y reanudación manual. Consultas de fondo sin
   parpadeos ni barra de carga permanente; navegación explícita sí muestra progreso.
9. **Imágenes/cuotas:** proporción, transparencia, rechazo de animaciones/archivos falsos,
   protección de imágenes usadas, borrado sin uso y reserva pendiente visible. Retratos
   e imágenes de campaña cuentan juntos en la cuota global. No llenes producción para probar.
10. **Vencimiento:** las consultas de sala y presencia no deben sostener la autenticación
    sin interacción real; se conserva aviso a los cinco minutos previos a las dos horas.

Se añaden pruebas unitarias de dados, formato seguro y reglas de medios, junto a la
comprobación del octavo archivo CSS. No han sido ejecutadas por el asistente.

Para integración se añade `npm run test:narrative`. Igual que las suites existentes,
**solo se ejecuta contra servidor local y base/Storage descartables**, nunca contra tu
producción. Configura .env.test según las instrucciones anteriores, con todas las
migraciones 001–005, ambos buckets privados y claves del proyecto descartable. El servidor
que atiende la prueba debe usar esa misma configuración (no tu .env de producción).
Se requieren APP_ORIGIN con host 127.0.0.1, VULKAN_TEST_ISOLATED=YES y TEST_GM_USER /
TEST_GM_PASSWORD, TEST_PLAYER_USER / TEST_PLAYER_PASSWORD, TEST_ADMIN_USER /
TEST_ADMIN_PASSWORD; tres cuentas distintas. El administrador tiene rol técnico admin.
Comienza sin sesiones abiertas en esa instalación descartable. Ejecuta las suites
secuencialmente, nunca en paralelo:

```text
npm run test:integration
npm run test:game
npm run test:encounters
npm run test:narrative
```

La nueva suite crea campañas, imágenes, sesión y mensajes, comprueba aislamiento,
cuotas, copias publicadas, inmutabilidad, pausa, revocación y cambio de GM. Finaliza
su sesión y elimina solo su reserva simulada de cuota al terminar; conserva campañas,
mensajes y dos imágenes para inspección en el proyecto descartable. No limpia producción.

### GitHub, Vercel y registro de entrega

Después de las comprobaciones, desde la raíz del proyecto:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md package.json package-lock.json server/app.js server/game.js server/portraits.js server/media-storage.js server/media-rules.js server/campaign-images.js server/narrative.js server/dice.js sql/005_narracion.sql src/access.js src/game.js src/encounters-ui.js src/campaign-images.js src/narrative-room.js src/chat-format.js src/styles/narrative.css shared/chat-format.mjs tests/style-assets.test.js tests/dice.test.js tests/media.test.js tests/chat-format.test.js tests/narrative.integration.js
git diff --cached --stat
git commit -m "feat: Sala narrativa con imagenes chat dados y portadas"
git push origin main
```

No uses git add . si tienes archivos privados sin ignorar. Este es un mensaje de commit
sugerido, no un commit creado ni un hash inventado. La entrega se registra como:
**0.4.0 — Sala narrativa con imágenes, chat, dados y portadas; pendiente de validación.**

Si Production está conectada a esa rama, el push dispara el despliegue. Espera Ready,
abre la dirección gratuita estable, recarga y repite las comprobaciones principales
con dos cuentas. No hace falta otro dominio ni cambiar variables. Que Vercel compile
no sustituye la aplicación de 005 ni la creación del bucket. Si necesitas volver a
0.3.2, puedes restaurar ese despliegue: deja la migración aditiva y el bucket intactos;
los datos nuevos quedarán guardados, aunque 0.3.2 no los mostrará. No ejecutes un SQL
inverso que borre el historial. Hasta validar 0.4.0 no se cierra la etapa 4.

El asistente realizó lectura y revisión estática, escribió fuentes, migración, pruebas
y documentación, y empaquetó la entrega. **No instaló dependencias, ejecutó el proyecto,
compiló, ejecutó pruebas, aplicó SQL, cambió servicios, creó commits ni desplegó.**

Referencias técnicas de la implementación:
[acceso privado a Storage](https://supabase.com/docs/guides/storage/security/access-control),
[metadatos y validación de imágenes con Sharp](https://sharp.pixelplumbing.com/api-input/),
[generación aleatoria de enteros de Node](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptorandomintmin-max-callback).


## 0.4.1 · Sala inmersiva y antesala

### Motivo y comportamiento

El usuario mostró la sala 0.4.0 funcionando y pidió cambiar su distribución: una
superficie de escena completa con controles flotantes, tomando sus capturas como
referencia y conservando la identidad de fuego de Vulkan. No confirmó todavía el
cierre de todas las pruebas de la etapa 4: **0.4.0 no se marca como etapa cerrada**.
Esta entrega integra interfaz y función en el mismo cambio.

- **Sin header habitual ni pie de página en la sala o antesala.** Ocupan todo el
  viewport del navegador. Al regresar a la campaña reaparecen navegación y controles
  normales. La barra carmesí continúa en el borde superior de la superficie de sesión.
- **Antesala:** portada de campaña, nombre y GM, retrato propio si está disponible,
  participantes esperando y participantes dentro. «Entrar a la sesión» abre esta
  pantalla; el jugador pulsa **Unirse a la sala** para confirmar su entrada. Recargar
  un enlace de sesión también muestra la antesala; no entra automáticamente.
- La presencia de espera es distinta de la presencia dentro de la sesión. Se agrupan
  varias pestañas de la misma persona en un avatar; caduca a los 30 segundos sin señal.
  Esperar no mantiene al GM conectado a la partida ni renueva las dos horas de acceso.
  Iniciar sesión conserva la conexión inicial del GM para mantener las reglas de
  ausencia existentes; el GM también ve la antesala antes de abrir la escena.
- **Narrativa:** imagen de fondo completa, chat a la izquierda, mensajes y tiradas en
  tarjetas translúcidas con avatar, autor real, personaje, fecha y total. Compositor
  compacto con audiencia/personaje desplegables; dados d4, d6, d8, d10, d12, d20, d100
  y fórmula personalizada en una barra inferior central. No se añaden audio ni micrófono.
- **Panel lateral:** Escenas, Personajes y PNJ, Handouts, Notas privadas y Mapa.
  Solo se ofrecen al jugador los paneles que puede consultar. El GM tiene las acciones
  de preparación, publicación y gestión. Los controles de la barra vertical muestran
  etiquetas y se pueden recorrer con teclado.
- **Minimizar interfaz** oculta chat, panel y títulos para centrarse en el fondo;
  conserva los controles de modo, dados y restauración. Cerrar panel solo oculta el
  lateral. Chat se oculta/reabre por separado. En pantallas estrechas los paneles se
  superponen y el botón Chat cierra el lateral para evitar mostrar ambos encima.
- **Salir de la sala** devuelve a la antesala y abandona la conexión de esa pestaña.
  Los cambios locales sin guardar piden confirmación. Volver a Campaña mantiene el
  funcionamiento existente de navegación y advertencia de borradores.

### Escenas, handouts y privacidad de personajes

Los **handouts reutilizan las presentaciones** ya guardadas en 0.4.0: título, contenido
textual e imagen opcional. No se crean copias de archivos ni se pierden presentaciones
anteriores. En el panel Handouts el GM prepara, guarda, edita y pulsa Mostrar. Guardar
continúa siendo privado; Mostrar publica la copia vigente para la campaña. Los
jugadores pueden reabrir la presentación publicada actual y ampliarla en un diálogo.
Cerrar localmente y retirar para todos mantienen su diferencia. No se incorporan
PDF, vídeo, música ni otros archivos a la biblioteca.

La lista de personajes muestra las fichas incorporadas y permite abrir la ficha propia
(o las autorizadas al GM). Respeta la decisión anterior sobre compartir: para los demás,
un personaje no compartido aparece con nombre reservado y avatar de iniciales. No se
exponen PG, recursos, ficha completa o notas privadas al resto de jugadores. El GM y
el propietario conservan sus permisos anteriores. Los avatares de espera y del chat
usan retratos que el espectador ya tiene permiso para consultar; si faltan, usan iniciales.

Los PNJ de este panel son registros ligeros de campaña con nombre, descripción,
imagen y visibilidad. Solo el GM los crea/edita/elimina. Se guardan inicialmente privados;
«Visible en el elenco de jugadores» los comparte con la campaña. Las imágenes referidas
por PNJ quedan protegidas del borrado hasta retirar esa referencia o eliminar el PNJ.
Editar/eliminar un PNJ visible se considera un cambio publicado y se bloquea en pausa;
se pueden preparar PNJ privados durante la pausa. Las fichas completas, mascotas o
familiares controlados por jugadores y sus solicitudes de aprobación siguen para la
etapa del tablero: este elenco no concede control a otro usuario.

### Notas privadas persistentes del GM

Abre Notas privadas: se carga tu documento de esa campaña. **Guardar notas** confirma
su persistencia en Supabase. Una respuesta perdida se reintenta con el mismo identificador,
sin duplicar operaciones. No se guardan silenciosamente notas en localStorage ni se
transmiten borradores al resto de participantes. La interfaz señala cambios sin guardar.

Cada documento pertenece al par campaña + usuario GM. Al transferir la campaña, el nuevo
GM empieza con sus propias notas; **no hereda las notas del anterior**. El GM anterior
pierde acceso mientras no dirija esa campaña. Si recupera la dirección más adelante,
su documento guardado sigue existiendo. Jugadores y administradores técnicos sin ese
rol no pueden leerlo ni enviando directamente la URL.

Dos pestañas no sobrescriben a ciegas: el guardado comprueba la versión. Ante conflicto,
conserva tu borrador, cópialo si necesitas combinarlo y usa Recargar notas guardadas
para cargar la versión actual antes de editar. El límite es 30000 caracteres. Las notas
pueden guardarse durante una pausa; una campaña archivada permanece en consulta.

### Selector Narrativa / Táctico

El modo es compartido y persistente. Solo el GM cambia de modo; los jugadores siguen
el estado que confirma el servidor. No se permite cambiarlo durante la pausa.

1. En Mapa, el GM selecciona/sube una imagen, define píxeles por casilla (16–200) y
   marca si desea cuadrícula. Pulsa Guardar mapa y cuadrícula.
2. Mientras se esté en **Narrativa**, el mapa preparado es privado del GM: no se incluye
   su identificador en el estado de los jugadores ni se les permite descargarlo.
3. Pulsa **Táctico** para compartir el mapa. Los demás reciben modo, mapa y cuadrícula.
   Guardar una modificación mientras Táctico está activo modifica esa vista compartida.
4. En Táctico aparecen Desplazar, Medir, zoom −/+, porcentaje y Ajustar. Arrastra para
   desplazar. En Medir, arrastra una línea y se informa de distancia euclídea en casillas,
   sin aplicar reglas de diagonales o pies de D&D. El teclado admite flechas, +, − y 0
   (ajustar) al enfocar el mapa. Cada participante controla su encuadre; no mueve el ajeno.
5. Regresa a Narrativa para recuperar el fondo narrativo. El chat y las tiradas no se
   reinician y las notas/preparaciones sin guardar se conservan dentro de esa sala.

**Es una vista táctica básica funcional, no el cierre de la etapa 5.** No incluye todavía
movimiento de tokens, iniciativa, ataques automatizados, niebla o protección por regiones.
No aparecen botones que finjan hacer esas acciones. Los mapas de esta vista usan el
bucket de imágenes actual y su límite **4 MB / 2560 píxeles**; el flujo específico de
mapas de 8 MB / 4096 píxeles de la etapa 5 sigue pendiente. No cambies el límite del bucket.
La cuadrícula parte de la esquina superior izquierda; calibración por puntos y reglas de
escala avanzadas no se han añadido. El zoom/encuadre y las mediciones son locales.

### Aplicar 0.4.1 sobre 0.4.0

1. Conserva una copia manual de tu proyecto y datos. Extrae este ZIP en la raíz donde
   está package.json, respetando carpetas. Sustituye solo sus archivos. Requiere la
   entrega 0.4.0 aplicada, incluido SQL 005 y el bucket privado vulkan-campaign-images.
2. En SQL Editor ejecuta **sql/006_sala_inmersiva.sql completo una sola vez**. Añade
   notas privadas, PNJ, presencia de espera y columnas de modo/mapa/cuadrícula. No borra
   ni reinicia personajes, sesiones, mensajes, dados o presentaciones existentes.
3. Si Supabase muestra el aviso genérico RLS, elige **Run without RLS** para respetar
   el script original: el propio script activa RLS, revoca PUBLIC/anon/authenticated y
   concede acceso a vulkan_app. No desactives RLS ni publiques el esquema en Data API.
4. **No hay buckets, variables, claves ni dependencias nuevos.** Conserva la configuración
   que ya funciona. Ejecuta tú, en la raíz del proyecto:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   El primer comando alinea tu lockfile a 0.4.1. El asistente no lo genera ni ejecuta
   npm. Reinicia servidor local/Vite para cargar los nuevos módulos.
5. Haz las comprobaciones de abajo. Aplica SQL 006 **antes del nuevo despliegue**:
   la consulta de sala y de imágenes necesita las tablas nuevas. No basta con subir CSS.
6. Después de tus pruebas, registra los cambios y el lockfile actualizado:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md package.json package-lock.json server/game.js server/narrative.js server/room-tools.js server/campaign-images.js sql/006_sala_inmersiva.sql src/access.js src/game.js src/encounters-ui.js src/narrative-room.js src/room-lobby.js src/tactical-view.js src/styles/immersive.css tests/style-assets.test.js tests/narrative.integration.js
git diff --cached --stat
git commit -m "feat: Sala inmersiva con antesala handouts y notas privadas"
git push origin main
```

   El commit es una sugerencia de mensaje, no un commit ni hash creado por el asistente.
   Espera Ready en el nuevo despliegue y repite las pruebas principales con dos cuentas
   en la dirección gratuita estable. No cambies APP_ORIGIN ni credenciales.

### Comprobaciones a tu cargo

- **Antesala:** dos cuentas y varias pestañas; avatares sin duplicar personas, diferencia
  entre esperando y dentro, entrada solo al pulsar Unirse, recarga volviendo a antesala,
  salida regresando a ella, expiración de espera al cerrar la pestaña y sesión nueva tras
  terminar la anterior. Esperar sin entrar no mantiene al GM presente dentro de la sesión.
- **Sin header:** sala y antesala llenan la pantalla a 1366×620, escritorio grande, móvil
  y zoom 125/200 %. No se ve la barra de navegación ni el pie; al volver a Campaña sí.
  La barra carmesí sigue mostrando cargas de usuario, sin parpadear por las consultas de fondo.
- **Layout:** chat y tiradas con avatares a la izquierda, dados abajo, paneles a la derecha,
  controles con foco visible; cerrar lateral, minimizar/restaurar y mostrar/ocultar chat.
  En móvil Chat debe cerrar el panel lateral; ambos contenidos deben poder recorrerse.
- **Handouts:** los de 0.4.0 siguen disponibles. Guardar no publica, Mostrar sí; editar
  borrador no altera la publicación, ampliar/cerrar/reabrir funcionan, y retirar afecta a todos.
- **Notas:** guardar, recargar página, salir y reingresar; se conserva el texto. Jugador
  sin acceso directo, administrador sin privilegio implícito, cambio de GM sin heredar notas,
  conflicto entre dos pestañas sin sobrescritura, y reintento tras respuesta perdida.
- **PNJ:** guardar privado, comprobar que el jugador no lo ve, compartirlo, editarlo,
  retirarlo/eliminarlo y comprobar que su imagen usada no se puede borrar. No se permiten
  escrituras de jugadores ni publicación/cambio de PNJ visible durante una pausa.
- **Táctico:** preparar mapa en Narrativa sin exponerlo al jugador, activar Táctico,
  comprobar mismo mapa/cuadrícula en ambas cuentas, zoom/desplazamiento independientes,
  regla en casillas, teclado, regreso a Narrativa sin perder chat/dados/notas.
- **Permisos y continuidad:** pérdida de dirección o membresía retira contenido privado;
  notas, archivos y cambios compartidos bloqueados donde corresponda al pausar/archivar;
  las consultas de antesala y sala no renuevan la autenticación por sí solas. Conserva las
  comprobaciones de acceso, personajes y sesiones de entregas anteriores.

Se amplían las pruebas escritas de `test:narrative` para presencia de espera y secuencias
atrasadas, notas privadas/versiones/idempotencia, PNJ visibles/privados, mapa oculto antes
de Táctico, permisos de cambio de modo, pausa y revocación de GM. El control de estilos
incluye el noveno CSS obligatorio. **No se han ejecutado esas pruebas.**
Para ejecutarlas usa únicamente el servidor y proyecto de pruebas descartables descritos
en 0.4.0, con migraciones 001–006 y los buckets anteriores. No ejecutes la integración
contra producción. Esta suite añade un tercer archivo de imagen y conserva registros
para inspección en el proyecto descartable; no borra tu información real.

La sincronización sigue consultando cada tres segundos en pestaña visible. El objetivo
p95 menor de 500 ms y la capacidad/coste con 30 participantes siguen sin validar. Esta
entrega no cambia esa limitación ni afirma cerrar toda la etapa 4 o 5. Las imágenes,
la interacción real en navegador y el diseño a todos los tamaños quedan pendientes de
tus comprobaciones, como acordamos.

**Registro:** 0.4.1 — Sala inmersiva sin header, antesala con avatares, paneles de escenas,
personajes/PNJ y handouts, notas privadas persistentes y vista de mapa táctico básica.
Estado: entregada para pruebas. Sin instalación, ejecución del proyecto, compilación,
pruebas, SQL, commit, push ni despliegue ejecutados por el asistente.

La migración mantiene RLS y acceso desde el servidor siguiendo la
[documentación de RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).


## 0.4.2 · Chat y dados contextuales

### Correcciones y alcance

El usuario aprobó la dirección de la sala y pidió retirar la fórmula fija de la barra
inferior y resolver el envío del chat. La captura muestra «Sin sesión abierta · historial
disponible». No se registra todavía como validación completa de la etapa 4.

**Dados:** la barra inferior contiene únicamente d4, d6, d8, d10, d12, d20 y d100.
Pulsar uno **no lanza**: abre un pequeño formulario encima de la barra con la fórmula
básica de ese dado (d20 → `1d20`, d6 → `1d6`, etc.). Puedes editarla, por ejemplo a
`1d20+6`, y confirmar con Lanzar o Enter dentro de ese formulario. Cerrar, Escape o
pulsar fuera lo oculta. La fórmula también se puede preparar mientras no haya sesión,
pero Lanzar queda bloqueado con su motivo visible. Elegir otro dado vuelve a rellenar
su fórmula básica. El botón superior Dados abre el editor de d20.

Se conserva la validación del servidor, las audiencias, el autor real, el historial y
la generación oficial del resultado. Una petición sin confirmar mantiene el mismo ID
para reintentar; no se vuelve a lanzar con una operación nueva. El formulario se cierra
al confirmar una tirada y permanece disponible para corregir una fórmula rechazada.

**Chat:** la revisión estática identifica dos causas concretas del comportamiento:

- En la captura no existe sesión abierta. El código 0.4.1 desactiva Enviar en ese estado
  y el servidor también rechaza actividad nueva sin una sesión. Faltaba explicarlo junto
  al campo: parecía un botón que no respondía mientras se podía escribir un borrador.
- Enter en el textarea no tenía un manejador de envío; solo estaba implementado el submit
  del formulario. Además, la disponibilidad usaba el indicador de consulta de fondo,
  que podía bloquear temporalmente Enviar al coincidir con una actualización de conexión.

Ahora **Enter envía** y **Shift+Enter añade un salto de línea**. Una composición de
teclado IME no provoca envíos accidentales. Se conserva el borrador hasta la confirmación
del servidor. Botón y teclado pasan por la misma comprobación de sesión y conexión.
Las consultas periódicas ya no desactivan por sí mismas el envío.

Hay un aviso persistente junto al compositor que explica su disponibilidad:

| Situación | Comportamiento |
|---|---|
| Sin sesión, usuario GM | Muestra el motivo y **Iniciar sesión**, sin salir de la sala |
| Sin sesión, jugador | Informa de que el GM debe iniciar la sesión |
| Sesión abierta, conexión sin confirmar | Ofrece **Entrar o reconectar** |
| Conectado a sesión activa | Permite mensajes y dados |
| Conectado a sesión en pausa | Permite texto; bloquea tiradas y explica la pausa |
| Sin red, operación pendiente o campaña archivada | Bloquea el envío con un motivo; conserva el borrador |

El inicio desde el chat reutiliza el endpoint ya existente, sus permisos de GM, sus
operaciones idempotentes y el límite de tres campañas con sesión abierta. No inicia
una sesión solo por escribir o pulsar Enter: el GM debe pulsar la acción correspondiente.
Iniciar aquí se refiere a la **sesión de juego**, no a entrar de nuevo con usuario y contraseña.
Si otra pestaña la inició primero, se consulta el estado actualizado para ofrecer entrada
sin crear una segunda sesión. El rechazo del servidor a enviar fuera de una sesión se
conserva: no se ha eliminado esa validación ni modificado el modelo de historial.

### Aplicación

1. Extrae el ZIP 0.4.2 sobre la raíz de tu proyecto **0.4.1**, respetando carpetas y
   sustituyendo los archivos incluidos. Mantén los archivos de las entregas anteriores.
2. **No ejecutes SQL ni cambies variables, buckets o claves para esta corrección.**
   Se presupone que ya aplicaste 005/006 al instalar las entregas anteriores.
3. Desde la raíz del proyecto ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   El primer comando actualiza la versión del lockfile a 0.4.2; no añade dependencias.
   Reinicia servidor local/Vite si los tienes abiertos. El asistente no ejecutó npm,
   pruebas, compilaciones ni el proyecto.
4. Comprueba los dos cambios antes de registrar y subir:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md package.json package-lock.json src/narrative-room.js src/styles/immersive.css shared/room-controls.mjs tests/room-controls.test.js tests/narrative.integration.js
git diff --cached --stat
git commit -m "fix: Chat con Enter y dados con formulario contextual"
git push origin main
```

   Espera Ready en el nuevo despliegue y abre la dirección estable de Production.
   Recarga para recibir el JavaScript actualizado. No basta con conservar una pestaña
   que todavía tenga cargada la versión anterior.

### Comprobaciones a tu cargo

1. **Caso de la captura:** sin sesión abierta, escribir un borrador debe mostrar el motivo
   del bloqueo. Si eres GM, pulsa Iniciar sesión; conserva el borrador, confirma la conexión
   y envíalo. Un jugador debe esperar a que el GM inicie y confirmar su propia entrada.
2. **Envío:** Enviar y Enter producen un solo mensaje cada vez. Shift+Enter conserva un
   salto de línea. Prueba una composición IME si la usas. Un mensaje vacío no se envía.
3. **Conexión:** prueba una reconexión y el envío durante consultas de fondo. Al perder
   red o quedar una petición sin confirmar, el borrador permanece y el aviso indica el
   motivo. Reintenta la misma operación, sin generar mensajes duplicados.
4. **Barra:** solo botones en reposo. Elige d20: aparece `1d20` sin tirar; escribe `1d20+6`
   y confirma. Comprueba fórmula, autor y resultado en el historial. Repite con los siete
   dados: cada uno parte de `1dN`, sin heredar modificadores del anterior.
5. **Formulario contextual:** cerrar, Escape, pulsar fuera, foco por teclado y reapertura.
   Una fórmula inválida debe conservarse y mostrar el error. En pausa o sin sesión puedes
   preparar la fórmula, pero no lanzarla; el formulario explica la restricción.
6. **Pausa y permisos:** texto permitido en pausa, dados bloqueados, campaña archivada
   solo consulta, y rechazo de actividad nueva tras finalizar la sesión. El historial no
   se reinicia. El inicio desde chat respeta el máximo de tres sesiones abiertas.
7. **Presentación:** barra compacta y formulario dentro de la pantalla con panel abierto,
   cerrado y UI minimizada; en móvil conserva los controles de Chat/panel de 0.4.1 para
   mostrar la barra. Mantén las comprobaciones de imágenes, notas y handouts anteriores.

Se escribieron pruebas de reglas de disponibilidad, pausa, desconexión, ausencia de sesión,
Enter/Shift+Enter/IME y fórmula inicial de cada dado. La suite de integración añade el
rechazo de mensajes y tiradas tras finalizar la sesión. **No se han ejecutado.** La
integración continúa siendo exclusivamente para servidor local y base/Storage descartables
con las migraciones anteriores; nunca la ejecutes contra tu proyecto de producción.

**Registro:** 0.4.2 — Chat con Enter, disponibilidad explicada y acción de inicio/reconexión;
dados con fórmula contextual editable, sin formulario fijo ni lanzamiento al seleccionar.
Mensaje de commit sugerido: «fix: Chat con Enter y dados con formulario contextual».
Estado: entregada para tus pruebas. Revisión estática, sin reproducción en navegador,
instalaciones, compilación, tests, SQL, commits, push ni despliegue realizados por el asistente.


## 0.4.3 · Controles de sala y campañas por pasos

### Estado confirmado y alcance

El usuario confirmó que chat y dados de 0.4.2 funcionan. Comunicó nuevas correcciones:
reubicar Chat, mostrarlo con la UI minimizada, rueda y arrastre del mapa, ocultar sus
herramientas y rediseñar la lista y la creación de campañas. Se registra la confirmación
del usuario sobre esas funciones anteriores, **sin declarar cerradas las etapas 4 o 5**.

Esta entrega contiene funcionalidad e interfaz juntas, con la paleta de fuego y los
archivos nuevos/modificados únicamente. No sustituye las entregas anteriores completas.

### Sala: Chat y UI minimizada

- Se elimina el botón situado encima del chat. **Chat aparece en la barra vertical
  lateral**, con etiqueta accesible y estado de apertura.
- En modo normal permite mostrar/ocultar el chat sin cambiar de sesión ni borrar mensajes.
- Minimizar UI oculta paneles, títulos, barra de dados, selector de modo y herramientas
  tácticas. Permanece la barra lateral para poder restaurarla o actuar sobre Chat.
- Con la UI minimizada, pulsar **Chat muestra solo el chat** sobre el fondo/mapa, sin
  restaurar los demás paneles. Pulsarlo otra vez lo oculta. Los controles de restauración
  de la barra lateral permanecen accesibles. Restaurar devuelve la disposición normal.
- En móvil se mantiene la alternancia del chat y del panel lateral para que no se tapen.
  Estos controles de presentación son locales; no cambian la vista de otros participantes.

### Mapa: zoom, arrastre y herramientas plegables

Se añade un manejador de rueda sobre el mapa: **rueda hacia arriba acerca y hacia abajo
aleja**, manteniendo bajo el cursor el mismo punto del mapa. Se normalizan ratones y
trackpads que informan desplazamientos en píxeles, líneas o páginas. El zoom está acotado
entre 5 % y 400 %. La rueda sobre formularios, chat o paneles no manipula el mapa.

**Clic izquierdo y arrastrar** desplaza el mapa cuando está seleccionado Desplazar.
La interacción captura el puntero en el viewport y las imágenes/capas no interceptan el
arrastre. La cámara se modifica en píxeles de pantalla, evitando multiplicar el desplazamiento
por el zoom. En Medir, el botón izquierdo dibuja la medición; para desplazar sin cambiar
la herramienta puedes usar **botón central** o **Espacio + arrastre**. Escape termina la
interacción y vuelve a Desplazar. Las flechas, +, − y 0 (ajustar) siguen disponibles al
enfocar el mapa. Ajustar y un cambio real de tamaño de la ventana pueden recalcular encuadre.
Las consultas periódicas no deben restablecer manualmente tu desplazamiento o zoom.

El pequeño panel táctico tiene **Ocultar**. El botón lateral de herramientas del mapa
(⋯) lo vuelve a abrir o cerrar; solo aparece en Táctico. Al ocultarlo vuelve a Desplazar,
para que el mapa siga siendo manejable sin tener que ver una herramienta de medición activa.
Una actualización de datos no debe abrir por sí sola ese panel. Su visibilidad y el
encuadre son locales, sin guardar preferencias en la base ni imponerlas a otras personas.

El evento de rueda faltaba en 0.4.2. El arrastre ya tenía manejadores, pero se comunicó
que no respondía; se ha reforzado la captura, el destino de eventos y la geometría de
cámara. **El asistente no reprodujo el fallo en navegador**, por lo que su verificación
real sigue a cargo del usuario.

### Herramientas del proyecto original: etapa 5

La referencia original conserva niebla en `referencia/vulkan-online/src/pages/board/fog.js`,
medición con `metersPerSquare` en `viewport.js` y figuras con escala en `shapes.js`.
No se han perdido esos archivos de referencia, pero **todavía no están portados a esta
arquitectura**. La vista táctica actual mide distancia euclídea en casillas y no automatiza combate.

Quedan para la etapa 5: escala editable en metros por casilla, resultados en metros,
círculos/conos/líneas y demás áreas, niebla visual, tokens, control de mascotas/familiares
con aprobación y herramientas completas del battlemap. La protección segura por regiones
sigue diferida según el acuerdo previo. Esta entrega no añade botones que finjan tener
esas funciones ni declara completo el tablero original. Se mantienen mapas de hasta
4 MB / 2560 píxeles en el flujo actual; el flujo específico de mapas de mayor tamaño
continúa pendiente de esa etapa.

### Campañas: cuadrícula y tarjeta 16:9

La página usa todo el ancho para una cuadrícula de **dos columnas** en escritorio y las
filas que necesite. En móvil pasa a una columna para mantener controles legibles. Cada
tarjeta mantiene proporción **16:9**; título, estado, descripción y Abrir campaña quedan
a la izquierda y la portada conserva el desvanecido en el 50 % derecho. Sin portada el
texto utiliza el ancho disponible. La descripción y el título pueden abreviarse visualmente
para respetar la proporción; se consultan completos al abrir la campaña.

Se muestra ocupación/capacidad y reglas. El fondo de cada tarjeta es personalizable con
un color; se conserva una capa oscura para mantener legibilidad, además de los bordes y
acentos de fuego. Se puede cambiar después desde **Cuidar la campaña**, junto con la
capacidad, el título y la descripción. Las portadas anteriores se conservan.

### Crear campaña: tres pasos

Se retira el formulario fijo de la página. **Nueva campaña**, junto a Actualizar, abre
un panel completo con stepper horizontal, sin doble numeración:

1. **Reglas y título:** solo está disponible **D&D 5E · 2014**; los sistemas futuros
   aparecerán cuando se incorporen. Introduce el título (máximo 100 caracteres).
2. **Jugadores y diseño:** capacidad entera de **1 a 8 jugadores, sin contar al GM**,
   descripción (hasta 4000 caracteres), color de fondo y portada opcional. La imagen
   se prepara y previsualiza localmente, con la optimización existente a WebP.
3. **Revisar y crear:** se muestra la tarjeta con título, descripción, imagen, color y
   capacidad. El componente es el mismo que usa la cuadrícula. Puedes volver atrás.
   **Crear campaña ocupa el lugar de Siguiente**, con la misma posición en el pie.

No se crean registros al avanzar entre los primeros pasos. Al confirmar el tercero,
se crea la campaña y después, si hay portada, se sube al bucket privado de esa campaña y
se vincula. Se reutilizan las validaciones, cuotas y permisos existentes; no se envía
una imagen base64 dentro del JSON de la campaña.

Cada fase de guardado mantiene su identificador de operación. Si una respuesta no se
confirma, **Reintentar comprueba/completa la misma campaña**, sin crear otra. Cuando la
campaña existe y falla la portada, se informa de esa situación y se ofrece Continuar con
la campaña creada. Puede quedar una imagen/reserva sin vincular que se revisa en su
galería; sigue contando para la cuota hasta confirmar el borrado. No se promete una
transacción única entre PostgreSQL y Storage ni se elimina una campaña creada por un
fallo posterior de imagen. Mantén el panel abierto para resolver resultados sin confirmar.

La portada es opcional; las imágenes solo se suben tras pulsar Crear campaña. Cerrar
antes pide descartar cambios, sin crear una campaña. Los tres pasos conservan sus campos
al volver atrás. Las entradas se validan también en servidor.

### Qué significa capacidad

Una capacidad de 4 significa **4 jugadores más 1 GM**. Cuenta personas con membresía,
no personajes, pestañas, conexiones ni reservas de sesión. Se respeta al invitar y al
aceptar: las invitaciones pendientes **no reservan plaza**; al aceptar se comprueba de
nuevo el espacio, dentro de la transacción y el bloqueo existentes. Dos aceptaciones
simultáneas no deben ocupar la última plaza. Si está llena, el GM debe liberar una plaza
o ampliar la capacidad, hasta 8. Una invitación que falla por capacidad no se consume.

No se permite reducir una capacidad por debajo de los jugadores actuales. Un cambio
solo de título/archivo conserva la capacidad/color existentes. Transferir el rol GM no
agrega un miembro nuevo y el conteo excluye siempre al GM vigente.

La migración asigna a las campañas anteriores D&D 5E 2014, capacidad 8 y el color de
fondo de Vulkan. **No expulsa a nadie**: si excepcionalmente una campaña anterior ya
superaba 8 jugadores, conserva sus miembros y queda bloqueada para altas adicionales
hasta liberar plazas. El máximo de **tres campañas con sesión abierta** continúa siendo
un límite diferente y no cambia con esta entrega.

### Aplicación sobre 0.4.2

1. Conserva tu copia manual de proyecto/datos. Extrae este ZIP sobre la raíz de tu
   proyecto 0.4.2, respetando carpetas. No borres los archivos no incluidos.
2. En SQL Editor ejecuta **sql/007_presentacion_campanas.sql completo, una sola vez**,
   después de tener 001–006 aplicadas. Añade columnas con valores por defecto y
   restricciones a campaigns; no recrea tablas ni borra mensajes, personajes o miembros.
   Mantiene los permisos y RLS existentes; no publiques el esquema ni cambies políticas.
3. Aplica SQL 007 **antes de desplegar** el nuevo código: las consultas de campañas
   necesitan esas columnas. **No hay buckets, variables, claves ni dependencias nuevas.**
4. Desde la raíz del proyecto, ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   Actualiza tu lockfile a 0.4.3. Reinicia servidor local y Vite si estaban abiertos.
   El asistente no ejecutó esos comandos ni generó el lockfile.
5. Haz las comprobaciones de abajo. Después registra y sube los cambios:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md package.json package-lock.json server/game.js server/campaign-options.js shared/campaign-options.json shared/tactical-camera.mjs sql/007_presentacion_campanas.sql src/access.js src/game.js src/campaign-card.js src/campaign-wizard.js src/campaign-images.js src/narrative-room.js src/tactical-view.js src/styles/campaigns.css src/styles/immersive.css tests/style-assets.test.js tests/campaign-options.test.js tests/tactical-camera.test.js tests/game.integration.js
git diff --cached --stat
git commit -m "feat: Campanas por pasos y controles de chat y mapa"
git push origin main
```

   El mensaje es sugerido, no un commit ni hash creado por el asistente. Espera Ready
   en el nuevo despliegue y prueba la dirección gratuita estable con dos cuentas. Recarga
   para usar los módulos nuevos; no conserves solo el JavaScript de la pestaña anterior.

### Comprobaciones a tu cargo

1. **Chat:** botón solo en barra lateral; abrir/cerrar normalmente. Minimizar UI, abrir
   solo Chat, enviar texto y dados por `/roll` si corresponde, cerrarlo y restaurar.
   No deben abrirse paneles, selector de modo ni barra de dados al pulsar Chat minimizado.
2. **Herramientas tácticas:** Ocultar y reabrir con ⋯. Esperar varias consultas, cambiar
   entre Narrativa/Táctico y confirmar que no se abre sola. Minimizar UI también la oculta.
3. **Rueda y arrastre:** acercar/alejar en el punto bajo el cursor, ratón/trackpad,
   clic izquierdo y arrastre en Desplazar, botón central/Espacio en Medir, soltar fuera del
   mapa y volver; límites de zoom y Ajustar. No debe volver al encuadre inicial cada 3 s.
   Verifica también flechas/+/-/0 y que la rueda sobre chat/paneles no acerque el mapa.
4. **Cuadrícula:** 1, 2, 3 y más campañas en dos columnas y sus filas; una columna en móvil.
   Tarjetas 16:9, portadas anteriores y nuevas, color, desvanecido y título largo/descripcion
   extensa. Abrir campaña debe seguir siendo accesible con zoom de navegador 125/200 %.
5. **Asistente:** Nueva campaña junto a Actualizar, tres pasos y una sola numeración,
   volver conservando datos, validación de título/capacidad, vista previa igual a tarjeta,
   Crear en el lugar de Siguiente. Cerrar antes de crear no debe añadir una campaña.
6. **Guardado:** crear sin portada y con portada, recargar y volver a entrar; reglas,
   capacidad y color persistentes. Prueba respuesta perdida en creación, carga y vínculo
   solo en entorno descartable: reintentar no duplica campañas/archivos. Verifica la
   continuación si ya se creó la campaña pero falta portada; revisa reservas en la galería.
7. **Capacidad:** 1 y 8 aceptados; 0, 9, fracciones o sistemas no disponibles rechazados.
   GM no cuenta; dos invitaciones para una plaza solo permiten una aceptación. Al ampliar
   capacidad, la invitación aún pendiente puede aceptarse. No se permite reducir por
   debajo de la ocupación. Perfil técnico admin sin membresía no obtiene acceso especial.
8. **Continuidad:** chat/dados 0.4.2, notas privadas, handouts, imágenes protegidas,
   permisos al transferir/expulsar, pausa, archivo, expiración de acceso y máximo de tres
   sesiones abiertas. Esta entrega no sustituye esas comprobaciones anteriores.

Se añaden pruebas escritas de validación de campaña, valores por defecto y compatibilidad,
zoom anclado al cursor, desplazamiento a escala, normalización de rueda y límites. Se
amplía `test:game` con persistencia de reglas/color/capacidad, reducción inválida,
invitaciones sin reserva y aceptación concurrente. `style-assets` incluye el décimo CSS.
**No se han ejecutado**. La integración sigue reservada a servidor/proyecto descartables,
con migraciones 001–007 y las cuentas de pruebas anteriores; conserva los registros
creados y no debe ejecutarse sobre producción.

**Registro:** 0.4.3 — Chat en barra lateral e independiente de UI minimizada; rueda,
arrastre y herramientas de mapa plegables; campañas en tarjetas 16:9 de dos columnas,
fondo configurable y creación de tres pasos con portada y límite de jugadores.
Estado: entregada para tus pruebas. Sin ejecutar proyecto, instalar dependencias,
compilar, correr tests, aplicar SQL, crear commits, subir ni desplegar por el asistente.

La migración conserva el control de acceso del esquema privado siguiendo las
[políticas y permisos de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).


## 0.4.4 · Portadas completas y editor de campaña

### Confirmación y cambios visuales

El usuario confirmó el funcionamiento de 0.4.3 y pidió dos cambios de presentación y
edición. Se registra su confirmación sin atribuir esas pruebas al asistente.

La ilustración ocupa **el 100 % de la tarjeta**, con object-fit cover para mantener
proporción sin deformarla. Se retira la máscara que limitaba la imagen a la mitad derecha.
La tarjeta conserva 16:9 y la cuadrícula de dos columnas en escritorio.

Sobre la imagen aparece una **sombra negra de hasta el 50 % de opacidad**, limitada al
**40 % izquierdo** de la tarjeta. La sombra se desvanece dentro de esa zona hasta quedar
transparente hacia la derecha; la ilustración se sigue viendo a través de ella y el
resto queda sin oscurecimiento global. El texto mantiene su ubicación y una sombra
sutil propia para ayudar a leerlo. Sin portada se conserva el color de fondo configurable
y su tratamiento de contraste. El nuevo aspecto se aplica también a las previsualizaciones
del creador y del editor: no hace falta sustituir o volver a subir imágenes existentes.

### Editar campaña

Se elimina el formulario fijo «Cuidar la campaña». El GM encuentra **Editar**, junto a
Actualizar, en la cabecera de la campaña. No se ofrece a jugadores; está deshabilitado
en campañas archivadas hasta reactivarlas.

Editar abre un **panel secundario**, con márgenes y fondo semitransparente que permiten
ver la campaña detrás. No ocupa toda la página. En pantallas pequeñas conserva un margen
y permite desplazarse dentro del panel.

El panel permite modificar título, capacidad, descripción, color de fondo e imagen de
portada. Puedes seleccionar una imagen ya subida a esa campaña, preparar una nueva o
quitar el vínculo de portada. La previsualización usa el mismo componente de tarjeta.
Escribir en los campos no vuelve a descargar la misma imagen a cada pulsación.

**Aplicar cambios** es la acción principal y el único botón coloreado del panel. Cancelar,
Quitar portada, selección de imágenes y cualquier acción de recuperación usan estilo
neutro. Aplicar se habilita al modificar datos y muestra progreso durante el guardado.
Cancelar o Escape descartan los cambios aún sin enviar, previa confirmación si hay borrador.
Los valores guardados no cambian solo por abrir el editor o seleccionar una imagen.

Integrantes, invitaciones, fichas y las demás secciones mantienen su función. Archivo,
reactivación y transferencia permanecen bajo **Administración de campaña**, sin duplicar
allí los campos de edición. El catálogo **Imágenes de campaña** continúa permitiendo
administrar archivos; aplicar o quitar una portada de una campaña existente se hace
ahora desde Editar.

### Guardado y permisos

El endpoint existente de actualización admite imageId opcional. Verifica que sea una
imagen lista de la misma campaña (o null para quitarla), y guarda **datos y vínculo de
portada en una sola actualización y transacción**. Conserva permisos de GM, control de
versión, capacidad 1–8 sin contar al GM y operaciones idempotentes. Los clientes anteriores
que omiten imageId conservan la portada guardada; el creador por pasos sigue funcionando.
No se añaden columnas ni tablas.

Una imagen nueva se optimiza localmente y se sube al pulsar Aplicar, antes de vincularla.
PostgreSQL y Storage no forman una única transacción: si la carga termina pero falla el
guardado posterior, puede quedar un archivo/reserva sin usar. Se conserva la cuota real;
puedes revisarlo desde Imágenes de campaña. No se elimina automáticamente una imagen que
pueda estar usada en otra escena. Quitar portada solo retira ese vínculo, nunca borra
el archivo ni las referencias de otras funciones.

Si hay conflicto de versión o capacidad, el panel conserva tu borrador e informa del
problema. **Cargar datos guardados** permite descartar el borrador y revisar el estado
actual antes de editar de nuevo. No se sobrescriben silenciosamente cambios de otra pestaña.
Una respuesta sin confirmar conserva la operación y ofrece reintentar la misma aplicación.
Si ya se envió el guardado, Cancelar no promete deshacerlo: primero hay que resolver su
resultado con Reintentar. Una pérdida de rol o de acceso bloquea escrituras y cierra el
editor al actualizarse la comprobación de permisos de la aplicación.

### Aplicar sobre 0.4.3

1. Extrae el ZIP sobre la raíz de tu proyecto 0.4.3, respetando carpetas y sustituyendo
   únicamente los archivos incluidos. Conserva una copia manual previa.
2. **No ejecutes SQL ni cambies buckets, claves, variables o dependencias.** Se utilizan
   las columnas y permisos ya aplicados en 0.4.3, incluida la migración 007 anterior.
3. Desde la raíz, ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   El primer comando alinea tu lockfile con la versión 0.4.4. Reinicia servidor local
   y Vite si estaban abiertos. El asistente no ejecutó estos comandos.
4. Realiza tus comprobaciones y después registra/sube la entrega:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md package.json package-lock.json server/game.js src/game.js src/campaign-card.js src/campaign-editor.js src/campaign-wizard.js src/styles/campaigns.css tests/narrative.integration.js
git diff --cached --stat
git commit -m "feat: Portadas completas y editor secundario de campanas"
git push origin main
```

   Es un mensaje de commit sugerido; no se creó un commit ni hash desde el asistente.
   Espera Ready en el nuevo despliegue de Vercel, abre Production y recarga para cargar
   los módulos y CSS actualizados. Esta entrega cambia también la validación del endpoint,
   por lo que deben publicarse juntos frontend y servidor.

### Comprobaciones a tu cargo

- **Tarjetas:** portada a ancho completo, sin banda opaca de color a la izquierda ni
  oscurecimiento global; sombra izquierda 50 % en el 40 % de ancho con desvanecido.
  Revisar imágenes claras/oscuras, texto largo, tarjeta sin portada, 16:9, dos columnas,
  móvil y zoom 125/200 %. El creador y el editor muestran el mismo tratamiento visual.
- **Acceso:** Editar junto a Actualizar solo para GM; panel secundario con contexto de
  fondo visible y desplazamiento interno. No debe quedar el formulario «Cuidar la campaña».
  Integrantes, invitaciones, archivo y transferencia siguen disponibles con sus permisos.
- **Edición:** cambiar título, capacidad, descripción y color; aplicar, recargar y volver
  a entrar. Una sola acción primaria coloreada. Cancelar o Escape antes de aplicar no
  cambian datos ni portada. Abrir sin tocar campos no debe efectuar peticiones de guardado.
- **Portada:** elegir existente, subir nueva, quitarla y cancelar cada caso; verificar
  después qué quedó guardado. La nueva imagen solo se sube al aplicar y el archivo anterior
  no se elimina. Seleccionar o quitar una portada sin escribir en otros campos debe
  habilitar Aplicar. La previsualización no recarga la misma imagen por cada letra escrita.
- **Conflicto:** editar desde dos pestañas, aplicar una y después la otra; la segunda
  conserva el borrador y ofrece cargar el estado guardado, sin sobreescribir a ciegas.
  No se admite capacidad por debajo de la ocupación ni imágenes de otra campaña.
- **Conexión:** únicamente en el entorno de pruebas, perder una respuesta durante carga
  o aplicación y reintentar; no debe duplicar archivos ni guardar dos veces. Comprobar
  mensajes de estado, cuota de cargas pendientes y recuperación de permisos.
- **Continuidad:** creador de tres pasos, campañas anteriores, imágenes protegidas,
  sesiones, chat/dados, notas y controles de mapa siguen funcionando. Esta entrega no
  incorpora herramientas nuevas del tablero ni cierra los pendientes de la etapa 5.

Se amplía la integración narrativa con guardado conjunto de datos/portada, repetición
idempotente, conflicto de versión, rechazo de imagen de otra campaña sin cambios parciales,
permiso de GM, desvinculación y compatibilidad cuando se omite imageId. La suite conserva
sus datos en el proyecto descartable; no se ejecuta sobre producción. **No se han ejecutado
las pruebas ni se ha hecho comprobación visual en navegador.**

**Registro:** 0.4.4 — Portadas completas con sombra izquierda y edición de campaña en
panel secundario desde la cabecera. 0.4.3 confirmada por el usuario; 0.4.4 entregada para
sus pruebas. Sin ejecutar proyecto, instalar dependencias, compilar, correr tests, aplicar
SQL, crear commits, hacer push o desplegar por el asistente.


## 0.4.5 · Galería y NPC

**Base 0.4.4 validada por el usuario. Entrega 0.4.5 pendiente de sus pruebas.**
No cierra toda la etapa 4 ni incorpora las herramientas pendientes de la etapa 5.
El asistente mantiene Ponytail y los criterios de Make Interfaces Feel Better:
reutiliza la ficha, el recortador y el CSS existente, sin añadir dependencias.

### Qué cambia

- Las imágenes salen de la parte superior de la campaña. **Galería** aparece debajo
  del bloque de NPC, después del contenido principal y las secciones laterales.
  Miniaturas compactas, filtros Todas/Mapas/Retratos/Escenas y handouts/Portadas/Otras.
  Se puede asignar categoría al subir y corregirla después. También se reconocen
  automáticamente los usos actuales: una imagen usada como mapa y retrato aparece
  en ambos filtros sin duplicarse en Storage ni en la cuota.
- Nuevo carrusel horizontal de **NPC de la campaña**, con tarjetas verticales:
  retrato, clasificación, nombre y descripción. Abrir una tarjeta muestra su ficha.
  El GM puede editarla desde esa consulta; el mismo creador está disponible en el
  panel de personajes de la sala. Se sustituye allí el formulario simple anterior.
- **Agregar NPC** abre cuatro pasos: (1) retrato cuadrado con zoom/encuadre,
  nombre, descripción, clasificación y visibilidad; (2) identidad, combate,
  características, salvaciones, competencia, habilidades, ataques, equipo y monedas;
  (3) apariencia e historia, aliados, símbolo, rasgos adicionales y tesoro, sin
  repetir el retrato; (4) hechizos, preparación y espacios. Conserva el reparto de
  las hojas anteriores, con columnas y modificador grande sobre el valor base.
- En el primer paso se puede pulsar **Crear NPC** para un NPC narrativo o continuar
  con **Siguiente**. En los pasos intermedios no hay creación definitiva; al final
  **Crear NPC** ocupa el lugar de Siguiente. Al editar dice **Guardar NPC**.
  Solo el nombre es obligatorio: retrato, descripción y todas las estadísticas
  pueden omitirse. Los números vacíos siguen sin especificar; no se inventan
  puntuaciones 10, nivel 1, CA ni PG. Se admite competencia manual opcional;
  sin ella, se calcula a partir del nivel si lo has indicado.
- En **Handouts**, el GM elige un NPC y guarda una preparación de presentación.
  Se copian nombre, descripción, retrato y clasificación en ese momento. Después
  pulsa **Mostrar** en el historial, igual que con cualquier preparación.
  La tarjeta es 16:9: retrato en el 40 % derecho con desvanecido y texto a la
  izquierda sobre azul profundo (aliado), rojo profundo (enemigo), verde profundo
  (mascota) o morado profundo (familiar). La paleta es fija. La descripción larga
  puede desplazarse dentro de su zona; **Ampliar** abre la misma tarjeta mayor.
- Editar o eliminar el NPC posteriormente no altera las preparaciones guardadas
  ni la presentación publicada. Para actualizar una presentación, vuelve a elegir
  el NPC, guarda otra preparación o actualiza la existente y muéstrala explícitamente.
  Se conserva el historial y las imágenes referenciadas no se pueden eliminar.

### Permisos, persistencia y compatibilidad

La **Galería completa y la creación/edición de NPC son del GM** de esa campaña.
Los NPC nuevos son privados por defecto. Al marcar su visibilidad, los miembros
ven su retrato, nombre, descripción y clasificación. **Las estadísticas e historia
completa siguen privadas para el GM**, también cuando se presenta un NPC o es un
aliado, mascota o familiar. No se crean permisos de control de tokens para jugadores
con esta entrega; se conserva el requisito de aprobación del GM.

Las fichas se guardan en `campaign_npc_sheets`, separadas del elenco. Esto evita
que los antiguos listados `SELECT *` de NPC incorporen accidentalmente estadísticas.
El servidor vuelve a comprobar membresía, GM, archivo, versión e imágenes de la
misma campaña. Los listados periódicos de sala no descargan fichas completas.
Un cambio de GM retira la consulta privada al anterior; el nuevo GM accede a las
fichas de campaña. Las notas privadas del GM conservan su funcionamiento separado.
Durante pausa se permiten preparaciones privadas; modificar un NPC visible o
publicar un handout respeta el bloqueo de juego existente.

Los NPC previos conservan su identificador, retrato, visibilidad y descripción;
la migración les asigna **Aliado** por defecto porque antes no existía clasificación.
Revisa y cambia esa clasificación cuando corresponda. No se inventan sus estadísticas.
Las imágenes previas se identifican por sus referencias actuales; las que no tienen
uso ni categoría aparecen en Otras. Los retratos antiguos no se recortan de nuevo
sin intervención: sube un nuevo recorte si deseas ajustar su encuadre.

Los recortes de NPC se guardan como imágenes de campaña, no como retratos personales:
WebP cuadrado de hasta 1024 px y 2 MB. Cuentan dentro de los **200 MB por campaña** y
**800 MB globales** existentes. Cancelar el NPC después de guardar un recorte no
borra ese archivo: queda sin uso en la Galería y puedes reutilizarlo como imagen o
eliminarlo manualmente si no tiene referencias. No se añade papelera.

### Aplicar sobre 0.4.4

1. Conserva una copia manual de código y datos. Extrae el ZIP sobre la raíz del
   proyecto **0.4.4**, respetando las carpetas. El ZIP solo contiene archivos nuevos
   o modificados; no incluye `.env`, dependencias ni `dist`.
2. En Supabase SQL Editor ejecuta **una sola vez y completo**
   `sql/008_galeria_npc.sql`, después del 007 ya aplicado. Añade clasificación,
   categorías, metadatos del handout y la tabla privada de fichas. Conserva los datos.
   Si el editor ofrece activar RLS automáticamente, usa **Run without RLS** para
   ejecutar el script tal como está: **el propio SQL habilita RLS y su política
   server_only en la tabla nueva**. No deshabilites RLS en las tablas existentes,
   no expongas el esquema ni añadas permisos para anon/authenticated.
   Si indica que 008 ya está aplicada, no la repitas ni elimines el registro.
3. No cambies buckets, claves, variables de Vercel/Supabase ni dependencias. Desde
   la raíz, ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   El primer comando solo alinea el lockfile con 0.4.5. Reinicia el servidor local
   y Vite antes de las pruebas. La integración `npm run test:narrative` se ejecuta
   únicamente con servidor y base/Storage **descartables**, `.env.test`, las
   migraciones 001–008 y las tres cuentas de prueba de las secciones anteriores.
   Nunca la ejecutes contra producción: crea campañas, modifica cuotas y permisos.
4. Publica juntos frontend y servidor, después del SQL. El comando `git add` se
   limita a los archivos de esta entrega y al lockfile actualizado por ti:

```text
git add GUIA_DEL_PROYECTO.md package-lock.json package.json server/campaign-images.js server/narrative.js server/npc-rules.js server/room-tools.js shared/npc-model.mjs sql/008_galeria_npc.sql src/access.js src/campaign-images.js src/character-creator.js src/game.js src/narrative-room.js src/npc-workspace.js src/portrait-picker.js src/styles/npcs.css tests/narrative.integration.js tests/npc-rules.test.js tests/style-assets.test.js
git diff --cached --stat
git commit -m "feat: Galeria, fichas de NPC y presentaciones por clasificacion"
git push origin main
```

   Comprueba antes `git check-ignore .env`. El commit es un mensaje sugerido;
   el asistente no ha creado ningún commit ni hash. Espera **Ready** en Vercel,
   abre Production y recarga para tomar el JS/CSS nuevos. No utilices la versión
   nueva antes de aplicar 008. Un rollback de código a 0.4.4 conserva estas columnas
   y la tabla adicional; no borres el SQL ni los datos para revertir la interfaz.

### Pruebas a tu cargo

- Galería al final de campaña; combinar imágenes nuevas y existentes. Mapas muestra
  mapas; Retratos los NPC; Portadas la portada. Cambiar categoría no modifica usos
  ni permite eliminar imágenes referenciadas. Una imagen con varios usos aparece
  en varios filtros sin crecer la cuota. Revisar carga fallida y reintento.
- Crear un NPC solo con nombre, sin retrato ni estadísticas. Recargar y verificar
  que los campos numéricos siguen vacíos. Crear otro con retrato: arrastrar, zoom,
  encuadre, cancelar y guardar recorte; verificar cuadrado en carrusel y ficha.
- Crear un NPC detallado dejando campos vacíos en cada paso. Probar Fuerza 20 → +5,
  competencia manual, CA, PG, inventario, monedas, múltiples ataques y conjuros.
  Retroceder conserva datos; solo el primer y último paso permiten crear. Editar,
  guardar, recargar y verificar que se mantienen también hechizos y preparación.
- Carrusel con muchos NPC, teclado, móvil, zoom 125/200 %, imágenes ausentes y
  descripciones largas. La consulta del GM muestra todos los campos; un jugador
  no debe recibir estadísticas ni historia en el JSON del elenco, ficha o handout.
- Probar las cuatro clasificaciones y sus tarjetas 16:9 en Narrativa y Táctico.
  Retrato derecho 40 %, texto legible, desvanecido, Ampliar y cierre local.
  Editar NPC después de preparar/mostrar no cambia la tarjeta anterior; seleccionar
  de nuevo y guardar sí toma los datos actuales. Nunca se publican estadísticas.
- Aislamiento entre campañas, cuenta que no es miembro y administrador que no es
  GM; NPC privado/visible, archivado, pausa, transferencia de GM y retirada de
  membresía. No deben quedar abiertos paneles privados al perder los permisos.
- Dos pestañas editan el mismo NPC: la segunda recibe conflicto y conserva el
  borrador; **Recargar ficha guardada** pide descartar antes de abrir la versión
  nueva. En un fallo de red, **Reintentar la misma operación** evita duplicados.
- Regresión: campañas y editor 0.4.4, personajes de tres hojas más revisión, recorte
  de personajes, cuotas, chat, dados, carga progresiva, antesala, notas y mapa.

Se incluyen pruebas unitarias para ficha parcial, validación, privacidad del DTO,
competencia y contraste de la paleta; la integración narrativa amplía cobertura de
persistencia, clientes anteriores, aislamiento, snapshots, pausa y permisos. Son
**pruebas escritas, no ejecutadas por el asistente**. La revisión fue estática;
la compilación, SQL, aspecto visual real y funcionamiento quedan pendientes de ti.
La referencia de seguridad consultada es la documentación oficial de
[RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

**Registro / commit sugerido:** 0.4.5 — Galería organizada, NPC narrativos o con ficha
opcional de cuatro pasos, retrato recortado y handouts 16:9 por clasificación.
0.4.4 validada por el usuario; 0.4.5 entregada para pruebas. No se ejecutó el proyecto,
SQL, instalación, compilación, pruebas, commit, push ni despliegue.


## 0.4.6 · Panel panorámico y espaciado

**0.4.5 confirmada funcionalmente por el usuario; se corrige su presentación.
0.4.6 pendiente de sus pruebas visuales y de regresión.**

### Correcciones

La regla general `dialog` seguía limitando el ancho a 520 px. El panel NPC tenía
un `width` mayor, pero no anulaba ese `max-width`. Por ello la ficha de escritorio
se comprimía y sus barras sticky cubrían campos.

- Panel de crear, consultar y editar NPC **16:9 en escritorio**, limitado por el
  ancho y alto disponibles, con máximo de 1440 × 810 px. Se elimina para este panel
  el límite heredado de 520 px. En móvil se adapta a la pantalla en vez de forzar
  una proporción que haría ilegibles los campos.
- Cabecera, stepper, mensajes y acciones ocupan sus propias filas. El desplazamiento
  queda dentro de las hojas; Siguiente/Crear/Anterior no se superponen al contenido.
  Al cambiar de paso se vuelve al inicio de la hoja. El stepper se mantiene horizontal
  en escritorio; en móvil puede usar dos filas.
- Las columnas del NPC responden al **ancho real del panel**, no solo al del navegador:
  tres columnas cuando hay espacio, dos en paneles intermedios y una en tamaños pequeños.
  Los títulos y etiquetas pueden envolver sin invadir campos vecinos. Se elimina el
  resumen duplicado encima de la ficha de consulta del GM.
- Escala compartida: 8 px entre controles relacionados, 12 px entre acciones/campos,
  16 px entre bloques internos, 24 px entre secciones y 32 px para separación de regiones.
  Las páginas de campañas, personajes, creación y ficha usan una separación explícita
  entre sus bloques principales. **Abrir sala narrativa** deja espacio antes de la
  tarjeta de sesión; las columnas laterales, NPC, Galería y acciones siguen esa jerarquía.
  Se conservan la paleta de fuego, los bordes cálidos y la carga progresiva existentes.

### Aplicar sobre 0.4.5

1. Conserva una copia manual y extrae el ZIP en la raíz del proyecto, respetando las
   rutas y sustituyendo solo los archivos incluidos.
2. **No ejecutes SQL.** El 008 aplicado para 0.4.5 sigue vigente. No se modifican tablas,
   permisos, buckets, claves, variables de entorno ni dependencias.
3. Ejecuta tú desde la raíz:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

El primer comando actualiza únicamente la versión del lockfile. Reinicia servidor
local y Vite si estaban abiertos. Después de comprobar la entrega:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md package.json package-lock.json src/character-creator.js src/npc-workspace.js src/styles/variables.css src/styles/desktop.css src/styles/npcs.css
git diff --cached --stat
git commit -m "fix: Panel NPC panoramico y jerarquia de espaciado"
git push origin main
```

Es un mensaje de commit sugerido, sin hash: el asistente no ha creado el commit ni
hecho push. Espera Ready en Vercel y recarga Production para tomar los módulos y
estilos nuevos. Entrega incremental de siete archivos, sin `.env`, `dist` ni dependencias.

### Comprobaciones a tu cargo

- Escritorio 1366×768 y 1920×1080: panel 16:9, ancho superior a 520 px, cuatro pasos
  legibles y acciones fuera de los campos. Probar también ventanas de poca altura.
- Los cuatro pasos del NPC: desplazarse hasta el último campo y enfocarlo con Tab;
  ninguna barra debe taparlo. Comprobar ambos botones del paso inicial y Crear en
  el último. Retroceder conserva datos y muestra la hoja desde el principio.
- Ficha de consulta y edición del GM, consulta pública del jugador, recortador de
  retrato encima del panel, mensajes de error y reintento. Mantener la privacidad.
- Móvil 390×844, ventana de 768 px y zoom 125/200 %: columnas adaptables, etiquetas
  completas, botones alcanzables y desplazamiento dentro de la hoja. El panel de
  móvil se adapta a la altura disponible; no se fuerza 16:9.
- Campañas: separación visible entre Abrir sala narrativa y la tarjeta de sesión,
  entre tarjetas laterales y entre el bloque principal, NPC y Galería. Sin duplicar
  márgenes ni dejar botones pegados a los bordes de tarjetas.
- Personajes, creador de personaje y ficha: separación entre bloques, sin alterar
  el guardado ni su distribución interior. Cuenta y sala inmersiva conservan su
  composición propia; verificar chat, dados, modo táctico y carga progresiva.

**Revisión estática con Ponytail y Make Interfaces Feel Better:** se inspeccionaron
las reglas CSS generales, el panel NPC, la estructura del creador y los contenedores
de página. Se corrigieron ancho heredado, superposición y separación. No se añadieron
animaciones, iconos ni dependencias; se conservan los existentes. No se ejecutó el
proyecto ni se inspeccionó el navegador: tamaño efectivo, foco, desbordamientos y
apariencia quedan pendientes de las comprobaciones anteriores. No se añaden pruebas
que se limiten a comprobar valores literales de CSS.

**Registro / commit sugerido:** 0.4.6 — Panel NPC 16:9, contenido con desplazamiento
independiente y jerarquía de espaciado entre controles, tarjetas y secciones.
0.4.5 validada funcionalmente por el usuario; 0.4.6 entregada para sus pruebas.


## 0.4.7 · Tarjetas y eliminación

**0.4.6 confirmada por el usuario. 0.4.7 pendiente de sus pruebas.**
Se mantiene Ponytail, Make Interfaces Feel Better, la estética de fuego y el panel
NPC 16:9 de la entrega anterior. Funcionalidad e interfaz avanzan juntas.

### Tarjetas y casillas

- Campañas, NPC y personajes reciben un marco degradado de fuego y una superficie
  interior que se contrae suavemente al pasar el ratón o enfocar una acción, dejando
  ver el borde y su resplandor. Se adapta la referencia de
  [Tiagoadag](https://uiverse.io/Tiagoadag/cuddly-catfish-6), conservando el formato
  16:9 y la ilustración/degradado de las campañas. También se aplica en las vistas
  previas del creador y editor de campañas y las tarjetas compactas del elenco de sala.
- Las tarjetas de personajes de **Mis personajes**, **Fichas incorporadas** y
  **Personajes compartidos** usan el mismo formato vertical de los NPC: retrato
  cuadrado, título, descripción y datos permitidos. La biblioteca compartida mantiene
  su privacidad: otros jugadores reciben únicamente retrato y descripción; la tarjeta
  identifica al usuario que lo compartió, sin exponer nombre privado o estadísticas.
- Papelera con marco rojo brillante en NPC y personajes propios. Aparece al pasar
  el ratón, al enfocar con teclado y de forma permanente cuando el dispositivo es
  táctil. Pulsarla no abre la ficha. Se usa también en la Galería y la biblioteca
  personal de retratos sin uso. Las imágenes protegidas muestran la acción bloqueada
  y sus referencias; no se permite romper fichas, portadas, mapas ni presentaciones.
- Confirmación propia con el nombre del NPC/personaje, retrato cuando existe,
  **Cancelar** neutro y **Eliminar** como única acción primaria. En la Galería se
  identifica la imagen por su ID corto y miniatura porque no se almacenaba el nombre
  del archivo original. Se conserva la gestión manual, sin papelera de recuperación.
- Todas las casillas de la aplicación usan la adaptación de
  [Tsiangana](https://uiverse.io/Tsiangana/tame-lionfish-36): rebote al marcar, aparición
  de la marca SVG y dibujo progresivo del trazo, con tonos carmesí y cobre. Incluye
  acceso, administración, ficha, creación, preparación de conjuros y cuadrícula.
  El input nativo sigue presente para teclado, etiquetas, required y disabled.
  Con movimiento reducido se desactivan las animaciones y el encogimiento de tarjetas.
  Se incluyen las atribuciones MIT en `THIRD_PARTY_NOTICES.md`.

### Qué elimina y quién puede hacerlo

**NPC:** solo el GM actual de esa campaña puede eliminarlo. Se comprueba versión,
archivo, membresía y bloqueo de juego durante pausa, conservando las reglas previas.
Se borra el registro del NPC y su ficha completa; el retrato se elimina de Storage
si no queda utilizado por otro NPC, escena, handout, fondo, mapa o portada.

**Personajes:** solo su propietario puede eliminarlos, incluso si el GM o un
administrador puede consultar la ficha. Se borran la ficha, notas privadas y
solicitudes asociadas; se actualizan las campañas afectadas. Las campañas archivadas
requieren reactivación y se respeta la pausa. El retrato personal se elimina si no
lo utiliza otra ficha o copia del personaje. Un jugador no recibe controles para
eliminar personajes ajenos en Compartidos.

**Galería:** el GM elimina imágenes sin referencias. La eliminación usa la API de
Storage, no un DELETE SQL de `storage.objects`. La documentación oficial de
[Supabase sobre borrado de objetos](https://supabase.com/docs/guides/storage/management/delete-objects)
explica por qué borrar solo los metadatos SQL dejaría el archivo almacenado.
Los buckets deben mantener la configuración anterior, privados y sin versionado.

El historial de chat y tiradas y las presentaciones guardadas son registros de la
campaña y se conservan. Un handout ya preparado no se elimina por borrar su NPC;
si lo referencia, conserva también el retrato. Los retratos anteriores que ya quedaron
sin uso al editar una ficha se gestionan manualmente en sus bibliotecas, ya que no
son el retrato actual del NPC/personaje eliminado.

### Confirmación, cuotas y recuperación de una carga pendiente

La ficha se elimina en una transacción que reserva la limpieza del retrato y guarda
el recibo de la operación. Solo después se solicita la eliminación del archivo a
Storage. La cuota no se libera hasta confirmar ese paso. Esto evita dejar una ficha
viva con un retrato borrado si fallara la transacción inicial.

Si falla la respuesta o Storage, el diálogo muestra el estado sin confirmar y permite
**Reintentar eliminación** con la misma operación, sin duplicarla. Durante esa espera
no se ofrece Cancelar como si pudiera revertir lo ya confirmado. Si se cerró la pestaña,
el registro de imagen queda pendiente en la Galería o biblioteca personal y se puede
finalizar su eliminación desde allí. No se añade un proceso automático en segundo plano.

Los registros del NPC/personaje, ficha y notas sí se eliminan. La tabla de imágenes
conserva un registro técnico mínimo con estado `deleted`, ID y datos de la carga para
rechazar reintentos antiguos; ya no contiene el archivo ni consume la cuota de imágenes.
Los recibos guardan IDs y confirmaciones, nunca las fichas o notas eliminadas. No hay
recuperación desde la aplicación: usa tus copias manuales si necesitas restaurar datos.

### Aplicar sobre 0.4.6

1. Conserva una copia manual de código/datos y extrae este ZIP en la raíz del proyecto.
   Se sustituyen solo los archivos incluidos, respetando sus carpetas.
2. **No ejecutes SQL ni cambies variables, buckets o dependencias.** Se usan las tablas,
   permisos, estados de carga y límites existentes hasta la migración 008.
3. Desde la raíz, ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

El primer comando alinea el lockfile con 0.4.7. Reinicia servidor y Vite. Ejecuta la
integración `npm run test:narrative` solo con servidor/base/Storage **descartables**,
`.env.test`, migraciones 001–008 y las tres cuentas de pruebas de las secciones previas.
La integración crea y elimina sus propias fichas e imágenes; nunca debe usar producción.
4. Después de verificar, prepara el commit y sube la entrega:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md THIRD_PARTY_NOTICES.md package-lock.json package.json server/campaign-images.js server/game.js server/media-deletion.js server/room-tools.js src/access.js src/campaign-card.js src/campaign-images.js src/card-actions.js src/character-creator.js src/checkboxes.js src/game.js src/narrative-room.js src/npc-workspace.js src/portrait-picker.js src/spell-rows.js src/styles/cards-and-controls.css src/styles/npcs.css tests/media-deletion.test.js tests/narrative.integration.js tests/style-assets.test.js
git diff --cached --stat
git commit -m "feat: Tarjetas de fuego, casillas animadas y eliminacion con limpieza de retratos"
git push origin main
```

El commit es una sugerencia; el asistente no creó commits, hashes ni pushes. Publica
frontend y servidor juntos; espera Ready en Vercel y recarga Production para cargar
los módulos y estilos nuevos. El ZIP no incluye `.env`, dependencias ni `dist`.

### Comprobaciones a tu cargo

- Tarjetas de campaña, sus vistas previas, NPC y personajes: borde degradado, brillo
  y contracción interior sin saltos de distribución; formato de campañas 16:9,
  retratos verticales y separación de 0.4.6 conservados. Probar textos largos,
  imágenes ausentes, móvil y zoom 125/200 %.
- Papelera: oculta sin hover, visible con hover/foco y en táctil; al activarla no
  abre la ficha. Confirmación con nombre exacto, Cancelar no cambia nada, Eliminar
  es la única acción resaltada. Escape cancela antes de confirmar y el foco regresa
  al control cuando aún existe. Probar un nombre que contenga signos como < y >.
- NPC descartable con retrato exclusivo y ficha: cancelar, después eliminar; verificar
  que desaparecen NPC y ficha, el archivo se borra de Storage y disminuye su cuota.
  Repetir con retrato reutilizado o incluido en handout: debe conservar la imagen
  y mostrar el aviso. El historial de presentaciones sigue disponible.
- Personaje propio descartable con notas y solicitudes: eliminar y confirmar que
  desaparece de Mis personajes, campaña y Compartidos. Probar también una copia que
  reutiliza retrato: la primera eliminación conserva la imagen; la última la limpia.
  GM/administrador no pueden borrar fichas ajenas ni jugadores pueden borrar NPC.
- Galería: imagen libre, protegida por referencias y carga pendiente. La libre se
  elimina tras confirmar; la protegida queda bloqueada. Verificar Storage y los
  contadores, no solo la desaparición visual de la tarjeta.
- Dos pestañas y pérdida de red en un entorno descartable: versión antigua devuelve
  conflicto; respuesta perdida permite repetir la misma operación; fallo de Storage
  no libera cuota prematuramente. Probar terminar una limpieza pendiente desde la
  biblioteca, y pérdida de permisos o transferencia del GM durante el proceso.
- Casillas: marcar/desmarcar con clic y Espacio, clic en etiqueta, Tab, disabled,
  required y estados guardados. Revisar Mostrar contraseña, confirmación administrativa,
  inspiración, salvaciones, habilidades, muerte, conjuros preparados —también filas
  añadidas después—, visibilidad de NPC y cuadrícula.
- Movimiento reducido y contraste alto del sistema: controles aún distinguibles y
  foco visible. Regresión de acceso, invitaciones, creador, panel 16:9, guardado,
  chat/dados, notas, mapas, Galería y carga progresiva.

Se añaden pruebas unitarias de reserva/limpieza, imagen referenciada, recuperación
tras fallo de Storage y control de propietario/GM; la integración narrativa añade
eliminación, idempotencia, ficha cascada y liberación de cuota. **Pruebas escritas,
no ejecutadas por el asistente.** Se revisaron estáticamente los módulos afectados
y el CSS completo de las referencias externas; no se ejecutó Vulkan, SQL, instalación,
compilación ni validación visual de la aplicación. Las casillas mantienen la animación
solicitada; se conserva su alternativa sin movimiento por accesibilidad.

**Registro / commit sugerido:** 0.4.7 — Tarjetas con marco de fuego, personajes en
formato vertical, casillas animadas y eliminación confirmada de NPC/personajes/imágenes
con limpieza de retratos sin uso. 0.4.6 validada por el usuario; 0.4.7 para sus pruebas.


## 0.4.8 · Retratos visibles

**Base 0.4.7 aplicada por el usuario con incidencia visual en retratos.
0.4.8 pendiente de su validación. No se registra un cierre completo de 0.4.7.**

### Causa y corrección

La regla `.portrait-card-open > :empty` de 0.4.7 ocultaba todo hijo sin contenido
interno. Un `<img>` también coincide con `:empty`, aunque tenga una URL válida,
por lo que el propio estilo ocultaba los retratos creados por el componente común.
La captura y el código permiten localizar esa causa; el asistente no ejecutó la app.

Se sustituye por `.portrait-card-open > small:empty`: solo se ocultan las etiquetas
opcionales vacías. El mismo arreglo alcanza NPC de campaña, Mis personajes, Fichas
incorporadas y Personajes compartidos. Se conservan las URL autenticadas, los recortes
cuadrados, el marco de fuego, la papelera y la privacidad de los datos.

No se modifican fichas, referencias ni archivos de Storage. **No vuelvas a subir los
retratos como solución a este fallo.** Si un archivo fue eliminado realmente antes,
esta corrección visual no lo restaura; sigue vigente la protección de imágenes en uso.

### Aplicar sobre 0.4.7

1. Extrae el ZIP incremental en la raíz del proyecto, respetando sus carpetas.
   Solo contiene el CSS corregido, `package.json` y esta guía acumulativa.
2. No ejecutes SQL ni cambies buckets, claves, variables o dependencias.
3. Ejecuta tú desde la raíz:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

El primer comando alinea el lockfile con la versión 0.4.8. Después de comprobar:

```text
git check-ignore .env
git add GUIA_DEL_PROYECTO.md package.json package-lock.json src/styles/cards-and-controls.css
git diff --cached --stat
git commit -m "fix: Mostrar retratos de NPC y personajes en las tarjetas"
git push origin main
```

El commit es sugerido; el asistente no creó un commit ni hizo push. Espera Ready
en Vercel y recarga Production para obtener el CSS nuevo; si conservas una pestaña
abierta con el estilo antiguo, haz una recarga completa.

### Comprobaciones a tu cargo

- Los NPC existentes vuelven a mostrar sus retratos sin subir imágenes nuevas.
- Revisar Mis personajes, Fichas incorporadas y Personajes compartidos. El retrato
  sigue siendo cuadrado y la tarjeta mantiene título, descripción y papelera.
- Comprobar una tarjeta sin retrato: conserva las iniciales. Las etiquetas opcionales
  vacías siguen ocultas y una tarjeta compartida sigue mostrando solo lo permitido.
- Revisar hover, foco, móvil y la confirmación de borrado, sin confirmar eliminaciones
  de datos que quieras conservar.

Revisión estática con Ponytail y Debugging and Error Recovery. No se ejecutó Vulkan,
compilación, pruebas ni validación visual en navegador. Para este ajuste de un selector
CSS no se añaden pruebas que solo comparen su texto; la comprobación de regresión es
visual y queda descrita arriba para que la ejecutes tú.

**Registro / commit sugerido:** 0.4.8 — Corrección del selector `:empty` que ocultaba
los retratos de las tarjetas de NPC y personajes. Pendiente de validación del usuario.


## 0.5.0 · Etapa 5: tablero de Vulkan

**Base 0.4.8 validada por el usuario el 17 de diciembre de 2026.** Se conserva la
corrección de retratos, la estética de fuego, los marcos y checkboxes animados,
las tarjetas 16:9, los asistentes, las confirmaciones de borrado, la antesala,
los handouts, las notas privadas, el chat y los dados de las entregas anteriores.
Esta versión 0.5.0 queda **pendiente de tus pruebas**; el asistente no la ejecutó.
La etapa 5 no se declara validada solo por entregar su código.

### Qué cambia

- La tarjeta de campaña abre la campaña al pulsar cualquier parte de su superficie.
  Se elimina el botón visible «Abrir campaña». Tiene foco de teclado y admite
  Enter/Espacio. Las previsualizaciones del asistente de creación siguen inertes.
- Escenas tácticas independientes: mapa, dimensiones, cuadrícula cuadrada o hexagonal,
  ajuste al centro, píxeles por casilla, metros por casilla, tokens, dibujos y niebla.
  El mapa anterior se incorpora automáticamente como «Mapa anterior», sin borrarlo
  ni cambiar por sí solo el modo de la sala.
- El GM crea y prepara escenas, las duplica o elimina las que no están activas.
  **Mostrar a la mesa** activa una escena y la comparte. Preparar otra escena
  desde el selector no cambia la vista de los jugadores. Una copia reutiliza el
  archivo de imagen y los vínculos de fichas, con tokens/trazos propios.
- Rueda para zoom centrado en el cursor, arrastre para desplazar, botón central o
  Espacio+arrastre para desplazar usando otra herramienta. Botones +/−/Ajustar y
  teclado: +/−/0, flechas para mover un token controlado seleccionado; Escape cancela.
  La cámara pertenece a cada navegador y no mueve la vista de los demás.
- Regla en metros (distancia recta geométrica, sin coste de movimiento reglado ni obstáculos); círculo (radio), cono (alcance y ángulo), línea, rectángulo,
  cuadrado, triángulo y lápiz. Los trazos se guardan individualmente. Deshacer
  elimina el último trazo que el usuario está autorizado a eliminar; el GM puede
  eliminar cualquiera. La regla temporal no genera trazos persistentes.
- Niebla manual: cubrir/revelar todo y pinceles Cubrir/Revelar, exclusivos del GM.
  Para el GM la cobertura es translúcida; para jugadores, opaca. Reiniciar niebla
  elimina solo sus pinceladas, sin eliminar dibujos ni fichas.
- Tokens asociados a personajes o NPC canónicos. Cada ficha aparece una vez por
  escena. El GM controla todos; cada jugador controla sus personajes y únicamente
  mascotas/familiares aprobados que le hayan sido asignados. Un token oculto no
  aparece en la respuesta ni en el DOM del jugador. Tampoco recibe NPC privados.
- Barra inferior completa en modo Táctico, sin header permanente: retrato con el
  marco de clase del proyecto original, selector de ficha controlada, PG actuales,
  máximos y temporales, ficha, dados, agregar NPC, personajes, campaña, narrativa
  y salida. Los marcos solo decoran el HUD; los tokens usan el retrato recortado.
  Clases no reconocidas usan el marco neutral. Los PG se editan sobre la ficha
  original, por lo que conservan su valor al cambiar de mapa o modo.
- El chat permanece a la izquierda sobre el retrato/barra inferior. Su control está
  sobre el retrato en Táctico y en la barra lateral en Narrativa. Al minimizar la
  UI, el control lateral puede mostrar únicamente el chat. Se conservan las tiradas
  con fórmula, autor y resultado, el editor emergente de dados y el historial.
- Solicitud de mascota/familiar con nombre, descripción y recorte de retrato propio.
  El GM aprueba/rechaza y asigna/revoca controlador desde Configurar mapa; también
  puede aprobar/rechazar desde Personajes y NPC. Una solicitud pendiente o rechazada
  no permite colocar/controlar tokens. El solicitante puede cancelarla. El GM
  completa sus estadísticas desde el editor de NPC ya existente.
- Los mensajes y dados pueden enviarse como el personaje seleccionado o como un NPC
  que el GM/controlador tenga permitido manejar; conservan el usuario autor.
- El controlador aprobado consulta la ficha completa de su mascota/familiar;
  otros jugadores reciben solo los datos públicos del NPC. Al revocar el control
  se cierra esa consulta en la siguiente comprobación de permisos. Al salir de
  la campaña se retira el control y se rechazan sus solicitudes pendientes.
- Los handouts de estas criaturas también reutilizan el retrato personal sin
  copiar archivos. El retrato permanece protegido mientras lo use una ficha,
  NPC o presentación guardada/publicada. El GM no elimina la biblioteca personal
  ajena: al eliminar esa criatura, el propietario gestiona el retrato sin uso.

### Aplicar la entrega (orden)

1. Extrae este ZIP incremental **sobre la raíz de tu proyecto 0.4.8**, manteniendo
   las carpetas. No reemplaces ni publiques `.env`. No borres las imágenes o fichas
   existentes. Se incluyen solo los archivos nuevos/modificados respecto a 0.4.8.
2. En Supabase → SQL Editor, ejecuta completo **`sql/009_tablero.sql` una sola vez**,
   después de 008. Tiene transacción, comprobación de versión y bloqueo compartido
   con las operaciones de Vulkan. No vuelvas a ejecutar las migraciones anteriores.
   La migración configura RLS con acceso exclusivo del rol servidor `vulkan_app` en
   las tablas nuevas; conserva esa configuración. No añadas políticas para `anon`
   o `authenticated` ni uses «Run and enable RLS» para insertar políticas automáticas.
   Si el editor ofrece ejecutar el SQL sin añadir RLS automáticamente, elige esa
   opción: el propio script aplica las políticas necesarias. Un error aborta toda
   la migración; conserva el mensaje para revisarlo, no elimines tablas a mano.
3. En Storage → bucket **`vulkan-campaign-images`** → configuración, conserva
   **Private**, permite `image/webp` y cambia su límite de archivo a **8 MB**.
   `vulkan-portraits` conserva su límite anterior de 2 MB. No hagas públicos los
   buckets. No hacen falta variables de entorno, claves o URLs nuevas.
4. Ejecuta tú, desde la raíz del proyecto:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

   El primer comando alinea la versión 0.5.0 del lockfile; las dependencias no cambian.
   El asistente no generó un lockfile ejecutando npm.
5. Para revisar localmente, usa tus dos terminales habituales (`npm run server` y
   `npm run dev`). Las pruebas de integración requieren **servidor y base/Storage
   descartables** con 001–009 y tres usuarios de pruebas distintos. Nunca uses las
   credenciales o la base de producción en `.env.test`. Conservan datos de prueba
   para inspección; no limpian campañas/fichas automáticamente. Ejecuta tú:

```text
npm run test:game
npm run test:encounters
npm run test:narrative
npm run test:tactical
```

   `test:tactical` cubre permisos, escenas privadas/activas, versiones e idempotencia,
   PG canónicos, control de criaturas, persistencia al cambiar de mapa, duplicación,
   pausa, niebla y la carga por fragmentos. Las pruebas unitarias cubren medidas,
   ajuste cuadrado/hexagonal, límites de trazos, marcos y permisos. **Están escritas,
   no ejecutadas por el asistente.** La prueba de carga de 8 MB y el diseño en el
   navegador se comprueban manualmente; no se sustituyen por comparar texto CSS.
6. Después de tus pruebas, revisa lo que vas a subir:

```text
git check-ignore .env
git status
git add GUIA_DEL_PROYECTO.md package.json package-lock.json server src shared sql tests public/class-frames vercel.json
git diff --cached --stat
git diff --cached --name-only
git commit -m "feat: Tablero persistente y barra de personaje de Vulkan"
git push origin main
```

   Asegúrate de no incluir `.env`, certificados, claves, `node_modules` ni `dist`.
   El commit anterior es sugerido: el asistente no hizo commit, push ni deploy.
7. Espera **Ready** en Vercel y abre la dirección Production configurada en
   `APP_ORIGIN`. Recarga las pestañas antiguas para cargar juntos el cliente y el
   servidor 0.5.0; esta etapa depende de SQL 009. Comprueba también en Vercel los
   casos de la lista siguiente antes de declararla validada.

### Cómo preparar el primer tablero

1. Abre una sala como GM y entra en **Configurar mapa** (icono de cuadrícula lateral).
2. Pulsa **Nueva escena**, escribe su nombre y elige/sube un mapa. Define píxeles
   por casilla, metros por casilla y el tipo de cuadrícula. Guarda la escena.
3. Inicia/reanuda la sesión si es necesario y pulsa **Mostrar a la mesa**. Todos
   pasarán a Táctico. Para volver a narrar, usa Narrativa en la barra inferior.
4. Desde Fichas disponibles, pulsa Agregar para colocar personajes/NPC en el centro
   de tu vista. Arrastra el token; selecciónalo y configura tamaño/visibilidad en
   el panel. Primero haz público un NPC en su ficha si quieres revelar su token.
   Retirar del mapa conserva su ficha; eliminar un NPC es una acción distinta.
5. Oculta el panel y/o las herramientas con sus botones para despejar el mapa.
   El jugador puede acceder al panel del tablero para agregar/retirar sus tokens,
   pero no recibe las escenas privadas ni los controles de GM.

### Comprobaciones manuales para cerrar la etapa 5

- Campañas: tarjeta con/sin portada, clic en distintas zonas, Tab/Enter/Espacio,
  dos columnas de escritorio y una en móvil. Previsualizaciones sin navegación.
- Antesala, avatares de espera, entrada/salida y carga progresiva anteriores.
  Barra de progreso en acciones; el refresco automático no debe hacerla parpadear.
- Dos navegadores/usuarios: GM y jugador. Crear dos escenas, preparar una en privado,
  mostrarla, volver a la anterior y recargar: conservar posición, dibujos y niebla.
  Cambiar de Narrativa a Táctico conserva el chat y las fichas.
- Zoom con rueda y controles, arrastre con mapa ampliado, Espacio/botón central,
  ajuste al tamaño visible, selección y flechas. Probar cuadrícula cuadrada y hexagonal.
  Poner 1,5 m por casilla; medir tres casillas horizontales debe dar 4,50 m.
- Dibujar cada forma y lápiz desde dos usuarios; conservar ambos trazos. Verificar
  Deshacer propio y del GM, pinceles y reinicio de niebla sin borrar dibujos.
- Dos pestañas moviendo el mismo token: el cambio obsoleto se rechaza; no sobrescribe
  silenciosamente la posición confirmada. Dos tokens distintos conservan ambos cambios.
  Cortar red durante una operación, restaurarla y usar Reintentar sin duplicados.
- Un jugador no mueve tokens ajenos, no cambia su tamaño/visibilidad como GM, no
  configura escenas ni niebla. NPC/token privados no aparecen en su Network/DOM.
  Probar cuenta ajena a la campaña: ningún acceso al mapa o al tablero.
- HUD sin header, retrato y marco de clase, marco neutral, PG actuales/temporales,
  selección de criatura controlada y acceso a ficha/dados. Cambiar PG, mapa, modo
  y recargar; confirmar el mismo valor en la ficha. Definir PG máximos en la ficha
  antes de editar PG desde el HUD; un NPC narrativo no recibe estadísticas inventadas.
- Chat sobre el retrato, botón que lo oculta, minimizar UI y mostrar solo chat.
  Tiradas, modificadores, formato y mensajes siguen funcionando en ambos modos.
- Solicitar, rechazar/cancelar y aprobar familiar/mascota; control solo después de
  aprobar. Asignar/revocar controlador, salir de campaña, cambiar GM y revocar acceso.
  Verificar el cierre de fichas privadas y rechazo de escrituras obsoletas.
- Pausar sesión: impedir acciones de juego/PG; conservar lectura/chat y notas
  según las reglas anteriores. Preparaciones de otras escenas del GM siguen privadas.
- Duplicar una escena no copia imágenes ni fichas ni PG; cambiar sus trazos/tokens
  no cambia el original. Eliminar una escena inactiva conserva sus imágenes/fichas.
  Su mapa solo puede borrarse de Galería cuando deje de tener cualquier referencia.
- Mapas cercanos a 8 MB/4096 px en Vercel: reserva, carga por fragmentos, reintento,
  apertura del mapa y rechazo de formatos/límites. Verificar que borrando una reserva
  interrumpida se eliminan todos sus fragmentos y se libera la cuota al confirmar.
- Pantallas 1366×768, escritorio ancho, 800 px y móvil; panel abierto/cerrado,
  sin superponer campos o acciones. Teclado, foco visible, zoom del navegador al 200 %
  y movimiento reducido. Validar especialmente la composición del HUD en poco alto.

### Almacenamiento, permisos y límites de esta implementación

Mapas: máximo final **8.000.000 bytes / 4096 px por lado**. Otras imágenes de campaña:
4.000.000 bytes / 2560 px; retratos: 2 MB / 1024 px. Se conserva campaña 200 MB,
personal 20 MB y global 800 MB. El cliente optimiza; el servidor valida de nuevo.

Los mapas se cargan en fragmentos de hasta 1.000.000 bytes para evitar el límite de
entrada de funciones de Vercel. La reserva cuenta el archivo origen **más 8 MB**
para cubrir el temporal y el resultado mientras se valida. Tras confirmar la limpieza
de fragmentos solo se contabiliza el archivo final. Si se interrumpe y se pierde
la pestaña, una reserva puede permanecer visible en Galería: reutiliza el reintento
si aún lo tienes o elimina esa reserva sin uso. No hay limpieza automática ni papelera.

Los mapas de más de 4 MB se entregan mediante una redirección autenticada a una URL
firmada de Storage de **30 segundos**; los buckets siguen privados. Una URL emitida
puede servir durante esos 30 segundos aunque se revoque acceso, y ningún sistema
retira los archivos ya descargados o guardados por alguien. No se publican claves
ni se añaden variables `VITE_` con secretos. La política de imágenes de `vercel.json`
permite el host de Supabase para esa descarga; el resto de las API sigue en Vulkan.

La niebla es **ocultación visual**, como se acordó: el archivo completo y sus formas
llegan al navegador. No protege sectores del mapa ni recursos frente a inspección
avanzada. Los NPC y tokens privados sí se filtran en el servidor. La protección por
regiones queda para más adelante y no se presenta como una función de esta versión.

Máximo 50 escenas/campaña, 200 tokens/escena, 500 trazos de cada tipo y 2 MB de datos
agregados de trazos/escena; cada trazo acepta hasta 512 puntos. Limitar el agregado
reduce el tamaño transmitido y el riesgo de superar el límite de respuesta de Vercel. El servidor
vuelve a comprobar membresía, controlador y versión antes de cada escritura.
Las operaciones usan confirmaciones e idempotencia; no se guarda un tablero completo
antiguo encima del trabajo de otros usuarios. Las coordenadas usan píxeles del mapa,
y los PG/estadísticas pertenecen a la ficha original.

La sincronización reutiliza el sondeo de la sala (aproximadamente cada 3 segundos).
Si no cambian escena, entidades o permisos, el servidor devuelve solo `unchanged`
y no retransmite tokens/trazos. Las imágenes no se recrean en cada sondeo. No es
una implementación WebSocket ni movimiento simultáneo en tiempo real de alta frecuencia.
El rendimiento de tres campañas activas, latencia de subidas grandes y consumo del
plan gratuito requieren las pruebas de carga posteriores. Se conserva el límite de
tres sesiones abiertas; esta entrega no aumenta esa capacidad ni garantiza cuotas
ilimitadas. No incluye combate automatizado, iniciativa automática, iluminación
por paredes, imports o copias de seguridad nuevas: importación/copias corresponden
a la etapa 6 y endurecimiento/carga general a la etapa 7 según el plan existente.

**Registro / commit sugerido:** 0.5.0 — Escenas tácticas persistentes, tokens y permisos,
cuadrículas y medidas métricas, dibujos, niebla manual, HUD con marcos de clase y PG,
solicitudes/control de criaturas, mapas por fragmentos y tarjetas de campaña clicables.
Revisión estática con Ponytail y Make Interfaces Feel Better; no se ejecutaron Vulkan,
npm, pruebas, SQL, compilación, navegador ni despliegue. No se modificó el repositorio
original: se entrega un ZIP incremental preparado en una carpeta de entrega aparte.


## 0.5.1 · Tablero despejado y chat lateral

**Base 0.5.0 instalada; etapa 5 en pruebas.** El usuario confirmó que el problema
anterior de carga quedó resuelto después de aplicar SQL 009. Los registros de Vercel
habían mostrado `42P01` y `42703`; la comprobación de Supabase devolvió migración 9
no registrada, tabla táctica inexistente y columna de aprobación ausente. No se
registró una eliminación de imágenes como explicación de aquella incidencia.
Esta confirmación no equivale a dar por probadas todas las funciones de la etapa 5.

### Acuerdo actualizado de interfaz

A petición del usuario se retira la barra completa del personaje que se introdujo en
0.5.0: retrato, marco, selector, PG y fila de acciones permanentes. Este acuerdo
sustituye la propuesta anterior de HUD tipo videojuego. El mapa recupera toda su
altura, sin el espacio reservado para esa barra. No se crea un header de página.

Se recupera la disposición anterior: dados flotantes abajo, chat a la izquierda,
selector Narrativa/Táctico y acciones flotantes compactas; herramientas y paneles
a la **derecha**, según la aclaración expresa del usuario. Se conservan la medición
en metros, formas, lápiz, colocación y movimiento de tokens, niebla manual, escenas,
control de criaturas, permisos, sincronización y datos persistentes de 0.5.0.

La edición rápida de PG actuales/temporales pasa a **Configurar mapa → seleccionar
token → Puntos de golpe**, un apartado cerrado inicialmente. Usa los mismos PG de
la ficha y las mismas comprobaciones de propietario/controlador/GM, sesión activa,
pausa y versión. No queda un formulario permanente de PG sobre el mapa. Mi ficha
abre la ficha del NPC autorizado si esa es la identidad elegida en el chat.

El chat usa un icono SVG de bocadillo integrado en la barra lateral, con el mismo
espacio de 40×40 px abierto, cerrado, enfocado o minimizado. No se desplaza fuera
de la barra ni cambia a una etiqueta ancha. Abierto: luz carmesí cálida y borde.
Cerrado: icono atenuado. El estado también se comunica mediante `aria-pressed`,
`aria-expanded`, nombre accesible y asociación con el panel; no depende solo del color.

La iluminación sigue la visibilidad real: en móvil, abrir el panel lateral oculta
el chat y apaga su icono. Pulsarlo abre el chat y pliega el panel. Al minimizar la UI
se mantiene el modo de solo chat; el icono sigue dentro de la barra derecha. Cambiar
el ancho de la ventana actualiza ese estado. La barra conserva desplazamiento para
alcanzar todos los iconos en pantallas de poca altura, sin encoger sus botones.

### Aplicar sobre 0.5.0

1. Extrae el ZIP incremental en la raíz del proyecto 0.5.0 y reemplaza sus archivos.
   Incluye esta guía, `package.json`, tres archivos de interfaz, el modelo compartido
   del chat y su prueba. No contiene imágenes nuevas ni modifica datos de Supabase.
2. **No ejecutes SQL ni repitas 009.** Conserva el bucket de campaña privado a 8 MB,
   el de retratos privado con su límite anterior, y las variables actuales.
3. Desde la raíz del proyecto, ejecuta tú:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

El primer comando actualiza la versión del lockfile a 0.5.1. No hay dependencias nuevas.
Si un comando falla, conserva el mensaje y no continúes con el despliegue.

4. Después de tus comprobaciones locales, prepara el commit:

```text
git check-ignore .env
git status
git add GUIA_DEL_PROYECTO.md package.json package-lock.json src/narrative-room.js src/tactical-workspace.js src/styles/tactical.css shared/room-controls.mjs tests/room-controls.test.js
git diff --cached --stat
git diff --cached --name-only
git commit -m "fix: Simplificar tablero y fijar icono de chat lateral"
git push origin main
```

El comando de comprobación debe mostrar `.env`; revisa los archivos preparados antes
del commit. El commit indicado es sugerido: el asistente no lo ejecutó ni hizo push.

5. Espera **Ready** del commit nuevo en Production de Vercel y recarga la aplicación
con **Ctrl + Shift + R**. Cierra las pestañas antiguas para probar el cliente nuevo.
No se necesita cambiar APP_ORIGIN, claves, configuración de Vercel ni la base de datos.

### Comprobaciones a tu cargo

- En Táctico no existe la barra del personaje ni una franja vacía donde estaba.
  El mapa usa toda la altura; los dados quedan flotando abajo y abren la fórmula
  al elegir un dado. Conservan sus modificadores y confirmación de lanzamiento.
- Las acciones flotantes y el cambio Narrativa/Táctico siguen accesibles. No aparece
  el header de gestión dentro de la sala. Los paneles y la barra de herramientas
  permanecen a la derecha.
- El chat tiene únicamente su icono dentro de esa barra. Alternar abierto/cerrado,
  hover y foco de teclado no modifica su ancho ni posición. Encendido al verse el
  chat; atenuado cuando no se ve.
- Abrir/cerrar panel, minimizar la UI, mostrar solo chat, volver a ocultarlo y
  restaurar la interfaz. Comprobar también Tab/Enter/Espacio y foco visible.
- En móvil o ancho ≤800 px, el panel abierto y el chat alternan como antes. El icono
  se apaga si el panel oculta el chat. Redimensionar entre escritorio y móvil debe
  actualizar la luz sin necesidad de volver a pulsar el icono.
- Pantalla de 1366×768, escritorio ancho y poca altura: iconos dentro de la barra,
  accesibles al desplazarse, sin hueco inferior del HUD. Confirmar zoom del navegador
  al 200 % y la preferencia de movimiento reducido.
- Medir en metros, dibujar, colocar/mover tokens, mostrar/ocultar niebla y cambiar
  de escena. Recargar y comprobar que se conservan los datos guardados.
- Seleccionar un token controlado y abrir Puntos de golpe en su panel. Cambiar PG,
  recargar y comprobar su ficha. Bloquear cambios al pausar y para usuarios sin control.
  Un NPC sin máximos definidos conserva la indicación de completar su ficha.
- Enviar mensajes y dados como usuario, personaje y NPC autorizado; abrir Mi ficha
  con cada identidad. Las notas privadas, handouts y criaturas conservan sus permisos.

### Revisión y límites

Revisión estática con Ponytail, Make Interfaces Feel Better y la guía de Better Icons.
Se reutiliza el patrón SVG nativo de Vulkan, sin instalar biblioteca de iconos. Se
retiraron el DOM, los callbacks y el CSS del HUD; se conservaron los controles y las
API del tablero. El nuevo estado del chat tiene casos unitarios para escritorio,
móvil y modo minimizado, escritos para que los ejecutes tú.

Se inspeccionaron el layout y los selectores de sala, composición de la barra, foco,
estados del icono y transiciones limitadas a color/opacidad/sombra. No se cambian
la tipografía ni las animaciones de carga anteriores. Se evitó ocultar el HUD solo
con CSS, mantener su altura reservada o instalar dependencias para un icono.
No se ejecutó Vulkan, npm, tests, compilación ni navegador, ni se tocaron Supabase,
GitHub o Vercel. La composición visual y las pruebas funcionales están pendientes
de tu validación; esta entrega no declara cerrada la etapa 5.

**Registro / commit sugerido:** 0.5.1 — Retirar HUD del personaje, recuperar dados
flotantes y altura del mapa, conservar herramientas y PG bajo demanda, e integrar
un icono fijo del chat con luz según su visibilidad real en la barra derecha.


## 0.5.2 · Sala despejada y herramientas por panel

**Base 0.5.1 aplicada con observaciones; fase 5 todavía en validación.** El usuario
pidió retirar los controles permanentes del mapa, abrir los paneles a la izquierda
de la barra derecha y poder cerrarlos individualmente. También aclaró el pincel de
niebla y el acceso de jugadores a sus fichas y a criaturas aprobadas por el DM.
Estos acuerdos sustituyen las distribuciones y la restricción anterior que solo
permitía solicitar control de mascotas/familiares.

### Distribución y cierre

- Se entra con el chat y los paneles cerrados; los dados quedan abajo. El mapa no
  tiene barra superior de formas, fila de botones ni estadísticas permanentes.
- La barra de herramientas permanece a la derecha, fija y con scroll cuando falta
  altura. El panel seleccionado se abre **a su izquierda**, sin desplazar la barra.
- Cada panel se cierra con **×**, con otro clic en su icono o con **Escape**. Cerrar
  un panel conserva los borradores; cambiar entre fondo y handout pregunta antes
  de descartar un borrador incompatible. No hace falta minimizar toda la UI.
- Accesos identificados: Sesión, Fichas, Colocar fichas, Fondos narrativos, Handouts,
  Dibujo, Medición/cámara, Niebla, Escenas tácticas y Notas privadas, además de chat,
  abrir/cerrar panel, minimizar y salir. El chat conserva su icono fijo y su luz
  según la visibilidad real, también en móvil y en modo de solo chat.
- Sesión reúne inicio/reconexión, reanudar, Narrativa/Táctico, Mi ficha y navegación.
  Dibujo contiene lápiz y formas; Medición contiene regla/cámara; Niebla contiene
  los controles de cobertura y el pincel. Ninguno aparece como barra flotante fija.
  El pincel o forma seleccionados siguen utilizables sobre el mapa al cerrar su panel;
  Colocar fichas vuelve al modo de seleccionar/desplazar.

### Fichas del GM y de los jugadores

**Fichas** muestra personajes incorporados y criaturas de la campaña. Desde allí
se puede crear un personaje con el asistente de tres hojas y revisión final, o crear/
solicitar un NPC aliado, enemigo, mascota o familiar. Se reutilizan el creador de
personajes, el editor de NPC y las bibliotecas de retratos existentes.

El personaje nuevo se guarda en la biblioteca personal de su creador. **Incorporar
uno de mis personajes** permite enviar la solicitud a esta campaña. Se conserva la
revisión del GM para incorporar personajes: no se incorpora silenciosamente una
ficha personal ni se duplica una ficha ajena. Las incorporaciones se revisan desde
la campaña mediante el acceso indicado en Fichas.

Para el jugador, crear/solicitar un NPC genera una solicitud **pendiente**, sin
capacidad para colocarla, manejarla ni consultar estadísticas privadas. El GM la
aprueba o rechaza desde Fichas o Colocar fichas. Aprobar asigna el control al
solicitante y permite consultar la ficha completa: la interfaz lo explica antes
de la decisión. El GM también puede cambiar o revocar el controlador.

La aprobación y asignación se comprueban en el servidor para **todos los tipos de
NPC**, no solo mascotas/familiares. Un jugador no se asigna control a sí mismo ni
maneja NPC ajenos por conocer su ID. El rechazo, la revocación o la salida de la
campaña mantienen su efecto. Las fichas compartidas de otros personajes continúan
mostrando únicamente lo permitido por los acuerdos anteriores.

En **Colocar fichas**, el jugador agrega su personaje incorporado y sus NPC aprobados
que tenga asignados. El GM puede agregar personajes y criaturas de la campaña.
Seleccionar un token permite configurar lo autorizado y abrir los PG plegables.
Los NPC privados deben hacerse visibles por el GM antes de revelar un token a los
jugadores; asignar controlador no publica automáticamente un NPC privado existente.

### Niebla con pincel

1. Como GM, abre una escena táctica y entra en **Niebla**.
2. Si quieres descubrir el mapa poco a poco, pulsa **Activar niebla / Cubrir todo**.
   Confirma el reinicio de cobertura: los jugadores ven inicialmente el mapa tapado.
3. Elige **Revelar niebla** y ajusta el **tamaño del pincel** en píxeles del mapa.
   El círculo del cursor muestra el tamaño teniendo en cuenta el zoom.
4. Cierra el panel si necesitas más espacio y arrastra sobre el mapa. Solo se
   descubren las zonas pintadas. Un clic también pinta una marca circular pequeña
   del tamaño del pincel; no obliga a hacer un arrastre largo.
5. Para volver a tapar áreas, abre Niebla, elige **Cubrir niebla** y pinta.
6. Deshacer en este panel retira el último trazo de niebla permitido. **Quitar toda
   la niebla** revela el mapa completo después de confirmar; no equivale al pincel.

Si el mapa empieza completamente visible, Revelar no tiene una cobertura que quitar:
el panel lo indica y ofrece activarla. El GM ve la cobertura translúcida y los
jugadores opaca. Las pinceladas se guardan en su escena y se recuperan al recargar.

El GM puede preparar tokens, dibujos y niebla fuera de una sesión activa. Durante
una sesión pausada, modificar el tablero activo en Táctico sigue bloqueado; hay que
reanudarlo desde Sesión. Las escrituras de jugadores siguen requiriendo sesión
activa y sus permisos correspondientes. Los PG y dados no se habilitan fuera de sesión.

La niebla sigue siendo ocultación visual, como se acordó: no protege regiones del
archivo frente a inspección del navegador. La imagen se descarga completa. Los NPC,
tokens y estadísticas privados mantienen el filtrado del servidor.

### Volver a Narrativa y preparar antes de jugar

Se añade una operación específica para cambiar de modo sin sustituir mapa, cuadrícula,
tokens, dibujos ni niebla. **Narrativa** ya no queda inutilizable cuando no hay sesión
abierta; también permite salir visualmente de un tablero pausado. Abrir un mapa ya
configurado fuera de sesión es navegación/preparación del GM, no inicia una sesión
ni habilita dados o mensajes. Durante una sesión activa, el cambio lo dirige el GM
y se sincroniza a los miembros. Publicar una escena táctica nueva mantiene su acción
explícita Mostrar a la mesa y las condiciones de sesión anteriores.

En **Sesión** aparece claramente si no hay sesión, si hay que entrar/reconectar o si
está pausada. Allí se puede iniciar o reanudar. Se conserva el límite de tres sesiones
abiertas. Ninguna preparación ni cambio de modo elude ese límite.

### Handouts de imágenes y NPC

1. Abre **Handouts**, incluso antes de iniciar sesión.
2. Para un lugar, bestia o evento, deja el selector en handout libre, escribe título
   y descripción, y abre Imágenes de esta campaña para elegir/subir una imagen.
3. Para un NPC, selecciónalo en **Presentar un NPC de la campaña**. También puedes
   pulsar **Preparar handout** en su tarjeta de Fichas. Se rellenan nombre,
   descripción, clasificación y retrato; se conserva la tarjeta 16:9 y su paleta.
4. Pulsa **Guardar handout**. Se guarda como preparación privada y reutilizable,
   sin mostrarla todavía a los jugadores ni duplicar la imagen.
5. Durante una sesión activa, pulsa **Presentar a los jugadores** en la tarjeta
   guardada. Sin sesión, el panel ofrece iniciarla y explica el bloqueo. Si está
   pausada, reanuda desde Sesión. Preparar y guardar sigue disponible antes de jugar.
6. El jugador puede abrir/cerrar la presentación recibida; el GM puede retirarla o
   mostrarla otra vez. El historial de handouts preparados se conserva.

La lista de preparaciones ahora filtra en el servidor por fondo o handout antes de
paginar. Así las primeras veinte ubicaciones ya no esconden handouts guardados más
antiguos. Se conservan retratos personales autorizados en la previsualización y se
mantiene separado el borrador de la presentación publicada. Editar no publica.

### Aplicar sobre 0.5.1

1. Extrae el ZIP incremental en la raíz del proyecto y reemplaza los archivos,
   manteniendo sus carpetas. Se actualizan juntos cliente, servidor, modelos y pruebas.
2. **No ejecutes SQL ni repitas 009.** Conserva buckets privados, límites y variables.
   No se cambian tablas ni se eliminan imágenes, NPC, fichas o preparaciones existentes.
3. Ejecuta tú desde la raíz:

```text
npm install --package-lock-only --ignore-scripts
npm test
npm run build
```

El primer comando alinea el lockfile con 0.5.2; no hay dependencias nuevas. Si falla
algún comando, conserva el mensaje y no continúes con el despliegue. Para comprobar
las operaciones de servidor, solo en una base/Storage **descartables** con 001–009:

```text
npm run test:narrative
npm run test:tactical
```

No apuntes `.env.test` a producción. Las pruebas de integración conservan sus datos
de prueba para inspección. Se ampliaron las comprobaciones de filtros, handouts
preparados antes de sesión, presentación, permisos de modo, pinceles y solicitudes
NPC. Las pruebas unitarias cubren también paneles, preparación del GM y control aprobado.
**Todas están escritas para que las ejecutes tú; no fueron ejecutadas por el asistente.**

4. Después de revisar localmente, prepara y publica el commit:

```text
git check-ignore .env
git status
git add GUIA_DEL_PROYECTO.md package.json package-lock.json src server shared tests
git diff --cached --stat
git diff --cached --name-only
git commit -m "fix: Organizar paneles de sala y recuperar fichas niebla y handouts"
git push origin main
```

Revisa que no se incluyan secretos, archivos `.env`, certificados, `node_modules` ni
`dist`. El commit es sugerido; el asistente no hizo commit, push ni despliegue.

5. Espera **Ready** del commit nuevo en Production y recarga con **Ctrl + Shift + R**.
Cierra las pestañas antiguas. No basta con copiar solo el CSS: esta entrega incluye
una ruta nueva de cambio de modo y coordinación entre sus componentes de interfaz.

### Validación manual pendiente

- Entrar como GM/jugador: mapa despejado, paneles/chat cerrados, dados abajo, sin
  fila superior de formas ni botones permanentes. Barra derecha con todos sus iconos
  accesibles por scroll y teclado. Panel siempre a la izquierda de la barra.
- Abrir y cerrar cada panel con su icono, × y Escape; cambiar entre paneles sin
  minimizar la UI. Conservar borradores de notas y handouts al cerrar/reabrir.
- Dibujo: elegir forma, cerrar panel y dibujar. Medir metros y usar cámara sin que
  haya un formulario fijo encima del mapa. Colocar fichas vuelve a seleccionar/desplazar.
- Niebla con dos navegadores: cubrir todo, revelar con pincel estrecho y ancho,
  dar un clic, cubrir de nuevo, cerrar panel mientras se pinta, cambiar zoom,
  deshacer y recargar. El jugador solo ve las zonas reveladas. Verificar que un
  jugador no pinta niebla ni llama esas operaciones con permiso ajeno.
- Comprobar pausa del tablero activo y preparación del GM sin sesión. Cambiar a
  Narrativa desde Táctico sin sesión y durante pausa; verificar que no borra el mapa.
- Crear personaje desde Fichas, verlo en la biblioteca personal y solicitar su
  incorporación. GM revisa; el jugador coloca únicamente su ficha incorporada.
- Como jugador, solicitar mascota, familiar y otro NPC. Antes de aprobación no
  colocar ni controlar ni leer estadísticas privadas; tras aprobar y asignar,
  sí puede colocar/mover su token. Revocar control, rechazar y probar cuenta ajena.
- Como GM, crear NPC aliado/enemigo/mascota/familiar y asignar/revocar control.
  Conservar privacidad de NPC no visibles y de estadísticas no autorizadas.
- Guardar handout de imagen sin sesión, recargar y recuperarlo. Repetir con NPC
  existente y con retrato personal aprobado. No mostrar a jugadores hasta Presentar.
  Iniciar sesión desde Handouts, presentar, retirar y reutilizar la misma preparación.
- Tener más de veinte fondos y un handout antiguo: verificar filtro y paginación
  independientes. Editar un borrador no cambia lo ya presentado.
- Probar chat, dados, solo chat con UI minimizada, móvil ≤800 px, 1366×768, poca
  altura, zoom de navegador al 200 %, foco visible y movimiento reducido.

### Evidencia y límites

Revisión estática con Ponytail, Make Interfaces Feel Better y Debugging and Error
Recovery. Se revisaron los puntos de montaje de paneles, carga inicial, cierre,
llamadores de herramientas, permisos, preparación/publicación y callbacks de fichas.
La captura aportada mostraba Sin sesión abierta: varias acciones estaban bloqueadas
por esa condición, además de los problemas de organización. Se conservan las reglas
para publicar/dados/jugadores y se explican en la interfaz; el GM tiene preparación
fuera de sesión y navegación de modo independiente.

No se ejecutó Vulkan, npm, compilación, tests, consultas SQL, navegador ni despliegue.
No se modificó el repositorio original: los archivos se prepararon aparte para el ZIP.
Los comportamientos anteriores están implementados, pero requieren tus pruebas;
no se declara cerrada ni validada la fase 5. La sincronización sigue siendo por
consultas aproximadamente cada tres segundos, con confirmación del servidor.

**Registro / commit sugerido:** 0.5.2 — Paneles cerrados al entrar, apertura a la
izquierda de la barra derecha y cierre independiente; dibujo/medición/niebla en sus
paneles; pincel de revelar/cubrir; fichas y creación desde sala; NPC de jugadores
sujetos a aprobación/control del GM; navegación Narrativa/Táctico y handouts preparados.

## 0.5.3 · Movimiento en vivo y presentaciones

**17/12/2026. Commit propuesto:** `fix: sincronizar arrastres y corregir presentación NPC (0.5.3)`.
No se ha creado ningún commit ni ejecutado compilaciones, pruebas, SQL o despliegues.
0.5.2 está aplicada según las capturas del usuario; estos nuevos cambios siguen pendientes
de validar. No se da por cerrada la etapa 5.

### Cambios incluidos

- Carril derecho desplazable con rueda, táctil y teclado, con scrollbar invisible.
- Presentación de NPC centrada desde el inicio, en marco 16:9, con retrato a la derecha,
  nombre y descripción a la izquierda. Las descripciones largas conservan su scroll.
- Botón Mano en el carril: vuelve a desplazar/seleccionar y cierra el panel abierto.
  Rueda para zoom, Espacio o botón central para desplazar siguen disponibles.
- Arrastres de fichas mediante WebSocket de Supabase Realtime, independientes entre jugadores.
  Se conservan los nodos de las fichas y sus imágenes al recibir posiciones nuevas, incluso
  mientras tú arrastras otra ficha. No se reconstruye la página ni se activa su carga general.
- Solo la posición final se guarda por HTTP en Vulkan, con los permisos, versión de ficha
  y confirmación idempotente existentes. Un conflicto obliga a aceptar el estado confirmado.
- Si no llega la respuesta del guardado aparece «Reintentar guardado»: reutiliza el mismo
  identificador para comprobar/terminar esa operación, sin duplicarla.
- El resto del tablero, chat, dados, niebla, fichas y sus permisos mantienen su funcionamiento.

### Aplicación, en este orden

1. Conserva tu copia manual habitual y aplica TODOS los archivos del ZIP sobre la raíz
   del proyecto 0.5.2, respetando sus carpetas. No sustituyas `.env` por `.env.example`.
2. En Supabase → SQL Editor, abre el contenido íntegro de `sql/010_realtime.sql`, elige
   el rol `postgres` y ejecútalo completo una sola vez. Exige 009; no repitas 001–009.
   Esta migración añade políticas sobre `realtime.messages`, que ya tiene RLS habilitada;
   no intentes desactivar RLS ni cambiar su propietario. No publica las tablas del juego.
3. Comprueba el registro:

   ```sql
   SELECT version FROM vulkan_game.schema_versions WHERE version = 10;
   ```

   Debe devolver `10`. Si la ejecución falla, conserva el error y no marques la versión a mano.
4. En los ajustes de **Realtime** del proyecto, desactiva **Allow public access** para
   trabajar exclusivamente con canales privados. No añadas tablas a la publicación
   `supabase_realtime`: este flujo usa Broadcast, no Postgres Changes.
5. Prepara la clave de firma y las variables según el apartado siguiente.
6. Ejecuta tus comprobaciones locales y sube los archivos a GitHub. Vercel debe desplegar
   un commit que incluya todos estos cambios. Si cambias variables después, crea un nuevo
   despliegue de Production. Conserva `APP_ORIGIN`, `NODE_ENV=production`, las variables
   anteriores y los límites de los buckets tal como estaban.
7. Espera `Ready`, abre tu dominio de Production y recarga las pestañas de todos los jugadores.
   Un cliente antiguo no participa en el nuevo arrastre en vivo.

### Clave privada de firma y variables nuevas

Vulkan conserva Passport y sus sesiones sin correo. Supabase recibe un JWT temporal de
60 segundos para autorizar el canal privado; no se crean cuentas nuevas en Supabase Auth.
La clave `SUPABASE_SECRET_KEY` de Storage **no** es una clave de firma de JWT.

Usamos una clave ES256 importada, siguiendo la documentación oficial de
[Signing Keys](https://supabase.com/docs/guides/auth/signing-keys#how-to-create-mint-jwts-if-access-to-the-private-key-or-shared-secret-is-not-possible).
No se incorpora una biblioteca de autenticación nueva ni se copia una clave privada al navegador.

1. En la terminal de TU proyecto genera el archivo privado con este comando de Node
   (tú lo ejecutas; el asistente no ha generado ni leído claves reales):

   ```bash
   node -e 'const {generateKeyPairSync,randomUUID}=require("node:crypto");const {writeFileSync}=require("node:fs");const {privateKey}=generateKeyPairSync("ec",{namedCurve:"P-256"});writeFileSync("realtime-signing.key",JSON.stringify({...privateKey.export({format:"jwk"}),kid:randomUUID()}),{mode:0o600,flag:"wx"});console.log("Clave guardada en realtime-signing.key");'
   ```

   No reemplaza un archivo existente: si ya tienes uno para este proyecto, reutilízalo.
   Comprueba `git check-ignore realtime-signing.key`: debe mostrar ese archivo, porque
   `.gitignore` contiene `*.key`. Mantén una copia privada, fuera de GitHub y de los ZIP.
2. Abre Supabase → **Settings → JWT Signing Keys**. Importa el JSON de ese archivo
   como nueva clave **ES256**. Deben coincidir todos los campos, incluido `kid`.
   Si el panel aún usa la configuración Legacy, la opción **Migrate JWT secret**
   permite pasar a Signing Keys. Sigue después la importación de tu propia clave.
3. Activa la clave importada con **Rotate key**, según el flujo de Supabase.
   No revoques ni borres las claves anteriores durante esta configuración. Este cambio
   es de las firmas de Supabase Auth; Vulkan sigue iniciando sesión con Passport.
   La clave secret moderna de Storage permanece configurada.
4. Añade a tu `.env` local:

   ```dotenv
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_TU_CLAVE
   SUPABASE_REALTIME_SIGNING_JWK='JSON_COMPLETO_DEL_ARCHIVO_EN_UNA_LINEA'
   ```

   Sustituye el marcador por el JSON real, conservando las comillas simples externas
   en `.env`. El valor incluye `d`, `kid`, `kty`, `crv`, `x`, `y`. No uses el marcador
   literalmente ni la clave `sb_secret_...` en ninguno de estos dos campos.
5. En Vercel → Environment Variables → **Production**, añade:

   | Nombre | Valor | Tipo |
   | --- | --- | --- |
   | `SUPABASE_PUBLISHABLE_KEY` | Clave `sb_publishable_...` de Supabase → API Keys | Config |
   | `SUPABASE_REALTIME_SIGNING_JWK` | JSON íntegro del archivo, en una línea y sin comillas externas | Secret |

   La publicable es intencionalmente pública. La JWK privada debe quedar exclusivamente
   en el servidor: nunca nombres con `VITE_` o `NEXT_PUBLIC_`, ni en código fuente.
   Usa Preview solo si has decidido conectar esos despliegues a tu proyecto de pruebas.
6. Reinicia tu servidor local después de editar `.env`; en Vercel crea el despliegue
   con estas variables. `SUPABASE_URL` debe seguir apuntando al mismo proyecto donde
   importaste la clave y ejecutaste 010.

Si falta configuración verás «Arrastre en vivo sin configurar». Puedes seguir guardando
posiciones finales, pero eso **no valida** la sincronización en vivo. Si aparece el aviso
de reconexión, revisa SQL 010, acceso privado, clave importada/activa y coincidencia de `kid`.
La política CSP de `vercel.json` permite ahora WebSocket únicamente a `*.supabase.co`.

### Seguridad, simultaneidad y límites

Cada miembro publica en su propio canal privado. Las políticas RLS impiden publicar
como otro miembro; al recibir una posición también se comprueba que esa ficha pertenece
al emisor o que este sea el GM. No se aceptan identidades indicadas por el mensaje.
Las fichas ocultas del GM no emiten posiciones; los canales no transportan fichas de
personaje, PG, notas, retratos ni imágenes. Las posiciones finales siempre pasan por
las comprobaciones del servidor, incluso con el socket desconectado.

El alcance del canal cambia al cambiar integrantes, controlador/aprobación/visibilidad
de fichas, GM o sesión. El sondeo de estado existente detecta esos cambios y reconecta;
los JWT cortos se renuevan con la sesión de Vulkan, sin contar como actividad del usuario.
La retirada de permisos del canal se refleja con el siguiente sondeo, no instantáneamente;
los JWT anteriores expiran en un máximo de 60 segundos y no autorizan canales del alcance nuevo.
El guardado persistente aplica los permisos actuales de inmediato.

Hay un flujo independiente por ficha: cuatro jugadores pueden arrastrar cuatro fichas
simultáneamente. Dos personas moviendo LA MISMA ficha se resuelven por versión al guardar;
no se fusionan dos posiciones finales incompatibles. Si se corta un arrastre, su vista
provisional caduca y vuelve a la posición guardada.

Se limitan los envíos de arrastre a unas 2–4 actualizaciones/segundo según integrantes,
con interpolación visual entre posiciones. El ajuste reduce el consumo del plan gratuito;
no promete capacidad ilimitada. Todas las campañas comparten la cuota de Realtime del
proyecto. Si se alcanza, se muestra el aviso de conexión y se conserva el guardado final.
Revisa Usage en Supabase durante tu prueba con cuatro jugadores y, después, con varias mesas.
No hay guardados en base de datos por cada movimiento del ratón.

El protocolo WebSocket nativo está documentado en
[Realtime Protocol](https://supabase.com/docs/guides/realtime/protocol), con autorización
por [canales privados y RLS](https://supabase.com/docs/guides/realtime/authorization).
No requiere instalar paquetes nuevos ni mantener un servidor WebSocket en Vercel.

### Pruebas a cargo del usuario

1. Ejecuta tus comprobaciones habituales (`npm test`, `npm run build`, `npm run test:tactical`
   en tu base de pruebas, nunca sobre datos reales). Se añade `tests/token-realtime.test.js`;
   `npm test` incluye firma ES256, alcance de permisos, validación de emisor y socket privado.
   Esas pruebas están escritas, **no ejecutadas** por el asistente.
2. A distintas alturas de ventana, desplaza el carril hasta el último icono: no debe
   verse la scrollbar y no debe impedir llegar a ningún botón con teclado.
3. Presenta un NPC con retrato, título y descripción. Deben aparecer completos desde
   el inicio, en 16:9, sin pulsar Ampliar. Prueba texto largo, pantalla pequeña y cierre.
4. Mide una distancia, pulsa Mano y arrastra el mapa y tu ficha. Repite después de dibujar
   y pintar niebla; esas herramientas y sus paneles deben seguir abriendo/cerrando.
5. Inicia sesión de campaña, muestra un mapa y entra con GM + cuatro cuentas de jugador
   en perfiles/navegadores separados. Cada jugador coloca una ficha propia o criatura
   aprobada. Todos arrastran una ficha diferente **a la vez**: los demás deben ver cada
   desplazamiento antes de soltar, también mientras ellos mismos arrastran.
6. En Network, mantén un arrastre: debe existir el WebSocket con frames `broadcast`.
   No debe haber un POST por cada movimiento del ratón ni nuevas cargas del documento,
   mapa o retratos. Al soltar hay un guardado HTTP de la ficha y lecturas de conciliación.
   El sondeo normal de otros datos de la sala sigue funcionando.
7. Recarga tras soltar: comprueba la posición final y el ajuste a casillas. Haz que GM
   y propietario muevan la misma ficha: una versión debe ganar y la otra conciliarse.
8. Desconecta/reconecta la red: debe avisar y reconectar; si el guardado queda incierto,
   utiliza Reintentar guardado y comprueba que no se duplica ni se pierde el estado final.
   Mantén una sala abierta más de dos minutos para comprobar renovación del JWT.
9. Retira el control de una criatura, oculta una ficha y expulsa a un miembro: los canales
   deben cambiar y las nuevas operaciones no autorizadas deben rechazarse. Comprueba
   también pausa, vuelta a Narrativa, cierre de sesión y expiración por inactividad.
10. Repite en Vercel Production con tu dominio habitual. Solo después registra 0.5.3
    como validada. El éxito de una compilación no sustituye la prueba multiusuario.


## 0.5.4 · Mano: fichas y mapa sin saltos

**18/12/2026. Commit propuesto:** `fix: seleccionar y arrastrar fichas con Mano sin saltos (0.5.4)`.
No se ha creado ningún commit ni ejecutado compilaciones, pruebas o despliegues.

El usuario confirmó SQL 010 y la activación de la clave importada de Supabase; después
indicó que la aplicación aparece bien tras configurar Vercel, pero que Mano no permite
agarrar correctamente una ficha. Esto no se registra como validación del movimiento
simultáneo de cuatro jugadores ni como cierre de la etapa 5.

### Corrección

La regla global de botones al pulsarlos reemplazaba la transformación que centraba cada
ficha. Ahora el centrado usa `translate`, independiente de la animación, y las fichas
quedan excluidas de la escala de pulsación. Al agarrar una ficha se conserva el punto
de agarre: no salta para colocar su centro debajo del cursor.

Con Mano, arrastrar una ficha controlable mueve esa ficha; arrastrar el fondo mueve
el mapa. Una ficha sin permiso o con guardado pendiente se selecciona sin arrastrar
el mapa por accidente. Espacio o botón central permiten desplazar deliberadamente
el mapa desde cualquier punto. Medición, dibujos y niebla conservan sus gestos.
Los permisos y la posición final siguen comprobándose en el servidor. Realtime
transmite las mismas coordenadas que se ven localmente durante el arrastre.

### Aplicar

1. Copia todos los archivos de este ZIP sobre la raíz de tu proyecto 0.5.3 respetando
   sus carpetas. No contiene archivos privados ni reemplaza `.env`.
2. No repitas SQL 010, no vuelvas a rotar claves y no cambies las variables de Realtime.
3. Ejecuta tus comprobaciones habituales. Se ampliaron las pruebas de
   `tests/tactical-camera.test.js` para selección y punto de agarre, sin ejecutarlas aquí.
4. Sube los cambios a GitHub; espera el despliegue de Production en Vercel y su estado
   Ready. Recarga las pestañas de todos los jugadores para cargar el mismo cliente.

### Validación del usuario

- Selecciona Mano y haz clic en tu ficha: debe quedar seleccionada sin saltar.
- Agárrala desde el centro y desde diferentes bordes: solo debe moverse esa ficha,
  conservando el punto de agarre; el mapa permanece quieto.
- Arrastra un espacio vacío del mapa: se desplaza el mapa sin cambiar coordenadas de fichas.
- Prueba tras usar Medir, Dibujar y Niebla, y con diferentes niveles de zoom.
- Como jugador, intenta arrastrar una ficha ajena: debe conservarse la restricción,
  seleccionándola sin desplazar el mapa. Comprueba un NPC o familiar aprobado y asignado.
- Comprueba Espacio y botón central sobre el fondo y sobre una ficha.
- Repite con reducción de movimiento activada: pulsar la ficha tampoco debe desplazarla.
- Con dos cuentas, comprueba arrastre en vivo y persistencia tras soltar y recargar.
  Mantén pendiente la prueba con cuatro jugadores hasta realizarla.

Se revisaron estáticamente las reglas de eventos, coordenadas y CSS. No se abrió ni
se ejecutó el proyecto, y no se realizaron pruebas de navegador, compilación o despliegue.


## 0.5.5 · Herramientas, dibujos y fichas

**18/12/2026. Commit propuesto:** `feat: renovar herramientas y fichas con dibujos en vivo y salud privada (0.5.5)`.
No se ha creado ningún commit ni ejecutado compilaciones, pruebas, SQL o despliegues.
El usuario confirmó la aplicación de 0.5.4; no se registra como cierre de las pruebas
multiusuario de Realtime ni de la etapa 5.

### Iconos y chat

Se reemplazaron los símbolos y emojis del carril por 15 SVG locales Lucide, obtenidos
con Better Icons. Son distintos para sesión, personajes, fichas, fondos, handouts,
dibujos, medición, niebla, mapas, notas, mano, panel, minimizar, salir y chat. Conservan
etiquetas accesibles, tooltips y el color de selección de Vulkan. La licencia está
en `licenses/lucide.txt`. No hay paquetes nuevos ni peticiones externas para los iconos.
El chat conserva scroll de rueda, táctil y teclado sin mostrar scrollbar.

### Dibujos en vivo

El lápiz y las formas (línea, círculo, cono, rectángulo, cuadrado, triángulo) usan el
mismo canal privado de Realtime que el movimiento de fichas. Los demás ven la vista
previa mientras se dibuja y el resultado confirmado al terminar. El guardado final
mantiene permisos e idempotencia por HTTP, sin activar la carga general de la sala.
Varias personas pueden dibujar o mover fichas a la vez.

Las vistas previas están limitadas a 64 puntos y unas 2–4 actualizaciones por segundo;
el trazo definitivo conserva hasta 512 puntos. Si se interrumpe un dibujo provisional,
este caduca y prevalece lo guardado. El botón Reintentar guardado comprueba también
un dibujo cuya confirmación se perdió. Realtime necesita una sesión en curso, modo
Táctico y la escena compartida. La preparación privada del GM permanece privada.
La niebla y el borrado/deshacer conservan su guardado y conciliación existentes;
no se transmiten pinceladas de niebla como dibujos públicos provisionales.

### Cuadrícula y tamaño

En Escenas y mapas tácticos puedes escribir directamente el tamaño de casilla en
píxeles, sin controles de incremento: por ejemplo `70`. Se conserva el intervalo
actual de 16–200 px y la escala en metros para medir. Guarda la configuración.

La ficha se calcula por `tamaño en casillas × píxeles de casilla`:

| Casilla | Tamaño de ficha | Tamaño dibujado |
| --- | --- | --- |
| 70 px | 1 | 70 × 70 px |
| 70 px | 2 | 140 × 140 px |
| 70 px | 0,5 | 35 × 35 px |

Las fichas nuevas entran con tamaño 1. Cambiar la cuadrícula mantiene su proporción;
las fichas cuyo tamaño personalizó el GM conservan ese multiplicador. El zoom afecta
al mapa y sus fichas por igual. Las posiciones existentes no se reubican al cambiar
el tamaño de cuadrícula; puedes volver a colocarlas si deseas ajustarlas a la nueva.

### Panel de fichas

Se revisaron `referencia/vulkan-online/src/pages/board/tokens.js` y
`tokenCreateModal.js` para recuperar selección, inspector y visibilidad inicial.

- Jugadores: la lista muestra únicamente sus personajes y criaturas aprobadas bajo
  su control. Las solicitudes propias continúan disponibles en el apartado plegable.
- GM: ve todas las fichas, por grupos: Jugadores y sus NPC (con subgrupos por usuario),
  NPC de la campaña y Enemigos. Los nombres se ordenan alfabéticamente dentro de cada grupo.
- Seleccionar en el mapa o por nombre resalta la ficha y su fila. Debajo de la lista
  aparece el inspector, con HP desplegados, tamaño y visibilidad según permisos.
- El GM puede alterar tamaño y visibilidad de todas las fichas y sus HP definidos;
  el jugador conserva el control de HP de sus fichas. Tamaño y ocultación siguen
  reservados al GM, conforme a los permisos existentes.
- Antes de colocar una ficha como GM aparece la confirmación de visibilidad inicial.
  Puedes colocar NPC y enemigos ocultos desde el inicio. Si publicas un NPC cuya ficha
  estaba oculta en la campaña, se informa y pasa también a ser visible en su listado
  narrativo; eso no da acceso a sus estadísticas privadas ni a sus HP exactos.
- Colocar añade la ficha al centro de la vista. Retirar del mapa conserva la ficha
  de personaje/NPC y el retrato; no equivale a eliminar esa entidad de la campaña.

### Salud al pasar el cursor

No se dibujan barras de HP sobre ninguna ficha. El tooltip funciona también al
recibir foco por teclado. Para tus fichas y criaturas controladas se muestran enteros,
por ejemplo `34 / 75`. El GM conserva la lectura exacta de todas las fichas.
Los demás reciben únicamente una etiqueta calculada en el servidor:

| Porcentaje de HP actuales sobre máximos | Etiqueta |
| --- | --- |
| 100% o más | Sin Heridas |
| 90% hasta menos de 100% | Pequeñas heridas |
| 80% hasta menos de 90% | Rasguños |
| 60% hasta menos de 80% | Herido |
| 40% hasta menos de 60% | Debilitado |
| 20% hasta menos de 40% | Débil |
| Mayor que 0% y menor que 20% | Moribundo |
| 0 HP | Fuera de combate |
| Sin HP máximos válidos | Sin datos de salud |

Estos rangos completan los valores intermedios de la lista solicitada, incluido
Moribundo al 10%. El estado a cero no determina automáticamente muerte o salvaciones.
Los HP temporales se gestionan en el inspector y no modifican este porcentaje.
Los valores exactos de fichas ajenas no se envían en la respuesta táctica del jugador,
ni en los mensajes de Realtime. Las políticas de la biblioteca compartida se conservan.

### Aplicación y pruebas del usuario

1. Aplica todos los archivos del ZIP sobre 0.5.4 respetando carpetas; contiene cambios
   de cliente y servidor. Conserva `.env` y las variables de Realtime de 0.5.3.
2. No ejecutes SQL adicional, no repitas 010 ni rotes claves. No hay dependencias nuevas.
3. Ejecuta tus comprobaciones habituales: `npm test`, `npm run build` y, sobre tu base
   aislada, `npm run test:tactical`. Se añadieron pruebas de estados de salud, proyección
   de datos privados, grupos, escala de fichas y validación de dibujos. No se ejecutaron aquí.
4. Sube los cambios a GitHub y espera Ready en Vercel Production. Recarga todas las
   cuentas participantes: deben usar la misma versión para ver dibujos provisionales.
5. Comprueba los 15 iconos, sus tooltips, cierre independiente del panel y chat sin
   scrollbar. El carril debe seguir siendo desplazable.
6. Como GM establece 70 px por casilla y coloca una ficha: debe ocupar una casilla.
   Cambia su tamaño a 2, después vuelve a 1. Comprueba también zoom y medición en metros.
7. Abre GM y dos jugadores en perfiles separados. Comprueba listas propias, subgrupos,
   orden alfabético y selección sincronizada entre mapa y panel. Modifica HP desde el
   inspector; cambiar otra ficha no debe borrar un formulario de HP sin cambios externos.
8. Añade un enemigo oculto: el jugador no debe recibir ese token. Hazlo visible desde
   su inspector y comprueba el estado de salud, sin números. Repite con un NPC privado
   confirmado como visible al colocarlo, revisando el aviso del formulario.
9. Prueba cada rango con HP máximos 100; verifica que solo GM/controlador reciben los
   valores exactos en Network. Tu ficha debe mostrar `actuales / máximos`; las ajenas,
   una etiqueta. No deben aparecer barras ni porcentajes numéricos de salud ajena.
10. Dibuja y coloca formas con dos cuentas a la vez. Cada una debe ver el trazo ajeno
    antes de soltar, sin nuevas cargas del documento o imágenes ni POST por cada punto.
    Al terminar, recarga y comprueba el trazo completo. Repite con cuatro participantes.
11. Prueba Escape durante un dibujo, pérdida/reconexión de red, Reintentar guardado,
    pausa, cambio a Narrativa y revocación de permisos. Las vistas previas provisionales
    deben desaparecer y las operaciones no autorizadas rechazarse.

La revisión realizada por el asistente fue estática: fuentes, permisos, datos enviados,
llamadores y contenido de la entrega. No se ejecutó el proyecto ni se validó el aspecto
en navegador. La confirmación de esas pruebas queda a cargo del usuario.


## 0.5.6 · Revisión de fichas y chat privado

**18/12/2026. Commit propuesto:** `fix: ordenar revisiones y paneles con chat privado por destinatario (0.5.6)`.
No se ha creado ningún commit, ejecutado SQL, compilaciones, pruebas o despliegues.
El usuario confirmó 0.5.5 aplicada y solicitó las correcciones de esta entrega;
esa confirmación no cierra la fase 5 ni valida todas las pruebas multiusuario.

### Revisión de incorporación

La lista de datos sueltos se sustituye por un resumen horizontal: retrato y nombre
a la izquierda; debajo, CA, velocidad y HP máximos. A la derecha aparecen raza, clase,
nivel, las seis características con modificador grande y valor total en óvalo, y
ataques/conjuros e inventario en dos columnas. En pantallas pequeñas se reordena sin
superponer campos. Las listas largas pueden desplazarse dentro de su bloque.

Ver Ficha abre la versión presentada en las tres hojas del creador, en modo consulta,
sin cuarta página de creación ni controles para modificar/subir datos. Conserva los
campos de la ficha y la descripción presentada. No incluye notas privadas del propietario.
Aprobar/Rechazar permanecen como acciones separadas en la solicitud.

Las solicitudes nuevas guardan la referencia del retrato junto al resto de la versión
presentada. Mientras estén pendientes, ese retrato está protegido frente al borrado
manual o automático por quedar aparentemente sin uso. Solo el propietario y el GM
con una solicitud pendiente autorizada pueden consultarlo por esta vía. Resolver o
cancelar elimina ese permiso adicional; los permisos ordinarios siguen aplicándose.
En solicitudes antiguas sin retrato en el snapshot se usa el retrato vigente únicamente
si el personaje conserva la versión presentada. Si cambió, puede mostrarse el marcador
sin retrato y sigue siendo necesario cancelar y volver a presentar para aprobar la versión nueva.

### Presentaciones sin reapertura al entrar

Al entrar o recargar la sala, una presentación que ya estaba publicada se considera
historial y no abre automáticamente su tarjeta. Se conserva la preparación y su imagen.
Los jugadores pueden abrir el handout publicado desde su panel; el GM puede reutilizar
la preparación con Presentar. Una nueva publicación realizada mientras estás dentro
sí abre la tarjeta, incluso si es el mismo NPC presentado de nuevo. Cerrar presentación
cierra tu vista; Retirar presentación visible sigue siendo la acción global del GM.

### Chat compacto y destinatario privado

Formato y dados pasa a un icono de interrogación en un círculo: muestra ayuda al pasar
el cursor, recibir foco o pulsarlo. El engranaje abre un panel pequeño con audiencia
e identidad. Escape y un clic fuera cierran la configuración. La audiencia elegida
queda indicada junto a los iconos para evitar enviar por error al canal equivocado.

Toda la campaña, Privado al GM y Solo yo se conservan. También puedes elegir un miembro
concreto de la campaña. Mensajes y tiradas dirigidos tienen el distintivo Privado y
el nombre del destinatario. Solo el autor y ese destinatario reciben su contenido,
historial y ediciones; los demás no los reciben en la respuesta del servidor. El GM
no obtiene una excepción para conversaciones privadas entre otros dos jugadores.
Los avisos de escritura privados se entregan únicamente al destinatario.

El destinatario debe seguir siendo miembro activo de esa campaña al enviar. Si desaparece
mientras escribes, la selección queda marcada como no disponible: no se convierte
silenciosamente en un mensaje público. El servidor rechaza el envío y conserva el borrador.
La privacidad es de acceso dentro de Vulkan; no es cifrado de extremo a extremo.
Los mensajes guardados continúan sujetos al acceso administrativo de la base de datos.

### Tarjetas y panel de fichas

Las superficies de las tarjetas de NPC/personajes usan cristal oscuro opaco. El color
de fuego en gradiente queda en el borde al pasar el cursor o enfocar, con margen interno
real para retrato, nombre, descripción y botones. Se conservan las imágenes de las
campañas y la paleta de las presentaciones de NPC por clasificación.

El input de tamaño del token es compacto, sin flechas nativas visibles, con espacio
para números y fracciones como 0.25. Conserva el intervalo existente de 0.25–8 casillas.
Aplicar ficha y Retirar ficha están alineados en una fila, con tamaño uniforme; Aplicar
es la única acción principal coloreada. Retirar sigue quitando solo el token del mapa.

Puntos de golpe y Solicitudes y asignación de control se muestran desplegados inicialmente.
Su propio título permite plegarlos, sin triángulo ni encabezado repetido. Se eliminan
separadores/espacios de secciones vacías y se ocultan los apartados sin contenido.
Se mantienen los permisos del GM, del propietario y de las criaturas aprobadas.

### Aplicar esta entrega

1. Guarda tu copia manual habitual y aplica TODOS los archivos del ZIP sobre 0.5.5,
   respetando carpetas. No reemplaza `.env` ni incluye secretos.
2. En Supabase SQL Editor, con el rol postgres, pega y ejecuta completo UNA VEZ
   `sql/011_chat_privado.sql`. Requiere la marca 10. Amplía dos restricciones CHECK;
   no borra mensajes, tablas, políticas RLS ni datos de las campañas.
3. Comprueba:

   ```sql
   SELECT version FROM vulkan_game.schema_versions WHERE version = 11;
   ```

   Debe devolver 11. Si aparece un error, conserva el mensaje y no registres la versión
   a mano ni desactives RLS. No repitas las migraciones anteriores.
4. Ejecuta tus comprobaciones locales habituales. `npm test` incluye las nuevas pruebas
   de audiencia/destinatario y reapertura de presentaciones. `npm run test:narrative`
   debe usar únicamente tu servidor y base aislados con 001–011. Las pruebas de esta
   entrega están escritas, no ejecutadas por el asistente.
5. Sube juntos cliente, servidor, guía y migración a GitHub. Espera Ready en Vercel
   Production y recarga las pestañas de todos los jugadores. No añadas variables ni
   vuelvas a rotar claves de Realtime.

### Pruebas pendientes del usuario

- Presenta una incorporación con retrato, atributos, ataques y equipo. Revisa el resumen,
  Ver Ficha y sus tres hojas; confirma que no hay edición ni notas privadas del dueño.
  Prueba una solicitud antigua sin retrato, otra con campos largos y el cierre del modal.
- Publica un NPC mientras dos cuentas están dentro: ambas deben ver la nueva tarjeta.
  Ciérrala, sal y vuelve a entrar/recarga: no debe abrirse sola. Verifica consulta y
  nueva publicación desde Handouts, sin perder la preparación guardada.
- Comprueba engranaje, ayuda por hover/foco/pulsación, Escape, cierre al pulsar fuera,
  teclado y pantallas pequeñas. No deben quedar paneles recortados ni barras visibles
  innecesarias dentro del compositor.
- Abre GM y dos jugadores. Envía GM → jugador, jugador → GM y jugador A → jugador B.
  Comprueba el distintivo Privado en ambos extremos y su ausencia para el tercero.
  Verifica Network, historial anterior, recarga, edición y eliminación: ningún tercero
  debe recibir el texto privado. Repite con una tirada y con el aviso de escritura.
- Selecciona un destinatario y retíralo de la campaña antes del envío: debe rechazarse,
  conservar el borrador y mantenerse la selección privada; nunca publicar para todos.
- Revisa tarjetas con retrato, sin retrato, descripción larga y papelera: contenido
  separado de los bordes, cristal oscuro y gradiente solo en el borde al enfocar/hover.
- Selecciona una ficha: tamaño compacto y acciones alineadas, Aplicar como primaria,
  HP abiertos y grupos sin espacios vacíos. Pliega/despliega por sus títulos. Comprueba
  permisos de jugador/GM y que Retirar no borra el personaje o NPC de la campaña.

La revisión del asistente fue estática: código, consultas de visibilidad, referencias,
contenido de la entrega y guía. No se ejecutaron el proyecto, SQL, pruebas o compilaciones,
ni se comprobaron estas pantallas en navegador. La fase 5 permanece en pruebas.


## 0.5.7 · Chat compacto y colores de campaña

### Validación anterior

El usuario confirmó que los cambios de 0.5.6 están en producción y que todo lo
solicitado se aplicó correctamente. Se registra como validación comunicada por
el usuario. No implica una nueva ejecución de pruebas por el asistente ni el
cierre de las pruebas multijugador pendientes de la etapa 5.

### Cambios de esta entrega

- Ayuda de formato con el mismo ancho que el chat, sin sobresalir por los lados.
- Mensajes compactos: retrato dentro de la esquina superior izquierda; usuario,
  personaje cuando se usa esa identidad, sesión, fecha y hora junto al retrato.
- Editar y eliminar son iconos pequeños con brillo y tooltip. Se conservan los
  permisos: solo el autor edita; autor o GM eliminan texto. Las tiradas confirmadas
  siguen siendo inmutables y los privados solo llegan al autor y destinatario.
- Tiradas en horizontal: fórmula a la izquierda, total y desglose a la derecha;
  check pequeño arriba a la derecha. Se retira la línea «Tirada confirmada».
- Tooltips de los iconos de la barra: aparición por opacidad de 300 ms, cristal
  oscuro y paleta cálida, inspirados en themrsami / Uiverse. También funcionan con
  foco de teclado y Escape; respetan movimiento reducido. Se dibujan fuera del
  área desplazable para que el scroll invisible de la barra no los recorte.
- Ocho colores de jugador: azul, cian, turquesa, verde, dorado, violeta, lila y plata.
  Carmesí (`#dc143c`) es exclusivo del GM. No hay tonos rojos entre los ocho.
- En la primera entrada de cada jugador a cada campaña aparece el selector. Cada
  color es exclusivo de un miembro en esa campaña y se conserva entre sesiones.
  «Más tarde» permite consultar la sala; el icono de paleta del chat permite elegir
  después. Se necesita elegir antes de enviar texto o lanzar dados. El GM no elige.
- Tus mensajes y tiradas muestran brillo de tu color; los ajenos muestran un borde
  apagado de su color. El GM muestra brillo carmesí para todos los participantes.
- Dos elecciones simultáneas del mismo color no se duplican: el segundo jugador
  recibe un aviso y debe elegir uno libre. El servidor valida la paleta y no acepta
  un color o rol enviado junto al mensaje. Se mantienen los reintentos idempotentes.
- Los mensajes nuevos conservan el color y rol del autor al enviarlos. Transferir
  GM libera el color de jugador del nuevo GM; el antiguo GM elige uno disponible.
  Al retirar un miembro, se libera su color; si vuelve, debe elegir de nuevo.

**Historial anterior:** SQL 012 no reescribe mensajes ni tiradas. Las entradas
anteriores sin color guardado usan el color actual de su autor y el GM actual;
si el autor ya no pertenece, usan un borde neutro. La conservación del color y
rol históricos exactos comienza con los mensajes enviados desde 0.5.7.

### Archivos entregados

- `sql/012_colores_chat.sql`: columnas y restricciones de colores; versión 12.
- `shared/chat-colors.json`, `shared/chat-appearance.mjs`: paleta y presentación.
- `server/chat-colors.js`, `server/narrative.js`, `server/game.js`: elección,
  reserva, guardado del color por mensaje y transferencia del GM.
- `src/narrative-room.js`, `src/chat-icons.js`, `src/room-tooltips.js`: chat,
  selector, iconos y tooltips.
- `src/styles/immersive.css`, `src/styles/tactical.css`: composición y estilos.
- `tests/chat-appearance.test.js`, `tests/narrative.integration.js`: casos para tu
  ejecución, incluida exclusividad, reintentos, privados y transferencia de GM.
- `package.json`, `package-lock.json`: solo metadatos de versión 0.5.7.
- `THIRD_PARTY_NOTICES.md` y esta guía acumulativa.

### Aplicación paso a paso

1. Parte del proyecto 0.5.6 que ya validaste. Conserva un respaldo y superpón
   los archivos de este ZIP respetando sus rutas. No elimines archivos existentes.
   El ZIP es incremental, no contiene el proyecto completo.
2. En Supabase, abre el proyecto de Vulkan → **SQL Editor** → consulta nueva.
   Copia todo `sql/012_colores_chat.sql`, desde `BEGIN` hasta `COMMIT`, y ejecútalo
   una sola vez con el usuario administrativo habitual del editor.
3. El script comprueba que 011 existe y que 012 aún no está aplicada. Si informa
   error, detente y conserva el mensaje completo; no borres tablas ni repitas 001–011.
   No deshabilites RLS ni reemplaces políticas: 012 conserva los permisos privados
   actuales y no crea acceso para `anon` o `authenticated`.
4. En una consulta separada puedes comprobar:

   ```sql
   SELECT
     EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=12) AS sql_012_aplicada,
     EXISTS(SELECT 1 FROM information_schema.columns
       WHERE table_schema='vulkan_game' AND table_name='members'
       AND column_name='chat_color') AS color_miembro,
     EXISTS(SELECT 1 FROM information_schema.columns
       WHERE table_schema='vulkan_game' AND table_name='chat_messages'
       AND column_name='author_is_gm') AS rol_mensaje;
   ```

   Los tres valores deben ser `true`. Es una consulta para que tú la ejecutes;
   el asistente no se conectó a tu base.
5. No hay que cambiar Storage, Realtime, JWT, certificados ni variables de entorno.
   Instala únicamente lo que ya exija tu proyecto; esta entrega no añade paquetes.
6. Ejecuta tus comprobaciones locales habituales y `npm run build` / `npm test`.
   Para `npm run test:narrative`, utiliza exclusivamente la base/Storage descartables
   con SQL 001–012 y `.env.test`, tal como indica la sección de pruebas anterior.
   Nunca ejecutes esa suite de integración contra producción.
7. Revisa `git status` y añade solo archivos de la entrega. No incluyas `.env`,
   claves, `node_modules`, `dist` ni el ZIP. Mensaje de commit propuesto:
   `feat: compactar chat y añadir colores de campaña (0.5.7)`.
   No hay hash registrado: el commit lo realizarás tú.
8. Sube a la rama de producción conectada a Vercel. Espera el despliegue automático
   y comprueba que corresponde a tu último commit y figura **Ready**. Si no se
   inicia automáticamente: proyecto → Deployments → despliegue de producción →
   menú de tres puntos → Redeploy. Cliente y servidor deben corresponder a 0.5.7.
9. Abre la dirección gratuita de producción, recarga la página y valida con cuentas
   separadas. Conserva `APP_ORIGIN` y las demás variables actuales.

### Pruebas pendientes a tu cargo

1. Revisa ayuda y mensajes en escritorio y pantalla estrecha: retratos internos,
   sin desbordes, iconos pequeños y metadatos legibles. Prueba teclado y tooltips.
2. Con GM y dos jugadores, elige colores distintos. Comprueba brillo propio,
   borde ajeno apagado y carmesí del GM en mensajes y tiradas.
3. Intenta elegir el mismo color desde dos cuentas a la vez. Solo una debe poder
   reservarlo. Recarga y sal/reentra: no se debe pedir elegir otra vez.
4. Comprueba fórmula, total y desglose de `1d20+6` y de ventaja/desventaja. El check
   aparece arriba; las tiradas no ofrecen editar ni borrar.
5. Edita y elimina texto con los iconos. Repite los privados entre dos jugadores
   y hacia el GM: ninguna tercera cuenta debe ver esos mensajes ni tiradas privadas.
6. Si pruebas transferir el GM, usa una campaña descartable: el nuevo GM pasa a
   carmesí, libera su color y el antiguo GM puede elegirlo. Los mensajes nuevos ya
   guardados conservan el rol/color con que se enviaron.

**Estado:** código preparado y revisado estáticamente; sin instalación, compilación,
pruebas de ejecución, SQL aplicado ni cambios en GitHub, Supabase o Vercel por el
asistente. No se verificaron visualmente estas pantallas en ejecución. El chat
conserva la consulta periódica existente de 3 s; esta entrega no cambia ese transporte.

Comprobaciones estáticas de la entrega: rutas de imports presentes entre los
archivos nuevos y la base 0.5.6, metadatos de versión consistentes, dependencias
sin cambios y diferencias sin errores de espacios. No sustituyen tus pruebas.


## 0.6.0 · Etapa 6 y perfiles

### Estado y alcance

El usuario confirmó que 0.5.7 funciona y le gusta el resultado. Se registra esa
validación comunicada por él. Esta entrega incorpora el código de la etapa 6 y
las mejoras de perfil solicitadas; sus pruebas siguen pendientes. No se declara
validada una restauración real ni cerradas las pruebas generales de capacidad.

Ponytail: se reutilizan Passport, las transacciones e idempotencia existentes,
Supabase Storage privado, el recortador y Sharp. No se añaden paquetes de npm.
Las herramientas administrativas son locales: no ejecutan copias ni restauran
bases desde Vercel. Los cambios se aplican mediante ZIP incremental.

### Perfil de usuario

- El menú del nombre → **Configuración de cuenta** abre el perfil editable.
- El nombre conserva mayúsculas y admite tildes, números, espacios y los signos
  `_ . - @ ! # $ % & * +`. Entre 3 y 32 caracteres después de normalizar Unicode
  NFKC y quitar espacios exteriores. `Glavenus_1527` se conserva así.
- El acceso y las invitaciones no distinguen mayúsculas. No pueden coexistir
  nombres que solo difieran en ellas. Los nombres actuales no se renombrarán solos.
- El usuario se identifica internamente por el mismo UUID. Cambiar el nombre no
  cambia personajes, NPC controlados, campañas, permisos ni el color de chat.
- Cambiar el nombre requiere contraseña actual; cambiar solo la imagen no.
  El guardado detecta ediciones concurrentes y conserva los reintentos de perfil.
- Cada usuario cambia su contraseña con la actual y confirmación de la nueva.
  Se mantienen 12–128 caracteres y scrypt. Cierra todas sus sesiones y cancela
  enlaces de recuperación pendientes; vuelve a entrar con la contraseña nueva.
  El cambio de contraseña no se reintenta ciegamente si se pierde la respuesta.
- El administrador solo necesita emitir recuperación cuando alguien no puede
  entrar. No hace falta un enlace para cambiar la contraseña desde una sesión.
- Avatar: subida o arrastre, vista previa, zoom/posición, recorte cuadrado,
  optimización WebP a 256 × 256, eliminación de metadatos y uso en perfil, menú
  superior y chat. La imagen se almacena en `vulkan-portraits`, dentro de las cuotas
  personales de 20 MB y global de 800 MB; no se crea un bucket nuevo.
- El avatar de otro usuario se sirve a miembros de una campaña común. No es una
  imagen pública. Las referencias de perfil impiden borrar un retrato en uso.
  La imagen anterior queda en la biblioteca para reutilizarla o eliminarla sin uso.

### Importar una ficha del tablero original

1. **Personajes → Importar ficha JSON**.
2. **Leer archivo**: selecciona el JSON, hasta 32 MB. Se analiza como datos; no
   ejecuta contenido ni descarga direcciones externas.
3. **Revisar datos**: comprueba todos los campos convertidos y avisos. La muestra
   adjunta contiene números como texto, vacíos, competencias booleanas, ataques
   numerados y el retrato incrustado dos veces. Se convierten enteros válidos y
   vacíos a valores por defecto; se conservan los cuatro ataques rellenados,
   incluidos los que superan los tres primeros espacios. Los PG del bloque vivo
   `hp` prevalecen sobre una copia antigua de `sheet` cuando están presentes.
4. Los valores fuera de rango, números no válidos y textos demasiado largos
   bloquean la importación con un aviso; no se truncan silenciosamente. Los campos
   adicionales se avisan y conservan en el registro privado junto a la procedencia.
5. **Asignar destino**: la ficha queda en tu biblioteca personal. Usa **Encuadrar
   el retrato del JSON** o sube uno distinto. El editor permite ajustar antes de
   guardar. Si no lo guardas, la ficha se importará sin retrato; puedes añadirlo
   después. Las referencias externas necesitan una subida manual.
6. **Confirmar**: crea una ficha nueva, sin sobrescribir otra. Una coincidencia
   de nombre genera aviso. El mismo archivo ya confirmado no se importa otra vez;
   el reintento de una operación incierta devuelve la misma confirmación.
7. Después utiliza la incorporación habitual a campaña y la revisión del GM.
   Importar una ficha no concede acceso a otra cuenta ni evita las aprobaciones.

Las exportaciones parciales de jugador permiten recuperar su ficha propia y se
identifican como parciales. No se tratan como respaldo completo del GM.

**Exportar ficha JSON**, disponible para el propietario en su ficha, incluye
ficha, descripción, notas privadas propias y retrato. Se descarga a tu equipo,
no aloja documentos en Vulkan. Contiene información personal: compártelo solo
con quien quieras. No permite exportar fichas ajenas por poder consultarlas.

### Importar o exportar una mesa del GM

En el detalle de una campaña que diriges aparece **Trasladar una mesa**.

- **Importar mesa JSON** usa los mismos cuatro pasos. Admite el formato original
  de mapa, fichas, escala, dibujos, formas y niebla, y el nuevo formato versionado
  `vulkan-table` v1. Un archivo parcial de jugador se anuncia como parcial.
- Selecciona el mapa incrustado o súbelo si solo hay una URL antigua. Se optimiza
  a WebP y se carga por fragmentos, con el límite de 8 MB / 4096 px existente.
- Asigna a cada ficha **Vincular**, **Crear nueva** u **Omitir**. No hay vinculación
  automática por nombre. Para un personaje nuevo debes elegir expresamente un
  miembro activo como propietario. Para un NPC, su clasificación.
- Vincular una ficha existente de esa campaña solo importa posición, tamaño y
  visibilidad del token. Conserva ficha, nivel, equipo, PG, recursos y retrato.
- Para personajes con retrato que deban pertenecer a otro jugador, importa primero
  la ficha desde la cuenta del jugador y luego vincúlala. No se transfiere una
  imagen de la biblioteca personal del GM a otro propietario sin ese paso.
- Una ficha existente solo ocupa un token por escena. Puedes vincularla en otras
  escenas sin duplicar su ficha. Las creaciones/asignaciones del importador de
  mesa son una decisión explícita del GM en el paso de revisión.
- La mesa importada es una **escena nueva y no activa**. La publicación del conjunto
  de fichas y escena es transaccional: si falla, se revierte todo ese conjunto.
  Después puedes abrirla desde Escenas tácticas y mostrarla cuando decidas.
- Se escala la posición al mapa optimizado y se conservan metros por casilla y
  configuración compatible. No se importan audio ni documentos. Los colores de
  dibujo se adaptan a la paleta actual; triángulos antiguos usan su caja envolvente.
  Objetos del módulo antiguo sin equivalente se excluyen con aviso; conserva el
  JSON original. Formas desconocidas, pinceles de niebla de más de 512 px, trazos
  fuera del mapa o archivos de más de 80 fichas / 300 trazos requieren revisión
  manual; no se anuncia una compatibilidad universal sin probarlos.
- Los datos sin imágenes del archivo están limitados a 150 KB por importación.
  Las imágenes preparadas cuentan en las cuotas. Si la confirmación falla, no
  aparece media ficha, pero puede haber imágenes sin uso: reutilízalas o elimínalas
  manualmente desde Galería o la biblioteca de retratos.
- El registro de procedencia conserva campos adicionales mientras existen las
  entidades asociadas. Al eliminarlas se retira el registro que las referencia,
  evitando conservar una copia oculta de una ficha borrada.
- **Exportar mesa** permite elegir una escena, incluye mapa, retratos, fichas y
  marcas; solo el GM puede hacerlo. Las imágenes grandes se leen por fragmentos.
  El archivo contiene preparación privada del GM y no equivale a una copia de toda
  la instalación. Importa en una campaña de prueba antes de depender del traslado.

### Aplicar código y SQL 013

1. Parte de 0.5.7. Guarda tu versión anterior y superpón los archivos del ZIP en la
   raíz del proyecto. No hay archivos que debas retirar.
2. En Supabase → SQL Editor → consulta nueva, ejecuta completo y una sola vez
   `sql/013_perfiles_importaciones.sql`, desde `BEGIN` hasta `COMMIT`. Requiere 012.
   Si informa un error, conserva el mensaje y detente: no borres tablas para repetirlo.
3. Mantén RLS y los esquemas privados. El script añade perfiles, nombre de acceso
   único sin distinguir mayúsculas, registro de importaciones y limpieza asociada.
   No concede acceso a `anon` o `authenticated` sobre datos privados.
4. En una consulta separada puedes comprobar:

   ```sql
   SELECT
     EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=13) AS sql_013,
     EXISTS(SELECT 1 FROM information_schema.columns
       WHERE table_schema='vulkan_auth' AND table_name='users'
         AND column_name='profile_portrait') AS perfil,
     to_regclass('vulkan_game.import_sources') IS NOT NULL AS importaciones;
   ```

   Los tres resultados deben ser `true`. El asistente no ejecutó esta consulta.
5. No hay nuevas variables de Vercel ni cambios de buckets para la aplicación.
   Mantén sus claves, dominio, `APP_ORIGIN`, límites actuales y certificados.
6. Ejecuta tus compilaciones y pruebas, revisa y crea el commit. Mensaje propuesto:
   `feat: importar fichas y mesas, copias cifradas y perfiles (0.6.0)`.
   El commit y su hash los crearás tú; no se ha inventado un hash de entrega.
7. Sube a la rama de producción conectada a Vercel. Comprueba el último commit,
   espera **Ready** y recarga. Si no se inicia: Deployments → menú del despliegue
   de producción → Redeploy. Actualiza cliente y servidor juntos tras SQL 013.

### Copia manual cifrada de toda la instalación

La copia contiene ambos esquemas privados, identidades, relaciones, fichas,
inventario, chat, escenas, notas, imágenes en estado listo, políticas Realtime de
Vulkan, fecha, versión y hashes. Se cifra con AES-256-GCM y verifica al terminar.
Las claves de infraestructura **no** van en ella. Se excluyen filas de sesiones,
enlaces temporales y contadores de acceso; las cuentas y contraseñas protegidas
se conservan. Una copia SQL sola no conserva los archivos de Storage.

Referencias técnicas: [copias de Supabase](https://supabase.com/docs/guides/platform/backups)
y [pg_dump y snapshots](https://www.postgresql.org/docs/current/app-pgdump.html).

Preparación, solo en tu equipo:

1. Necesitas Node 24, dependencias habituales instaladas y herramientas PostgreSQL
   `pg_dump` / `pg_restore` compatibles con la versión del servidor. No son nuevas
   dependencias npm ni se instalan en Vercel. Tu usuario de la base debe poder
   leer todo el contenido y los esquemas privados; usa una cuenta administrativa
   exclusiva para la operación manual, no la URL restringida de `vulkan_app`.
2. Copia `config/backup.env.example` a `.env.backup`. Coloca la URL administrativa
   **Direct connection o Session pooler**; nunca Transaction pooler. Conserva TLS
   con validación de CA. No agregues `sslmode` a esa URL: la herramienta configura
   `verify-full`. Define `DATABASE_CA` cuando el certificado lo necesite.
3. Introduce `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del origen, únicamente ahí.
4. Genera una clave una sola vez, por ejemplo con `openssl rand -hex 32`, y guarda
   sus 64 caracteres en `VULKAN_BACKUP_KEY`. Custódiala separada de las copias.
   Sin ella no se recupera el archivo. No la publiques ni la subas a Git/Vercel.
5. `.env.backup` y `.env.restore` quedan ignorados por el `.gitignore` existente.
   Los archivos `config/*.env.example` son plantillas sin valores reales y sí
   forman parte de la entrega.
6. Prepara una carpeta privada fuera del repositorio y espacio local suficiente
   para copia y temporales. No uses una carpeta pública o compartida sin protección.

Al finalizar las sesiones o antes de actualizar:

```bash
npm run backup:create -- "/ruta/privada/vulkan-2026-12-18.vulkan-backup"
npm run backup:verify -- "/ruta/privada/vulkan-2026-12-18.vulkan-backup"
```

- Finaliza todas las sesiones y resuelve cargas/borrados pendientes. Avisa al grupo
  para que no opere durante la copia: la herramienta bloquea escrituras de Vulkan
  mientras obtiene un snapshot coherente y descarga las imágenes.
- La fecha del ejemplo es solo un nombre: utiliza uno nuevo cada vez. No sobrescribe
  una copia existente. La verificación descifra en una carpeta temporal privada,
  valida autenticidad, inventario y hashes, y retira los temporales al terminar.
- Conserva manualmente las **tres últimas copias válidas** fuera de Storage de Vulkan.
  Verifica la nueva antes de retirar una anterior. No se borran copias automáticamente.
- Una interrupción puede dejar el archivo final incompleto; no lo consideres válido
  si la herramienta no terminó y `backup:verify` no confirmó integridad.

### Restauración completa en un entorno aislado

La herramienta rechaza el proyecto de origen y cualquier destino que ya tenga
esquemas Vulkan. No restaura por encima de producción. El procedimiento de
recuperación consiste en restaurar toda la instalación aparte, validarla y luego
promover ese entorno. Solo usa copias propias y de confianza: el dump incluye DDL.

1. Crea un proyecto Supabase separado y vacío. No ejecutes 001–013 antes de restaurar:
   la copia ya incluye esquema, datos, restricciones y políticas de las tablas.
2. Copia `config/restore.env.example` a `.env.restore`. Configura la URL PostgreSQL
   administrativa directa/Session pooler y la CA **del destino**, además de su
   `SUPABASE_URL` y clave secreta. Comprueba esas referencias antes de continuar.
3. Coloca la misma `VULKAN_BACKUP_KEY` que usaste al crear la copia y
   `VULKAN_RESTORE_ISOLATED=YES`. El destino debe ser otro proyecto.
4. Los buckets privados `vulkan-portraits` y `vulkan-campaign-images` deben faltar
   o estar vacíos; si faltan, la herramienta los crea con límites 2 MB y 8 MB.
   Si ya existen, conserva esos límites y `image/webp`. Rechaza buckets públicos
   o no vacíos; no borra archivos para abrirse paso.
5. Ejecuta manualmente:

   ```bash
   npm run backup:restore -- "/ruta/privada/vulkan-2026-12-18.vulkan-backup"
   ```

6. Valida que termina sin errores. Se restaura la base, se invalidan accesos y
   enlaces recuperados, se restauran las políticas Realtime de Vulkan y se suben
   las imágenes, descargándolas de nuevo para comprobar sus hashes. El rol
   `vulkan_app` se crea sin LOGIN si no existe: configura una contraseña nueva y
   LOGIN por el procedimiento administrativo habitual antes de conectar la app.
7. Un fallo no declara éxito. El destino aislado puede quedar incompleto; conserva
   el origen y la copia. Para repetir desde cero usa otro destino vacío, sin borrar
   automáticamente datos del intento anterior.
8. Prepara un despliegue separado con código 0.6.0 y variables **del destino**.
   Genera otro `SESSION_SECRET`. Configura su dominio/`APP_ORIGIN`, CA, Storage,
   publishable key y `SUPABASE_REALTIME_SIGNING_JWK` registrados en ese proyecto,
   siguiendo los pasos de Realtime de esta guía. La copia no contiene esas claves.
9. Prueba con varias cuentas: contraseña existente, perfiles, personajes y campañas,
   imágenes, permisos, notas privadas, chat privado, dados, movimientos y dibujos
   concurrentes. Comprueba que ninguna sesión ni enlace anterior se reactiva.
10. Solo después de esa validación, sin partidas activas y con una copia reciente,
    cambia las variables de la instalación principal al entorno recuperado, ajusta
    `APP_ORIGIN` a su dirección de producción y despliega. Documenta la fecha de
    la copia: cualquier cambio posterior a ella no se recupera automáticamente.

No hay restauración parcial ni copia automática en esta versión. El objetivo
previo de recuperación en cuatro horas sigue pendiente de medición real; una
copia manual no garantiza una pérdida máxima de 24 horas.

### Validaciones de 0.6.0 a tu cargo

- `npm run build` y `npm test` habituales. Incluye casos nuevos de nombres,
  conversión legacy, prioridad de PG vivos, ataques adicionales y copia cifrada.
- Con servidor y base/Storage descartables con SQL 001–013:
  `npm run test:profile-import`. Usa exclusivamente `.env.test` con
  `VULKAN_TEST_ISOLATED=YES` y cuentas de pruebas. Cambia temporalmente el nombre
  de la cuenta de prueba y crea una ficha; no debe ejecutarse contra producción.
- Con `Glavenus_1527`, entra también usando `glavenus_1527`, cambia a un nombre
  con tildes/signos y verifica que no admite un duplicado por diferencias de caso.
  Comprueba campañas, personajes, NPC y color después de recargar y reingresar.
- Prueba contraseña incorrecta, confirmación distinta y cambio correcto. La sesión
  actual y las otras deben dejar de servir; solo entra la contraseña nueva.
- Sube avatar, encuadra, guarda, revisa menú y chat desde otra cuenta de campaña;
  verifica que no se puede eliminar mientras el perfil lo use.
- Importa el JSON adjunto, revisa todas las hojas y cuatro ataques, ajusta retrato,
  confirma y solicita incorporación. Repite el envío: no debe duplicarse la ficha.
- Importa una mesa en una campaña de pruebas, vincula una ficha con PG/equipo ya
  modificados y verifica que no cambian. Comprueba escena activa intacta, niebla,
  tamaños, posiciones, exportación y reimportación revisada en otra cuenta de prueba.
- Crea y verifica una copia; altera una copia de prueba o usa clave equivocada y
  comprueba el rechazo. Haz una restauración completa aislada y valida lo descrito.

**Limitaciones declaradas:** revisión estática y preparación de entrega por el
asistente. No instaló dependencias, arrancó Vulkan, compiló, ejecutó pruebas,
aplicó SQL, creó una copia real, restauró datos ni modificó GitHub/Vercel/Supabase.
La compatibilidad con otras exportaciones y la recuperación real necesitan tus
pruebas. El JSON adjunto se leyó como datos; no se ejecutó ni se incluyó con tus
personajes dentro del ZIP de código.


Comprobaciones estáticas de preparación: imports relativos presentes entre esta
entrega y la base 0.5.7; metadatos 0.6.0 coincidentes en package y lockfile;
dependencias npm sin cambios; diferencias sin errores de espacios. Estas
comprobaciones no validan sintaxis por compilación, comportamiento ni recuperación.

Archivos de esta entrega incremental:

- `GUIA_DEL_PROYECTO.md`
- `config/backup.env.example`
- `config/restore.env.example`
- `index.html`
- `package-lock.json`
- `package.json`
- `scripts/admin.js`
- `scripts/backup.js`
- `server/app.js`
- `server/game.js`
- `server/media-deletion.js`
- `server/narrative.js`
- `server/portability.js`
- `server/portraits.js`
- `server/profile.js`
- `server/security.js`
- `shared/legacy-import.mjs`
- `sql/013_perfiles_importaciones.sql`
- `src/access.js`
- `src/game.js`
- `src/narrative-room.js`
- `src/portability.js`
- `src/portrait-picker.js`
- `src/profile.js`
- `src/styles/portability.css`
- `tests/backup-container.test.js`
- `tests/legacy-import.test.js`
- `tests/profile-import.integration.js`
- `tests/security.test.js`


## 0.6.0 · Corrección del nombre de índice en SQL 013

Error comunicado: `42P07: relation "users_username_key" already exists`.
La definición original `username text NOT NULL UNIQUE` del SQL 001 ya crea el
índice de unicidad `vulkan_auth.users_username_key`. El SQL 013 entregado intentaba
usar ese nombre para un índice diferente, sobre la columna normalizada.

Se corrige exclusivamente el nombre del índice nuevo a
`users_username_normalized_unique`. Se mantiene el índice/restricción original y
se crea igualmente la unicidad de los nombres sin distinguir mayúsculas. No se
usa `IF NOT EXISTS`, porque omitir la creación confundiría dos índices distintos.
No cambian el código, la versión 0.6.0, las variables ni el número de migración 13.

Referencia: [restricciones únicas e índices en PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-UNIQUE-CONSTRAINTS).

### Aplicar la corrección

1. Sustituye únicamente `sql/013_perfiles_importaciones.sql` y esta guía con los
   del ZIP de corrección. No elimines tablas, columnas, restricciones ni índices.
2. En SQL Editor ejecuta primero, como consulta separada:

   ```sql
   ROLLBACK;
   ```

   Cierra una transacción fallida si siguiera abierta. Si no hay ninguna, puede
   mostrar un aviso sin modificar datos.
3. Si ejecutaste el SQL 013 completo, de `BEGIN` a `COMMIT`, el fallo impide que
   esa transacción se confirme. Ejecuta ahora completo el SQL 013 corregido.
   No ejecutes solo la línea del índice ni repitas 001–012.
4. Si habías ejecutado y confirmado fragmentos del archivo por separado, no se
   puede asumir la reversión completa. Antes de repetirlo consulta:

   ```sql
   SELECT
     EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=13) AS sql_013,
     EXISTS(SELECT 1 FROM information_schema.columns
       WHERE table_schema='vulkan_auth' AND table_name='users'
       AND column_name='username_key') AS columna_normalizada;
   ```

   Si `sql_013` es false y la columna true, comunica ese resultado para revisar el
   estado parcial sin borrar datos. Si SQL 013 ya está registrada, no la repitas.
5. Después de una ejecución satisfactoria verifica:

   ```sql
   SELECT
     EXISTS(SELECT 1 FROM vulkan_game.schema_versions WHERE version=13) AS sql_013,
     to_regclass('vulkan_auth.users_username_key') IS NOT NULL AS indice_original,
     to_regclass('vulkan_auth.users_username_normalized_unique') IS NOT NULL AS indice_normalizado;
   ```

   Los tres resultados deben ser true.
6. Sigue los pasos de despliegue de 0.6.0 si aún no los completaste. Este parche
   modifica solamente SQL y documentación; por sí mismo no requiere recompilar ni
   volver a desplegar un código 0.6.0 que ya esté actualizado. Guarda los archivos
   corregidos en Git para que futuras instalaciones no repitan el error.

Commit sugerido: `fix: evitar conflicto de nombre de índice en SQL 013`.
No hay hash de commit creado por el asistente.

Corrección revisada estáticamente frente a SQL 001 y 013; no se ejecutó SQL,
compilación ni prueba en tus servicios. La aplicación y comprobación quedan a tu cargo.


## 0.6.1 · Perfil y registro

### Estado de la corrección

El usuario confirmó que aplicó 0.6.0 y el SQL 013 corregido. Reportó una interfaz
redundante y que guardar el nombre no producía cambios ni mensaje visible. No se
registra esa versión como plenamente validada.

En el código se encontró una cuadrícula de cuenta de dos columnas que contenía
otra cuadrícula para las dos tarjetas de perfil: esto reducía el ancho de los
formularios y dejaba una tarjeta de recuperación ocupando la otra mitad. Se
sustituye esa composición por una tarjeta horizontal de ancho completo. El flujo
anterior también podía salir sin feedback si el recortador estaba ocupado; ahora
los estados bloqueados se reflejan en los controles y las respuestas del guardado
se muestran en el panel activo. Sin una respuesta de Network del fallo anterior,
no se afirma haber confirmado su causa en producción.

### Menú de usuario

- El disparador del header muestra solo la imagen de perfil en un círculo. Cuando
  no hay imagen, muestra un icono de usuario como alternativa.
- Al pulsarlo se abre un menú con solo dos acciones: el nombre de usuario, que
  abre Configuración de cuenta, y Cerrar sesión con texto rojo.
- Se retiran el nombre y la flecha del disparador, la opción redundante
  Configuración de cuenta y los dos accesos de búsqueda del desplegable.
  Campañas, Personajes y Buscar permanecen en el header.
- El menú conserva teclado, cierre con Escape y retorno de foco existentes.

### Perfil horizontal y avatar

- Una sola tarjeta ocupa el ancho disponible. Imagen arriba a la izquierda;
  nombre, edición y acción de contraseña a la derecha. En escritorio la imagen
  ocupa aproximadamente el 60 % de la altura mínima de la tarjeta. En móvil se
  apilan las secciones sin desbordar.
- Desaparece la tarjeta «¿No puedes entrar?» de la cuenta conectada. Los enlaces
  de recuperación y el texto del acceso para quienes no pueden entrar permanecen.
- En el perfil no aparece la biblioteca ni la gestión de retratos de personajes
  o NPC. Se reutiliza el almacenamiento privado y las cuotas actuales como detalle
  interno: no hace falta crear ni configurar otro bucket.
- El área de imagen no contiene un botón Subir. Dice «Arrastre su imagen aquí o
  Haga clic para subirla» y abre el selector al pulsarla. También admite teclado.
- El editor de recorte mantiene zoom y posición. Se guarda un WebP cuadrado de
  256 × 256, verificado y optimizado por el servidor.
- Tras guardar, la imagen ocupa el área. Al pasar el ratón se oscurece y vuelven
  a aparecer el texto y el icono de subida. Puede sustituirse pulsándola otra vez.
- Se muestra el progreso de transferencia real de los bytes y después un estado
  de procesamiento mientras se confirma el servidor. El mensaje verde aparece
  cuando la imagen está subida **y vinculada al perfil**, no solo al llegar a 100 %.
  Un fallo muestra texto rojo y permite reintentar el mismo recorte.
- La imagen se vincula automáticamente desde el recortador; no depende de guardar
  también el nombre. El menú y el chat usan el avatar ya confirmado.

La subida con progreso utiliza la API nativa XMLHttpRequest únicamente para ese
caso; conserva cookies de sesión, origen, CSRF, identificador de operación y timeout.
No se añaden bibliotecas. Referencia: [progreso de subida en MDN](https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/upload).

### Nombre de usuario

1. El nombre se muestra inicialmente como texto, junto a un lápiz con tooltip.
2. Pulsar el lápiz abre el campo editable dentro de la tarjeta.
3. Un indicador comprueba la disponibilidad: verde si está libre y rojo si está
   ocupado o no es válido. Se descartan respuestas antiguas al seguir escribiendo.
   La consulta no distingue mayúsculas y permite conservar el nombre propio.
4. Guardar cambios solo aparece para un nombre distinto, válido y disponible.
   Perder el foco sin cambiar el texto no reinicia la comprobación ni esconde el
   botón que estás intentando pulsar.
5. Guardar abre un modal sobre fondo oscuro que pide la contraseña actual.
6. La petición cambia solo el nombre. Se lee el perfil después y se comprueba el
   nombre persistido antes de mostrar éxito y cerrar la edición. El avatar no se
   envía como parte de ese cambio y no se sobrescribe por accidente.
7. Los errores aparecen en el propio modal. Un guardado incierto conserva la misma
   operación para Reintentar. Un conflicto pide revisar el perfil; no sobrescribe
   versiones concurrentes. El nombre se mantiene vinculado al mismo UUID.

Se conservan los endpoints anteriores por compatibilidad, y se añaden dos
operaciones independientes para cambiar nombre y avatar. Utilizan el mismo
control de versión, autenticación e idempotencia de Vulkan; no cambian el esquema.

### Contraseña e indicadores durante el registro

- Cambiar contraseña es un botón de la tarjeta. Abre un modal con contraseña
  actual, nueva contraseña y repetición, sobre fondo oscuro.
- La barra bajo los campos nuevos indica coincidencia; no es un medidor de fuerza.
  El texto es verde cuando coinciden y cumplen 12–128 caracteres, rojo si no.
  Se respetan espacios y Unicode. El servidor conserva su validación y scrypt.
- Confirmar permanece deshabilitado mientras no sean válidas. Un cambio correcto
  cierra las sesiones, cancela enlaces pendientes y solicita volver a entrar.
  Un resultado incierto no dispara automáticamente otro cambio de contraseña.
- El alta inicial tiene el mismo indicador de disponibilidad y la misma barra de
  coincidencia. La comprobación del nombre requiere un enlace de registro válido
  o una sesión activa; no permite consultar nombres sin autorización.
- Comprobar disponibilidad no consume la invitación y está limitado por sesión/IP.
  El índice único sigue siendo la autoridad al confirmar: la disponibilidad no
  reserva el nombre ni evita que otra cuenta lo registre mientras tanto.
- También se evita validar el usuario oculto y vacío al recuperar acceso: ese
  flujo solo necesita su enlace válido y la contraseña nueva.

### Aplicación

1. Parte de 0.6.0 con SQL 013 **corregido y aplicado**, como ya confirmaste.
2. Superpón los archivos de este ZIP respetando sus rutas. No retires archivos
   existentes ni repitas SQL 001–013.
3. No hay SQL nuevo, variables nuevas, buckets nuevos ni dependencias npm nuevas.
   Se actualizan HTML, cliente, servidor, estilos, validación, pruebas y guía.
4. Ejecuta tus comprobaciones locales. `npm run build` y `npm test` son los pasos
   habituales; las pruebas añadidas cubren validación, Unicode, respuestas de
   disponibilidad fuera de orden y el cambio de foco al intentar guardar.
5. Solo en servidor local y base/Storage descartables con 001–013 y `.env.test`:
   `npm run test:account` comprueba autorización de disponibilidad y que no consume
   el enlace; `npm run test:profile-import` comprueba nombre persistido, idempotencia,
   avatar independiente y continuidad de la importación. No las ejecutes en producción.
6. Revisa y crea tu commit, por ejemplo:
   `fix: reorganizar perfil y validar nombres y contraseñas (0.6.1)`.
   Su hash lo generarás tú; no hay commit creado por el asistente.
7. Sube a la rama de producción conectada a Vercel. Espera Ready en el despliegue
   correspondiente a ese commit y recarga la aplicación. Si el despliegue no se
   inicia solo, usa Redeploy. Cliente y servidor deben actualizarse juntos para
   disponer de las rutas nuevas.

### Pruebas visuales y funcionales a tu cargo

- Con y sin avatar: header solo con imagen/icono; menú de dos acciones, nombre
  enlazado y salida roja. Comprueba escritorio, móvil, teclado y Escape.
- Perfil de ancho completo: sin tarjeta de recuperación ni biblioteca de retratos;
  ningún botón toca bordes ni se enciman campos.
- Nombre libre/ocupado, diferencias de mayúsculas, signos y tildes. Pulsa Guardar
  después de esperar el indicador: debe abrir el modal a la primera. Prueba contraseña
  actual incorrecta y correcta; comprueba nombre al recargar y volver a entrar.
  Conserva campañas, personajes, NPC controlados y color de chat.
- Sube, recorta y sustituye la imagen. Comprueba progreso, éxito verde, actualización
  del header/chat y fallo rojo. Para observar el progreso puedes limitar la red
  desde DevTools; la imagen optimizada es pequeña y puede transferirse enseguida.
- En un registro de prueba, prueba un nombre ocupado y otro libre, confirmación
  diferente, contraseña corta y válida. La invitación no se consume al comprobar.
- Cambia contraseña en una cuenta de prueba: las demás sesiones deben cerrarse,
  la nueva contraseña debe entrar y la anterior dejar de servir.

**Verificación del asistente:** lectura y revisión estática de fuentes y preparación
de ZIP. No ejecutó Vulkan, compilaciones, pruebas, SQL, subidas reales, commits ni
operaciones de despliegue. El guardado en producción y el resultado visual quedan
pendientes de tu validación.


Comprobaciones estáticas de esta entrega: imports relativos presentes, IDs de
acceso presentes y únicos en HTML, metadatos 0.6.1 coincidentes, dependencias npm
sin cambios y diferencias sin errores de espacios. No sustituyen compilación ni
pruebas en navegador o servidor.

Archivos incluidos en el ZIP incremental:

- `GUIA_DEL_PROYECTO.md`
- `index.html`
- `package-lock.json`
- `package.json`
- `server/account-availability.js`
- `server/app.js`
- `server/profile.js`
- `shared/account-validation.mjs`
- `src/access.js`
- `src/account-validation.js`
- `src/chat-icons.js`
- `src/game.js`
- `src/portrait-picker.js`
- `src/profile.js`
- `src/styles/portability.css`
- `tests/account-availability.integration.js`
- `tests/account-validation-ui.test.js`
- `tests/account-validation.test.js`
- `tests/profile-import.integration.js`


## Entrega 0.6.2 · Preparación de escenas y transiciones (19/12/2026)

### Registro y alcance

- **0.6.1 validada por el usuario:** perfil, cambio de nombre y contraseña, avatar,
  registro y menú funcionan correctamente según su confirmación.
- **Commit sugerido:** `feat: preparar escenas con llegadas niebla y transición`.
  Es una etiqueta propuesta para tu registro: el asistente no creó ningún commit.
- 0.6.2 añade acciones de escena con iconos y tooltips uniformes: crear, mostrar,
  duplicar, recargar, siguiente y eliminar. Eliminar queda separado, en rojo y
  solicita confirmación con el nombre. La escena activa no se puede eliminar.
- Se elimina el selector plegable de mapa del editor táctico. «Crear escena» abre
  el asistente. El nombre y la cuadrícula de una escena guardada siguen siendo editables.
- El GM también puede abrir «Crear escena» desde **Campaña → Preparación de escenas**,
  sin iniciar sesión de juego. Los jugadores no reciben estas herramientas ni pueden
  usar sus endpoints. Las campañas archivadas siguen siendo de consulta.
- Todas las entradas de imágenes adoptan el área de clic/arrastre sin botón interno:
  perfil, personajes, NPC, galerías, portadas y sustitución de mapa al importar.
  Se conservan los recortes de retratos, optimización, cuotas y reintentos existentes.
  El selector de archivos JSON conserva su función propia.

### Aplicar esta entrega

1. Si utilizas las copias manuales, conserva una copia válida antes de actualizar.
   Para una copia previa al SQL 014 utiliza la herramienta 0.6.1 que todavía tienes.
2. Extrae el ZIP y copia su contenido en la raíz del proyecto, respetando carpetas
   y reemplazando únicamente los archivos incluidos. No borres otros archivos.
   El ZIP incluye archivos nuevos y modificados, la guía acumulativa y las pruebas
   de regresión; no contiene `.env`, claves, dependencias ni `dist`.
3. En **Supabase → SQL Editor**, abre una consulta nueva y pega **todo** el archivo
   `sql/014_preparacion_escenas.sql`. Ejecútalo completo después del SQL 013.
   No repitas SQL 009–013. No se eliminan las escenas, imágenes ni fichas existentes.
   No se crean tablas nuevas; se conservan las políticas y permisos privados.
4. Comprueba en una consulta separada:

   ```sql
   SELECT max(version) AS version_actual FROM vulkan_game.schema_versions;
   SELECT column_name
   FROM information_schema.columns
   WHERE table_schema='vulkan_game' AND table_name='tactical_scenes'
     AND column_name IN ('next_scene_id','grid_line_width');
   ```

   Debe aparecer **14** y las dos columnas. El primer paso no queda completado
   si SQL Editor muestra un error, aunque hayas ejecutado luego la comprobación.
5. No hay nuevas variables de entorno ni ajustes de Realtime. El bucket de mapas
   mantiene el límite de **8 MB** que ya configuraste. Conserva sus permisos privados.
6. Ejecuta tú las compilaciones y comprobaciones que acostumbras. Para los tests
   de integración usa exclusivamente un proyecto descartable con SQL 001–014,
   `.env.test` y los usuarios de prueba indicados en la guía. Nunca producción.
7. Revisa `git status` y agrega exclusivamente los archivos de esta entrega. Puedes
   usar el mensaje de commit sugerido. Haz el commit y el push a tu rama de producción.
   Vercel desplegará la actualización desde GitHub si mantienes esa integración;
   espera **Ready** y comprueba que el despliegue corresponda al commit nuevo.
   Si no se inicia, usa **Redeploy** para ese commit. No necesitas modificar variables.
8. Abre el dominio gratuito de producción y recarga para cargar los archivos nuevos.
   Conserva `APP_ORIGIN` igual al origen HTTPS exacto de esa dirección.

### Preparar una escena

1. **Mapa y nombre.** Desde la campaña o el panel táctico del GM, pulsa Crear escena.
   Haz clic en el área o arrastra una imagen; puedes elegir un mapa existente de la
   galería. Se optimiza y sube como mapa. Debajo escribe su nombre. Si una carga falla,
   reintenta la misma carga antes de seleccionar otra. Una imagen ya subida permanece
   en Galería aunque canceles el asistente y se puede eliminar si no está en uso.
2. **Cuadrícula.** La vista previa muestra el mapa. Elige mostrar/ocultar cuadrícula,
   cuadrada/hexagonal, tamaño de 16–200 px, grosor de línea de 0,5–6 px y equivalencia
   de 0,1–1000 metros por casilla. Por defecto se toma la configuración del tablero
   actual. Las fichas siguen expresando su tamaño en casillas.
3. **Llegadas.** Selecciona cada ficha del origen y haz clic en su lugar de llegada.
   Después puedes arrastrarla o ajustar el zoom con la rueda. Una marca indica cuáles
   ya tienen llegada. Debes asignar todas; las coordenadas del mapa anterior no se
   consideran una llegada preparada automáticamente.
4. **Conexión.** Selecciona la escena anterior; aparece la compartida por defecto.
   El interruptor alterna origen con sus fichas y destino con las llegadas preparadas.
   Si cambias el origen y faltan fichas, vuelve al paso 3. Si ya tenía una siguiente,
   confirma expresamente la sustitución; la escena anterior sigue guardada.
5. **Niebla y criaturas.** Puedes cubrir todo y revelar zonas con el pincel, volver
   a cubrirlas, deshacer pinceladas o borrarlas. Selecciona un NPC/enemigo preparado,
   pulsa Mano y haz clic para situarlo; decide su visibilidad y tamaño. Las criaturas
   nuevas se proponen ocultas. Selecciona una ficha para ajustar esos valores.
   «Crear escena» sustituye a «Siguiente» únicamente en este paso.

Todo el borrador es privado hasta confirmarlo. La creación guarda escena, fichas,
niebla y enlace al origen en una transacción. Si el origen cambia mientras preparas,
se informa del conflicto: vuelve al paso 4, selecciona otra vez el origen y revisa
las llegadas. Si falla la conexión y no se sabe si se guardó, el botón permite
reintentar la misma operación, sin crear una segunda escena.

Para mostrar la primera escena usa Mostrar a la mesa durante una sesión en curso.
Después, Siguiente escena activa el destino enlazado con sus propias fichas y niebla.
Si no hay destino, pregunta si deseas prepararlo. Los demás clientes detectan el
cambio mediante la sincronización de sala existente (consulta cada tres segundos);
la imagen y sus capas aparecen con fundido, respetando movimiento reducido. No
se publica automáticamente una escena por crearla o previsualizarla.

Cambiar el mapa del borrador reinicia niebla, llegadas y criaturas adicionales.
Cambiar tamaño/forma/ajuste de cuadrícula obliga a confirmar de nuevo las llegadas.
Los cambios de visibilidad de un NPC preparado no lo publican anticipadamente;
se hacen efectivos cuando se muestra su escena. La niebla sigue siendo ocultación
visual, conforme al acuerdo de primera versión, no protección de regiones del archivo.

### Validación pendiente del usuario

- Crear una escena con y sin sesión abierta; cancelar sin alterar la escena compartida.
- Abrir el asistente en escritorio y pantalla pequeña: cinco pasos legibles, mapa
  utilizable, pie visible, avance/retroceso y contenido sin solapamientos.
- Comprobar área de clic/arrastre y preview en perfil, personaje, NPC, portada,
  Galería e importación; comprobar recorte de retratos y reintentos de carga.
- Probar cuadrícula cuadrada/hexagonal, líneas finas/gruesas, ocultarla, 70 px y
  2,5 m por casilla; confirmar que fichas de una casilla mantienen su proporción.
- Con GM y dos jugadores, colocar llegadas distintas, preparar niebla y un enemigo
  oculto. Comparar origen/destino y confirmar que nada cambia para los jugadores
  hasta pulsar Mostrar/Siguiente. Comprobar fundido, posiciones y visibilidad final.
- Cambiar origen o cuadrícula después de definir llegadas: exigir las pendientes.
  Mover una ficha del origen desde otra pestaña: detectar el conflicto al guardar.
- Intentar Siguiente sin destino; cancelar y luego aceptar preparar uno. Probar
  cambio de escena en sesión pausada y confirmar que el servidor lo bloquea.
- Duplicar una escena; comprobar posiciones, niebla y grosor. Confirmar/cancelar
  eliminación; eliminar destino inactivo y comprobar que se desvincula del origen.
- Regresión: mano, arrastre simultáneo, chat/dados, medición en metros, dibujos en vivo,
  control y aprobación de NPC, privacidad de PG y paneles plegables.
- Tests escritos/ampliados: `npm test` y `npm run test:tactical` (este último solo
  con servidor y base/Storage de prueba aislados). El asistente **no los ejecutó**.

Las copias creadas con la nueva herramienta requieren SQL 014. La lectura/verificación
conserva compatibilidad con archivos de esquema 13 y 14. Si restauras una copia 13
sobre el proyecto vacío destinado a recuperación, aplica SQL 014 antes de usar 0.6.2.
Los nuevos enlaces y grosores forman parte del respaldo. La importación portátil
conserva el grosor pero no conecta UUID de escenas de otra campaña automáticamente.

Referencias técnicas consultadas: [tablas y restricciones de Supabase](https://supabase.com/docs/guides/database/tables)
y [registro de cambios de Supabase](https://supabase.com/changelog).


## Entrega 0.6.3 · Cargas y notificaciones (19/12/2026)

**Commit sugerido:** `fix: admitir fragmentos de mapas y mostrar progreso y notificaciones`.
No se creó un commit ni se modificó el repositorio de trabajo: aplica tú el ZIP.
La confirmación de instalación de 0.6.2 no se registra como validación completa,
porque se detectaron incidencias durante tus pruebas.

### Corrección de la subida

La revisión del código local encontró que el filtro global de POST solo admitía
cuerpos WebP para `/game/portraits/upload` y `/game/campaign-images/:id/upload`.
Los fragmentos enviados a `/game/map-uploads/:campaignId/:id/parts/:part` quedaban
rechazados con HTTP 403 antes de llegar al manejador de carga. La nueva función
`server/image-request.js` permite específicamente esas rutas binarias, con UUID y
fragmentos 0–7. No admite cuerpos WebP en init/finish ni en otros endpoints.

Se mantienen sin cambios la comparación de APP_ORIGIN, token CSRF, sesión,
propiedad de campaña y permisos del GM, límites de tamaño, validación WebP,
comprobación de integridad y políticas privadas de Storage. Si una carga sigue
fallando por otra causa de configuración o red, el mensaje mostrará su etapa y
estado HTTP cuando exista. No se afirma una prueba en producción del arreglo.

### Feedback visible

- En el área de imagen aparece un loader inspirado en los puntos y aros de
  [Li-Deheng](https://uiverse.io/Li-Deheng/bright-firefox-37), con colores de fuego.
  Su referencia y licencia MIT están en `licenses/uiverse-loader.txt`.
- El texto indica porcentaje global y etapa: lectura, optimización, reserva,
  fragmento actual, validación o confirmación. Durante el envío se utiliza el progreso
  real de bytes de XMLHttpRequest. Los tramos anteriores y posteriores representan
  hitos ponderados del proceso; no una medición exacta de CPU durante la optimización.
  No se utiliza un temporizador para inventar progreso ni se presenta éxito al terminar
  de enviar bytes: se espera la respuesta del servidor y el vínculo correspondiente.
- Si falla, queda el error en el área, con la etapa y estado HTTP; aparece también
  una notificación roja. Se conserva el reintento del mismo archivo/recorte y la misma
  operación. En mapas se conservan la reserva y los fragmentos confirmados.
- Los retratos muestran progreso dentro del recorte; las portadas que se guardan al
  confirmar muestran progreso también sobre la preview de revisión. El importador
  muestra el mapa y su estado en la confirmación de importación.
- En acciones de icono se sustituye temporalmente el SVG por un círculo de 20 px;
  no por el texto «Guardando». Al terminar se restauran sus nodos, tamaño y accesibilidad.
  Los botones normales conservan sus etiquetas de progreso.
- Las notificaciones verdes/rojas desaparecen a los cinco segundos. La barra inferior
  se consume durante ese plazo. Incluyen cierre manual y se sitúan sobre el panel modal
  activo, sin quedar ocultas detrás. Se respeta la preferencia de movimiento reducido.
- Se avisan cargas, guardados, cambios de cuenta y creación de campaña/escena.
  No se generan notificaciones de éxito por cada consulta periódica, mensaje de chat,
  tirada o movimiento de una ficha. Los errores de guardado sí se notifican.

### Aplicación de la entrega

1. Copia los archivos del ZIP sobre la raíz del proyecto, conservando sus rutas.
   Es una entrega incremental sobre **0.6.2**: no borres archivos que no estén incluidos.
2. **No ejecutes SQL nuevo ni repitas SQL 014.** Esta corrección no modifica la base
   de datos ni los buckets. No agregues variables de entorno. Mantén las que ya funcionan.
3. Ejecuta tú tus comprobaciones. Se añaden `tests/image-request.test.js` para la ruta
   binaria permitida y `tests/image-upload.test.js` para fragmentos, progreso,
   reintentos y etapas de error. Puedes ejecutar `npm test` o, para esas pruebas:

   ```bash
   node --test tests/image-request.test.js tests/image-upload.test.js
   ```

   Para comprobar el flujo HTTP completo, `npm run test:tactical` conserva sus casos
   de carga real por fragmentos: usa únicamente servidor y base/Storage de pruebas
   aislados con migraciones 001–014 y `.env.test`. Nunca producción.
4. Revisa `git status`, agrega los archivos de la entrega, haz tu commit y push.
   Espera el despliegue de Vercel en estado Ready para el commit nuevo. También
   puedes hacer Redeploy si tu integración no lo inicia automáticamente.
5. Recarga la aplicación para cargar el frontend nuevo. Reintenta la reserva de mapa
   fallida desde el asistente si sigue abierta; si recargaste, revisa las reservas sin
   uso en Galería antes de volver a cargarlo. No se eliminan reservas automáticamente.

### Pruebas manuales pendientes

- Subir un mapa pequeño y otro que requiera varios fragmentos. Comprobar loader,
  porcentaje, «fragmento X de Y», validación y preview. Solo entonces aviso verde.
- Interrumpir la red durante un fragmento: aviso rojo con etapa y resultado sin
  confirmar; reintentar y comprobar que no duplica el archivo ni la escena.
- Seleccionar archivo no permitido o demasiado grande: error legible en el área.
  Seleccionar después otro archivo válido y confirmar que vuelve a aceptar cargas.
- Probar perfil, retrato de personaje/NPC, Galería, portadas e importación de mesa.
  En portadas, comprobar que la notificación de éxito llega después de aplicar el vínculo.
- Pulsar Mostrar, Duplicar y Recargar en las acciones tácticas: icono de carga pequeño,
  sin textos saliendo del botón, y restauración del SVG al terminar o fallar.
- Comprobar verde al guardar, rojo al fallar y desaparición a los cinco segundos con
  barra consumiéndose. Repetir dentro del asistente y con el diálogo de recorte abierto.
- Regresión: sesión/CSRF, entrada a sala, escenas privadas, niebla, fichas y Realtime.

**El asistente solo realizó revisión estática y preparó los archivos. No ejecutó
compilaciones, pruebas, aplicación, SQL, commits ni despliegues.**

Documentación consultada para esta revisión:
[observabilidad de Supabase](https://supabase.com/docs/guides/observability),
[registro de cambios](https://supabase.com/changelog).


## Entrega 0.6.4 · Revisión visual de personajes importados (19/12/2026)

**0.6.3 validada por el usuario:** confirmó que las correcciones funcionan bien.
**Commit sugerido:** `fix: reutilizar ficha resumida en revision de personajes importados`.
Es un mensaje propuesto; el asistente no creó un commit.

En Importar ficha de personaje → Revisar datos se sustituye la lista vertical
por el mismo componente de las solicitudes de incorporación a campaña:

- Retrato y nombre a la izquierda, con CA, velocidad y PG máximos debajo.
- Raza, clase y nivel a la derecha; seis modificadores con sus valores originales
  en óvalos, seguidos de ataques/conjuros e inventario.
- «Ver Ficha» abre un panel superpuesto de solo lectura con exactamente tres hojas:
  identidad y aventura, apariencia e historia, y conjuros. Se puede pasar entre ellas
  y cerrar el panel sin perder el paso ni los datos de la importación.

Los avisos del análisis y la descripción se conservan. La tarjeta y el visor usan
la misma ficha normalizada por el servidor que se importará al confirmar. Abrir el
resumen no crea un personaje ni sube su retrato. Si el JSON incorpora un retrato JPEG,
PNG o WebP válido, se previsualiza localmente mediante una URL temporal; esta se
libera al cambiar de archivo o cerrar el importador. Las referencias externas no se
descargan. El recorte/subida del retrato sigue en Asignar destino, antes de confirmar.

Se reutilizan el resumen y el visor ya existentes: las solicitudes de incorporación
siguen mostrando su versión presentada y los retratos almacenados habituales. La
importación de mesas mantiene su revisión y asignación explícita de fichas.

### Aplicar y validar

1. Copia los archivos de este ZIP incremental sobre la raíz de **0.6.3**, respetando
   las carpetas. No borres archivos que no formen parte de la entrega.
2. **Sin SQL, cambios de bucket ni variables de entorno nuevas.**
3. Ejecuta tú las compilaciones y comprobaciones; haz tu commit y push y espera
   el despliegue Ready de Vercel correspondiente al commit nuevo.
4. Importa un JSON del tablero original. Comprueba el resumen, sus seis modificadores,
   valores originales, ataques e inventario frente al archivo de origen.
5. Abre Ver Ficha, recorre las tres hojas y ciérralo con Cerrar y Escape. Comprueba
   que vuelves a Revisar datos; avanza, retrocede y confirma sin perder información.
6. Repite con retrato incrustado, sin retrato y con referencia externa. Esta última
   debe mantener el aviso y no provocar una descarga externa automática.
7. Cambia de JSON antes de confirmar y comprueba que el visor ya muestra la ficha
   nueva. Cerrar/cancelar la importación también debe cerrar cualquier visor abierto.
8. Regresión: revisar una solicitud de incorporación de campaña; comprobar su tarjeta,
   tres hojas y retrato. Comprobar también la importación de mesa habitual.
9. En pantalla pequeña, comprobar que las características se reordenan y el contenido
   se desplaza dentro de los paneles sin superponerse.

El asistente realizó revisión estática y comprobó la integridad del ZIP. No ejecutó
la aplicación, compilaciones, tests, SQL, commits ni despliegues. La validación visual
y funcional de 0.6.4 corresponde al usuario.


## Entrega 0.6.5 · Paneles y retratos importados (19/12/2026)

**Commit sugerido:** `feat: reemplazar plegables por paneles e importar retratos automaticamente`.
El asistente no creó commits. Se conserva el resumen y visor de tres hojas de 0.6.4;
esta entrega incluye también esos archivos para mantener la continuidad desde 0.6.3.
No se registra 0.6.4 como validada sin tu confirmación expresa.

### Cambios y regla de interfaz

A partir de esta entrega **no se utilizarán nuevas secciones plegables**. Cuando una
sección necesite ocultarse, se ofrece un botón que abre un panel superpuesto sobre
la página actual. Los nueve casos existentes en la aplicación activa se sustituyen
por ese patrón. Las barras laterales y el botón para ocultar la UI de la sala siguen
siendo herramientas de la sala, no secciones plegables de formulario.

`PLEGABLES_SUSTITUIDOS.md` incluye la lista de ubicaciones y las comprobaciones.

«Gestionar retratos» abre una biblioteca con tarjetas, miniaturas, búsqueda y filtros
por tipo y uso. Muestra retratos personales y archivos subidos por la cuenta a campañas
que todavía dirige. La lista está autorizada en el servidor: otro usuario no obtiene
sus imágenes y transferir una campaña no permite conservar acceso a sus archivos.
Los filtros cubren retratos, mapas, portadas, escenas/handouts y otras imágenes;
se puede buscar por uso, campaña o identificador. Los archivos con referencias en
fichas, perfiles, solicitudes o escenas permanecen protegidos contra borrado.

En Importar personaje → Asignar destino, un retrato incrustado JPEG/PNG/WebP se toma
automáticamente del JSON: recorte central cuadrado, optimización WebP y subida privada
con indicador de progreso. No aparece «Encuadrar el retrato del JSON». Si deseas otro
encuadre, quita el automático y selecciona de nuevo la imagen mediante clic/arrastre;
ese flujo conserva el editor manual. Se elimina el botón externo «Quitar imagen elegida»
y se utiliza una papelera roja dentro de los márgenes superiores derechos del retrato.

En ese flujo, quitar el retrato automático sin referencias también solicita eliminar
su archivo preparado para liberar espacio. En los retratos existentes o compartidos,
la papelera desvincula la selección; el borrado definitivo se realiza desde Gestionar
retratos y sigue bloqueado si otra ficha lo utiliza. No se borra una imagen en uso.
Si cancelas una importación después de subir imágenes, puedes gestionar las cargas sin
uso en la biblioteca. Una subida cuyo resultado no se haya confirmado puede dejar una
reserva pendiente: se conserva el botón de reintentar la misma operación.

La importación de imágenes externas continúa deshabilitada: una URL del JSON no provoca
una descarga automática. Una imagen válida incrustada se procesa como imagen, no como
código. La ficha no se crea hasta confirmar el último paso de importación.

### Aplicación

1. Copia los archivos del ZIP incremental a la raíz del proyecto, respetando rutas.
   Mantiene los cambios de 0.6.4 aunque todavía no los hayas copiado por separado.
2. **No hay SQL nuevo, cambios de bucket ni variables de entorno nuevas.** No repitas
   migraciones anteriores. El nuevo catálogo es una ruta autorizada del servidor sobre
   las tablas y permisos ya existentes.
3. Ejecuta tú la compilación y tus comprobaciones. Para la regresión de biblioteca se
   entrega `tests/media-library.integration.js`: necesita servidor local y proyecto
   descartable de pruebas con SQL 001–014, Storage y `.env.test`. Nunca producción.

   ```bash
   node --env-file=.env.test --test tests/media-library.integration.js
   ```

   Comprueba aislamiento entre dos cuentas, imágenes de campaña, categorías y bloqueo
   de borrado de un retrato que esté en uso como avatar. El test crea datos descartables.
4. Revisa tus cambios, haz commit y push. Espera Ready en Vercel para ese commit y
   recarga la aplicación. El asistente no ejecuta tus commits ni despliegues.
5. Recorre la lista adjunta, prueba un JSON con retrato, uno sin imagen y otro con
   referencia externa; verifica la ficha que finalmente se crea.

El asistente solo realizó revisión estática y preparó la entrega. Compilación,
comportamiento visual, pruebas de servidor/Storage y validación final quedan pendientes.

Referencia consultada: [control de acceso a archivos privados en Supabase](https://supabase.com/docs/guides/storage/security/access-control).

### Lista de plegables sustituidos

| Nº | Plegable anterior | Ubicación para revisarlo | Botón nuevo |
|---|---|---|---|
| 1 | Gestionar retratos guardados | Selectores de retrato: personajes, NPC, importación y perfil | Gestionar retratos |
| 2 | Elegir un mapa de la galería | Crear escena → Mapa y nombre | Elegir un mapa de la galería |
| 3 | Elegir una imagen ya subida | Campaña → Editar → Portada | Elegir una imagen ya subida |
| 4 | Imágenes de esta campaña | Sala → Herramientas del GM → preparación de fondo/handout | Imágenes de esta campaña |
| 5 | Incorporar uno de mis personajes | Sala → Fichas/personajes | Incorporar uno de mis personajes |
| 6 | Puntos de golpe | Tablero → Colocar fichas → Ficha seleccionada | Puntos de golpe |
| 7 | Solicitudes y asignación de control | Tablero → Colocar fichas → Criaturas y control | Solicitudes y asignación de control |
| 8 | Historial de sesiones | Campaña → Sesión de campaña | Historial de sesiones |
| 9 | ¿Necesitas acceso o una nueva contraseña? | Pantalla de acceso | ¿Necesitas acceso o una nueva contraseña? |

Adicionalmente se retira **Encuadrar el retrato del JSON**: al llegar a Asignar
destino el retrato incrustado se prepara, recorta al centro, optimiza y sube
sin ese botón. En la esquina superior derecha del retrato aparece una papelera
roja para quitarlo y elegir otro. Los archivos externos del JSON siguen sin
descargarse automáticamente.


## Entrega 0.6.6 · Importación, historial y galerías (19/12/2026)

**Commit sugerido:** `feat: mejorar importacion historial y seleccion de imagenes`.
No se creó un commit ni se ejecutaron despliegues. La entrega es incremental sobre 0.6.5.

### Visor e importación

El visor de tres hojas tiene anchura propia de hasta 1480 px, limitada por la pantalla,
y elimina el límite general de diálogo de 520 px que estrechaba el formulario. Su cuerpo
se desplaza y los controles inferiores quedan en el flujo, sin tapar los campos.

En Confirmar importación se reemplaza el texto genérico por la opción de enviar una
solicitud de incorporación a campaña. Solo se enumeran las campañas activas de las que
la cuenta es miembro; si hay una, se selecciona automáticamente. Si hay varias, el
usuario debe escoger una. Se puede desmarcar la solicitud para importar únicamente a
la biblioteca personal. Si no hay campañas disponibles, la opción queda deshabilitada.

Crear el personaje y enviar la solicitud se ejecuta en **una misma transacción**, con
las mismas reglas del endpoint habitual de solicitudes. Se revalidan pertenencia y
campaña activa en el servidor. Un error no deja una ficha parcialmente importada.
El GM todavía debe aprobar: importar no incorpora al personaje automáticamente.
Los reintentos conservan la operación y no duplican personaje ni solicitud.

### Historial de sesiones

La lista se sustituye por tabla con columnas Sesión, Fecha y hora, Duración y Jugadores.
Se ordena de más nueva a más antigua; un título vacío muestra «Sesión N». La duración
se representa como horas:minutos (ejemplo 2:09), desde inicio hasta final, incluyendo las
pausas. No hay separadores sólidos entre filas/columnas; se usan tonos suaves alternos,
encabezado oscuro, márgenes internos, bordes redondeados y texto alineado a la izquierda.
Los textos largos terminan en puntos suspensivos y ofrecen su contenido completo al pasar
el puntero.

SQL 015 conserva una asistencia única por persona y sesión, aunque use varias pestañas
u ordenadores, salga o se limpien las señales temporales. Para la columna Jugadores se
cuentan quienes participaron como jugadores, sin contar al GM por dirigir. El denominador
es la cantidad de jugadores registrados al finalizar esa sesión, excluyendo al GM.

**Datos antiguos:** no existía historial permanente de asistencia y al finalizar se
borraban las conexiones. No se inventan cifras: «—/—» indica que no hay información;
«≥N/M» significa que se conocen al menos N asistentes, pero el registro es incompleto.
La migración aprovecha únicamente las señales que todavía existan. Las sesiones nuevas
iniciadas con 0.6.6 registran los datos completos. Si cambian los miembros durante una
sesión, asistentes históricos y miembros registrados al final pueden diferir.

### Galerías y selección por tipo

- Se elimina la combobox permanente de «Categoría de la nueva imagen». La categoría
  activa se elige mediante un solo botón de filtro. Una imagen pertenece a una categoría,
  y su uso como mapa/fondo/handout no agrega categorías automáticamente.
- La subida toma el filtro activo; cuando está activo «Todas», conserva la última
  categoría elegida o utiliza «Otras imágenes» inicialmente. El texto junto al área de
  subida indica cuál se asignará, sin otra combobox.
- Cada tarjeta muestra su categoría como etiqueta. Debajo de la miniatura aparecen el
  lápiz a la izquierda y la papelera a la derecha; los dos iconos tienen el mismo tamaño
  reducido. La combobox de categoría solo aparece al pulsar el lápiz. Cambiar su valor
  guarda la categoría; volver a pulsar el lápiz cancela la edición visible.
- En los paneles de selección se elige haciendo clic en la tarjeta o usando teclado;
  ya no hay un botón «Seleccionar» separado. Los botones de editar/borrar son acciones
  independientes y no seleccionan la tarjeta. Las imágenes en uso siguen protegidas.
- Los selectores de **portada solo muestran Portadas**; los de **mapa solo Mapas**;
  los de **retratos solo Retratos**; los de **fondos/handouts solo Escenas y handouts**.
  Las subidas nuevas de portadas se etiquetan como Portadas desde su creación.
- **Otras imágenes solo aparece en la galería principal de la campaña**. Si una imagen
  antigua quedó sin clasificar, utiliza allí el lápiz para asignarle una categoría antes
  de seleccionarla en otro lugar. No se reasignan automáticamente las imágenes antiguas
  por su uso, para respetar la clasificación manual.
- La biblioteca de perfil, personajes y NPC se limita a Retratos; los archivos personales
  de retrato conservan su tipo. La edición de categorías de archivos de campaña sigue
  requiriendo permisos de GM y una campaña no archivada.

Las notificaciones ahora duran **3 segundos**, y su barra inferior utiliza el mismo
plazo. Se conserva el cierre manual, la distinción verde/rojo y el progreso de cargas.

### Aplicar esta entrega

1. Si deseas una copia previa, créala usando la herramienta de tu versión actual antes
   de reemplazarla. Las copias nuevas de 0.6.6 requieren el esquema 15; se conserva la
   lectura de copias de esquemas 13 y 14.
2. Copia los archivos del ZIP sobre la raíz del proyecto respetando sus rutas. No borres
   los archivos restantes. La entrega no incluye secretos, .env, dependencias ni dist.
3. En Supabase → SQL Editor ejecuta **todo** `sql/015_historial_sesiones.sql` una vez,
   después de SQL 014. No repitas migraciones anteriores. Crea una tabla privada con RLS
   y permisos solo para el servidor; conserva sesiones, personajes e imágenes.
4. Comprueba en otra consulta:

   ```sql
   SELECT max(version) AS version_actual FROM vulkan_game.schema_versions;
   SELECT to_regclass('vulkan_game.encounter_attendance') AS tabla_asistencia;
   ```

   Deben aparecer **15** y la tabla. No continúes si SQL Editor informó un error.
5. **No hay nuevas variables de entorno**, cambios de bucket ni configuración adicional
   de Realtime. Compila y ejecuta tú las comprobaciones de la guía.
6. Revisa git status, crea tu commit y haz push. Espera Ready en Vercel para ese commit
   y recarga la aplicación para recibir el frontend nuevo.
7. Para probar asistencia completa, inicia una sesión nueva tras desplegar 0.6.6. Las
   sesiones iniciadas antes de la migración pueden conservar la marca de incompletas.

### Validaciones pendientes del usuario

- Abrir Ver Ficha desde un JSON y desde una solicitud de campaña: comprobar anchura,
  tres hojas, espaciado, scroll y cierre en escritorio y móvil.
- Importar con ninguna, una y varias campañas; desmarcar la solicitud y comprobar
  guardado solo personal. Con solicitud, comprobar que llega pendiente al GM y que
  aprobarla incorpora el personaje. Simular pérdida de conexión y reintentar sin duplicar.
- Iniciar sesión con GM y jugadores. Entrar desde dos pestañas del mismo jugador, salir
  y finalizar: contar una sola persona, conservar asistencia y registrar el total de
  jugadores inscritos al terminar. Comprobar títulos vacíos, duración y orden del historial.
- Revisar una sesión antigua: indicador de asistencia desconocida/incompleta, sin falsa
  cifra de cero. Pasar el puntero sobre celdas truncadas para ver el texto completo.
- Probar filtros de galería: solo un botón activo; categoría única por imagen. Editar
  con lápiz, cancelar abriendo/cerrando edición, borrar una imagen libre y comprobar
  que una referenciada no puede borrarse.
- Elegir tarjeta con clic y teclado. Verificar que editar/borrar no selecciona la tarjeta.
- Comprobar cada selector: portadas, mapas, retratos y escenas. «Otras imágenes» solo debe
  verse en la galería principal; reclasificar una allí y verificar que aparece en su selector.
- Comprobar avisos verdes/rojos con desaparición y barra de tres segundos.

Pruebas escritas/ampliadas, **no ejecutadas por el asistente**:

```bash
npm test
npm run test:encounters
npm run test:narrative
node --env-file=.env.test --test tests/import-request.integration.js
```

Los tests de integración requieren servidor y proyecto de base/Storage **descartables**
con SQL 001–015 y las cuentas de prueba existentes. Nunca uses producción. Incluyen
la asistencia de varias conexiones, solicitudes atómicas y categorías exclusivas.

Referencia de esquema consultada: [tablas de Supabase](https://supabase.com/docs/guides/database/tables).
La entrega se preparó con revisión estática; no se ejecutaron compilaciones, pruebas,
SQL, commits ni despliegues.


## 0.6.7 · Galerías, importador compacto y NPC personales

**19-12-2026.** Base 0.6.6 aplicada según el usuario. Esta entrega no se marca
validada: el asistente preparó los archivos y revisó su integración por lectura;
la compilación, pruebas, SQL, commit y despliegue corresponden al usuario.

### Cambios incluidos

- Todos los gestores compartidos de imágenes (campaña, retratos, portadas y mapas)
  muestran miniaturas mayores. Editar/eliminar usan controles cuadrados de 32 px,
  con iconos de 18 px y sin marco visible; conservan foco de teclado y descripción.
  Los filtros por una sola categoría y los selectores exclusivos de 0.6.6 continúan.
- El primer paso de importación JSON usa un dropfile 16:9, clic o arrastre,
  selección visible y límite de 32 MB. Notifica errores de selección/lectura/análisis;
  distingue «archivo leído» de «importación guardada», que solo se confirma después
  del servidor. Las notificaciones mantienen los **3 segundos**.
- El importador tiene altura limitada al viewport, contenido con scroll y pie de
  acciones fuera del área desplazable. El contenido se compacta al 70% mediante
  CSS `zoom`, que también ajusta el espacio de layout; los controles del pie
  conservan un área utilizable y no se reducen con ese contenido. El visor completo
  de tres hojas permanece independiente y amplio.
- Hover del 115% en tarjetas compartidas de campañas, personajes, NPC e imágenes.
  Se reserva espacio en galerías/carruseles y se eleva la tarjeta activa. En equipos
  sin hover no se exige esta interacción; con movimiento reducido se desactiva.
- «Mis mascotas y familiares» aparece **debajo de Mis personajes**. Crear, abrir,
  editar, consultar solicitudes y eliminar originales sin vínculos de campaña.
  La creación utiliza las mismas cuatro páginas del NPC; las estadísticas siguen
  siendo opcionales y las clasificaciones disponibles son Mascota y Familiar.
- Al terminar, se puede solicitar incorporación a una campaña de la cuenta. Si hay
  una sola se selecciona automáticamente; desde la sala se propone su campaña.
  También puede guardarse únicamente en la biblioteca y enviarse después desde
  «Editar / Enviar a campaña».
- El GM revisa en Solicitudes y asignación de control. Antes de aprobar no puede
  colocarse el token. Aprobar asigna control al solicitante; este puede colocar,
  mover y retirar el token desde Colocar fichas durante una sesión activa, igual
  que su personaje. Retirar un token no elimina el NPC de la biblioteca.

### Persistencia, permisos y límites

La biblioteca pertenece al UUID de la cuenta, no al nombre de usuario ni a un
personaje concreto. Enviar crea una **versión de campaña** con retrato, descripción
 y estadísticas para revisión. Editar el original personal no modifica una versión
ya aprobada, sus PG ni sus tokens. Para enviar una versión nueva a la misma campaña,
cancela antes una solicitud pendiente/rechazada; si ya fue aprobada, coordina con el
GM la retirada de esa versión. Se evita tener dos versiones del mismo original en
una campaña. El original puede enviarse a otras campañas.

Solo el propietario consulta/edita su biblioteca; ser GM o administrador no abre
bibliotecas ajenas. El GM sí accede a las versiones enviadas a su campaña. Los
retratos siguen privados y se protegen contra borrado mientras algún NPC personal,
perfil, personaje, versión de campaña o presentación los utilice. Borrar un original
sin vínculos conserva su imagen para gestionarla desde Retratos. No puede borrarse
un original mientras conserve solicitudes o versiones de campaña: cancela las
pendientes/rechazadas o pide al GM retirar las aprobadas. Las versiones de campañas
archivadas requieren que su GM reactive la campaña para modificarlas.

Límites: 100 NPC personales por cuenta, 20 solicitudes pendientes por cuenta y
campaña, ficha de NPC hasta 100 KB, mismos límites de imágenes y biblioteca existentes.
Las mascotas/NPC ya creados directamente dentro de campañas permanecen intactos;
SQL 016 no los convierte automáticamente en originales de la nueva biblioteca.
Los permisos y el flujo anterior de aprobación de criaturas existentes se conservan.

### Aplicación en Supabase y Vercel

1. Conserva el código 0.6.6 y una copia válida de tus datos. Si vas a usar el comando
   de respaldo anterior, hazlo antes de reemplazarlo: el nuevo creador de backups
   requiere esquema 16. No se ejecuta ningún borrado de datos antiguos en SQL 016.
2. En Supabase → SQL Editor comprueba que ya aplicaste SQL 015:
   `SELECT max(version) FROM vulkan_game.schema_versions;` debe devolver **15**.
   Si devuelve 16 y la tabla siguiente existe, no vuelvas a ejecutar la migración.
3. Abre `sql/016_npc_personales.sql`, copia **todo** y ejecútalo una sola vez.
   Crea `vulkan_game.personal_npcs`, su política privada para `vulkan_app` y el
   vínculo opcional de los NPC de campaña. El script conserva los existentes.
4. Comprueba:

   ```sql
   SELECT max(version) AS esquema FROM vulkan_game.schema_versions;
   SELECT to_regclass('vulkan_game.personal_npcs') AS biblioteca;
   SELECT column_name FROM information_schema.columns
   WHERE table_schema='vulkan_game' AND table_name='campaign_npcs'
     AND column_name='personal_npc_id';
   ```

   Resultados esperados: **16**, `vulkan_game.personal_npcs`, `personal_npc_id`.
5. Extrae el contenido del ZIP en la raíz de tu proyecto **0.6.6** respetando las
   rutas. Contiene solo archivos nuevos/modificados y esta guía acumulativa;
   no contiene `.env`, claves, dependencias instaladas ni `dist`.
6. Ejecuta tú la compilación y comprobaciones siguientes. Si están correctas,
   incorpora los archivos al repositorio conectado con Vercel y despliega la nueva
   revisión. Verifica que el deployment corresponda al código 0.6.7.
7. No hay nuevas variables de entorno, buckets, aumento de cuotas ni cambios de
   claves JWT, publicaciones o políticas de Realtime. Se reutilizan las credenciales
   y la conexión táctica existentes. No publiques la nueva tabla al cliente.
8. Los backups 0.6.7 incluyen automáticamente la tabla personal y siguen admitiendo
   archivos de respaldo de esquemas 13–16. Después de restaurar uno anterior,
   aplica las migraciones posteriores correspondientes antes de usar 0.6.7.

### Comprobaciones para el usuario

**Compilación y regresión:** `npm run build` y `npm test` en el proyecto completo.
No se ejecutaron por el asistente. No se cambian dependencias.

**Permisos y aprobación:** se incluye `tests/personal-npcs.integration.js` para tu
servidor local y BD/Storage **descartables**, con SQL 001–016 y las cuentas distintas
TEST_GM/TEST_PLAYER existentes. Requiere el guard existente
`VULKAN_TEST_ISOLATED=YES` y `APP_ORIGIN` en `http://127.0.0.1:...` de `.env.test`.
Ejecuta tú: `node --env-file=.env.test --test tests/personal-npcs.integration.js`.
No apunta a producción y crea una campaña de prueba que queda para inspección.
Cubre rollback cuando falta membresía, aislamiento de biblioteca, tipos permitidos,
idempotencia, versiones, protección de retratos, snapshots, aprobación y colocación/
movimiento/retirada del token. El test de contenedor de backups usa ahora esquema 16.

**Interfaz:** a 1366×768 y 1920×1080, comprueba todos los pasos de importación con
fichas largas, scroll y pie siempre visible; importación JSON válida y dañada,
notificaciones de lectura y guardado; seleccionar imágenes sin pulsar los iconos;
miniaturas grandes, botones cuadrados, hover del 15% y movimiento reducido.

**Partida:** crea mascota y familiar desde Mis personajes, uno sin campaña y otro
con solicitud. Comprueba persistencia al recargar/cambiar de nombre de usuario;
GM ve la solicitud pero otro jugador no puede consultar la biblioteca. Aprueba y
coloca/mueve/retira su token desde la cuenta del solicitante. Cancela una solicitud
pendiente desde la ficha personal. Comprueba que editar el original no cambie una
versión aprobada y que un retrato compartido no se borre al eliminar otro personaje.

Fuentes de comportamiento utilizadas: documentación oficial de
[Supabase Tables](https://supabase.com/docs/guides/database/tables) y
[MDN CSS zoom](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/zoom).


## 0.6.8 · Importación visible y loader con paleta de llama

**19-12-2026.** El usuario confirma que 0.6.7 funciona. Se registra esa validación
como suya. Esta corrección está preparada para su compilación y pruebas; el
asistente no ejecutó la aplicación, JavaScript, tests, SQL ni despliegues.

### Corrección y comportamiento

El progreso solo se construía dentro de la rama de importación de mesas, por lo
que el personaje no tenía loader al confirmar. Además, el panel se cerraba justo
al confirmar, sin una pantalla de resultado estable. Ahora el progreso se crea
para ambas importaciones y acompaña lectura/análisis del JSON y guardado final.

- Al pulsar Siguiente desde el archivo JSON aparece el loader y el texto de lo
  que se está haciendo. Cuando no existe porcentaje de avance medido, el progreso
  es indeterminado: no se simula un porcentaje ni una velocidad de red.
- Validar un archivo muestra «Archivo JSON leído correctamente» y check verde.
  Esto significa que está listo para revisar; todavía no se ha creado el personaje.
- Al confirmar aparece «Importando ficha de personaje…» y luego espera de la
  confirmación del servidor. Solo tras su respuesta exitosa aparece la notificación
  verde «Importación exitosa» y el check verde persistente, o «Importación exitosa
  y solicitud enviada» si también se solicitó incorporación a campaña.
- El resultado queda visible hasta pulsar **Finalizar**, que cierra el panel y
  actualiza la biblioteca. Ya no se oculta inmediatamente al terminar de guardar.
  Finalizar no vuelve a importar la ficha. Escape tras el éxito hace lo mismo.
- Si falla, el loader se reemplaza por X roja y una notificación roja con la etapa
  y el error. Cuando el resultado de red no está confirmado, se conserva la misma
  operación para reintentar sin crear duplicados. Los controles siguen en el pie
  visible del importador.
- El loader compartido mantiene sus puntos y ondas de la referencia de
  [Li-Deheng](https://uiverse.io/Li-Deheng/bright-firefox-37), ahora ordenados desde
  **rojo oscuro #8b1320**, **naranja #f56a19**, hasta **amarillo intenso #ffe11a**.
  Se aplica a todos los usos del componente: imágenes, recortes, portadas, mapas,
  campañas e importaciones. Se conserva movimiento reducido.
- El componente compartido muestra check verde al completar y X roja al fallar.
  Los éxitos de imágenes se ocultan después de mostrar brevemente la confirmación;
  el resultado de importación permanece hasta Finalizar.
- Las notificaciones emergentes conservan su duración de **3 segundos** y barra
  decreciente. La pantalla con el check sigue visible después de que desaparezcan.

### Aplicar y comprobar

1. Base: proyecto 0.6.7 con SQL 016 ya aplicado. Extrae el ZIP en la raíz respetando
   rutas. Incluye únicamente archivos nuevos/modificados y esta guía acumulativa.
2. No hay nuevas dependencias, SQL, variables de entorno, cambios de buckets,
   cuotas ni Realtime. Se mantienen tus configuraciones.
3. Ejecuta tú `npm test` y `npm run build`. Se incluye
   `tests/feedback-progress.test.js` para comprobar progreso indeterminado, check
   persistente, popup de éxito/error, X roja, reintento y cancelación del temporizador
   anterior al empezar una nueva operación. El asistente no lo ejecutó.
4. Prueba un JSON válido: el loader debe aparecer al leer, la confirmación de
   lectura debe ser visible y el panel debe continuar con la revisión resumida.
5. Confirma: debe aparecer el loader durante la espera, luego check y notificación
   verde; la pantalla debe permanecer hasta Finalizar. Pulsa Finalizar varias veces:
   solo debe cerrar/actualizar una vez y la ficha solo debe existir una vez.
6. Prueba JSON dañado, fallo de lectura/validación y fallo de red al confirmar:
   X roja y notificación con el error; reintenta sin duplicados cuando el servidor
   aún no haya confirmado el resultado. Revisa también importación con solicitud.
7. Prueba una subida de imagen y un recorte: primer punto rojo oscuro, segundo
   naranja y tercero amarillo; check o X al completar. Comprueba movimiento reducido.
8. Si las comprobaciones son correctas, incorpora los archivos al repositorio y
   actualiza Vercel. La entrega sigue pendiente de validación hasta tus resultados.


## 0.6.9 · Escenas, imágenes en uso y puntos de golpe

**20-12-2026, America/Manaus.** Base: 0.6.8 aplicada según las capturas del usuario.
Se entrega la corrección para sus pruebas, sin atribuir validación al asistente.
No se ejecutaron la aplicación, JavaScript, tests, SQL, commits ni despliegues.

### Importación y escenas preparadas

El bloque verde «Archivo válido» y el espacio que ocupa desaparecen juntos después
de **3 segundos**. Cambiar de paso, volver atrás o cerrar cancela su temporizador.
La confirmación final de importación conserva su check hasta Finalizar, como en
0.6.8; no se confunde un JSON analizado con una ficha ya guardada.

Preparación de escenas ahora muestra una galería de **todas las escenas guardadas**
de esa campaña: mapas tácticos, fondos y handouts, usados o sin usar. Las más
recientes aparecen primero y se identifica la compartida. Clicar una tarjeta abre
su preview. Crear escena conserva el asistente de cinco pasos. Solo el GM accede
a la preparación privada; los jugadores reciben únicamente lo que ya se publique.

### Eliminar imágenes de campaña en uso

La papelera de la galería de campaña ya no se desactiva porque una imagen esté en
uso. Abre la confirmación con preview y lista de usos exactos. El panel permite
actualizar esa lista y resolver cada uso en otro panel:

- **Escena táctica:** sustituir su mapa por otro de la categoría Mapas, o eliminar
  esa escena. Si se elimina, se retira de la mesa si estaba activa, se vuelve al
  modo narrativo y se eliminan sus tokens/trazos y enlaces entrantes. Los originales
  de personajes y NPC no se eliminan. Si se sustituye, se conserva la escena y la
  cuadrícula; sus centros de tokens y puntos de trazos se adaptan proporcionalmente
  a las dimensiones nuevas. Conviene comprobar el encuadre al terminar.
- **Fondo o handout:** sustituir su imagen, o eliminar la preparación. Si estaba
  publicada, se actualiza o retira también la presentación compartida. Los handouts
  de NPC usan el selector de retratos.
- **Portada de campaña:** sustituir la portada o elegir un color sólido, un gradiente
  de dos colores o uno de tres. El fondo queda persistido en la tarjeta. Se conserva
  al editar título/descripción; cambiar explícitamente su color en Editar campaña
  lo convierte en fondo sólido.
- **Retrato de NPC:** elegir o subir un retrato de reemplazo; no se borra su ficha.
  Si el mismo retrato también aparece en una preparación independiente, esta se
  muestra como otro uso para resolverla.
- **Estado publicado independiente:** se muestra su referencia para sustituirla.
  El mapa compartido enlazado a una escena se resuelve desde esa escena táctica.

Las sustituciones ofrecen tarjetas de la categoría correspondiente y dropfile
para una imagen nueva; no se mezcla la selección de mapas, retratos y portadas.
**Eliminar imagen** se habilita cuando ya no quedan usos. El servidor comprueba
otra vez las referencias antes de borrar el objeto mediante Storage API. Se
mantienen la confirmación explícita, versiones y reintentos de la misma operación;
no se ignoran referencias para dejar escenas rotas. El flujo también se reutiliza
si una imagen de campaña aparece en un gestor de imágenes de cuenta.

Esta resolución corresponde a imágenes de campaña administradas por su GM.
Los retratos personales de cuentas/personajes siguen protegidos por sus permisos
y vínculos propios; no se permite al GM borrar una biblioteca personal ajena.

### NPC, clasificación y tarjetas del tablero

La galería de la campaña muestra primero NPC no hostiles, aliados, mascotas y
familiares; en una fila inferior separada muestra **Enemigos**. Continúan las
fichas opcionales, controles y aprobación existentes.

Nueva clasificación **Común**, para personajes que no son aliados ni enemigos.
Los chips del panel de fichas son: Enemigo rojo, Aliado azul, Común morado,
Familiar dorado y Mascota rosa. Los fondos de presentación conservan la paleta
oscura previamente definida; la nueva distinción de colores corresponde a chips.
Los jugadores siguen creando únicamente mascotas/familiares personales, aunque
el GM puede asignarles el control de otros NPC aprobados.

Las tarjetas del panel usan retratos de NPC de **115 px**, 2,5 veces los 46 px
anteriores en escritorio. Nombre y ojo de Visible/Invisible comparten fila; debajo
aparece el chip y la descripción. Ficha, Handout y Editar son iconos sin marco;
Eliminar queda al final, rojo, dentro del margen y con el doble de separación.
Las fichas de personaje también tienen icono para abrir su ficha. Se conservan
etiquetas accesibles, tooltips, aprobación y confirmación al eliminar.

### PG por doble clic

Colocar fichas mantiene Tamaño en casillas y **Visible** en la misma fila. Se retira
el botón de PG de ese panel. Doble clic sobre un token propio/controlado —o Enter
con el token enfocado— abre el panel de PG. El GM puede abrir el de todos los tokens.
El panel incluye barra con actuales/máximos, temporales y tres entradas:

- **Daño recibido:** una cantidad positiva resta PG. Primero absorben el daño los
  temporales y el resto reduce los actuales, con mínimo cero.
- **Curaciones:** suma a los actuales hasta sus máximos.
- **Puntos de golpe temporales:** suma a los temporales; no genera anuncio en chat.

Introducir una cantidad y pulsar Enter o salir del campo la aplica automáticamente,
sin botón adicional. No se aplica cada dígito mientras se escribe «10» para evitar
restar accidentalmente «1» y después «10». La barra se actualiza tras confirmar.
Los PG máximos deben existir y ser mayores que cero; si no hay actuales definidos,
se toma el máximo como punto inicial. El formulario impide guardar valores
negativos, decimales o más de 99999 por operación. Cambiar PG requiere sesión
activa y no pausada. En la cabecera izquierda están los iconos de Ver ficha y Cerrar.

El servidor crea entradas de **Sistema** como «Bandido recibió 10 puntos de daño»
o «Bandido se curó 10 puntos», sin añadir actuales, máximos o una fracción de vida.
La curación informa el incremento efectivo. Los temporales no publican nada.
Un token oculto genera un aviso privado para el GM que lo cambió, para no revelar
su existencia. Estos avisos del sistema no se pueden editar ni borrar y los
clientes no pueden fabricar la marca de sistema desde el envío normal de chat.
Los reintentos conservan el ID de operación para no aplicar dos veces el daño.

**Permisos:** el servidor conserva el control por UUID y aprobación. El GM consulta
las fichas de la campaña; los jugadores solo la suya y los NPC aprobados que les
estén asignados. El doble clic no abre PG de otro jugador ni de una criatura ajena.
El endpoint vuelve a comprobar control, versión, membresía y token en el tablero
activo; ocultar un botón no es la protección. Revocar el control cierra el editor
y elimina el acceso a su hoja completa. No reaparecen barras de vida sobre tokens;
la información de otros sigue limitada a los estados de salud ya establecidos.

### Aplicar SQL 017 y desplegar

1. Conserva código 0.6.8 y respaldo válido antes de reemplazar archivos. El creador
   de backups nuevo requiere esquema 17; el anterior puede usarse antes de migrar.
2. En Supabase → SQL Editor comprueba:

   ```sql
   SELECT max(version) AS esquema FROM vulkan_game.schema_versions;
   ```

   Debe ser **16** antes de esta actualización. Si ya es 17, no repitas el script.
3. Copia y ejecuta completo `sql/017_escenas_medios_pg.sql` una vez. Amplía las
   clasificaciones permitidas, añade el fondo de gradiente opcional a campañas y
   la marca de mensajes del sistema y su color neutro reservado. Mantiene intactos los
   ocho colores de jugadores y el carmesí exclusivo del GM. No elimina datos antiguos
   ni modifica sus PG.
   No crea tablas públicas ni cambia las políticas RLS privadas existentes.
4. Comprueba:

   ```sql
   SELECT max(version) AS esquema FROM vulkan_game.schema_versions;
   SELECT table_name, column_name FROM information_schema.columns
   WHERE table_schema='vulkan_game'
     AND ((table_name='campaigns' AND column_name='card_gradient')
       OR (table_name='chat_messages' AND column_name='is_system'));
   SELECT conname, pg_get_constraintdef(oid)
   FROM pg_constraint WHERE conrelid IN
     ('vulkan_game.campaign_npcs'::regclass,'vulkan_game.narrative_scenes'::regclass)
     AND conname IN ('campaign_npcs_classification_check',
                     'narrative_scenes_npc_classification_check');
   ```

   Esperado: **17**, ambas columnas y ambas restricciones con **common** permitido.
5. Extrae este ZIP en la raíz del proyecto 0.6.8, respetando rutas. Contiene solamente
   archivos nuevos/modificados, pruebas y la guía acumulativa. No contiene `.env`,
   claves, dependencias instaladas, archivos de usuarios ni `dist`.
6. Ejecuta tú la compilación y las pruebas de las secciones siguientes. Luego
   incorpora los archivos al repositorio y actualiza el despliegue de Vercel.
7. **No hay variables de entorno, buckets ni configuración de Realtime nuevos.**
   Se reutilizan los endpoints privados y la actualización de sala existentes.
8. Los backups nuevos admiten archivos de esquemas 13–17 e incluyen las columnas
   nuevas. Al restaurar uno anterior aplica las migraciones posteriores antes de
   ejecutar 0.6.9. No se valida una restauración sin realizarla en tu entorno aislado.

### Compilación y regresión

Ejecuta `npm test` y `npm run build` en el proyecto completo. No se han ejecutado por
el asistente ni se cambiaron dependencias. Los nuevos tests unitarios cubren:

- `tests/hp-changes.test.js`: daño, absorción de temporales, límites de curación,
  inicialización, permisos, avisos sin totales y temporales sin anuncios.
- `tests/campaign-media-usage.test.js`: versiones, validación de colores/categorías
  y retirada de estado/enlaces antes de eliminar una escena.
- `tests/npc-rules.test.js`: incorpora Común a las clasificaciones y al control de
  hojas aprobadas, conservando el aislamiento de estadísticas.
- `tests/backup-container.test.js`: contenedor con esquema 17.

### Integración con Supabase y Storage

Se incluye `tests/revision069.integration.js` para BD/Storage **descartables** con
SQL 001–017, servidor en `http://127.0.0.1:...`, cuentas TEST_GM/TEST_PLAYER distintas
y el guard existente `VULKAN_TEST_ISOLATED=YES` en `.env.test`. Ejecuta tú:
`node --env-file=.env.test --test tests/revision069.integration.js`.
No debe usarse contra producción. Crea una campaña y activos que quedan para
inspección, comprueba reemplazo de retrato, eliminación de imagen ya liberada,
portada con gradiente, escenas usadas/sin usar, permisos, idempotencia de daño,
privacidad de hojas y avisos. El asistente no ejecutó esta prueba.

### Validación visual y de partida

- JSON válido: el bloque verde desaparece a los tres segundos y no deja un hueco.
- Escenas: crear dos, usar una, verificar ambas en la galería y abrir sus previews.
- Imágenes: preview y lista de usos; reemplazar retrato; sustituir/eliminar escena;
  portada sólida, gradiente de dos y tres colores; resolver todos los usos; borrar
  y confirmar reducción de cuota. Probar un uso modificado desde otra pestaña.
- Panel de fichas: chips, separación de enemigos, márgenes e iconos con tooltips;
  retrato grande y acciones peligrosas separadas.
- PG: GM, dos jugadores y criaturas asignadas. Solo el GM abre todas; un jugador
  no abre hojas ni PG ajenos. Recibir daño, curar, sumar temporales y reintentar un
  fallo de red sin aplicar dos veces la cantidad. Confirmar avisos sin máximos y
  que los temporales no anuncien nada. Un enemigo oculto no debe anunciarse a otros.
- Mantener scroll, mano, zoom, medición, niebla, carga progresiva, movimiento de
  varios tokens y el chat funcionando sin recargar la página completa.

Se mantiene el borrado mediante la
[Storage API de Supabase](https://supabase.com/docs/guides/storage/management/delete-objects),
no mediante borrados SQL de objetos del bucket. La validación funcional y visual queda
pendiente de tus resultados.


## 0.6.10 · Inicio, permisos y combate

**20/12/2026.** El usuario confirmó que la entrega anterior estaba aplicada y solicitó
estas mejoras. Esta entrega está preparada para sus pruebas; el asistente no ha
compilado, iniciado la aplicación, ejecutado pruebas, aplicado SQL ni desplegado.
Los apartados anteriores se conservan como historial; este apartado determina cómo
aplicar 0.6.10 sobre 0.6.9.

### Inicio y tarjetas

- Inicio es ahora el destino después de iniciar sesión, con enlace propio en el header.
- Mis personajes muestra tres accesos rápidos, ocupados por los personajes más recientes.
  Los huecos son tarjetas vacías: al pasar el puntero o enfocar con teclado aparece +.
  En pantallas táctiles el + permanece visible. Los tres accesos no limitan la biblioteca.
- Un hueco abre el importador existente: dropfile JSON, pasos, revisión resumida,
  retrato automático y solicitud opcional a campaña. Crear personaje, arriba a la derecha,
  abre el creador existente; Siguiente y Cancelar permanecen en el pie.
- Campañas activas muestra las campañas no archivadas con sus tarjetas habituales.
  Tanto aquí como en Campañas se indica la sesión abierta y el modo Narrativa/Táctico.
  Una sesión pausada se identifica como pausada; no se anuncia como activa.
- Los iconos de edición y papelera se muestran sin fondo ni borde sólido y mantienen
  nombre accesible y tooltip. Los botones finales de confirmación conservan su texto:
  es necesario distinguir claramente la acción destructiva de Cancelar.
- Cada preparación de escena tiene edición y eliminación con confirmación. El editor
  permite nombre/imagen y cuadrícula en mapas, o título/descripción/imagen en fondos
  y handouts. Conserva el creador de escenas de cinco pasos. Eliminar un mapa retira
  sus fichas colocadas, dibujos y preparación, pero conserva personajes, NPC y archivos
  de imagen originales. Si estaba publicado, se retira de la mesa.

### Campaña según el rol

El jugador ve Sesiones/historial y Fichas incorporadas. Las tarjetas incorporadas
muestran retrato, nombre, chip del propietario, clase, nivel y descripción. Los demás
datos no se incluyen en esa lista. Solo DM/propietario pueden abrir una ficha completa;
al clicar una tarjeta ajena se muestra la explicación y no se abre la ficha.

Compartidos, solicitudes/decisiones, preparación de escenas, NPC, traslado de mesa,
galería, integrantes e invitaciones quedan en la vista del DM. Se conservan las
acciones personales de entrar/salir y aceptar o rechazar una propuesta explícita de
dirección: recibir una propuesta no concede permisos antes de aceptarla.

La restricción también existe en las respuestas del servidor. La ficha completa y el
NPC por identificador requieren propiedad/control o rol DM; ocultar un botón no es
la única protección. Los NPC aprobados asignados a un jugador siguen accesibles para
ese controlador. Que un enemigo sea visible en el mapa no permite abrir su ficha.

### Barra y herramientas de sala

| Herramienta | DM | Jugador |
| --- | --- | --- |
| Sesión y modo Narrativa/Táctico | Sí, primer icono | No |
| Chat | Segundo icono | Primer icono |
| Abrir/cerrar panel y minimizar | Debajo del chat | Debajo del chat |
| Fichas y colocar fichas | Todas las autorizadas en campaña | Personajes propios y NPC aprobados asignados |
| Fondos, handouts, niebla, escenas/mapas, notas | Sí | No |
| Dibujo y formas | Crear y borrar cualquiera | Crear y retirar trazos propios |
| Mano y medición | Sí | Sí |
| Combate | Sí | Solo responde su iniciativa y ve turno público |
| Salir | Último icono | Último icono |

Se elimina Crear personaje dentro de la sala. Se conservan la biblioteca, creación
fuera de la sala y aprobación de mascotas/familiares.

Mano y Medición comparten un panel con dos iconos mutuamente excluyentes. El clic
derecho selecciona Mano y permite desplazar la vista. Con Mano, el clic izquierdo
arrastra una ficha controlable o desplaza el fondo. Medición permite metros, pies o
casillas, conservando el tamaño y equivalencia configurados para la escena.

Dibujo incorpora un borrador de DM de 1–512 px. Arrastrarlo elimina los dibujos y
formas que toca, incluidos los de otros usuarios. Elimina cada objeto completo;
no recorta parcialmente una forma ni actúa sobre la niebla. El borrado de niebla
continúa siendo una herramienta distinta. Se conservan zoom, sincronización de
fichas/trazos y ausencia de scrollbars visibles del diseño anterior.

### Combate e iniciativa

1. Inicia/reanuda la sesión, muestra un mapa táctico y coloca las fichas participantes.
2. Abre Combate e Iniciativa. Se incluyen los personajes que están colocados en el
   mapa activo. Selecciona los NPC participantes; por defecto se marcan los enemigos.
   Los NPC no colocados no entran en esta selección.
3. Con Iniciativa automática activada, el servidor lanza d20 + Destreza de cada NPC.
   Esos dados, modificadores, resultados y el orden completo son privados del DM.
4. Cada propietario recibe un panel para sus personajes: modificador de Destreza
   editable, Ventaja/Desventaja excluyentes y Lanzar d20. Con varios personajes se
   solicita cada uno. Más tarde permite apartar el panel y volver con Lanzar iniciativa.
   No puede lanzar por personajes ajenos, ni repetir un resultado ya confirmado.
5. Cada tirada de personaje aparece en chat con la etiqueta Iniciativa. Los dados
   se generan en el servidor. Reintentar la misma operación no duplica resultados
   ni mensajes. Una respuesta sin confirmar conserva su identificador de reintento.
6. El DM espera las tiradas o retira participantes ausentes y pulsa Iniciar combate.
   El orden automático es resultado descendente; los empates usan Destreza y después
   la posición estable. No se inicia automáticamente al llegar la última tirada.
7. Si desactivas Iniciativa automática, no se lanzan dados ni se abren solicitudes.
   Usa Subir/Bajar para ordenar manualmente las fichas; así puedes colocar al dragón
   primero y al grupo detrás sin depender de los resultados. Luego inicia el combate.
8. Siguiente turno es siempre una acción del DM. Marcar fuera de combate retira una
   entrada del orden sin borrar NPC/personaje, mover su ficha ni modificar sus PG.
9. Rondas completadas empieza en 0. Volver al primer integrante tras recorrer la lista
   suma una ronda. El reloj muestra seis segundos por ronda: 6 rondas = 0:36.
10. La ficha en turno tiene halo del color asociado. En turnos de personaje todos ven
    el indicador superior; su propietario lo ve más brillante. Un NPC oculto no filtra
    su nombre ni genera un indicador público de turno.
11. Recargar conserva el combate. Pasar a Narrativa oculta halo/avisos y bloquea
    acciones hasta volver al mismo mapa. Cambiar/eliminar el mapa activo o terminar
    la sesión finaliza el combate anterior. Retirar una ficha evita que bloquee el turno.
12. Para reiniciar una iniciativa existente, el DM debe confirmar el reinicio. La lista
    anterior se sustituye; las tiradas ya publicadas permanecen en el historial.

El estado de combate se consulta en segundo plano cada dos segundos y se actualiza
sin recargar la página. Las posiciones y dibujos conservan su canal Realtime existente.
No se publican tablas privadas de combate mediante Supabase Postgres Changes.

### Aplicar SQL 018 y actualizar

1. Conserva el código 0.6.9 y una copia de la base/Storage antes del cambio. Si utilizas
   la herramienta de copias 0.6.9, haz esa copia antes de aplicar SQL 018.
2. Extrae este ZIP sobre una copia de tu proyecto 0.6.9, respetando rutas. Es incremental:
   no borres archivos que no vienen incluidos. Incluye código cliente/servidor,
   migración, pruebas y esta guía acumulativa.
3. En el proyecto Supabase correcto, abre SQL Editor → New query. Copia íntegro
   `sql/018_inicio_combate.sql` y ejecútalo una sola vez. Requiere SQL 017 y se aplica
   en una transacción. No ejecutes únicamente las últimas líneas.
4. Verifica con esta consulta:

```sql
SELECT
 (SELECT max(version) FROM vulkan_game.schema_versions) AS ultima_migracion,
 to_regclass('vulkan_game.combats') AS tabla_combates,
 to_regclass('vulkan_game.combat_entries') AS participantes,
 EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema='vulkan_game' AND table_name='chat_messages'
    AND column_name='is_initiative'
 ) AS columna_iniciativa;
```

   Debe devolver 18, las dos tablas y true. Las tablas nuevas tienen RLS y solo
   acceso del rol servidor `vulkan_app`; no añadas políticas anon/authenticated ni
   las publiques en Realtime. Si indica que 018 ya está aplicada, verifica esta
   consulta antes de volver a ejecutar nada.
5. No añadas variables de entorno. No cambies JWT, buckets, tamaño máximo de carga,
   dependencias ni configuración de Realtime por esta entrega.
6. Compila y ejecuta las pruebas en tu entorno local/descartable. Pruebas que escriben
   datos requieren una base aislada, Storage de prueba, servidor localhost y SQL
   001–018; nunca apuntes `.env.test` a producción.
7. Cuando hayas validado, sube los archivos al repositorio conectado a Vercel y
   actualiza el despliegue de cliente y servidor juntos. Si los subiste con Git,
   comprueba el commit del despliegue nuevo; Redeploy de un despliegue antiguo
   vuelve a desplegar ese código antiguo y no incorpora estos archivos.
8. Espera Ready y abre la URL de Production. Comprueba que aparece Inicio y prueba
   dos cuentas simultáneas, DM y jugador. Cierra pestañas antiguas y vuelve a cargar
   para no mezclar cliente anterior y servidor nuevo.

SQL 018 añade tablas/columna y conserva fichas e imágenes anteriores. Para retroceder
el código puede volver a 0.6.9 sin borrar las tablas nuevas; no elimines datos de
combate como método de rollback. La herramienta de copias 0.6.10 crea copias del
esquema 18 y conserva lectura de contenedores de versiones anteriores admitidas.

### Comprobaciones preparadas, pendientes de ejecución

Pruebas unitarias nuevas: `tests/combat.test.js` y `tests/eraser.test.js`. Cubren
fórmulas, ventaja/desventaja, orden automático/manual, vuelta/rondas, proyección
privada de NPC y geometría/permisos del borrador. Se amplía la prueba de cámara
para botón derecho. Las pruebas narrativas y 0.6.9 se adaptan al contrato nuevo:
un NPC ajeno ya no devuelve una ficha pública breve; devuelve 404.

Prueba integrada nueva: `tests/revision0610.integration.js`. Crea datos descartables,
comprueba metadatos públicos sin estadísticas, edición/borrado de escena, permisos,
tiradas privadas/públicas, reintento idempotente, orden manual, seis rondas, turno
oculto y cierre de sesión. Conserva los datos para inspección.

Comandos para ejecutar tú, desde la raíz del proyecto completo:

```bash
npm test
npm run build
node --env-file=.env.test --test tests/revision0610.integration.js
node --env-file=.env.test --test tests/revision069.integration.js
npm run test:narrative
npm run test:tactical
```

Mantén las credenciales de prueba existentes y `VULKAN_TEST_ISOLATED=YES` solo en el
entorno descartable. Ejecuta pruebas integradas de una en una: las campañas/sesiones
se crean en la misma base y las pruebas anteriores pueden exigir no tener sesiones
abiertas de otras ejecuciones.

### Revisión visual y funcional del usuario

- Inicio en escritorio/móvil: tres accesos del mismo tamaño, + por hover/foco, flujo
  JSON y Crear personaje, pie visible, tarjetas y chip de modo correcto al cambiarlo.
- DM/jugador en la misma campaña: dos secciones públicas para jugador, chip del
  propietario, aviso al clicar una ficha ajena y ausencia de paneles privados.
- Sala: orden de iconos, cierres independientes, scroll sin barra visible, permisos,
  Mano sobre mapa/ficha, clic derecho y mediciones en las tres unidades.
- Dibuja simultáneamente con dos cuentas; el jugador no elimina trazos ajenos y el
  pincel DM elimina formas de ambos sin tocar niebla.
- Dos o más jugadores con iniciativas distintas, ventaja/desventaja, NPC oculto,
  turnos manuales, propietario brillante/otros opacos, KO y ficha retirada.
- Recarga durante combate: conserva orden/ronda. Cambia a Narrativa y regresa al
  mismo mapa; luego cambia de escena y comprueba que finaliza el combate anterior.
- Edita y elimina una preparación sin uso y otra publicada; comprueba confirmación,
  conservación de imágenes originales y acceso denegado desde la cuenta jugador.
- Usa teclado, zoom de navegador, reducción de movimiento y varios tamaños de
  pantalla. Comprueba que ninguna acción iconográfica pierde nombre o tooltip.

**Estado:** inspección estática de rutas, archivos y empaquetado a cargo del asistente;
compilación, pruebas, inspección visual en navegador, SQL y despliegue pendientes del
usuario. Esta entrega no se declara validada en producción.


## 0.6.11 · Carga de sala y escenas eliminadas

**20/12/2026.** El usuario aplicó 0.6.10 e informó que, al entrar en una sala,
aparecía `nboardDirty is not defined`, con el panel Escenas tácticas vacío después
de eliminar preparaciones duplicadas, incluida posiblemente la compartida.

### Causa y corrección

Al retirar el creador de personajes dentro de la sala en 0.6.10, una sustitución
de texto alteró también la expresión de borradores de NPC. Quedó `nboardDirty`,
un identificador inexistente, en vez de las dos comprobaciones independientes
`npcDirty || boardDirty`. No era un error SQL. La excepción interrumpía el flujo
de inicialización antes de que el tablero pudiera cargar y mostrar el selector.

0.6.11 restaura ambas comprobaciones. Conserva la protección de borradores de NPC,
configuración del tablero, notas, chat, medios, combate y operaciones pendientes.
No se desactiva la comprobación de cambios para ocultar el error.

También corrige dos estados del panel táctico:

- Si ya no hay escena seleccionada, se limpia su configuración anterior y se oculta
  ese formulario. La lista sigue mostrando las preparaciones que quedan.
- Si una preparación abierta fue eliminada desde otra pestaña/panel, el 404 de esa
  selección hace limpiar la selección y volver a consultar la lista sin el identificador
  eliminado. Si el error persiste sin esa selección, se comunica como antes; no se
  ignoran los errores de acceso a la campaña.

Se añade un mensaje explícito para elegir una escena preparada y compartirla con
Mostrar a la mesa. No se activa otra escena automáticamente: el DM elige cuál mostrar.

La eliminación desde Preparación de escenas en 0.6.10 solo elimina la preparación
elegida, sus fichas colocadas y trazos asociados; conserva las otras preparaciones
y los archivos originales. Si era el mapa compartido, retira ese mapa y vuelve a
Narrativa. Esta corrección no recupera preparaciones eliminadas intencionalmente
ni confirma el contenido de tu base; corrige la carga y la selección de las restantes.

### Aplicación sobre 0.6.10

1. Extrae este ZIP sobre tu proyecto 0.6.10 y conserva los archivos que no vienen
   incluidos. Incluye dos archivos de interfaz, versión/lock, pruebas y esta guía.
2. No ejecutes SQL nuevo ni repitas SQL 018. No cambies variables, JWT, Realtime,
   bucket o dependencias.
3. Ejecuta tus comprobaciones y reconstruye la aplicación. Actualiza el repositorio
   conectado a Vercel y comprueba que el despliegue Ready corresponde al código nuevo.
   Redeploy de un commit anterior no incorpora estos archivos.
4. Recarga la pestaña para reemplazar el cliente anterior. Entra como DM en la sala
   y abre Escenas y mapas tácticos. En Preparación privada del GM elige una de las
   escenas restantes.
5. Con la sesión iniciada/reanudada, pulsa Mostrar a la mesa. Esa acción convierte
   la selección en el mapa compartido y pasa a modo Táctico. Si no hay sesión, inicia
   una desde Sesión y modo de sala; si está pausada, reanúdala.
6. Si esa lista queda realmente sin entradas después de cargar correctamente,
   comprueba la galería Preparación de escenas de esa misma campaña. Solo los mapas
   tácticos aparecen en el selector táctico; los fondos narrativos y handouts tienen
   sus paneles propios. No es necesario volver a subir las imágenes para corregir el
   error de identificador.

### Comprobaciones pendientes del usuario

Se escribieron dos pruebas de regresión, no ejecutadas por el asistente:

- `tests/room-draft.test.js`: invoca el cuerpo real del callback local con sus datos
  de entrada. Comprueba la inicialización sin borradores y cada tipo de borrador,
  especialmente NPC/tablero. El identificador inexistente provoca un fallo sin el arreglo.
- `tests/revision0611.integration.js`: en un entorno descartable crea dos mapas y
  un duplicado, comparte el duplicado, lo elimina por el flujo de campaña y verifica
  que los otros dos siguen disponibles. Selecciona otro mapa, lo comparte y comprueba
  que el jugador lo recibe. También comprueba el reintento idempotente del borrado.

Desde la raíz del proyecto completo, ejecuta tú:

```bash
node --test tests/room-draft.test.js
npm run build
node --env-file=.env.test --test tests/revision0611.integration.js
```

La prueba integrada requiere servidor HTTP en 127.0.0.1, base/Storage descartables
con SQL 001–018, TEST_GM y TEST_PLAYER distintos y `VULKAN_TEST_ISOLATED=YES`.
Nunca la ejecutes apuntando a producción. Conserva los datos creados para inspección.

Revisión manual: entra sin mapa activo y selecciona una preparación; comparte otra;
con la sala abierta en una pestaña elimina esa preparación desde la campaña en otra;
regresa y elige otra. Comprueba que chat, notas, NPC, herramientas y combate siguen
funcionando y que los borradores sin guardar mantienen su protección.

**Verificación del asistente:** lectura del código y de la captura, localización de
la referencia inválida, revisión del flujo de borrado/selección, referencias locales
y contenido del ZIP. No inició la aplicación, ejecutó JavaScript, pruebas, build,
SQL ni despliegue. Validación funcional/visual pendiente del usuario.


## 0.6.12 · Fichas, cuadrícula y dos hilos de chat

**20/12/2026.** Entrega preparada tras las capturas y correcciones solicitadas por el
usuario. No se declara validada: el asistente no ejecutó la aplicación, build,
pruebas, JavaScript de comprobación, SQL ni despliegues.

### Fichas y puntos de golpe

La sala reutiliza el resumen horizontal de revisión/importación: retrato/nombre,
CA, velocidad y PG máximos; raza/clase/nivel, seis modificadores con sus puntuaciones,
ataques e inventario. Se cierra con X arriba a la derecha, Escape o clic en el fondo
exterior. Ver ficha abre una pestaña nueva con la hoja del personaje. El mismo acceso
existe para NPC autorizados, con hoja de consulta en su pestaña. La sala original
permanece abierta. Los enlaces verifican acceso por el servidor al cargar; conocer
el identificador no concede propiedad.

Se corrige la proyección táctica que ocultaba nombre/retrato de personajes ajenos
no marcados como compartidos. Las fichas visibles ahora conservan identidad pública;
no se añaden los PG exactos ni la hoja privada para observadores. Los permisos de
DM/propietario/controlador aprobado para PG y ficha completa siguen vigentes.

Se corrigen las coordenadas del tooltip de ficha, que tenían una expresión literal
en vez de su valor. Al poner el puntero aparece nombre y salud autorizada: cifras
solo para controlador/DM; estado cualitativo para los demás.

El doble clic se reconoce desde dos pulsaciones breves sobre la ficha, separando
el gesto de un arrastre real. Evita que la captura del puntero del mapa pierda el
doble clic. También sigue disponible Enter sobre una ficha controlable. Abre el
panel de PG existente: daño, curación y temporales. El DM puede abrirlo para todas;
los jugadores solo para personajes/NPC bajo su control. Una sesión pausada permite
consultar el panel, pero conserva el bloqueo de cambios del tablero.

Cada tarjeta autorizada del panel Fichas incluye tamaño en casillas y confirmación.
Requiere que la ficha ya esté colocada. DM/propietario/controlador aprobado pueden
redimensionar sus fichas dentro del límite existente de 0,25–8 casillas; visibilidad
sigue reservada al DM. El servidor comprueba permisos, versión y límites.

Los cambios confirmados notifican al canal privado existente que hay que recargar
la proyección autorizada; no se transmite una hoja privada ni se confía en datos de
estado enviados por otro cliente. Con Realtime conectado, los demás reciben el
cambio de tamaño/configuración sin recargar la página. Las consultas periódicas
siguen siendo el respaldo si se interrumpe esa conexión.

### Cuadrícula y controles

- Inputs de configuración alineados y con altura uniforme. Se conserva tamaño en
  píxeles, tipo cuadrado/hexagonal, equivalencia, visibilidad y grosor de línea.
- Nuevo color de línea, guardado por escena. El render identifica explícitamente
  tamaño/color/grosor/visibilidad, además de la revisión del estado; el guardado
  invalida su sello anterior para volver a leer la configuración confirmada.
- Al duplicar una escena se conserva también su color. Los mapas anteriores empiezan
  con blanco; el grosor y la visibilidad existentes se conservan.
- La cuadrícula dibujada dentro del archivo de imagen no puede borrarse cambiando
  la cuadrícula superpuesta. Para evitar dos cuadrículas, usa una imagen sin rejilla
  incorporada o desactiva Mostrar cuadrícula.
- Hover de tarjetas reducido de 15 % a 8 %, manteniendo reducción de movimiento.
- Los selectores simples usan una lista con la paleta de la aplicación y opciones
  accesibles por teclado. Conservan el select nativo como valor del formulario y sus
  eventos. Flechas, inicio/fin, letras, Enter, Escape y Tab funcionan en la lista.
  Se cierran al clicar fuera o al desplazar la página; las opciones largas se consultan
  dentro de una lista desplazable. No se sustituye la semántica de campos múltiples.

### Campaña y Off Rol

El switch entre ajustes y ayuda cambia entre dos historiales persistentes:

- Campaña: mensajes narrativos, dados, iniciativa y avisos de PG.
- Off Rol: texto para conversación fuera de personaje. Los dados se rechazan en
  este hilo también desde el servidor. Usar la barra de dados vuelve a Campaña.

El switch tiene dos etiquetas y un indicador deslizante con la paleta de fuego;
inspiración visual solicitada: [cbolson / slippery-treefrog-30](https://uiverse.io/cbolson/slippery-treefrog-30).
Cada hilo conserva su borrador al cambiar. Los privados, Solo yo y Privado al GM
mantienen sus destinatarios en ambos hilos. Un mensaje privado no se convierte en
público al cambiar de hilo o mencionar un nombre. Se mantienen los requisitos de
sesión abierta y los bloqueos existentes para enviar actividad.

Escribe @ seguido del username completo, por ejemplo @Glavenus_1527 o @Mr.N.
El mensaje se resalta para la persona mencionada. La comprobación respeta nombres
completos, mayúsculas y Unicode; no interpreta el mensaje como HTML ni modifica su
audiencia. No envía notificaciones externas.

Cada apertura de chat/hilo muestra los últimos 50 mensajes autorizados, ordenados
para leer del antiguo al reciente y situados en el más reciente. Ver mensajes
anteriores está al comienzo del historial desplazable y solo aparece si realmente
hay más entradas anteriores a esas 50. Cada clic incorpora hasta otras 50 y
conserva el punto de lectura. Al desplazarte hacia atrás no se fuerza el salto al
último mensaje con cada consulta. Se corrige el inicio mientras el chat estaba
oculto para que al abrirlo no quede situado en el primer mensaje.

El estado Escribiendo… se filtra por hilo/destinatario y tiene animación suave de
opacidad; respeta la preferencia de reducción de movimiento. Los mensajes actuales
se conservan en Campaña por defecto: no se mueven ni eliminan con la migración.

### Aplicación de SQL 019

1. Conserva una copia de 0.6.11 y una copia de BD/Storage. Con la herramienta anterior,
   realiza la copia antes de aplicar la migración: requiere el esquema anterior.
2. Extrae este ZIP sobre 0.6.11, conservando los archivos que no se incluyen.
3. En Supabase → SQL Editor ejecuta íntegro `sql/019_chat_hilos_cuadricula.sql` una
   sola vez, después de SQL 018. Usa el proyecto correcto. Es una transacción.
4. Comprueba:

```sql
SELECT
 (SELECT max(version) FROM vulkan_game.schema_versions) AS ultima_migracion,
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='vulkan_game'
  AND table_name='chat_messages' AND column_name='thread') AS hilos,
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='vulkan_game'
  AND table_name='chat_typing' AND column_name='thread') AS escritura_por_hilo,
 EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='vulkan_game'
  AND table_name='tactical_scenes' AND column_name='grid_color') AS color_cuadricula;
```

   Debe devolver 19 y tres true. No publiques estas tablas ni cambies RLS/GRANTs:
   siguen siendo las mismas tablas privadas y el mismo servidor autorizado.
5. No añadas variables, dependencias ni cambios de bucket/JWT/Realtime. Actualiza
   cliente y servidor juntos en Vercel con el commit que contiene estos archivos.
   Recarga las pestañas después de Ready para no mantener el cliente anterior.
6. La herramienta de copias de esta entrega crea contenedores del esquema 19 y
   conserva la lectura de versiones admitidas anteriores. No altera el cifrado.

### Pruebas escritas, no ejecutadas

- `tests/chat-threads.test.js`: menciones, límites de nombres y validación de hilos.
- `tests/token-public-identity.test.js`: identidad pública de personaje no compartido,
  retrato conservado y PG exactos únicamente para DM/propietario.
- `tests/revision0612.integration.js`: crear mapa con color, guardar tamaño/grosor,
  redimensionar ficha propia, permisos, privacidad en Off Rol, dados solo en Campaña
  y paginación 50/anterior sin mezclar historiales. Crea fixtures directamente en la
  base descartable para probar 55 mensajes sin saltarse el rate limit en producción.

Desde la raíz del proyecto completo, ejecuta tú:

```bash
npm test
npm run build
node --env-file=.env.test --test tests/revision0612.integration.js
```

La integrada requiere servidor HTTP localhost, BD/Storage descartables con SQL
001–019, dos cuentas TEST_GM/TEST_PLAYER distintas y `VULKAN_TEST_ISOLATED=YES`.
Conserva los datos creados. Nunca la apuntes a producción.

### Revisión manual pendiente

1. Dos jugadores y DM: comprobar retratos/nombres públicos y ausencia de PG exactos
   ajenos. Doble clic en ficha propia/ajena/NPC asignado; probar arrastre y Enter.
2. Abrir resumen, X, Escape y fondo exterior. Ver ficha debe abrir la hoja de tres
   páginas en otra pestaña manteniendo la sala. Probar acceso con identificador ajeno.
3. Guardar tamaño de rejilla/color/grosor, verificar dos clientes y recargar. Probar
   tamaños desde tarjetas con fichas colocadas y no colocadas; conservar visibilidad.
4. Abrir chat oculto, mostrarlo y ver el final. Con 50 exactos sin anteriores no debe
   haber botón; con 51 o más debe permitir recuperar mensajes manteniendo el scroll.
5. Alternar hilos mientras una consulta está en vuelo; no deben mezclarse las respuestas.
   Mantener borradores, mencionar usuario, comprobar privados y dados en Campaña.
6. Probar selectores con ratón/teclado dentro de modal y panel, incluidos opciones
   que cambian dinámicamente. Probar móviles, zoom de navegador y movimiento reducido.

Estado: revisión estática de contratos, referencias y empaquetado por el asistente;
validación funcional, visual, build, SQL y despliegue a cargo del usuario.


## 0.6.13 · Resumen y controles compactos

**20/12/2026.** El usuario informó que el retrato del resumen ocupaba todo el panel,
Ver ficha no abría otra pestaña y las tarjetas/Participantes consumían demasiado
espacio. Solicitó además visibilidad de fichas de jugadores mediante un control del DM.

### Correcciones

- El resumen de sala ya usaba `requestSummary`, pero la regla CSS de columnas solo
  estaba activada bajo `.workspace-content` o `.portability-dialog`. El diálogo de
  sala no pertenece a esos contenedores: el retrato heredaba ancho 100 % sin columna.
  La distribución se vincula ahora al propio componente compartido en cualquier host.
- La sala usa la misma densidad del importador (escala 0,7 en escritorio): retrato
  acotado a su columna, nombre y CA/velocidad/PG debajo; identidad, modificadores,
  ataques e inventario al lado. Se conserva respuesta a pantallas pequeñas, cierre
  X/Escape/fondo exterior y desplazamiento del contenido.
- Ver ficha es un enlace real a la hoja, con `target="_blank"` y `rel="noopener noreferrer"`.
  Permite apertura normal, menú contextual y navegación con teclado sin depender de
  `window.open`. Personajes y NPC autorizados conservan sus rutas y permisos. El
  importador mantiene su comportamiento de revisión en modal, pues una ficha aún
  no importada no tiene un registro definitivo para enlazar.
- Participantes: nombre/rol y papelera se alinean en una fila. La papelera conserva
  tooltip/nombre accesible y la confirmación con username. Solo retira de la campaña:
  no elimina la cuenta ni sus personajes. El DM no se retira a sí mismo desde ahí.
- Tarjetas de personajes del panel Fichas: altura automática, márgenes internos
  compactos y una fila de Casillas, aplicar, ver ficha y, solo para DM, visibilidad.
  Los controles de NPC conservan sus acciones de preparación/edición existentes.
- Ojo abierto indica ficha visible y permite ocultarla; ojo cerrado indica oculta y
  permite mostrarla. Solo aparece para el DM y requiere ficha ya colocada. Se usa
  el endpoint existente con versión, pertenencia y permiso del servidor; no se crea
  una autorización nueva en el cliente. Los jugadores no pueden ocultar ni mostrar
  fichas modificando una petición.
- Ocultar conserva la ficha de personaje, su retrato, PG, tamaño y vínculo a campaña.
  Solo retira su token de la vista de jugadores. El DM sigue viéndolo como privado.
  Mientras esté oculto, el jugador tampoco puede hacerlo visible por su cuenta.
  Se mantiene la notificación Realtime de actualización y su lectura autorizada.

### Aplicar

1. Extrae este ZIP sobre el proyecto 0.6.12, conservando los archivos ausentes del ZIP.
2. No ejecutes SQL nuevo: se mantiene SQL 019. No hay variables, cambios de bucket,
   Realtime o dependencias nuevas.
3. Ejecuta tus comprobaciones, compila y actualiza el despliegue con el código nuevo.
   Espera Ready en Vercel y recarga las pestañas anteriores.
4. Prueba como DM y jugador en paralelo. En Fichas, coloca un personaje y usa el ojo
   desde la cuenta DM: debe desaparecer en el mapa del jugador y reaparecer al mostrarlo.

### Comprobaciones pendientes del usuario

- Abrir resumen desde sala para personaje y NPC autorizado: retrato en columna,
  seis características y resto de información visibles como en importación.
- Cerrar con X, Escape y fuera. Ver ficha debe abrir otra pestaña y mantener la sala
  original; probar también clic central/menú Abrir enlace en nueva pestaña.
- Confirmar que importar JSON conserva su resumen y revisión en modal.
- Participantes con nombres cortos/largos: icono alineado, confirmación y rechazo
  al cancelar. Retirar un miembro de prueba solo en entorno descartable.
- Tarjetas a 100 % de zoom y ventana pequeña: sin espacio vertical vacío, controles
  en una fila, botones de ver ficha/visibilidad identificables y foco visible.
- Ocultar/mostrar un personaje: DM ve control, jugador no. Recargar conserva estado.
  Tamaño y PG permanecen intactos y no se crea una ficha duplicada.

Prueba integrada escrita, **no ejecutada**: `tests/revision0613.integration.js`.
Comprueba que solo el DM oculta/muestra un token de personaje, que el jugador no
puede revertir su ocultación, que desaparece/reaparece en su proyección y que un
reintento no duplica cambios. Conserva los datos creados para inspección.

```bash
npm test
npm run build
node --env-file=.env.test --test tests/revision0613.integration.js
```

La integrada requiere servidor en 127.0.0.1, BD/Storage descartables con SQL 001–019,
TEST_GM y TEST_PLAYER distintos y `VULKAN_TEST_ISOLATED=YES`. Nunca producción.

Estado: inspección estática de estilos, rutas, permisos existentes y empaquetado;
no se ejecutaron aplicación, JavaScript, build, pruebas, SQL ni despliegue. La
comprobación visual y funcional queda pendiente del usuario.
