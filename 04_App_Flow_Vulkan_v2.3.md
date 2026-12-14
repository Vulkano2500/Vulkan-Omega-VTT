# Vulkan VTT recorridos de la mesa narrativa

Versión 2.3 · 11 de diciembre de 2026 · Flujos aprobados; funcionamiento pendiente de prueba

La navegación permite preparar personajes y escenas fuera de la partida, entrar a una mesa narrativa y abrir el mapa cuando el GM lo necesite. Los flujos comparten el mismo estado persistente; alternar de vista no crea otra partida.

Referencias: [SRS](01_SRS_Vulkan_v2.3.md), [interfaz](05_UI_UX_Vulkan_v2.3.md) y [pendientes](06_Registro_de_adaptacion_v2.3.md).

## 1 Acceder y elegir mesa

1. Abrir Vulkan y comprobar la sesión de acceso.
2. Si no es válida, iniciar sesión con usuario y contraseña, sin correo ni teléfono exigido.
3. Mostrar las mesas propias o autorizadas y la biblioteca de personajes.
4. Abrir una campaña para prepararla o retomar su sesión de juego.

Gestionar una campaña no inicia una partida. Un error de conexión no se presenta como credenciales incorrectas. El cierre de acceso no borra mesas ni personajes.

Vulkan utiliza la dirección gratuita estable de Vercel. Passport con sesiones persistentes es la primera opción aprobada, pendiente de validación técnica; no cambia el recorrido del usuario ni exige cuentas en otro proveedor.

Para registrarse: el administrador genera un enlace individual de un uso, válido una hora desde su creación y cancelable, y lo envía manualmente. El amigo elige usuario único y contraseña; solo completar correctamente el registro consume la invitación. Abrirla o previsualizarla no consume. Una invitación vencida o cancelada no permite crear la cuenta. No hay registro público ni acceso automático a campañas.

Para recuperar acceso: el amigo contacta al administrador por el canal habitual; tras verificarlo, este genera un enlace de una hora, cancelable y de un uso para esa cuenta. Emitir otro invalida el anterior. Guardar la nueva contraseña consume el enlace e invalida todos los accesos anteriores, conservando cuenta y datos. El administrador no consulta la contraseña.

## 2 Crear e invitar

El creador da nombre a la campaña y asume su dirección. Invita a cuentas autorizadas; el destinatario acepta o rechaza. La aceptación concede membresía, pero no incorpora automáticamente un personaje.

Las invitaciones de cuenta son administrativas, duran una hora y son distintas de las de campaña, que conservan su vigencia de siete días y requieren aceptación. Las invitaciones vencidas o revocadas no conceden acceso. El GM puede preparar escenas antes de iniciar la sesión.

## 3 Crear y conservar un personaje

1. Abrir Mis personajes y crear una ficha D&D 5e 2014.
2. Introducir identidad, estadísticas y campos de juego necesarios.
3. Elegir un retrato opcional y verificar su carga.
4. Guardar; mostrar pendiente hasta recibir confirmación.
5. Volver a abrir la misma ficha desde otra sesión o dispositivo autorizado.

La hoja no requiere tener un token colocado. La propuesta inicial usa una ficha organizada por secciones y campos libres para ajustes manuales; un motor genérico de múltiples sistemas se pospone.

Ante una versión antigua, mostrar conflicto y recuperar el estado actual sin borrar silenciosamente los cambios del otro usuario. Las notas privadas se identifican y guardan con permisos separados.

## 4 Consultar la biblioteca compartida

La biblioteca separa Mis personajes y Compartidos. La ficha compartida muestra propietario y contenido autorizado. Abrirla no habilita edición ni la añade a una campaña.

El propietario comparte expresamente retrato y descripción con miembros de la misma campaña. No hay publicación automática ni catálogo público de internet; los datos de juego no forman parte de esta vista.

La consulta compartida no permite duplicar ni editar el personaje ajeno. Si se revoca la consulta o se pierde membresía, las nuevas lecturas dejan de estar disponibles por esa compartición; no se promete borrar imágenes descargadas legítimamente.

## 5 Incorporar y revisar personajes

El jugador presenta un personaje elegible a una campaña en la que participa. El GM examina esa versión y aprueba o rechaza con motivo. El jugador cancela la solicitud antes de editar y volver a presentarla.

Para personajes vinculados, raza, clase y nivel mantienen revisión del GM. La interfaz presenta diferencias. Al aprobar, se conservan los PG, recursos y equipo vigentes. Una edición directa del GM prevalece solo sobre la parte conflictiva y se comunica al propietario.

Las solicitudes y decisiones se consultan en la campaña y en la ficha correspondiente. Su recuperación no depende de haber visto un aviso emergente.

## 6 Preparar y presentar una escena

1. El GM crea una escena y escribe título y texto breve opcional.
2. Añade una imagen narrativa si la necesita.
3. Puede asociar un mapa, configurar escala y preparar tokens sin mostrarlos.
4. Revisa la vista que recibirán los jugadores.
5. Confirma Presentar escena.
6. Todos reciben la escena autorizada y el estado confirmado.

Preparar no equivale a presentar. No existen adjuntos documentales ni selectores de audio. Sin imagen se ofrece un fondo de Vulkan discreto; la narración puede continuar.

## 7 Pasar al tablero y volver

El GM selecciona Abrir tablero sobre la escena actual. Si no hay mapa asociado, se informa y permite prepararlo; no se publica un estado incompleto como si fuera un mapa listo.

Al confirmar, se carga el mapa autorizado con sus posiciones y elementos tácticos, sin cabecera. La barra inferior ocupa todo el ancho e incorpora retrato con marco de clase, PG, ficha, dados y Agregar PNJ. Este último permite preparar y solicitar una mascota o familiar bajo control del jugador; el GM debe aprobarlo antes de que pueda usarse en partida. No abre enemigos ni el catálogo privado del GM. El chat queda a la izquierda por encima del retrato. Los personajes mantienen sus PG y recursos. Los participantes usan cámara personal, ficha y dados según sus permisos.

Volver a narración conserva el estado táctico. Abrir el mismo tablero otra vez recupera sus posiciones. Activar otra escena utiliza sus posiciones previas válidas o el punto de entrada que determine el GM.

La niebla inicial oculta visualmente partes del mapa, pero no protege el archivo ya recibido. El GM utiliza mapas sin anotaciones secretas. Enemigos, PNJ y datos no revelados se filtran antes de entregarse; la protección de la imagen por regiones queda para otra etapa.

## 8 Acciones de juego

- Abrir ficha: muestra los datos autorizados sin abandonar la escena.
- Modificar recursos: solicita un cambio validado y distingue pendiente de confirmado.
- Tirar dados: prepara fórmula y audiencia, obtiene resultado oficial y reproduce una animación opcional.
- Mover token: muestra posición provisional, confirma la operación y vuelve a la última válida si se rechaza.
- Dibujar o modificar niebla: envía cambios identificados, sin sustituir listas completas obsoletas.

Estas herramientas sirven a la narración. No imponen iniciativa, consecuencias automáticas ni creación de objetos para representar cada interacción.

## 9 Pausar, desconectarse y retomar

El GM puede pausar manualmente. Tras 60 segundos sin ninguna conexión válida del GM se pausa. Si mantiene otra conexión, no se considera ausente. El regreso no reanuda automáticamente: debe pulsar Reanudar. La música en Discord continúa bajo control del grupo y Vulkan no interviene.

Durante pausa, los jugadores consultan fichas, escriben notas privadas, ajustan su vista y leen o envían texto en el chat. Se bloquean movimientos, tiradas y cambios de PG, recursos o inventario. El GM puede preparar escenas sin publicarlas. Se aplica tanto a pausa manual como por ausencia del GM; las tiradas vuelven a estar disponibles al reanudar.

Durante desconexión, el cliente muestra consulta y estado de conexión; no confirma escrituras. Al regresar, valida permisos, recupera estado y consulta operaciones de resultado desconocido antes de repetirlas. El GM tampoco sobrescribe el servidor con su copia local.

El GM usa Iniciar sesión y Finalizar sesión. Cada encuentro tiene número, título opcional y fecha/hora de inicio y cierre. Sus mensajes y tiradas quedan vinculados dentro del historial de campaña. Finalizar conserva campaña, escena, modo, personajes, PG y tablero; el guardado es continuo y no depende de ese botón. Desconectarse no finaliza el encuentro: se aplica la pausa correspondiente. Reabrir recupera el último estado confirmado; no elimina una pausa manual ni reanuda por sí solo el juego.

Iniciar reserva una de tres plazas globales. Si están ocupadas, se explica que puede consultarse la ficha y prepararse material pero no abrir un cuarto encuentro. Pausar, desconectarse o vencer el acceso conserva la plaza. Finalizar la libera. El administrador puede finalizar un encuentro olvidado sin borrar sus datos. El límite de tres no limita el número de campañas guardadas.

### Vencimiento de acceso por inactividad

Cada sesión de acceso vence tras dos horas sin interacción. A falta de cinco minutos aparece un aviso con Continuar conectado. Escribir, consultar fichas, navegar por paneles, desplazar mapa o actuar cuentan como actividad; eventos recibidos, acciones de terceros, animaciones y reconexiones automáticas no. Otra sesión en otro dispositivo no renueva esta. Las pestañas que comparten sesión comparten ese acceso.

Al vencer, se solicita usuario y contraseña; solo los cambios confirmados se presentan como guardados. El encuentro no se finaliza y el servidor decide el vencimiento, no solo un contador del navegador. Si era la última conexión válida del GM, tras 60 segundos se pausa; volver a entrar requiere Reanudar para continuar el juego.

## 10 Salir, retirar y archivar

Abandonar la campaña revoca membresía y conserva los personajes propios. Una retirada individual de personaje, manteniendo la membresía, sigue el procedimiento de aprobación previo. Una transferencia de GM exige aceptación antes de cambiar la dirección.

Archivar conserva la campaña para consulta y las excepciones autorizadas; no equivale a terminar una sesión. No se añade eliminación definitiva ordinaria de campañas o personajes.

## 11 Imágenes, importación y recuperación

Una carga muestra selección, validación, transferencia, comprobación y resultado. Un formato no permitido se rechaza. Un error de imagen no elimina la escena ni la ficha.

La importación de mesa o personaje sigue selección, análisis sin modificar datos, informe de compatibilidad y destino, confirmación, aplicación consistente y resultado. Los archivos antiguos con audio o documentos no reincorporan módulos retirados: esos contenidos se excluyen con aviso, conservando los datos compatibles.

La revisión distingue personaje, mesa del GM y partida de jugador. Una mesa del GM crea una escena táctica nueva en la campaña seleccionada y no cambia la escena activa. Una partida de jugador solo contiene lo que recibió y no se presenta como respaldo completo del GM. Se muestran imágenes faltantes, campos desconocidos, diferencias y espacio necesario antes de confirmar. El original se conserva hasta comprobar el traslado.

Para cada token de personaje se elige vincular uno existente o crear uno nuevo con propietario asignado y aprobaciones aplicables. No se vincula por nombre automáticamente. Al vincular se mantiene la ficha actual, PG, equipo, nivel y recursos; se importa solo posición y configuración visual de escena. Recuperar una ficha antigua es una importación separada y revisada. Varios mapas pueden referenciar la misma ficha sin duplicarla.

Las imágenes incrustadas se separan y validan antes de publicar, respetando cuotas. No hay aplicación parcial: si falla se mantiene el estado anterior y se reconcilian temporales y reservas. El resultado no promete datos históricos que no estén en el archivo. La compatibilidad con exportaciones reales del grupo sigue por probar.

Para eliminar imágenes, el propietario gestiona sus retratos y el GM las de campaña. Se muestran usos y espacio liberable; si hay referencias se pide retirarlas o sustituirlas antes. Solo una imagen sin uso se borra con confirmación. No hay papelera; volver a subir o recuperar desde respaldo son las vías de recuperación. Se conservan las fichas y los textos.

Los respaldos administrativos son un procedimiento separado de guardar la ficha o exportar una mesa. Al finalizar cada encuentro y antes de actualizar, el administrador genera una copia completa protegida y conserva las tres recientes fuera de Vulkan. Comprueba la nueva antes de retirar una anterior. Se informa del punto temporal recuperable.

Restaurar requiere mantenimiento de toda la instalación sin partidas activas y verificación previa de la copia en un entorno separado. Se recuperan datos, relaciones e imágenes; los accesos y enlaces temporales anteriores se invalidan. La recuperación llega hasta la última copia válida. Las claves de infraestructura se custodian por separado y las copias automáticas están pospuestas.

## 12 Mensajes comunes

Los estados serán coherentes en todos los flujos: sin datos, cargando, pendiente de guardado, guardado, rechazado, conflicto, sin conexión y resultado por comprobar. Las opciones de reintento respetan la deduplicación; no se usa un mensaje de éxito para una transferencia aún no verificada.

Si un proveedor interrumpe el servicio o limita el consumo, el aviso explica que las operaciones no confirmadas no están guardadas. No se borran campañas, personajes ni historial para resolverlo. El administrador revisa consumo en los paneles externos y ajusta uso, sin contratación automática ni monitorización integrada inicial.

## 13 Conversar y lanzar dados

El chat está disponible tanto en la sala narrativa como en el tablero. En el tablero se abre desde el icono situado sobre el retrato, a la izquierda y encima de la barra inferior. Los mensajes y tiradas comparten cronología; cambiar de modo no borra ni duplica las entradas de la sesión.

Al escribir, los destinatarios autorizados ven «Vulkano está escribiendo…» o la identidad correspondiente. El borrador no se transmite. Al enviar, el mensaje queda en un contenedor con usuario, contenido formateado y estado de entrega; la señal de escritura desaparece. Un fallo conserva el texto para reintentar sin crear duplicados confirmados.

Desde el chat o el botón de dados se prepara una fórmula como 1d20 + 3. El servidor confirma la tirada y aparece una tarjeta con usuario, fórmula, valores de dados, modificador y total. Un texto escrito manualmente con números no se presenta como una tirada oficial. Las tiradas privadas solo aparecen para sus destinatarios.

Se admiten formatos de texto como Discord, no adjuntos ni integración externa. Texto y tiradas permanecen entre encuentros y se cargan progresivamente. Cada usuario puede editar o borrar texto propio; se marca lo editado. El GM puede borrar texto de campaña, pero no editar mensajes ajenos. Las tiradas confirmadas no se editan ni borran: una corrección se publica como otra entrada. Durante pausa se puede leer y enviar texto, pero no lanzar dados.

Todas las campañas pertenecen a una sola instalación privada para el grupo. Al cargar imágenes se comprueban 200 MB por campaña, 20 MB por usuario para retratos personales y 800 MB globales, incluidas miniaturas y derivados. 1 MB = 1.000.000 bytes. Se avisa al 80 % de cada cuota y se rechaza cualquier carga que supere un límite aplicable. Las cuotas individuales no reservan espacio permanente; la carga reserva sus bytes transitoriamente hasta confirmar o fallar. No se borra lo existente ni se impide consultarlo por alcanzar el límite interno.

## 14 Fondo narrativo y presentaciones reutilizables

El GM configura una imagen de fondo para representar una ubicación o el tono de la escena. Puede mantenerla mientras muestra una presentación independiente de un lugar o PNJ.

Para una presentación: elegir o subir imagen, escribir título y descripción, revisar en privado y confirmar Mostrar. El elemento queda conservado en el historial de presentaciones de la campaña. Cerrar la presentación permite volver a contemplar el fondo sin cambiar de escena.

Para reutilizar: abrir historial del GM, elegir una presentación y confirmar Mostrar de nuevo. No se necesita volver a subir la imagen. Los jugadores solo reciben lo presentado y autorizado; no obtienen acceso al historial completo del GM por pertenecer a la campaña.

Esta función conserva imágenes y texto de juego. No recupera el almacenamiento documental, el audio ni el reproductor eliminados.

## 15 Recuperación del administrador y estado de validación

Hay un único administrador. Si pierde acceso, usa el procedimiento protegido del entorno administrativo del proyecto para recuperar la misma cuenta y establecer una contraseña nueva, invalidando accesos anteriores. No existe contraseña maestra ni registro público de administradores. Conservar acceso a las cuentas de Vercel/Supabase es una responsabilidad externa a Vulkan. La creación inicial y la recuperación deben documentarse y probarse antes del uso real.

Estos recorridos están decididos y no ejecutados. Los permisos se comprueban en servidor; los avisos de Realtime llevan a consultas autorizadas y no conceden permisos por sí mismos. Revocación de conexiones abiertas, imágenes privadas, importación real, restauración y capacidad se validarán durante la implementación. El registro §8–9 contiene la separación entre cierre de diseño, pruebas pendientes y etapas.
