# Vulkan VTT arquitectura del backend simplificado

Versión 2.3 · 11 de diciembre de 2026 · Diseño aprobado; implementación y pruebas pendientes

El backend conservará campañas, personajes y escenas con independencia de quién esté conectado. Validará operaciones y entregará a cada usuario exclusivamente los datos que pueda consultar. Se organiza como una aplicación modular pequeña, sin microservicios nuevos.

Fuentes: [SRS](01_SRS_Vulkan_v2.3.md), [DTR](02_DTR_Vulkan_v2.3.md) y [decisiones pendientes](06_Registro_de_adaptacion_v2.3.md).

## 1 Módulos

| Módulo | Responsabilidad | Requisitos principales |
|---|---|---|
| Identidad | Cuenta, sesión persistente, invitación, recuperación, inactividad y revocación | VN-01–02, 49–51, 60 |
| Campañas y sesiones | Miembros, GM, acceso, archivo, pausa, continuidad y tres plazas globales | VN-03–05, 25–27, 52 |
| Personajes | Hoja, biblioteca propia/compartida, notas privadas, revisión y vinculación | VN-06–13 |
| Criaturas | PNJ, enemigos y acompañantes con identidad y control | VN-14 |
| Escenas | Presentación narrativa, modo activo, mapa y elementos tácticos | VN-15–21 |
| Acciones de juego | Dados, recursos y cambios autorizados | VN-22–23 |
| Imágenes | Carga, reservas de cuota, referencias, borrado autorizado y limpieza de temporales | VN-29–32, 53, 58 |
| Chat y actividad | Mensajes con formato, autoría, tiradas oficiales y señal temporal de escritura | VN-43–46 |
| Presentaciones | Preparación, revelación e historial reutilizable del GM | VN-47–48 |
| Recuperación | Confirmación, deduplicación, importación revisada y restauración completa | VN-24, 28, 33–34, 54–56, 58 |

No habrá módulos de documentos, audio, vídeo, reproductor, playlists ni integración Discord. La gestión mínima de invitaciones y decisiones vive en sus módulos; la bandeja general de notificaciones está pospuesta, junto con copias automáticas y monitorización integrada.

## 2 Separación de responsabilidades

La recepción de solicitudes valida formato y autenticación. El servidor de Vulkan comprueba cuenta, sesión vigente, campaña y permiso para cada lectura y modificación privada. La capa de aplicación coordina reglas y operaciones relacionadas; el acceso a datos conserva restricciones y transacciones. Los adaptadores aíslan PostgreSQL, Realtime y almacenamiento de imágenes.

Se mantiene la aplicación JavaScript/Vite/Express original como base, en la dirección gratuita estable de Vercel. Passport + passport-local y express-session con almacén PostgreSQL son la primera opción de acceso; sus versiones y el adaptador de sesiones deben validarse. Las credenciales, sesiones y secretos temporales permanecen en un área privada de la única base de datos. No se requieren correo, teléfono del jugador, dominio comprado, Next.js ni un proveedor externo de cuentas.

Esta separación es conceptual y no exige una carpeta o servicio por concepto. No se crean endpoints, código ni migraciones en esta entrega.

## 3 Casos de uso centrales

### Guardar personaje

Verificar propietario o permiso de GM dentro de la campaña y estado de revisión. Validar los campos editables y la versión. Guardar solo los cambios autorizados. Actualizar el retrato mediante una referencia a imagen comprobada. Responder con la versión confirmada y publicar proyecciones apropiadas.

Las notas privadas tienen autorización independiente. Un cambio de PG no reemplaza toda la hoja. Aprobar una propuesta estructural no restaura recursos antiguos ni sustituye campos concurrentes legítimos.

### Compartir personaje

Comprobar propiedad y acción expresa de compartir. Entregar únicamente retrato y descripción a miembros de la misma campaña. Retirar la compartición debe impedir nuevas consultas autorizadas por ella. Un usuario puede conservar otros permisos legítimos, por ejemplo por su rol de GM; la evaluación debe distinguir ambos motivos de acceso.

La compartición no concede copia ni edición del personaje ajeno. La duplicación de personajes propios conserva identidad y progresión independientes.

### Presentar escena y cambiar de modo

Verificar autoridad del GM y pertenencia de la escena a la campaña. Persistir escena activa y modo de presentación. Entregar únicamente su contenido revelado. El tablero carga sus elementos cuando se abre; volver a narración no borra mapa, tokens, dibujo ni niebla.

La imagen de una escena preparada no se precarga en jugadores sin permiso. Cada cliente puede ajustar su cámara y paneles sin alterar el modo compartido elegido por el GM.

### Retomar sesión

Autenticar y comprobar membresía vigente. Leer escena, modo, personajes y estados persistentes. Establecer suscripciones autorizadas y conciliar cambios que ocurran durante la lectura inicial. El procedimiento deberá evitar una ventana en la que se pierdan eventos entre obtener el estado y suscribirse.

Las conexiones previas no otorgan identidad ni permisos. Cerrar la última conexión no borra la campaña. El estado local del GM no se publica automáticamente sobre el servidor.

### Lanzar dados y modificar recursos

Validar fórmula, límites y destinatarios; generar el resultado oficial en servidor. Guardar lo necesario para recuperar el resultado y deduplicar un reintento. Aplicar daño, curación o consumo mediante una acción separada y autorizada. La animación del cliente no determina el valor.

## 4 Datos compartidos y secretos

| Dato | Entrega prevista |
|---|---|
| Personaje propio | Propietario; GM solo datos de juego autorizados de su campaña |
| Personaje compartido | Retrato y descripción, por acción del propietario, para miembros de su campaña |
| Notas personales | Solo propietario |
| PNJ o enemigo oculto | GM y destinatarios expresamente autorizados |
| Escena en preparación | GM |
| Escena presentada | Miembros autorizados |
| Tirada privada | Destinatarios de la tirada |
| Información administrativa | Rol técnico, sin secretos narrativos innecesarios |

Los contadores, títulos, miniaturas y eventos también deben respetar estos permisos. El filtrado del ZIP para tokens ocultos es una capacidad a conservar, pero no basta: actualmente una ficha visible puede llevar datos completos que requieren proyecciones distintas.

## 5 Consistencia y eventos

Cada operación crítica usará identidad propia, control de versión y registro de resultado cuando pueda repetirse. Los cambios relacionados deben confirmar juntos. Se publicarán eventos definitivos después de persistir; el mecanismo recuperable sigue abierto.

Los eventos temporales no podrán guardar posiciones definitivas ni conceder control. Se limitará su frecuencia y tamaño. La política de permisos deberá cubrir emisión, recepción, reconexión y revocación en conexiones activas.

Para pausa por ausencia del GM se considerará el conjunto de conexiones válidas y se esperarán 60 segundos sin ninguna. La pausa manual es inmediata; reanudar exige una acción del GM. Las carreras entre presencia y acciones deben probarse. En pausa se permiten consulta, notas privadas, vista personal y lectura/envío de texto en el chat; no movimientos, tiradas ni cambios de PG, recursos o inventario. El GM prepara sin publicar. Las campañas archivadas prevalecen sobre los permisos ordinarios de juego.

## 6 Imágenes y fallos

El almacenamiento aprobado es Supabase Storage. PostgreSQL conserva identidad y referencias; el archivo permanece separado. Se aplican formatos, dimensiones y cuotas VN-29–30 también a fondos y presentaciones: 200 MB por campaña, 20 MB por usuario para retratos personales y 800 MB globales, miniaturas y derivados incluidos, en la única instalación del grupo. 1 MB = 1.000.000 bytes. Aviso al 80 % de cada cuota y rechazo de cargas que superen cualquier límite aplicable, sin borrar lo existente ni impedir su consulta por la cuota interna. Las cuotas no reservan capacidad permanente: cada carga sí reserva transitoriamente sus bytes, comprobando el total y el ámbito personal/campaña de forma consistente. Los enlaces de entrega son temporales y reemplazables, no la identidad del recurso.

Una carga interrumpida no produce una imagen disponible. Se necesita reconciliar registro y archivo, detectar temporales huérfanos y conservar referencias válidas. Una sustitución debe evitar borrar una imagen aún utilizada por otra escena o personaje.

El borrado manual comprueba autoridad y todas las referencias, muestra espacio liberable y requiere confirmación. Si la imagen sigue en uso se bloquea; primero debe sustituirse o retirarse de cada referencia. La eliminación de un archivo no elimina fichas ni textos. No existe papelera inicial. La recuperación requiere resubida o respaldo; solo temporales identificados se limpian automáticamente.

No se conservarán binarios base64 en mensajes o filas de estado. La ausencia de imagen permitirá seguir consultando y editando los datos autorizados del personaje o escena. Se rechazará cualquier carga fuera de las categorías permitidas.

## 7 Operación mínima

Los registros técnicos conservarán errores y contexto suficiente sin credenciales ni notas privadas. Los cambios relevantes de propiedad, acceso, aprobación y recursos tendrán trazabilidad mínima recuperable.

Las migraciones serán versionadas y se comprobará compatibilidad antes de desplegar. Revertir código no restaura automáticamente datos. Los respaldos incluirán datos e imágenes coherentes; una restauración debe identificar su punto temporal y cualquier actividad posterior no recuperada.

No se construye un panel administrativo amplio como condición inicial: los procedimientos seguros pueden ser sencillos, pero identidad, revocación y recuperación no se eliminan.

## 8 Diferencias frente al ZIP

El ZIP utiliza salas en memoria, propietarios ligados a conexiones, una hoja local por navegador y publicación completa del estado del GM al reconectar. Estas piezas deben cambiar antes de prometer permanencia. El panel Pantalla, las fichas, los dados visuales y herramientas de mapa son antecedentes reutilizables, sujetos a evaluación de sus dependencias.

Esta arquitectura no afirma que exista ya integración Supabase, ni que el ZIP sea un despliegue Vercel listo para usar.

## 9 Chat, escritura y presentaciones

Al enviar un mensaje se valida cuenta, membresía, audiencia y contenido. La identidad del usuario no procede de un nombre libre enviado por el navegador. Se interpreta únicamente formato permitido, sin ejecutar HTML o código. Las entradas tienen identificador para no duplicarse al reintentar. Texto y tiradas persisten entre encuentros, vinculados a campaña y sesión, con carga progresiva. El autor puede editar o borrar texto propio y se indica la edición. El GM puede borrar texto de campaña, pero no editar palabras ajenas. Las tiradas confirmadas no se editan ni borran; la corrección se publica como nueva entrada.

Al lanzar dados desde ficha, barra o chat, se usa la misma operación oficial. Su resultado genera una entrada tipada de actividad con fórmula, desglose y total, filtrada por destinatarios. El cliente no puede fabricar esa clase de entrada enviando texto. La regla se mantiene al cambiar entre sala narrativa y tablero.

La señal de escritura es efímera, limitada y con caducidad; no se guarda el contenido del borrador ni cada pulsación. No se difunde a personas sin permiso del chat.

El historial persistente de presentaciones pertenece a la campaña y lo administra el GM. Cada elemento referencia una imagen existente y conserva título y descripción. Volver a mostrarlo produce una nueva revisión visible, sin copiar el archivo. Consultar el historial o preparar un cambio no publica la imagen. La presentación activa se distingue del fondo narrativo y del mapa táctico.

Agregar PNJ permite preparar y solicitar mascotas o familiares que el jugador tendrá bajo su control. Se valida aprobación del GM antes de permitir su uso en partida. Su existencia no concede creación de enemigos, control ajeno ni acceso al catálogo privado del GM.

## 10 Registro de encuentros

El GM inicia y finaliza encuentros. Cada uno conserva número, título opcional, fecha/hora de inicio y cierre y relaciones con sus mensajes y tiradas. Finalizar no elimina el estado de campaña ni el historial. El guardado de personajes, escenas y tablero es continuo y no depende de finalizar. Una desconexión puede pausar, pero no cierra el encuentro. La instalación compartida no mezcla permisos ni historiales de campañas distintas.

Iniciar reserva una de tres plazas globales de forma indivisible. Pausa y desconexión mantienen la reserva; finalizar libera la plaza. El administrador puede finalizar un encuentro olvidado sin borrar datos. Una cuarta campaña puede consultar fichas y preparar material, pero no iniciar partida. El objetivo es diez participantes por campaña; el consumo real, conexiones adicionales y carreras entre inicios simultáneos quedan pendientes de prueba.

## 11 Registro, recuperación e inactividad

El administrador genera una invitación individual de un uso, cancelable y válida una hora desde su creación. Se comprueba su estado al crear la cuenta y se consume junto con esa creación en una transacción o mecanismo equivalente de todo o nada. Abrir el enlace o una previsualización no consume. La cuenta no hereda acceso a campañas. La invitación de campaña es independiente y conserva siete días de vigencia.

La recuperación se solicita al administrador por el canal habitual, quien verifica al amigo. El enlace se liga a su cuenta, dura una hora, se puede cancelar y reemplazarlo invalida el anterior. Se consume al guardar la contraseña nueva, sin mostrarla al administrador. Se invalidan todos los accesos anteriores; la cuenta y su información permanecen. Una solicitud fallida no se presenta como recuperación completada.

Las contraseñas se verifican mediante una huella criptográfica no reversible. La cookie protegida representa una sesión persistente y no contiene información de juego. Deben validarse protección de solicitudes, límites de intentos, gestión de secretos y regeneración/revocación de sesión; no se diseñan algoritmos criptográficos propios.

La última interacción de usuario es un dato distinto de la última petición o señal automática. Tras dos horas sin interacción la sesión vence en servidor. A los 115 minutos se avisa y se ofrece Continuar conectado. Escribir, consultar fichas, navegar por paneles, desplazar mapa y actuar cuentan; recibir mensajes, eventos de otros, animaciones y reconectar automáticamente no. Otro dispositivo no renueva esa sesión. Pestañas que comparten sesión no se tratan como cuentas distintas. El vencimiento conserva datos y encuentro; si no queda conexión válida del GM, se aplica la pausa a los 60 segundos. No se libera una plaza por caducar el acceso.

Un único administrador inicialmente. El procedimiento protegido de creación inicial y recuperación de emergencia desde el entorno administrativo debe documentarse y probarse, sin contraseña maestra ni alta pública de administradores. La recuperación mantiene su identidad e invalida accesos anteriores. La custodia y recuperación de las cuentas de los proveedores es independiente de Vulkan.

## 12 Avisos, consultas y revocación

Realtime se utiliza principalmente para notificar novedades. Los datos persistentes se recuperan mediante consultas al servidor que vuelven a comprobar la sesión y la autorización. Los avisos no contienen hojas completas ni notas privadas; su audiencia también se limita. Escritura en curso y presencia son efímeras y no prolongan por sí mismas la sesión de acceso.

La cookie de Passport no concede acceso directo a Supabase. Donde sea necesario se validará una credencial firmada breve derivada de una sesión vigente, con permisos apropiados. Revocar esa sesión no se presume suficiente para canales abiertos o enlaces ya emitidos. Antes de habilitar uso real deben probarse la pérdida efectiva de acceso, la renovación de credenciales y el comportamiento al vencer o cambiar permisos. Las claves administrativas no se entregan al navegador.

El estado confirmado es recuperable aunque un aviso se pierda. Reintentos deduplicados y versiones de entidad impiden repetir tiradas o sobrescribir cambios concurrentes. La llegada del aviso y la consulta posterior no deben dejar huecos al reconectar. Los detalles de cursor/revisión y entrega recuperable siguen como trabajo de implementación con pruebas obligatorias.

## 13 Importación sin cambios parciales

Se detectan por separado personaje, mesa del GM y partida del jugador. Se analiza sin modificar estado vigente y se informa de destino, campos incompatibles, imágenes y propietarios. La mesa crea una escena táctica nueva no activa. El estado parcial de jugador no se promueve a copia completa del GM.

El vínculo a un personaje existente conserva su ficha, PG, equipo, nivel y recursos. Solo se incorpora su representación en la escena; no se decide por nombre. Un personaje nuevo requiere propietario explícito y las aprobaciones aplicables. Restaurar una ficha anterior requiere otro flujo revisado y autorizado. Tokens en distintos mapas de la misma campaña referencian la misma ficha.

Las imágenes incrustadas se preparan como recursos separados sujetos a formatos y cuotas; las ausentes o referencias externas se informan. Campos desconocidos no se pierden sin aviso. Al confirmar se revalidan permisos, versiones y reservas. Si cualquier paso falla no se publica una importación a medias: se mantiene lo previo y se reconcilian los temporales. La prueba de compatibilidad requiere exportaciones reales del grupo. El original permanece hasta verificar el traslado.

## 14 Respaldo, restauración y operación gratuita

El administrador genera copias manuales al terminar encuentros y antes de actualizar; conserva las tres recientes fuera de Storage de Vulkan. La copia contiene datos persistentes, identidades, relaciones, imágenes, inventario, integridad, fecha y versión. Se comprueba la copia nueva antes de retirar una anterior. Se protegen los datos de autenticación y las claves de infraestructura se custodian separadas. Las sesiones y enlaces que puedan aparecer en el respaldo no deben reactivarse al restaurar.

La restauración es completa, con mantenimiento y sin partidas activas, después de probar la copia en un entorno separado. Se invalidan accesos y enlaces temporales recuperados. La coherencia entre datos e imágenes y el regreso al servicio deben demostrarse, también si la copia se tomó mientras otra campaña seguía activa. No se promete recuperar cambios posteriores a la última copia válida. Las copias automáticas están pospuestas.

El consumo se revisa manualmente en los paneles de Vercel/Supabase. No hay pago automático ni panel propio de métricas inicial. Cuando el uso no cabe se ajustan partidas simultáneas o imágenes, o se espera la renovación pertinente, sin borrar campañas, personajes o historial. Una interrupción del proveedor se comunica distinguiendo datos guardados de operaciones sin confirmar. La suficiencia del plan gratuito y las tres campañas son validaciones pendientes.

## 15 Estado de la entrega

Los ocho puntos de diseño fueron aprobados y se trazan en el registro §8; las etapas figuran en §9. No se ha implementado ningún módulo, fijado versiones de dependencias, creado tablas ni ejecutado pruebas. Niebla visual y mapas sin secretos son el alcance inicial; la protección por regiones se pospone y no reduce permisos sobre otros datos. Los mecanismos de cierre efectivo de acceso, copia coherente y compatibilidad con archivos reales requieren evidencia durante la implementación.
