# Vulkan VTT requisitos de la experiencia narrativa

Versión 2.3 · 11 de diciembre de 2026 · Diseño aprobado; implementación y pruebas pendientes

Vulkan será una mesa privada de rol centrada en la narración. El GM presentará escenas e imágenes y podrá abrir un tablero táctico cuando haga falta. Los personajes, las partidas y sus estados confirmados permanecerán guardados entre encuentros. La identidad visual conservará el fuego del proyecto original.

Esta edición consolida todos los acuerdos aprobados hasta el 11 de diciembre de 2026 y sustituye el alcance operativo de la 2.2. El [registro de adaptación](06_Registro_de_adaptacion_v2.3.md) separa decisiones, validaciones técnicas pendientes y funciones pospuestas. «Decidido» no significa implementado ni probado. Los documentos y el ZIP originales, y las versiones 2.0 a 2.2, se conservan como antecedentes.

## 1 Alcance

### Se conserva

- Cuentas permanentes, campañas privadas y participantes autorizados.
- Sesiones de juego que puedan cerrarse y retomarse sin perder datos confirmados.
- Personajes persistentes, sus hojas y una biblioteca de personajes compartida entre usuarios.
- Escenas narrativas con imagen, título y texto breve escrito en la aplicación.
- Chat de texto con formato y tiradas integradas en ambos modos de juego.
- Presentaciones reutilizables de lugares y PNJ con imagen, título y descripción, conservadas en un historial del GM.
- Mapas, tokens, cuadrícula, medición, dibujo y niebla manual cuando se use el tablero.
- Retratos de personajes, PNJ y enemigos; imágenes de mapas y escenas.
- Dados, PG, recursos, equipo y notas de personaje, con ajustes manuales de D&D 5e 2014.
- Importación y exportación compatible de mesas y personajes, y recuperación administrativa.
- Estética de fuego, controles accesibles y funcionamiento en escritorio y móvil.

### Se elimina

No habrá cargas de PDF, manuales, documentos ofimáticos, audio ni vídeo. Se eliminan el reproductor, las listas musicales, la sincronización de audio, los controles de volumen y la biblioteca documental o multimedia general. La música se reproduce mediante los bots de Discord que el grupo ya utiliza, fuera de Vulkan. No se construirá integración, bot, reproductor incrustado ni control remoto de Discord.

El texto breve de escenas y las notas de personaje son datos de juego; no constituyen un sistema de documentos. La biblioteca de personajes permanece y no debe confundirse con la biblioteca multimedia eliminada.

### Simplificación aprobada

El núcleo inicial conserva inventario editable, criaturas y permisos básicos. Se posponen para etapas posteriores los contenedores y transferencias automatizadas, las plantillas para sistemas distintos de D&D 5e 2014, la delegación avanzada, la bandeja general de notificaciones, las búsquedas avanzadas del historial y la exportación de hojas PNG/PDF. Permanecen las aprobaciones del GM, mascotas y familiares aprobados, chat persistente, historial de presentaciones e importación/exportación de mesas y personajes. La información indispensable sobre invitaciones, revisiones y guardado permanecerá accesible en su contexto.

También se posponen protección del mapa por regiones, copias automáticas y monitorización integrada. No habrá papelera de imágenes en la primera versión. La importación de archivos JSON de juego y los respaldos administrativos no constituyen alojamiento de documentos para los jugadores.

## 2 Términos

| Término | Significado |
|---|---|
| Cuenta | Identidad permanente de una persona. |
| Sesión de acceso | Autenticación temporal de la cuenta. |
| Campaña o mesa | Espacio persistente que agrupa participantes, personajes y escenas. |
| Mesa exportada del original | Archivo de un tablero; se importa como escena de una campaña, no como historial completo de campaña. |
| Sesión de juego | Encuentro dentro de una campaña; terminarlo no elimina la campaña. |
| Conexión | Pestaña o dispositivo conectado; no determina propiedad. |
| Personaje | Hoja permanente con propietario e identidad propios. |
| Token | Representación del personaje o criatura en un mapa. |
| Escena | Unidad narrativa con imagen y texto opcionales, y un mapa táctico opcional. |
| Compartir | Autorizar consulta de una proyección del personaje; no implica editarlo. |

## 3 Requisitos de la nueva base

Los identificadores VN son nuevos y exclusivos de esta edición. No renumeran ni certifican equivalencia individual con los 862 requisitos históricos.

### Acceso y campaña

- **VN-01 Identidad estable.** La propiedad y los permisos estarán vinculados a cuentas, nunca a identificadores de socket, nombres o pestañas.
- **VN-02 Acceso privado.** Autenticación integrada en Vulkan mediante nombre de usuario único y contraseña, sin correo real ni ficticio ni teléfono exigido al jugador. El registro será por invitación. Passport con passport-local y express-session con sesiones persistentes en PostgreSQL es la primera opción aprobada, pendiente de validación técnica y fijación de versiones. Cada operación comprobará identidad, sesión, pertenencia y permiso. No se exige otro proveedor de cuentas.
- **VN-03 Roles.** Cada campaña tendrá un GM y jugadores. El administrador técnico no tendrá acceso funcional automático a secretos de otras campañas.
- **VN-04 Membresías.** Las invitaciones requerirán aceptación. Salir o ser expulsado revocará el acceso de campaña, sin borrar los personajes propios. Se conserva la vigencia previa de siete días para invitaciones de campaña.
- **VN-05 Ciclo de campaña.** Crear, archivar y reactivar conservará relaciones y datos. Transferir la dirección requerirá aceptación; un GM deberá transferirla antes de abandonar su campaña. Archivar permitirá consulta, no juego ordinario. Se conservarán las excepciones de salida, duplicación y retirada autorizada.

### Personajes y biblioteca compartida

- **VN-06 Permanencia.** Los personajes conservarán hoja, retrato, PG, recursos, equipo y relaciones entre sesiones y dispositivos, aunque no tengan token en la escena activa.
- **VN-07 Biblioteca.** El propietario comparte expresamente el retrato y la descripción de su personaje solo con miembros de su misma campaña. No se publica automáticamente ni se revela su hoja de juego. Retirar la compartición o perder membresía impide nuevas consultas por esa vía.
- **VN-08 Propiedad.** Compartir no transferirá propiedad ni concederá edición. Las notas privadas estarán separadas de los datos compartibles; no aparecerán en listados, eventos ni exportaciones para terceros.
- **VN-09 Copias.** Consultar un personaje compartido no permite copiarlo ni editarlo. El propietario puede duplicar sus propios personajes con identidad y progresión independientes.
- **VN-10 Vinculación.** Se conserva como regla previa una campaña activa por personaje. Para otra campaña se usará una copia independiente. La consulta compartida no cuenta como vinculación.
- **VN-11 Incorporación.** El GM revisará la versión presentada antes de incorporarla a su campaña. Editar una solicitud de incorporación exige cancelarla y presentarla de nuevo; rechazarla requiere motivo.
- **VN-12 Cambios.** Se conservan las aprobaciones de cambios de raza, clase y nivel del jugador. Los cambios ordinarios autorizados no necesitan nueva aprobación. Una aprobación no restaurará PG, equipo o recursos antiguos. Ante edición directa del GM, solo se descarta la parte conflictiva de la propuesta y se informa al jugador.
- **VN-13 Retirada.** Retirar individualmente un personaje mientras el usuario sigue en la campaña requiere aprobación del GM, conforme a la regla previa. Abandonar la campaña es otro flujo. El personaje conserva sus datos; los cambios pendientes pueden quedar como borrador privado.
- **VN-14 Criaturas.** PNJ, enemigos y acompañantes conservarán identidad, retrato, recursos y vínculos. El jugador puede preparar y solicitar mascotas o familiares bajo su control; necesitan aprobación del GM antes de usarse en partida. Esta acción no concede creación de enemigos ni acceso al catálogo privado del GM. Su información oculta no se entregará a jugadores sin permiso. La biblioteca compartida de personajes no publica automáticamente criaturas del GM.

### Escenas narrativas y tablero

- **VN-15 Vista principal.** Entrar a una partida nueva mostrará la experiencia narrativa; al retomar, se recuperará el modo y la escena confirmados, aunque el último modo fuera táctico.
- **VN-16 Presentación.** El GM podrá configurar el fondo de la sala narrativa y, por separado, preparar una presentación de lugar o PNJ con imagen, título y descripción. Solo se revela al confirmar. Las presentaciones se conservan para reutilizarlas; no será obligatorio aportar una imagen para narrar.
- **VN-17 Alternancia.** El GM podrá pasar de narración a tablero y volver, manteniendo los mismos personajes, PG y recursos. La cámara personal y los paneles no se compartirán.
- **VN-18 Escenas.** Solo la escena activa autorizada se entregará a jugadores. Preparar otra escena no la revelará. Duplicar una escena no creará copias de personajes personales.
- **VN-19 Tablero.** Se conservarán mapas, zoom, desplazamiento, medición, cuadrícula, tokens, dibujo y niebla manual. Cuadrícula cuadrada y hexagonal siguen como capacidades previstas; su cobertura en el código no se presume.
- **VN-20 Posiciones.** Las posiciones definitivas se guardarán por escena y respetarán límites válidos. Volver a una escena recuperará las posiciones válidas conservadas, salvo punto de entrada elegido por el GM.
- **VN-21 Privacidad.** La primera versión utiliza ocultación visual del mapa; la protección por regiones se pospone. El GM utilizará mapas para jugadores sin anotaciones secretas. La niebla ambiental es decorativa y una imagen completa ya descargada no se declara protegida. Los enemigos, PNJ, notas y escenas no revelados siguen sujetos a permisos antes de entregarse: la simplificación del mapa no elimina su privacidad.
- **VN-22 Dados.** El servidor confirmará las tiradas y su audiencia. Los dados 3D serán una representación opcional; una tirada no aplicará daño automáticamente.
- **VN-23 Edición compartida.** Movimientos, recursos y dibujos se actualizarán por entidad u operación. Una copia local antigua no podrá reemplazar el estado completo de otros usuarios.

### Sesiones y guardado

- **VN-24 Guardado.** Cada cambio persistente autorizado se guardará sin exigir exportación manual. La interfaz distinguirá pendiente, confirmado, rechazado, conflicto y resultado desconocido.
- **VN-25 Continuidad.** El GM dispone de Iniciar sesión y Finalizar sesión. Cada encuentro registra número, título opcional y fecha/hora de inicio y cierre, con sus mensajes y tiradas vinculados al historial de campaña. Finalizar conserva campaña, personajes, escena y tablero. El guardado es continuo y no depende de pulsar Finalizar. Salir todos o perder la conexión no finaliza el encuentro ni elimina datos confirmados; se aplica la pausa correspondiente. Al regresar se recuperarán permisos y estado actuales.
- **VN-26 Pausa.** Tras 60 segundos sin ninguna conexión válida del GM se pausa la partida. Otra conexión válida evita esa pausa. La pausa manual es inmediata. Después de una pausa, el GM debe pulsar Reanudar; su regreso no reanuda automáticamente.
- **VN-27 Operaciones durante pausa.** Los jugadores podrán consultar fichas, escribir notas privadas, ajustar su vista y leer o enviar texto en el chat. Se bloquean movimientos, tiradas, cambios de PG, recursos e inventario. El GM puede preparar escenas sin publicarlas. Estas reglas se aplican en narración y tablero, tanto en pausa manual como por ausencia del GM. Las tiradas requieren que el GM reanude.
- **VN-28 Reintentos.** Repetir una operación después de un corte no duplicará tiradas ni consumos. Sin conexión no se confirmarán cambios compartidos. Una operación de resultado desconocido se consultará antes de repetirla.

### Imágenes y recuperación

- **VN-29 Archivos admitidos.** Solo se admitirán JPEG, PNG y WebP estáticos para mapas, fondos, presentaciones y retratos. Retratos: 2 MB y hasta 1024 × 1024 píxeles; fondos y presentaciones narrativas: 4 MB y 2560 píxeles en el lado mayor; mapas: 8 MB y 4096 píxeles en el lado mayor. Se intenta optimizar antes de subir, conservando proporciones y transparencia cuando corresponda; si no es posible, se rechaza con motivo.
- **VN-30 Almacenamiento.** Habrá una sola instalación privada para todas las campañas del grupo de amigos. Las imágenes irán a Supabase Storage; la base de datos conservará referencias, propietario, permisos, tamaño y estado. Se fijan 200 MB por campaña, 20 MB por usuario para retratos personales y 800 MB globales para todas las imágenes, incluidas miniaturas y demás versiones almacenadas. MB es decimal: 1 MB = 1.000.000 bytes. Se avisa al 80 % de cada cuota: 160 MB, 16 MB y 640 MB respectivamente. Se bloquean nuevas cargas que superen cualquier límite aplicable, sin borrar lo existente ni impedir su consulta por causa de la cuota interna. Las cuotas individuales no reservan espacio. Compartir o volver a presentar la misma imagen no crea otra copia. No se almacenarán imágenes base64 dentro del estado de partida; fichas, sesiones y chat consumen base de datos por separado.
- **VN-31 Cargas.** Se validarán contenido, dimensiones, tamaño y autorización. Las cargas incompletas no se mostrarán como guardadas. Sustituir una imagen no podrá romper escenas que aún la usan.
- **VN-32 Ausencias.** Una imagen fallida o no disponible mostrará un aviso y conservará los datos de personaje o escena. Finalizar una sesión no borrará imágenes.
- **VN-33 Portabilidad.** Se conservará la importación/exportación compatible de personajes y mesas. Antes de importar se informarán destino, campos incompatibles, conflictos y asignación de propietario; no habrá sobrescritura silenciosa ni aplicación parcial.
- **VN-34 Respaldo.** El único administrador genera manualmente una copia completa al terminar cada encuentro y antes de actualizar. Conserva las tres copias recientes fuera de Storage de Vulkan, sin sobrescribir la última copia válida antes de comprobar la nueva. Incluye datos persistentes, cuentas y relaciones, imágenes necesarias, inventario, integridad, fecha y versión de formato. Se protege por contener información privada y de autenticación; las claves de infraestructura se custodian por separado. Exportar una mesa no equivale a este respaldo. Se verificará integridad y restauración antes de depender de la copia.

### Interfaz y calidad

- **VN-35 Identidad visual.** Se conservarán el símbolo, las llamas y la estética oscura y roja del ZIP original, con controles legibles y espacio principal para la escena.
- **VN-36 Accesibilidad.** Los controles convencionales tomarán WCAG 2.2 AA como referencia; habrá teclado, foco visible, etiquetas y reducción de movimiento. Las herramientas gráficas necesitarán alternativas verificadas.
- **VN-37 Ligereza.** El motor táctico, los dados 3D y las imágenes de escenas futuras no se cargarán innecesariamente. Las animaciones de fuego no impondrán esperas artificiales.
- **VN-38 Infraestructura.** Se utilizarán Vercel Hobby, su dirección gratuita estable, Supabase Free y Supabase Storage para imágenes, sujetos a cuotas. No se comprará dominio. Cloudflare R2 queda retirado. Se conservará la base JavaScript/Vite/Express del original sin exigir reescritura completa en React/TypeScript ni Next.js. La integración de autenticación está diseñada pero no probada. No se contratarán servicios de pago automáticamente.
- **VN-39 Capacidad.** Máximo de tres campañas con encuentro abierto simultáneamente, con objetivo de diez participantes en cada una: treinta personas en juego. El número de conexiones puede ser mayor por pestañas/dispositivos y debe medirse. Se mantienen los objetivos previos de propagación de operaciones pequeñas de hasta 500 ms p95, carga utilizable en cinco segundos y cerca de 30 FPS en tablero, bajo un perfil de prueba todavía por concretar. No son resultados medidos ni garantía de suficiencia del plan gratuito.
- **VN-40 Recuperación.** El último respaldo válido limita la información recuperable ante pérdida catastrófica. Se conserva el objetivo previo de restaurar en hasta cuatro horas desde que estén disponibles infraestructura, copia y procedimiento; no se garantiza pérdida máxima de 24 horas con copias manuales.

### Barra de juego, chat e historial de presentaciones

- **VN-41 Tablero abierto.** El tablero no tendrá cabecera ni barra superior permanente. Una barra de juego ocupará todo el ancho del borde inferior; los controles de sesión y salida estarán accesibles sin reinstalar una cabecera.
- **VN-42 Barra inferior.** Incluirá retrato con el marco de clase del original, barra de PG con valores actual/máximo y botones para ficha, dados y Agregar PNJ. La barra completa ocupa el ancho, no la barra de PG por sí sola. El marco neutral sirve cuando no haya clase reconocida. Agregar PNJ permite solicitar mascotas o familiares; se muestra la aprobación pendiente y se impide su uso hasta que el GM apruebe.
- **VN-43 Chat lateral.** En el tablero, el icono de chat estará sobre la barra inferior, encima del retrato a la izquierda. El panel abierto permanecerá anclado a ese lado y encima del retrato. Mensajes y tiradas compartirán una cronología con tarjetas de bordes redondeados y fondo oscuro semitransparente que deje entrever el mapa, manteniendo el texto opaco y legible.
- **VN-44 Autoría y formato.** Cada mensaje mostrará el usuario real que lo envió; podrá asociarse además a un personaje autorizado sin ocultar la cuenta responsable. Se admitirá formato de texto como Discord: negrita, cursiva y los restantes formatos recogidos en UI UX. No implica integración con Discord ni admisión de adjuntos. Las tarjetas de tirada mostrarán usuario, fórmula, desglose y resultado confirmado.
- **VN-45 Escritura en curso.** El chat mostrará avisos como «Vulkano está escribiendo…», solo a miembros autorizados. La señal es temporal, no revela el borrador y desaparece al enviar, dejar de escribir o desconectarse.
- **VN-46 Continuidad del chat.** La sala narrativa permite escribir y lanzar dados en el mismo panel de actividad. Texto y tiradas se conservan entre encuentros dentro de la campaña, vinculados a su sesión y cargados progresivamente. Cambiar de modo no duplica ni reinicia entradas. Cada usuario puede editar o borrar sus propios mensajes de texto; los editados se identifican. El GM puede borrar texto de la campaña, pero no editar palabras ajenas. Las tiradas confirmadas no se editan ni borran; una corrección crea otra entrada. Las tiradas privadas siguen restringidas y la señal de escritura es efímera.
- **VN-47 Historial de presentaciones.** Cada presentación de imagen, título y descripción se conserva en la campaña para que el GM pueda volver a mostrarla. Reutilizar referencia la imagen existente y crea una nueva presentación visible, no una copia binaria. El historial completo es una herramienta del GM; no se concede a jugadores acceso a material no presentado. Abrirlo para preparar no revela automáticamente su contenido.
- **VN-48 Ligereza del historial.** El chat no admite cargas de archivos. Fondos y presentaciones consumen la cuota de imágenes de campaña y sus metadatos son datos persistentes. Se cargan entradas de historial progresivamente; las imágenes secretas no se precargan. El historial de presentaciones solicitado no es la biblioteca documental eliminada.

### Acceso, administración y traslado aprobados en 2.3

- **VN-49 Invitación de registro.** El administrador genera un enlace por amigo, de un solo uso, cancelable y válido una hora desde su creación. Puede enviarlo manualmente por su canal habitual. Abrirlo o previsualizarlo no lo consume: se consume al crear correctamente la cuenta. La invitación no concede acceso automático a campañas ni roles administrativos. La caducidad del enlace no caduca la cuenta. Las invitaciones de campaña de VN-04 conservan sus siete días.
- **VN-50 Recuperación de acceso.** Tras verificar al amigo por su canal habitual, el administrador genera un enlace para esa cuenta, cancelable, de un uso y una hora. Otro enlace invalida el anterior. Se consume al guardar la contraseña nueva, no al abrirlo. La contraseña no se muestra al administrador. El cambio invalida todos los accesos anteriores y conserva cuenta, personajes y permisos. No finaliza encuentros; se aplica la pausa si desaparece la última conexión válida del GM.
- **VN-51 Inactividad.** Cada sesión de acceso vence tras dos horas sin interacción del usuario, comprobadas por servidor. Escribir, consultar fichas, navegar por paneles, desplazar el mapa y realizar acciones cuentan como actividad. Mensajes recibidos, acciones de terceros, animaciones y reconexiones automáticas no cuentan. Cinco minutos antes se avisa y se ofrece Continuar conectado. Al vencer se exige usuario y contraseña; los datos confirmados permanecen. La actividad en otro dispositivo no renueva esta sesión. Las pestañas que comparten una misma sesión no se consideran identidades distintas. Vencer no cierra el encuentro ni libera su plaza; si afecta a la última conexión válida del GM se inicia el margen de 60 segundos de VN-26.
- **VN-52 Plazas simultáneas.** Iniciar sesión de juego reserva una de tres plazas globales. Pausar o desconectarse conserva la plaza. Finalizar la libera. Una cuarta campaña puede consultar fichas y preparar material, pero no iniciar su encuentro. El administrador puede finalizar un encuentro olvidado, conservando datos e historial. La reserva debe impedir que solicitudes simultáneas abran una cuarta plaza.
- **VN-53 Gestión de imágenes.** El propietario administra retratos personales y el GM las imágenes de su campaña. Antes de borrar se muestran referencias y espacio que se liberaría. Una imagen en uso exige primero sustituirla o retirar todas sus referencias; quitar una referencia no borra un archivo usado en otro lugar. Las imágenes sin uso se eliminan con confirmación, sin papelera inicial. La recuperación requiere resubida o copia de seguridad. Eliminar la imagen no elimina personajes ni textos de presentaciones.
- **VN-54 Mesas importadas.** Leer, mostrar diferencias, asignar destino/propietarios y confirmar. Cada mesa del GM crea una escena táctica nueva en la campaña elegida, sin sustituir ni activar la escena actual. Una exportación de jugador no se trata como mesa completa del GM. Se identifican campos incompatibles e imágenes faltantes; no se inventan históricos ausentes. El original se conserva hasta verificar el traslado.
- **VN-55 Personajes importados.** La revisión permite vincular explícitamente un token a un personaje existente o crear uno nuevo con propietario asignado y aprobaciones aplicables. No se vincula solo por nombre. Al vincular, se conserva la ficha vigente, incluidos PG, recursos, equipo y nivel; la mesa aporta posición y configuración visual de la escena, sin alterar el retrato o datos canónicos de la ficha. Restaurar una ficha antigua es otra importación revisada y autorizada. Varios tokens en escenas de la misma campaña no duplican la ficha.
- **VN-56 Restauración completa.** Primera versión: restauración administrativa de toda la instalación, en mantenimiento y sin partidas activas. Se verifica previamente en un entorno separado una copia íntegra, su versión y punto temporal. Tras restaurar se invalidan las sesiones de acceso y enlaces temporales recuperados, sin reactivar permisos de acceso caducados. El último respaldo válido limita lo recuperable; no hay garantía de pérdida máxima de 24 horas.
- **VN-57 Autorización y avisos.** El servidor verifica cada lectura y modificación de datos privados. Realtime sirve principalmente como aviso de cambios y las consultas autorizadas recuperan el contenido persistente. No se difunden fichas completas ni secretos en avisos generales. El borrado de una sesión web no se presume suficiente para revocar canales ya abiertos; ese comportamiento y la entrega de imágenes deben probarse. Lo descargado legítimamente no puede retirarse del dispositivo.
- **VN-58 Consistencia.** Crear cuenta y consumir invitación deben completarse juntos o no aplicarse. Las plazas se reservan antes de iniciar el encuentro y el espacio antes de cargar imágenes. Las reservas fallidas se liberan. Los reintentos no duplican operaciones; se detectan versiones concurrentes. Una importación no se publica a medias: ante fallo se conserva el estado anterior y se reconcilian temporales.
- **VN-59 Coste cero.** El administrador revisa consumo en los paneles de los proveedores. No se añade monitorización propia ni se activa pago automáticamente. Si el uso excede lo disponible se ajustan partidas simultáneas o imágenes, o se espera la renovación de la cuota correspondiente. Ante interrupción del proveedor se informa y se distinguen cambios confirmados de no guardados. No se borran campañas, personajes ni historial para resolver consumo.
- **VN-60 Administrador.** Un único administrador inicialmente. Su recuperación de emergencia usa el acceso al entorno administrativo de Vercel/Supabase, mantiene la misma cuenta e invalida accesos anteriores. No hay registro público de administradores ni contraseña maestra. El procedimiento de creación inicial y recuperación se documenta y prueba antes del uso real. Recuperar las cuentas de los proveedores depende de sus propios procedimientos.

## 4 Aceptación del núcleo

| Escenario | Resultado esperado | Requisitos |
|---|---|---|
| Todos salen y regresan otro día | Misma campaña, personajes, escena y estado confirmado | VN-01, 06, 24–25 |
| Narración, tablero y vuelta | Sin duplicar personajes ni perder PG o posiciones | VN-15–20 |
| Consultar un personaje compartido | Solo campos autorizados; sin edición ni notas privadas | VN-07–09 |
| Recargar como GM | Recuperar el estado vigente; no enviar una copia vacía | VN-23–25 |
| Perder conexión tras guardar | Recuperar resultado sin duplicar el efecto | VN-24, 28 |
| Subir PDF, audio o vídeo | Rechazarlo sin crear un recurso disponible | VN-29–31 |
| Acceso revocado | Rechazar nuevas lecturas y escrituras, también en tiempo real | VN-02, 04, 21 |
| Restaurar una copia | Recuperar identidades, relaciones, permisos e imágenes | VN-34, 40 |
| Abrir tablero | Sin cabecera; barra de ancho completo, marco de clase y PG | VN-41–42 |
| Escribir y lanzar 1d20 + 3 | Mismo chat; usuario visible y resultado oficial diferenciado de texto común | VN-43–46 |
| Volver a mostrar una presentación | Recuperar imagen, título y descripción sin duplicar el archivo | VN-47–48 |
| Ausencia del GM durante 60 segundos | Pausa; sin tiradas ni movimientos; reanudación expresa | VN-26–27 |
| Conversar durante pausa | Lectura y envío de texto permitidos; tiradas bloqueadas | VN-27, 46 |
| Solicitar un familiar | Sin uso en partida hasta aprobación del GM | VN-14, 42 |
| Finalizar y comenzar otro encuentro | Historial conservado y vinculado a sus sesiones; estado de juego continuo | VN-25, 46 |
| Intentar exceder una cuota | Carga rechazada sin borrar imágenes; control conjunto de campaña/usuario y total | VN-30–31 |
| Corregir una tirada | Nueva entrada; resultado anterior inalterado | VN-22, 46 |
| Dos usos simultáneos de una invitación | Una sola cuenta creada; enlace consumido una sola vez | VN-49, 58 |
| Enlace cancelado, vencido o previsualizado | Cancelado/vencido rechazado; previsualizar no consume | VN-49–50 |
| Dos horas sin interacción | Aviso cinco minutos antes; después, acceso vencido aunque lleguen eventos | VN-51 |
| Recuperar contraseña desde otro dispositivo | Misma cuenta y datos; accesos anteriores invalidados | VN-50, 57 |
| Tres plazas ocupadas y dos nuevos inicios | Ninguna cuarta plaza; consulta y preparación siguen disponibles | VN-52, 58 |
| Borrar una imagen utilizada por dos escenas | Bloqueo hasta retirar o sustituir todas las referencias | VN-53 |
| Importar una mesa con personaje existente | Escena nueva no activa; ficha actual intacta | VN-54–55 |
| Fallar una carga o importación | Sin publicación parcial; reservas y temporales reconciliados | VN-31, 58 |
| Restaurar la instalación | Integridad comprobada y accesos/enlaces temporales anteriores invalidados | VN-34, 56, 60 |
| Interrupción por cuotas del proveedor | Aviso y estado de guardado veraz; sin borrado para liberar consumo | VN-59 |

Todos estos escenarios son criterios para pruebas futuras. No se ejecutaron en esta entrega. Los ocho cierres de diseño y sus evidencias pendientes se encuentran en el registro §8.

## 5 Documentos relacionados

[Decisiones técnicas](02_DTR_Vulkan_v2.3.md) · [Backend](03_Backend_Vulkan_v2.3.md) · [Flujos](04_App_Flow_Vulkan_v2.3.md) · [Interfaz](05_UI_UX_Vulkan_v2.3.md) · [Adaptación y pendientes](06_Registro_de_adaptacion_v2.3.md)
