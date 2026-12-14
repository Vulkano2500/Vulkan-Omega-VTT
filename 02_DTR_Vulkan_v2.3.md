# Vulkan VTT decisiones técnicas para la versión narrativa

Versión 2.3 · 11 de diciembre de 2026 · Decisiones aprobadas; validaciones técnicas pendientes

La arquitectura debe conservar el estado de las partidas fuera de los procesos y conexiones temporales, entregar únicamente información autorizada y mantener pequeñas las operaciones compartidas. El [SRS](01_SRS_Vulkan_v2.3.md) define el comportamiento; este documento organiza su ejecución sin escribir contratos ni migraciones.

## 1 Componentes

| Componente | Dirección técnica | Estado |
|---|---|---|
| Aplicación y operaciones HTTP | JavaScript, Vite y Express en Vercel Hobby, dirección gratuita estable | Decidido; adaptación y despliegue pendientes |
| Datos persistentes | PostgreSQL en Supabase Free | Proveedor solicitado |
| Sincronización | Supabase Realtime privado principalmente para avisos; contenido persistente mediante consultas autorizadas | Decidido; permisos, revocación y rendimiento pendientes de prueba |
| Imágenes | Supabase Storage con acceso restringido | Confirmado P-02 |
| Autenticación | Passport + passport-local; express-session con sesiones persistentes en PostgreSQL | Primera opción aprobada; versiones, integración y pruebas pendientes |
| Frontend | Aprovechar componentes y comportamiento del original | Confirmado P-05; sin reescritura completa obligatoria |
| Música | Bots de Discord gestionados por el grupo | Fuera de Vulkan; sin integración |

Supabase Storage reemplaza R2 en la arquitectura acordada. No se ha movido ningún archivo ni configurado servicios. Las cuotas de distintos servicios no se suman como si fueran una capacidad única.

La autenticación vive dentro de Vulkan, sin correo real o ficticio, teléfono exigido ni proveedor adicional obligatorio. No se compra dominio ni se exige Next.js. Los componentes exactos del almacén de sesiones, la protección de contraseñas y sus versiones se fijarán durante la validación de dependencias, antes de implementar la integración. No se han instalado paquetes.

«Decidido» describe el diseño aprobado. «Pendiente de validación técnica» exige evidencia de funcionamiento futura. «Pospuesto» queda fuera de la primera versión. No hay implementación certificada por esta entrega.

## 2 Estado y modelo de datos

PostgreSQL será la fuente de verdad. Una sala en memoria, una suscripción Realtime o el almacenamiento del navegador no conservarán por sí solos una campaña.

| Entidad conceptual | Datos y relaciones |
|---|---|
| Cuenta y perfil | Identidad permanente, usuario único, nombre visible y estado; sin correo ficticio |
| Credenciales y sesiones de acceso | Huella no reversible de contraseña, identificador de sesión, última interacción y revocación; área privada |
| Invitación y recuperación | Propósito, cuenta destinataria cuando corresponda, vencimiento, cancelación y consumo único; secretos no expuestos en consultas ordinarias |
| Campaña y membresía | GM, participantes, invitaciones de campaña y archivo |
| Plaza de encuentro | Reserva global para un máximo de tres campañas; pausa conserva y finalización libera |
| Sesión de juego | Campaña, número, título opcional, fecha/hora de inicio y cierre, estado y vínculo con chat y tiradas; controles del GM para iniciar/finalizar |
| Personaje | Propietario, hoja, recursos, retrato, versión y vinculación |
| Notas privadas | Datos separados de la proyección compartible |
| Compartición | Acción del propietario; retrato y descripción solo para miembros de la misma campaña, sin edición ni copia |
| Revisión de personaje | Versión propuesta, decisión y conflictos |
| Criatura | PNJ, enemigo o acompañante, recursos, retrato y control |
| Escena | Título, texto breve, imagen narrativa, mapa opcional y configuración |
| Presentación | Imagen referenciada, título, descripción, campaña y estado de revelación; reutilizable por el GM |
| Entrada de chat | Usuario autenticado, personaje autorizado opcional, contenido, momento, campaña, sesión y audiencia; persistente entre encuentros, con indicación de edición |
| Tirada en actividad | Identificador de tirada confirmada, fórmula, desglose, resultado y audiencia; no un texto enviado como resultado por el cliente |
| Token y elementos tácticos | Referencia a personaje/criatura, escena, posición, dibujo y visibilidad |
| Imagen | Identidad lógica, ubicación, tipo, tamaño, propietario, referencias, derivados y disponibilidad |
| Reserva de carga | Bytes previstos, ámbito personal/campaña y global, caducidad y resultado de la carga |
| Importación | Formato detectado, revisión, asignaciones, recursos temporales y resultado consistente |
| Operación confirmada | Identificador, actor, versión y datos mínimos de recuperación |

No se necesitan entidades de pistas musicales, reproductor, listas, PDF, documentos, biblioteca multimedia general ni control de bots. El registro técnico de sesión de acceso estará separado de la sesión de juego.

Las entidades principales tendrán identificadores permanentes. Una duplicación de escena no duplicará al personaje; una duplicación autorizada de personaje sí creará una identidad nueva. La unicidad de vinculación activa y la integridad de relaciones deben imponerse en los datos.

## 3 Escritura y reconexión

1. Autenticar, comprobar campaña, entidad, permiso y estado.
2. Validar entrada y versión esperada.
3. Aplicar conjuntamente los cambios relacionados y registrar el resultado necesario para deduplicar reintentos.
4. Confirmar después de persistir y distribuir solo la proyección autorizada.
5. Si se pierde la conexión, consultar el resultado o recuperar el estado actual antes de repetir.

Realtime transporta cambios; no es el respaldo ni una cola duradera por sí solo. El mecanismo de publicación recuperable permanece pendiente. Debe cubrir también las decisiones de revisión e invitación aunque no exista un centro general de notificaciones.

La dirección aprobada para la primera versión es avisar de novedades y recuperar el contenido persistente por el servidor de Vulkan, verificando permisos en cada lectura. Los avisos generales no incluyen fichas completas, notas ni secretos. Un aviso perdido no debe perder el cambio guardado: la reconexión recupera estado y actividad confirmados. El mecanismo de revisión/cursor y conciliación, su frecuencia y consumo deben diseñarse al implementar y probarse; esta decisión no declara resuelta una cola duradera.

Se separan cámara, paneles y preferencias locales; presencia y arrastres provisionales; y estado confirmado. Los arrastres se limitan y agrupan; no se escribe cada fotograma. Las posiciones finales sí se guardan. No se enviarán imágenes dentro de esos mensajes.

GM y jugadores siguen el mismo principio de recuperación: recibir primero el estado vigente. No se reutiliza el envío automático de todo el estado local del GM del ZIP como mecanismo de reconexión.

## 4 Autorización

La interfaz refleja permisos, pero no los concede. Las tablas expuestas deberán protegerse con políticas por fila apropiadas; cada operación de servidor comprobará también su autorización. Las credenciales privilegiadas permanecerán fuera del navegador.

El servidor verifica cuenta activa, sesión vigente, pertenencia y permiso concreto en cada lectura y modificación privada. La cookie de Passport no autentica por sí misma ante Supabase. Para los servicios que requieren acceso directo se prevé una credencial firmada de corta duración aceptada por Supabase y derivada de la sesión válida. El formato, firma, caducidad y renovación deben validarse antes de habilitar esa vía; no se sustituye identidad por una clave administrativa del navegador. No se introducirán correos ficticios.

Los permisos por fila protegen los accesos expuestos aplicables y no reemplazan los controles del servidor. El acceso privado a credenciales y sesiones no se publica en las consultas ordinarias. Tener rol técnico no concede una vista funcional de secretos ajenos, aunque quien administra infraestructura pueda acceder a respaldos protegidos y deba custodiarlos.

La biblioteca compartida usará una proyección distinta de la hoja privada. Compartir no implica editar, controlar en una campaña o transferir propiedad. La audiencia de biblioteca tampoco equivale a la audiencia de los eventos de partida.

Se validará la revocación en todas las pestañas y dispositivos, no solo al abrir una suscripción. Las notas privadas del propietario no se entregarán al GM mediante APIs, eventos ni exportaciones ordinarias.

La documentación de Realtime calcula permisos al entrar al canal; revocar la sesión HTTP no demuestra por sí solo corte inmediato de canales abiertos. La primera versión debe verificar el cierre o pérdida efectiva de acceso y el comportamiento de las credenciales vigentes. Los enlaces de imágenes tampoco se declaran revocados por borrar una cookie. Las ventanas de validez, mecanismos de corte y pruebas de no entrega deben resolverse antes de habilitar datos privados reales. Lo descargado legítimamente no puede retirarse del dispositivo. Referencias: [Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization) y [JWT externos](https://supabase.com/docs/guides/auth/jwts), consultadas durante la revisión documental.

## 5 Imágenes

Se admiten imágenes estáticas PNG, JPEG y WebP. Retratos: 2 MB y 1024 × 1024 píxeles; fondos/presentaciones: 4 MB y 2560 píxeles en el lado mayor; mapas: 8 MB y 4096 píxeles en el lado mayor. No se aceptan archivos por su extensión solamente. SVG y formatos animados quedan excluidos.

Cuotas aprobadas: 200 MB por campaña, 20 MB por usuario para retratos personales y 800 MB globales para todas las campañas y usuarios de una sola instalación privada. El total incluye miniaturas y otras representaciones almacenadas. Avisos al 80 %: 160 MB, 16 MB y 640 MB. Se rechazan nuevas cargas que superen cualquier cuota aplicable; no se borran imágenes existentes ni se bloquea su consulta. Las cuotas individuales no reservan espacio. Referenciar una imagen desde biblioteca, escena o presentación no vuelve a contabilizar el mismo archivo. Las cargas simultáneas deberán comprobar el consumo de manera consistente para evitar exceder la cuota por una carrera.

Supabase Free incluía 1 GB de archivos en la página de precios consultada el 10 de diciembre de 2026; se volverán a comprobar las condiciones antes del despliegue. Los 800 MB son un límite de producto que deja margen para operaciones y cargas temporales, no una garantía de capacidad o transferencia ilimitadas. Fichas, sesiones y chat utilizan base de datos por separado. El cómputo aprobado usa MB decimales: 1 MB = 1.000.000 bytes, incluidos derivados almacenados. Antes de cargar se reserva espacio en el ámbito correspondiente y en el global; se confirma el tamaño final o se libera la reserva al fallar. Se requiere reconciliar cargas interrumpidas sin permitir carreras que excedan el límite.

La subida deberá comprobar permiso, contenido real, tamaño y dimensiones. Se generarán representaciones ajustadas a retratos y escenas, evitando cargar mapas grandes para una miniatura. La carga directa autorizada al almacenamiento puede evitar transferencias innecesarias a través de funciones de aplicación.

Estados conceptuales: pendiente, disponible y fallida. Solo un archivo comprobado se declara disponible. Base de datos y almacenamiento no comparten una transacción ordinaria: las cargas interrumpidas y los archivos huérfanos requieren reconciliación. Una limpieza solo afectará temporales identificados, nunca imágenes referenciadas por el simple cierre de una sesión.

Las URLs temporales no son identificadores. La entrega de imágenes privadas deberá respetar los cambios de permisos; un enlace breve no garantiza revocación inmediata. H18 queda pospuesto: la primera versión usa niebla visual y mapas sin anotaciones secretas. Esto no elimina el filtrado de enemigos, notas ni escenas no reveladas.

La eliminación es manual y no hay papelera inicial. El propietario gestiona retratos personales y el GM imágenes de campaña. Se consultan todas las referencias antes de confirmar el borrado, se impide eliminar un archivo en uso y se informa del espacio liberable. Sustituir o retirar una referencia no elimina las demás. Los datos de personaje y los textos de presentación se conservan. Recuperar un archivo borrado requiere resubirlo o recuperarlo desde un respaldo.

## 6 Despliegue y consumo

Habrá una sola instalación de Vulkan para el grupo de amigos, con todas sus campañas y permisos aislados por campaña. Vercel alojará la aplicación y las operaciones compatibles con su entorno. Supabase concentrará datos, tiempo real e imágenes en Storage. Se evita mantener un servidor de salas cuya memoria sea indispensable para recuperar la partida.

La gratuidad es un objetivo condicionado a tamaño de imágenes, transferencias, duración y número de sesiones, frecuencia de mensajes y campañas. No se promete que una cuota de conexiones demuestre capacidad suficiente. Los límites deberán revisarse antes de desplegar; no se fija un presupuesto numérico sin escenario medido.

El servidor WebSocket del ZIP no se presume desplegable sin adaptación. La dirección acordada de tiempo real es Supabase Realtime; no se exige mantener procesos de salas residentes en Vercel.

Referencias oficiales para la validación futura: [Supabase planes](https://supabase.com/pricing), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Express en Vercel](https://vercel.com/docs/frameworks/backend/express) y [conexión PostgreSQL desde entornos serverless](https://supabase.com/docs/guides/database/connecting-to-postgres).

Coste cero es una restricción aprobada: consumo revisado manualmente en los paneles de los proveedores, sin monitorización integrada inicial ni pagos automáticos. Si el consumo no cabe, se reducen temporalmente partidas simultáneas o tamaños de imágenes, o se espera la renovación de la cuota pertinente. No se elimina información de juego para resolver consumo. Una interrupción se comunica sin mostrar cambios no guardados como confirmados. Tres campañas de diez personas son el escenario objetivo, no una capacidad demostrada; deben incluirse conexiones extra por dispositivos y consultas que siguen a los avisos de Realtime.

## 7 Importación y respaldo

Se conserva el original hasta verificar la migración. La lectura estática distingue JSON de personaje con campos completos bajo sheet, mesa del GM con estado de un tablero y partida de jugador con su personaje y estado recibido. Este último no equivale a una mesa completa. No se inventan historial de chat, presentaciones o encuentros que no estén en esos archivos. La compatibilidad deberá contrastarse con exportaciones reales del grupo; no se ha realizado esa prueba.

Flujo aprobado: leer, mostrar diferencias, asignar campaña/propietarios y confirmar. Cada mesa crea una escena táctica nueva, sin sustituir ni activar la actual. Se vincula explícitamente cada token a un personaje existente o se crea uno nuevo con propietario y aprobaciones aplicables. Coincidir en nombre no basta. La vinculación conserva PG, recursos, equipo, nivel y ficha vigentes; importa solo la representación de escena. Restaurar datos antiguos de la ficha requiere una importación separada y autorizada.

Las imágenes incrustadas se extraen conceptualmente a recursos de Storage, se validan y se contabilizan antes de publicar. Referencias externas o imágenes faltantes se informan, no se presumen accesibles. Se revisan campos desconocidos e incompatibilidades antes de confirmar. Datos y archivos requieren preparación temporal y confirmación consistente: no se publica una importación parcial; si falla se conserva el estado anterior y se limpian los temporales identificados. Los permisos y cuotas se vuelven a comprobar al confirmar.

Se mantiene importación/exportación de mesas y personajes. La exportación de hojas PNG/PDF se pospone para etapas posteriores, según P-08; generar un PDF descargable no significa admitir PDF como archivo alojado.

El único administrador genera una copia manual al finalizar cada encuentro y antes de actualizar; conserva las tres recientes en su equipo fuera de los 800 MB de Storage, comprobando la nueva antes de retirar una anterior. Incluye datos persistentes, identidades, relaciones, imágenes, inventario de archivos, comprobaciones de integridad, fecha y versión. Se protege por contener información privada y de autenticación; claves de infraestructura y mecanismo de apertura de la copia se custodian separadamente. No hay respaldo automático inicial.

La restauración inicial es de toda la instalación, en mantenimiento y sin partidas activas. La copia se valida primero en un entorno separado. Después de restaurar se invalidan sesiones de acceso y enlaces temporales recuperados, y se exige nuevo acceso. El proceso debe impedir escrituras y reanudación automática de encuentros durante la recuperación; su reconciliación y regreso al servicio se verificarán en el ensayo. El punto recuperable es la última copia válida, no necesariamente el último día. El mecanismo para obtener una copia coherente entre PostgreSQL y Storage mientras otras campañas puedan estar activas debe definirse y probarse; una descarga independiente de cada servicio no demuestra coherencia.

## 8 Verificación técnica prevista

Se comprobarán aislamiento entre campañas, notas privadas, compartir sin editar, revocación, duplicación independiente, recuperación de sesiones, conflictos de PG y aprobaciones, cambio de modo sin pérdida, cargas fallidas, cuota agotada y restauración. La medición conservará los objetivos VN-39 y VN-40 hasta revisarlos explícitamente.

La revisión documental no ejecuta estas pruebas. Passport y sesiones persistentes son la primera opción seleccionada para validar; no se han fijado versiones, instalado dependencias, creado esquemas ni modificado producción. El registro §8 identifica los ocho cierres de diseño y §9 las etapas y validaciones pendientes.

## 9 Chat y presentaciones

El chat se comparte entre sala narrativa y tablero. Las entradas tienen identidad y orden estable; la reconexión recupera las entradas disponibles y deduplica el reintento de envío. Texto y tiradas persisten entre encuentros en el historial de campaña, vinculados a su sesión y cargados progresivamente. El autor puede editar o borrar su texto; la edición queda indicada. El GM puede borrar texto de campaña pero no editar mensajes ajenos. Una tirada confirmada no admite edición ni borrado; se corrige mediante una nueva entrada. Estas reglas se validan en servidor. El historial de presentaciones también persiste entre sesiones.

Iniciar sesión y Finalizar sesión son acciones del GM. Cada encuentro conserva número, título opcional y fechas/horas de inicio y cierre. El guardado del estado de juego es continuo; finalizar no borra datos. Una desconexión pausa según P-06 y no cierra el encuentro.

La autoría proviene de la cuenta autenticada. El nombre de personaje es contexto adicional, no sustituto de la identidad del emisor. Las entradas de tirada se construyen desde un resultado oficial; escribir un texto que parezca una tirada no lo convierte en una tirada confirmada. Una animación no crea un segundo evento.

El formato de texto será interpretado con una lista de elementos admitidos; no se ejecutará HTML, scripts ni código escrito en mensajes. Los enlaces no generarán descargas automáticas ni imágenes incrustadas. Los spoilers son un efecto de presentación sobre información ya entregada, no un mecanismo para guardar secretos del GM. No se incorporan adjuntos, audio, vídeo ni funciones de voz.

«Está escribiendo» es un evento temporal con caducidad y frecuencia limitada, sin persistir cada tecla ni enviar el borrador. Sus destinatarios deben pertenecer a la audiencia del chat. La salida, revocación o desconexión deja de autorizar estos eventos.

El fondo de la sala y la presentación activa son referencias distintas. Mostrar un PNJ no reemplaza necesariamente el fondo de ubicación. El GM consulta su historial, elige una presentación y confirma mostrarla; se reutiliza su imagen y se publica una nueva revisión de presentación. Consultar el historial no envía todas las imágenes a los jugadores.

Pruebas previstas: mismo chat tras cambiar de modo; resultado único después de reintentar; mensaje sin suplantación de usuario; ausencia de HTML activo; indicador de escritura que caduca; historial del GM aislado; reutilización sin duplicar imágenes; bloqueo de tiradas durante pausa.

## 10 Pausa aprobada y permisos de PNJ

La ausencia de todas las conexiones válidas del GM durante 60 segundos activa pausa. Una pausa manual no espera ese intervalo. Después de cualquier pausa se requiere Reanudar. Las reglas se validan en servidor, no solo deshabilitando botones.

Durante pausa los jugadores pueden consultar fichas, escribir notas privadas, ajustar su vista y leer/enviar texto en el chat; no mover, tirar dados ni cambiar PG, recursos o inventario. El GM prepara escenas sin publicarlas. Se aplica a pausa manual o por ausencia del GM. Agregar PNJ permite al jugador preparar y solicitar mascotas o familiares bajo su control. La aprobación del GM es obligatoria antes de usarlos en partida; no concede autoridad sobre enemigos ni catálogo privado del GM.

## 11 Acceso integrado y límites de actividad

Passport con passport-local verifica usuario y contraseña; express-session conserva la sesión en PostgreSQL mediante un almacén compatible por seleccionar y probar. La cookie protegida contiene un identificador, no la ficha ni las credenciales. No se usa el almacén en memoria predeterminado. Se requieren protección de solicitudes, límites de intentos, gestión segura de secretos y huellas de contraseña no reversibles; los parámetros y las versiones se fijan en la validación técnica, sin algoritmos criptográficos propios.

El servidor distingue última interacción de usuario de tráfico automático. Dos horas sin interacción vencen la sesión; aviso a los 115 minutos y Continuar conectado. Navegar, escribir, consultar ficha, desplazar mapa y actuar renuevan; eventos recibidos, animaciones y reconexiones no. Consultas automáticas de estado o avisos no actualizan actividad. La duración automática del almacén/cookie no sustituye esta comprobación explícita. Sesiones de otro dispositivo son independientes; pestañas que comparten cookie pertenecen a la misma sesión. Vencer no finaliza el encuentro ni libera plaza. Sin otra conexión válida del GM, tras 60 segundos se pausa.

Registro: un enlace administrativo por amigo, una hora desde creación, cancelable y de un uso al completar cuenta; previsualizar no consume. Recuperación: cuenta concreta, una hora, cancelable, nueva emisión invalida la anterior; se consume al guardar nueva contraseña e invalida todos los accesos previos. La cuenta y datos permanecen. No son invitaciones de campaña, cuya vigencia previa de siete días permanece.

Un administrador inicialmente, sin contraseña maestra ni alta pública de administradores. Su alta inicial protegida y recuperación de emergencia dependen del acceso al entorno administrativo; se documentan y prueban antes del uso real. Recuperar las cuentas de los proveedores no forma parte de la recuperación dentro de Vulkan.

### Motivo de la elección y alternativas

El ZIP usa JavaScript/Vite multipágina y Express, sin biblioteca de autenticación; clientSecret y clientId no son cuentas. Passport encaja con esa estructura y con sesiones revocables persistentes. Auth.js queda como alternativa: su integración Express se documentó como experimental y Credentials requiere trabajo propio de persistencia y revocación. Better Auth Username exige correo en su registro estándar documentado y no cumple el alcance sin adaptación. Lucia está deprecado como biblioteca. No se selecciona un proveedor externo que introduzca una dependencia operativa adicional.

Fuentes consultadas durante la comparación estática del 10 de diciembre de 2026: [Passport Local](https://www.passportjs.org/packages/passport-local/), [sesiones Express](https://expressjs.com/en/resources/middleware/session/), [Auth.js Express](https://authjs.dev/reference/express), [Credentials](https://authjs.dev/reference/core/providers/credentials), [Better Auth Username](https://better-auth.com/docs/plugins/username) y [Lucia](https://lucia-auth.com/). Las condiciones y versiones deben revisarse antes de instalar.

## 12 Concurrencia y operaciones indivisibles

Crear cuenta y consumir invitación comparten una transacción o un mecanismo equivalente verificable de todo o nada. Iniciar encuentro reserva una de tres plazas de forma indivisible; pausa y desconexión la mantienen, finalizar la libera. El administrador puede finalizar un encuentro olvidado sin perder datos. Consultar o preparar campañas adicionales no ocupa plaza.

Las reservas de bytes deben comprobar consumo personal/campaña y global conjuntamente. Se confirman al terminar o se liberan/reconcilian al fallar. Identificadores de operación impiden duplicados y versiones de entidad detectan cambios concurrentes. El caso de resultado desconocido se consulta antes de repetir. Estos son invariantes aprobados, no transacciones ya implementadas.
