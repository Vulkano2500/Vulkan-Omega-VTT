# Vulkan VTT decisiones de la sala narrativa y el tablero

Versión 2.3 · 11 de diciembre de 2026 · Acuerdos aprobados, etapas y validaciones pendientes

Esta edición consolida todos los acuerdos hasta el 11 de diciembre de 2026, incluidas las ocho propuestas aprobadas para cerrar el diseño. Incorpora autenticación integrada, invitaciones y recuperación, dos horas de inactividad, tres plazas simultáneas, niebla visual, importación revisada, gestión de imágenes, respaldo y restauración completos y coste cero. Conserva la experiencia narrativa, barra de juego, chat con dados, presentaciones reutilizables y estética de fuego. Los originales y las entregas 2.0, 2.1 y 2.2 permanecen como antecedentes. Solo cambia documentación; no hay implementación.

Estados utilizados en los seis documentos:

- **Decidido:** comportamiento o dirección técnica aprobados; no implica que estén implementados.
- **Pendiente de validación técnica:** se necesita una prueba o comprobación futura, con evidencia. No se presume éxito por aparecer en estos documentos.
- **Pospuesto:** fuera de la primera versión por decisión expresa.

La aprobación de esta edición no autoriza por sí sola ejecutar el proyecto, instalar dependencias ni programar. El usuario mantiene la etapa de documentación sin código.

## 1 Documentos de esta entrega

| Documento | Contenido |
|---|---|
| [01 SRS](01_SRS_Vulkan_v2.3.md) | 60 requisitos de la base narrativa y criterios de aceptación |
| [02 DTR](02_DTR_Vulkan_v2.3.md) | Persistencia, Supabase, imágenes, chat y eventos |
| [03 Backend](03_Backend_Vulkan_v2.3.md) | Módulos, autorización, casos de uso y recuperación |
| [04 App Flow](04_App_Flow_Vulkan_v2.3.md) | Recorridos de jugadores y GM |
| [05 UI UX](05_UI_UX_Vulkan_v2.3.md) | Sala narrativa, tablero sin cabecera, barra inferior y chat |
| Este registro | Acuerdos, cierre de ocho puntos de diseño, etapas, validaciones y funciones pospuestas |

## 2 Acuerdos confirmados

### P-01 Biblioteca compartida

Resuelto en producto. El propietario comparte mediante una acción explícita. Solo miembros de su misma campaña consultan el retrato y la descripción. No se comparte automáticamente, no se permite duplicar por el hecho de consultar y no se concede edición del original.

Estadísticas, equipo, recursos y notas quedan fuera de esta vista. Los permisos del propietario y del GM durante el juego son independientes. Retirar la compartición o perder membresía impide nuevas consultas por esa vía; el personaje sigue guardado para su propietario.

### P-02 Imágenes en Supabase Storage

Resuelto en arquitectura documental. Se utilizará Supabase Storage para imágenes y se retira Cloudflare R2. PostgreSQL conserva datos y referencias; Vercel aloja la aplicación. Configuración, seguridad y consumo siguen por validar mediante implementación futura.

### P-03 Formatos y cuotas

Aprobados los siguientes límites:

| Uso | Formatos estáticos | Tamaño máximo | Dimensiones máximas |
|---|---|---:|---|
| Retratos de personajes, PNJ y enemigos | JPEG, PNG, WebP | 2 MB | 1024 × 1024 píxeles |
| Fondos y presentaciones narrativas | JPEG, PNG, WebP | 4 MB | 2560 píxeles en el lado mayor |
| Mapas | JPEG, PNG, WebP | 8 MB | 4096 píxeles en el lado mayor |

Se intentará reducir antes de subir, conservando proporciones y transparencia cuando corresponda. Si no se puede cumplir, se informa y se rechaza sin publicar un archivo incompleto. No se admiten GIF animados, SVG, audio ni vídeo.

Cuotas: **200 MB por campaña** para mapas, fondos, presentaciones y retratos de PNJ/enemigos; **20 MB por usuario** para retratos de personajes propios; **800 MB globales** para todas las imágenes de campañas y usuarios, miniaturas incluidas. Habrá una sola instalación privada de Vulkan para todas las campañas del grupo de amigos, manteniendo los permisos separados por campaña.

Avisos al 80 %: **160 MB por campaña, 16 MB por usuario y 640 MB globales**. Se bloquean nuevas cargas que superen cualquiera de los límites aplicables, sin borrar lo existente ni impedir su consulta. Compartir o reutilizar una imagen no la duplica. Las cuotas individuales no reservan capacidad ni garantizan que todas puedan llenarse a la vez.

El límite global deja margen para operaciones y cargas temporales frente al 1 GB de archivos indicado por Supabase Free en la consulta del 10 de diciembre de 2026 de los [precios oficiales](https://supabase.com/pricing). Se volverán a comprobar condiciones antes del despliegue. Fichas, sesiones y chat consumen base de datos por separado. Las cifras son límites de producto aprobados, no una demostración de suficiencia del plan gratuito.

Decidido el cómputo decimal: **1 MB = 1.000.000 bytes**. El total incluye miniaturas y otras representaciones almacenadas. Cada carga reserva previamente espacio personal/campaña y global, confirma el tamaño real o libera/reconcilia la reserva si falla. Esta reserva transitoria no convierte la cuota de campaña en capacidad garantizada. Control concurrente, consumo de transferencia y suficiencia quedan pendientes de prueba.

### P-04 Acceso sin correo

Decidido: autenticación integrada en Vulkan mediante usuario único y contraseña, sin correo real ni ficticio, teléfono exigido ni dominio comprado. Se utiliza la dirección gratuita estable de Vercel. **Passport + passport-local y express-session con sesiones persistentes en PostgreSQL de Supabase son la primera opción aprobada**, pendiente de validar y fijar versiones y adaptador. No se impone Next.js, React ni otro proveedor de cuentas. Se conservan JavaScript, Vite y Express del original.

Las contraseñas se guardan como huellas no reversibles; la cookie protegida referencia una sesión persistente. No se usa el almacén en memoria como solución de producción. Límites de intentos, protección de solicitudes, gestión de secretos y conexión con los permisos de Supabase se implementarán con componentes mantenidos y pruebas; no hay mecanismos criptográficos propios.

**Registro:** enlace individual por amigo, cancelable, de un uso y válido una hora desde su creación. El administrador lo envía manualmente. Abrirlo o previsualizarlo no consume; crear correctamente la cuenta lo consume de forma indivisible. La cuenta no caduca a la hora ni obtiene acceso automático a campañas. Las invitaciones de campaña conservan sus siete días y aceptación.

**Recuperación:** el amigo contacta por su canal habitual y el administrador verifica su identidad. Genera un enlace para esa cuenta, de un uso, cancelable y una hora. Una nueva emisión invalida la anterior. El enlace se consume al guardar la contraseña nueva, que no se muestra al administrador; todos los accesos anteriores se invalidan y se conservan identidad, personajes y permisos. No se finaliza el encuentro de juego.

**Inactividad:** vencimiento por servidor tras dos horas sin interacción, con aviso cinco minutos antes y Continuar conectado. Escribir, consultar ficha, navegar por paneles, desplazar mapa y actuar cuentan; recibir mensajes, acciones ajenas, animaciones y reconexiones no. El tráfico automático se registra separado de la interacción. Otro dispositivo no renueva esta sesión; las pestañas que comparten cookie comparten el acceso. Al vencer se exige usuario/contraseña, se conservan datos confirmados y la plaza del encuentro. Si era la última conexión válida del GM, tras 60 segundos se pausa y el regreso requiere Reanudar.

Las sesiones de acceso, encuentros de juego y conexiones son conceptos distintos. La biblioteca elegida no resuelve automáticamente los permisos de Storage/Realtime ni la revocación de sus conexiones abiertas. Esas validaciones siguen pendientes.

### P-05 Aprovechar el original

Resuelto: conservar y adaptar lo aprovechable del proyecto original, incluyendo identidad de fuego, fichas, marcos de clase, dados visuales y herramientas del mapa. No se exige reescritura completa en React/TypeScript ni sustitución obligatoria por PixiJS. Los problemas de persistencia, privacidad y reconexión sí deben corregirse.

### P-06 Pausa y presencia

Aprobado:

- Esperar 60 segundos sin ninguna conexión válida del GM antes de pausar automáticamente.
- Una conexión válida adicional del GM evita la pausa por ausencia.
- La pausa manual es inmediata.
- Durante pausa, jugadores pueden consultar fichas, escribir notas privadas y ajustar su vista.
- Se bloquean movimientos, tiradas, cambios de PG, recursos e inventario.
- El GM puede preparar escenas sin publicarlas.
- Volver a conectar no reanuda: el GM debe pulsar Reanudar.
- Se aplica en narración y tablero.

La validación técnica de presencia y concurrencia sigue pendiente. Según P-10, el chat textual permite leer y enviar mensajes durante pausa manual o por ausencia del GM. No se altera el bloqueo aprobado de tiradas.

## 3 Nueva definición de interfaz aprobada por solicitud

### Tablero como interfaz de juego

El tablero no tendrá header ni barra superior permanente. Una barra inferior de ancho completo contendrá retrato, marco personalizado según clase, barra de PG y botones para ficha, dados y Agregar PNJ. Se conserva el marco neutral del original como respaldo. El ancho completo corresponde al conjunto de la barra de juego, no a estirar los PG por toda la pantalla.

La referencia a World of Warcraft describe la sensación y organización de una barra de juego; Vulkan mantiene sus propios gráficos y estética de fuego. Se integran conexión, pausa, salida y retorno a narración sin recuperar una cabecera permanente. Las medidas exactas y la disposición final se verificarán en una futura maqueta.

### Chat y dados

El icono de chat estará encima de la barra inferior, a la izquierda y sobre el retrato. El panel abierto permanece en ese lado. Mensajes y tiradas aparecen en la misma cronología, en tarjetas redondeadas de fondo oscuro semitransparente que permite entrever el mapa. El texto se mantiene opaco y legible.

Cada mensaje identifica al usuario. La cuenta sigue visible aunque se añada contexto de personaje. Se muestra una señal temporal como «Vulkano está escribiendo…». Las tiradas muestran usuario, fórmula, desglose y total confirmado, con el mismo estilo de contenedor y una identificación de resultado oficial.

Se admite formato de texto como Discord: negrita, cursiva, subrayado, tachado y otros formatos concretados en UI UX §11. No se incorporan adjuntos, voz ni integración Discord. Un spoiler visual no constituye un permiso de acceso a secretos.

### Sala narrativa y presentaciones

La antesala narrativa es un espacio de juego con chat y tiradas, no solo una espera previa al mapa. El GM configura un fondo para representar una ubicación o el tono de la escena. Puede mostrar por separado una imagen de lugar o PNJ con título y descripción.

Las presentaciones se conservan en un historial de campaña para que el GM vuelva a utilizarlas. Reutilizar no requiere subir otra vez la imagen. El historial completo es una herramienta del GM y no revela contenido preparado a jugadores. Su persistencia está incluida, al igual que la del chat, con audiencias y funciones diferentes.

Esta función añade imágenes y texto de juego, no documentos, audio ni reproductor. Las imágenes del historial forman parte de los 200 MB de campaña.

## 4 Decisiones posteriores y trabajo restante

| Identificador | Situación | Trabajo restante |
|---|---|---|
| P-03 | Decidido: cuotas, MB decimales y reservas | Probar concurrencia, transferencia y suficiencia |
| P-04 | Decidido: Passport como primera opción, acceso sin correo e inactividad | Fijar versiones/adaptador y probar integración, recuperación y revocación |
| P-07 | Confirmado | Implementar y verificar registro mínimo y guardado continuo |
| P-08 | Confirmado: pospuesto | Reconsiderar funciones avanzadas en etapas posteriores |
| P-09 | Confirmado | Implementar aprobación del GM antes de usar mascotas/familiares |
| P-10 | Confirmado | Implementar persistencia, permisos de texto y tiradas inmutables |
| P-11 | Decidido: tres plazas | Probar reserva concurrente, pausa, finalización y capacidad |
| P-12 | Decidido: niebla visual | Verificar interfaz y filtrado de datos; regiones pospuestas |
| P-13 | Decidido: borrado manual sin papelera | Probar referencias, permisos y liberación real de espacio |
| P-14 | Decidido: importación revisada | Contrastar exportaciones reales y probar aplicación consistente |
| P-15 | Decidido: copias y restauración completa | Probar coherencia, protección, integridad y recuperación |
| P-16 | Decidido: coste cero | Medir consumo y revalidar cuotas del proveedor |
| P-17 | Decidido: único administrador | Documentar/probar alta inicial y recuperación de emergencia |

### P-07 Registro de encuentros

Cada encuentro tiene número, título opcional y fecha/hora de inicio y cierre. El GM dispone de Iniciar sesión y Finalizar sesión. Chat y tiradas quedan vinculados al encuentro dentro del historial de campaña. Finalizar no elimina personajes, escenas, tablero ni historial. El guardado es continuo y no depende del botón de cierre. Desconectarse no finaliza: se aplica la pausa correspondiente. No se graba audio ni vídeo.

### P-08 Funciones avanzadas

Confirmado: se posponen contenedores y transferencias automatizadas, delegación avanzada, plantillas para sistemas distintos de D&D 5e 2014, bandeja general de notificaciones, búsquedas avanzadas del historial y exportación de hojas PNG/PDF. Inventario editable, recursos, aprobaciones, mascotas/familiares aprobados e importación/exportación de mesas y personajes permanecen.

El chat y el historial de presentaciones solicitados ahora forman parte del núcleo y no se posponen bajo esta categoría. Generar un PDF descargable de una hoja no implica alojar documentos PDF.

### P-09 Agregar PNJ desde la barra del jugador

Confirmado: el jugador puede preparar y solicitar una mascota o familiar que tendrá bajo su control. Requiere aprobación del GM antes de utilizarlo en partida. No permite crear enemigos ni acceder a PNJ privados del GM. El estado de aprobación pendiente debe ser visible y la restricción se aplicará también en servidor.

La presentación visual de un PNJ por el GM y la creación de una criatura controlable son acciones distintas. El botón no debe publicar enemigos ocultos ni abrir todo el catálogo privado del GM.

### P-10 Chat

Confirmado: texto con formato, indicador de escritura, autoría y dados integrados en ambos modos. Texto y tiradas se conservan entre sesiones dentro de la campaña, con carga progresiva y audiencia autorizada. Cada usuario puede editar o borrar sus propios mensajes de texto; los editados quedan identificados. El GM puede borrar texto de campaña, pero no editar palabras ajenas. Las tiradas confirmadas no se editan ni borran; cualquier corrección crea una nueva entrada.

Durante pausa manual o por ausencia del GM, se puede leer y enviar texto. Las tiradas siguen bloqueadas hasta Reanudar. No se introduce caducidad ni borrado automático al finalizar un encuentro. La escritura en curso es efímera; nunca se conserva como historial.

### P-11 Tres campañas simultáneas

Máximo de tres campañas con encuentro abierto, objetivo de diez personas por campaña. Iniciar reserva plaza; pausar, desconectarse o vencer el acceso la conserva; Finalizar la libera. Una cuarta campaña puede consultar fichas y preparar material, pero no iniciar encuentro. El administrador puede finalizar uno olvidado sin borrar datos. No se limita a tres el número de campañas guardadas. Treinta personas es un objetivo de prueba; múltiples pestañas pueden generar más conexiones. No se garantiza suficiencia gratuita sin medición.

### P-12 Niebla visual

Primera versión con ocultación visual y mapas para jugadores sin anotaciones secretas. La protección de la imagen por regiones queda pospuesta. Enemigos, PNJ y datos ocultos conservan el filtrado antes de entregarse. No se considera secreto un archivo de mapa completo ya descargado.

### P-13 Gestión manual de imágenes

El propietario gestiona sus retratos y el GM las imágenes de campaña. Antes de borrar se muestran referencias y espacio liberable. Se bloquea una imagen en uso hasta sustituirla o quitar todas sus referencias; retirar una de varias referencias no elimina el archivo. Sin uso, se borra con confirmación. No hay papelera inicial. Se recupera mediante resubida o respaldo. No se eliminan fichas ni textos de presentación junto con la imagen.

### P-14 Importación manual del original

Conservar personajes y mesas mediante lectura, revisión de diferencias, asignación de destino/propietarios y confirmación. Cada mesa del GM crea una escena táctica nueva en la campaña elegida, sin sustituir ni activar la actual. Los archivos de partida de jugador no equivalen al estado completo del GM. No se inventa historial ausente.

Para cada personaje se decide vincular uno existente o crear uno nuevo con propietario y aprobaciones aplicables. Nunca se identifica por nombre solamente. La vinculación conserva la ficha vigente, PG, recursos, equipo y nivel; la mesa aporta representación y posición de escena, no cambios canónicos de ficha. Restaurar una ficha antigua es una importación separada, explícita y autorizada. Varios mapas de la misma campaña pueden referenciar la misma ficha.

Las imágenes incrustadas se separan y validan con cuotas antes de publicar. Se informan faltantes, referencias externas y campos incompatibles. No hay sobrescritura silenciosa ni publicación parcial; ante fallo se mantiene lo previo y se reconcilian temporales. Se conserva el original hasta verificar el traslado. La lectura estática ya identificó los formatos; faltan exportaciones reales del grupo y pruebas de ida/vuelta.

### P-15 Copias manuales y restauración

El administrador genera copia completa al terminar cada encuentro y antes de actualizar; guarda las tres recientes protegidas en su equipo, fuera de los 800 MB de Storage. Comprueba la nueva antes de retirar una anterior. Incluye datos persistentes, identidades, relaciones, imágenes, inventario, integridad, fecha y versión. Las claves de infraestructura se custodian por separado.

Restauración completa de la instalación en mantenimiento, sin partidas activas y tras validar la copia en un entorno separado. Se invalidan sesiones de acceso y enlaces temporales recuperados; no se reactivan accesos caducados. El punto recuperable es la última copia válida, sin garantía de 24 horas. La coherencia entre PostgreSQL e imágenes debe demostrarse, especialmente si otra campaña seguía activa durante la copia. Copias automáticas pospuestas.

### P-16 Coste cero

Solo planes gratuitos y dirección gratuita de Vercel. No hay pagos automáticos. El administrador revisa consumo en paneles de los proveedores. Si no cabe el uso, se ajustan partidas simultáneas o imágenes, o se espera la renovación de la cuota correspondiente. Una interrupción se informa distinguiendo cambios confirmados de operaciones no guardadas. No se borran campañas, personajes ni historial para resolver consumo. Monitorización integrada pospuesta.

### P-17 Administrador único y emergencia

No se añade segundo administrador inicialmente. Si el administrador pierde acceso, utiliza el entorno administrativo del proyecto para recuperar la misma cuenta, establecer contraseña nueva e invalidar accesos anteriores. No existe contraseña maestra ni registro público de administradores. El alta inicial y el procedimiento de emergencia deben documentarse y probarse antes de depender de ellos. Recuperar las cuentas de Vercel/Supabase depende de esos proveedores.

## 5 Cambios respecto a las fuentes anteriores

Los seis adjuntos originales describían una plataforma más amplia y una interfaz centrada en el mapa. La edición 2.0 la reorganizó alrededor de narración, imágenes y persistencia. La 2.1 incorporó P-01 a P-06 y VN-41 a VN-48. La 2.2 actualizó esos 48 requisitos con el límite global, instalación única y acuerdos P-07 a P-10. La 2.3 conserva sus identificadores, actualiza los afectados y añade VN-49 a VN-60 para los acuerdos posteriores. No introduce implementación.

| Área | Tratamiento vigente |
|---|---|
| Biblioteca de personajes | Conservada; compartir retrato y descripción en la misma campaña |
| Documentos, PDF alojados y audio/vídeo | Eliminados |
| Música | Bots de Discord externos, sin reproductor ni integración en Vulkan |
| R2 | Retirado; imágenes en Supabase Storage |
| React/TypeScript como reescritura obligatoria | Retirado; se aprovecha el original |
| Paleta burdeos de los Markdown originales | Sustituida por el fuego y paleta del ZIP |
| Salas en memoria y hoja local del ZIP | Antecedentes a adaptar, no persistencia válida |
| Pantalla del ZIP | Antecedente de presentaciones persistentes y reutilizables |
| Barra de personaje del ZIP | Se conserva marco por clase y se amplía a barra de juego de ancho completo |
| Historiales | Chat según P-10; presentaciones persistentes incluidas; otras funciones avanzadas según P-08 |

## 6 Trazabilidad y validaciones históricas

Los identificadores VN-01 a VN-60 son una base resumida nueva; no equivalen uno a uno a los 862 requisitos históricos. Los 684 enunciados originales ausentes siguen sin recuperarse. La aprobación de producto no certifica implementación ni cierra VER-005.

| Hallazgo | Estado actual |
|---|---|
| H01 Trazabilidad | Abierto; sin equivalencia histórica inventada |
| H02 Revocación de documentos | Documentos retirados; problema aplicable a imágenes privadas |
| H03 R2 | Decisión de proveedor sustituida; integración Storage pendiente |
| H04 Importación/exportación | Vigente; exportación de hojas en P-08 |
| H05 Rendimiento | Medir narrativa, tablero y nuevo chat |
| H06 Recuperación de avisos | Vigente para resultados, decisiones y actividad recuperable |
| H07 Autenticación | Passport/sesiones persistentes como primera opción; integración y revocación pendientes de prueba |
| H08 Respaldo coherente | Diseño completo decidido; coherencia PostgreSQL/Storage y restauración por probar |
| H09 Revocación activa | Vigente, también para chat e indicadores de escritura |
| H10 Pausa/archivo | Chat textual permitido y tiradas bloqueadas en pausa; pruebas pendientes |
| H11 Presencia GM | Margen de 60 segundos acordado; pruebas pendientes |
| H12 Aprobaciones concurrentes | Vigente |
| H13 Eventos temporales | Vigente; incluye indicador de escritura |
| H14 Cuotas | Cuotas, MB decimales y reservas aprobados; suficiencia, transferencia y concurrencia pendientes de validar |
| H15 Archivado multimedia | Gestor anterior retirado; cargas/reemplazos consistentes siguen necesarios |
| H16 Recuperación | Objetivo conservado, medición pendiente |
| H17 Migraciones | Reglas de traslado decididas; formatos reales y aplicación consistente por probar |
| H18 Regiones de mapa | Pospuesto expresamente; primera versión con niebla visual y límite declarado |

Se mantienen en sus fuentes los AUD-BA, AUD-AF y AUD-UX; no se inventan los enunciados ausentes. El marco funcional simplificado no autoriza perder propiedad, privacidad o cambios confirmados.

## 7 Referencias y límites de esta entrega

Se utilizan los seis Markdown adjuntos originales, el ZIP vulkan-online-produccion y las decisiones de esta conversación. La autoridad del propietario prevalece sobre versiones anteriores. El SRS gobierna comportamiento; DTR y Backend lo desarrollan; App Flow y UI UX lo presentan.

La [guía de escenas de Alchemy](https://help.alchemyrpg.com/en/articles/9821311-creating-a-scene) se consultó como referencia funcional de fondos y mapas. El enlace de la aplicación no expuso una sala autenticada en la consulta; no se afirma haber inspeccionado su interfaz de juego. La [guía de formato de Discord](https://support.discord.com/hc/en-us/articles/210298617-Markdown-Text-101-Chat-Formatting-Bold-Italic-Underline) concreta la referencia de formato textual. No se copiaron sus recursos gráficos ni se incluyeron funciones no solicitadas.

Se crean seis Markdown 2.3 y un ZIP, conservando las entregas 2.0, 2.1 y 2.2. La comprobación se limita a coherencia documental, enlaces internos y contenido del paquete. No se escribió código de aplicación, ejecutó el proyecto, instalaron dependencias, configuraron servicios ni desplegó nada. No hay maqueta ni pruebas de funcionamiento, seguridad, carga o accesibilidad.

La comparación de autenticación fue estática: [Passport Local](https://www.passportjs.org/packages/passport-local/), [Express Session](https://expressjs.com/en/resources/middleware/session/), [Auth.js Express](https://authjs.dev/reference/express), [Auth.js Credentials](https://authjs.dev/reference/core/providers/credentials), [Better Auth Username](https://better-auth.com/docs/plugins/username) y [Lucia](https://lucia-auth.com/). La integración con Supabase se apoya como dirección en [JWT externos](https://supabase.com/docs/guides/auth/jwts) y [autorización de Realtime](https://supabase.com/docs/guides/realtime/authorization). Las referencias documentan posibilidades y límites; no certifican una integración de Vulkan.

## 8 Cierre de las ocho propuestas de diseño

Las ocho propuestas fueron aprobadas conjuntamente. Esta tabla separa lo cerrado en diseño de la evidencia que solo se obtendrá al implementar.

| Punto | Estado y decisión | Desarrollo en esta entrega | Validación restante |
|---|---|---|---|
| 1. Consolidación documental | Decidido y realizado en documentación: seis archivos 2.3, antecedentes conservados y estados explícitos | Los seis documentos y este registro | No acredita ejecución del software |
| 2. Autenticación integrada | Decidido: Passport, passport-local y express-session persistente; sin correo/dominio de pago | SRS VN-02, 49–51, 60; DTR §11; Backend §11; Flujos §1, 9, 15; UI §13 | Fijar versiones/adaptador, protección de credenciales, despliegue y recuperación |
| 3. Permisos y revocación | Decidido: servidor valida lecturas/escrituras; Realtime principalmente avisa y consultas autorizadas recuperan datos | SRS VN-57; DTR §3–4; Backend §12 | Identidad firmada cuando corresponda, corte en canales abiertos y enlaces de imágenes |
| 4. Datos persistentes | Decidido: una base, identidad permanente y separación de cuenta/sesión/encuentro/personaje/token | DTR §2; Backend §1–4 | Esquema concreto, restricciones, políticas y migraciones |
| 5. Operaciones consistentes | Decidido: cuenta/invitación indivisible, reservas de plazas y bytes, deduplicación y versiones | SRS VN-28, 30, 52, 58; DTR §12; Backend §10–13 | Carreras, fallos parciales, resultado desconocido y conciliación |
| 6. Importación | Decidido: cuatro pasos, escena nueva no activa y ficha existente preservada | SRS VN-33, 54–55; DTR §7; Backend §13; Flujos §11; UI §15 | Exportaciones reales, campos y formatos, cuotas y todo o nada |
| 7. Respaldo/restauración | Decidido: copia completa protegida, inventario/integridad/versión; restauración global en mantenimiento y revocación de accesos recuperados | SRS VN-34, 40, 56; DTR §7; Backend §14; Flujos §11; UI §15 | Coherencia de copia, entorno de verificación, protección y restauración real |
| 8. Etapas de implementación | Decidido: avanzar por etapas verificables, conservando original hasta validar traslado | Sección 9 de este registro | Ejecutar pruebas al implementar; todavía no realizadas |

No quedan estos ocho puntos abiertos como decisiones de producto. Los detalles técnicos identificados no se ocultan ni se presentan como probados. Las pruebas necesitan código futuro y no constituyen un bloqueo circular que exija demostrar una implementación antes de escribirla.

## 9 Etapas y validaciones técnicas pendientes

| Etapa aprobada | Contenido | Evidencia necesaria antes de darla por completada |
|---|---|---|
| 1. Cuentas y acceso | Invitaciones, recuperación, administrador e inactividad | Alta sin correo; consumo único/cancelación/vencimiento; aviso a los 115 minutos; expiración a las dos horas sin renovación automática; sesiones persistentes y emergencia administrativa |
| 2. Permisos y persistencia | Campañas, personajes, guardado y conexión autorizada con Supabase | Aislamiento entre campañas; notas privadas; identidad estable; revocación en pestañas/dispositivos/canales; consultas e imágenes autorizadas |
| 3. Encuentros | Tres plazas, pausa y reconexión | Inicio concurrente sin cuarta plaza; pausa conserva reserva; finalizar libera; última conexión válida del GM y margen de 60 segundos; reconexión sin pérdida ni duplicación |
| 4. Narración | Imágenes, presentaciones, chat y dados | Cuotas y reservas, referencias protegidas, carga fallida; historial persistente y privado; tiradas confirmadas e inmutables; texto permitido y dados bloqueados durante pausa |
| 5. Tablero | Adaptación del original, barra inferior y criaturas | Sin cabecera; marco/PG; controles y chat izquierdo; datos coherentes entre modos; mascotas/familiares aprobados; niebla visual sin promesa de secreto del archivo |
| 6. Importación y respaldos | Traslado revisado, copias y recuperación completa | Muestras reales; escena nueva no activa; fichas preservadas; ausencia de publicación parcial; integridad de copia y restauración aislada; accesos/enlaces anteriores invalidados |
| 7. Validación conjunta | Seguridad, móvil, accesibilidad, consumo y concurrencia | Tres campañas de diez personas con sus conexiones reales; objetivos de rendimiento medidos; consumo compatible con coste cero; pruebas integrales de seguridad y recuperación |

Las comprobaciones esenciales se realizan en cada etapa; la etapa final no justifica posponer hasta entonces errores de permisos o pérdida de datos. El original de producción permanece hasta comprobar el traslado y la nueva versión. Una reserva o despliegue no demuestra capacidad por sí sola.

Pendientes materiales para las pruebas: exportaciones reales de personajes/mesas que el grupo quiera conservar, entorno de prueba separado y acceso autorizado a los servicios durante la futura implementación. La falta de esas pruebas no impide consolidar hoy el diseño, pero impide certificar migración, restauración, seguridad o suficiencia gratuita.

## 10 Funciones pospuestas

- Protección del archivo de mapa por regiones; inicialmente niebla visual.
- Copias automáticas y monitorización integrada.
- Contenedores y transferencias automatizadas de inventario.
- Delegación avanzada y plantillas para sistemas distintos de D&D 5e 2014.
- Bandeja general de notificaciones y búsquedas avanzadas del historial.
- Exportación de fichas PNG/PDF.

No hay papelera de imágenes ni segundo administrador en la primera versión. Su ausencia no elimina la gestión de referencias ni la recuperación administrativa de emergencia. Chat persistente, presentaciones reutilizables, inventario editable, aprobaciones e importación/exportación compatible de datos de juego permanecen dentro del alcance.

## 11 Historial de esta consolidación

| Fecha | Versión | Motivo |
|---|---|---|
| 10 de diciembre de 2026 | 2.0 | Reorganizar seis fuentes alrededor de narración, imágenes, persistencia y fuego |
| 10 de diciembre de 2026 | 2.1 | Incorporar decisiones P-01 a P-06, barra inferior, chat y presentaciones |
| 10 de diciembre de 2026 | 2.2 | Consolidar instalación única, 800 MB y acuerdos P-07 a P-10 |
| 11 de diciembre de 2026 | 2.3 | Incorporar todos los acuerdos posteriores y cerrar ocho propuestas de diseño, manteniendo pendientes técnicos explícitos |
