# Vulkan Omega — guía acumulativa de entregas

## Estado de la entrega

**14 de diciembre de 2026 · Etapa 1 validada por el usuario. Etapa 2 entregada
para pruebas · Aplicación 0.2.0 · «Campañas y personajes».**

El usuario confirmó compilación y pruebas sin errores, configuración de Supabase,
acceso local y en Vercel, persistencia al recargar, cierre/reingreso e invitaciones;
después confirmó satisfactoriamente las restantes pruebas de cierre de la etapa 1.
Se registra ese cierre como **validado por el usuario**, no como pruebas ejecutadas
por el asistente. Se resolvieron en configuración la CA TLS de Supabase y la
coincidencia exacta del dominio gratuito con APP_ORIGIN.

La etapa 2 está escrita y pendiente de tus pruebas. El asistente solo leyó fuentes,
editó archivos y preparó el ZIP: no instaló paquetes, compiló, ejecutó pruebas,
aplicó SQL ni modificó GitHub, Vercel o Supabase. Las instrucciones son para que
tú las ejecutes. No se declara validada la etapa 2 ni se inicia la 3.

Las especificaciones aprobadas siguen siendo los seis documentos v2.3 incluidos.
La versión 0.2.0 identifica el código; no reemplaza la versión documental 2.3.

**Antes de aplicar esta entrega, lee la sección «Etapa 2: aplicar el ZIP» al final.**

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
| 2. Permisos y persistencia | 0.2.0, código entregado para tus pruebas | Validar permisos, notas privadas, revisiones, concurrencia y revocación |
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
| 0.2.0 — Etapa 2 | 2026-12-14 | Etapa 1 validada, cuentas y rol vulkan_app existentes | `feat: Campañas y personajes persistentes` | Mesas, membresías por aceptación, archivo/reactivación, transferencia de GM, fichas, notas privadas, biblioteca, revisiones, versiones y reintentos | Pendiente del usuario |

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
