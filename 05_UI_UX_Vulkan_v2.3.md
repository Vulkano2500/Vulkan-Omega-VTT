# Vulkan VTT interfaz narrativa con identidad de fuego

Versión 2.3 · 11 de diciembre de 2026 · Dirección visual aprobada; maqueta y pruebas pendientes

La interfaz conservará el carácter oscuro, rojo y de fuego del proyecto original. La escena narrativa ocupará el espacio principal; mapas y herramientas aparecerán cuando aporten algo a la partida. La referencia narrativa tipo Alchemy orienta la jerarquía de la experiencia, sin sustituir la identidad de Vulkan ni exigir copiar su interfaz.

Referencias: [SRS](01_SRS_Vulkan_v2.3.md), [flujos](04_App_Flow_Vulkan_v2.3.md) y [registro](06_Registro_de_adaptacion_v2.3.md).

## 1 Referencia visual del proyecto original

La fuente visual de esta edición es el ZIP vulkan-online-produccion, especialmente sus archivos variables.css, theme.css, la pantalla de carga y los recursos de marca. La anterior paleta documental burdeos no sustituye esta referencia.

| Elemento | Referencia conservada |
|---|---|
| Fondo principal | #1A1A1A |
| Fondo secundario | #1E1E1E |
| Paneles | #242424 |
| Superficies elevadas | #2C2C2C |
| Acento y botón principal | #B81514 |
| Énfasis activo | #EE3A2E |
| Texto principal | #EDEDED |
| Marca y títulos | New Rocker, según el original |
| Texto y controles | Inter, según el original |
| Valores y registro de dados | JetBrains Mono, según el original |

Conservar icono, llamas y resplandores contenidos en entradas, marca y momentos breves de transición. No colocar fuego continuo encima de texto, mapas o retratos que necesiten lectura precisa. El estado de éxito, advertencia o error mantiene icono y texto propios; el rojo de marca no convierte toda acción en una alerta.

La conservación de colores no demuestra contraste accesible: deberán verificarse las combinaciones reales. Los colores funcionales de tokens pueden seguir diferenciando personaje, PNJ y enemigo, con etiquetas adicionales.

## 2 Navegación

Las áreas principales serán Mesas, Personajes y Cuenta. Dentro de una campaña se presentan participantes, personajes, escenas y acceso a la sesión. Las invitaciones y revisiones pendientes aparecen junto al recurso correspondiente.

No habrá navegación a Documentos, Música, Vídeos o Biblioteca multimedia. La sección Personajes incluye explícitamente la biblioteca compartida.

Las tarjetas de mesas mostrarán nombre, rol y estado. Mis personajes ofrece la información propia autorizada; Compartidos limita el contenido a retrato y descripción de personajes publicados por su propietario en la misma campaña. Los listados nunca revelarán campos de ficha, notas o miniaturas privadas por falta de filtrado.

## 3 Vista narrativa

La sala narrativa o antesala es un espacio de juego completo, no una pantalla de espera. El GM configura un fondo estático de ubicación o ambientación. Sin imagen se utiliza un fondo sobrio de Vulkan. Se mantiene un chat donde conversar y lanzar dados; las herramientas tácticas quedan recogidas.

La presentación de un lugar o PNJ es una capa distinta del fondo: imagen, título y descripción legible. Puede cerrarse para volver a contemplar la ubicación. El GM dispone de preparación privada, Mostrar e Historial de presentaciones para reutilizar material. Un historial abierto no se muestra a jugadores. Ficha, dados y recursos usan paneles cerrables. Los controles para presentar o abrir tablero dependen del rol.

Las herramientas tácticas no ocupan espacio permanente en narración. La imagen no necesita llenar a costa de deformarse o cortar información importante. La vista previa del GM debe distinguir con claridad preparación privada y contenido que ya ven los jugadores.

## 4 Vista táctica

El tablero no tiene header ni barra superior permanente. El mapa ocupa el espacio abierto por encima de una barra inferior de ancho completo, con sensación de interfaz de juego. La referencia a World of Warcraft se limita a la organización de una barra de juego; se conservan identidad, recursos y marcos propios de Vulkan.

De izquierda a derecha, la barra reúne el retrato con su marco personalizado de clase, una barra de PG con valores actual/máximo y los botones de ficha, dados y Agregar PNJ. Ocupa todo el borde inferior de la pantalla; la barra de PG es uno de sus componentes y no se estira por todo el ancho. Cuando no se reconoce una clase se conserva el marco neutral del original. Agregar PNJ permite solicitar mascotas o familiares bajo control del jugador. La interfaz indica la aprobación pendiente y no permite utilizarlos antes de la aprobación del GM. No expone enemigos ni el catálogo privado del GM.

Las herramientas de selección, navegación, medición, dibujo y niebla se muestran de forma contextual según permisos. Conexión, pausa, salida y Volver a narración se integran en controles compactos de la barra o un menú accesible; no se reintroduce una cabecera para alojarlos. No se fijan todavía medidas exactas ni atajos de teclado.

El icono de chat queda sobre la barra, a la izquierda, encima del retrato. El panel abierto siempre se ancla a ese lado; no aparece a la derecha al cambiar de escena. Puede recogerse mediante su icono para liberar mapa, sin mover su anclaje. El área cubierta por paneles no debe capturar accidentalmente arrastres de tokens.

Los cambios de modo no reinician hojas ni recursos. El cambio de escena informa de carga y confirmación; una imagen pendiente no se presenta como guardada. Las operaciones provisionales se distinguen de las posiciones confirmadas.

Niebla visual y ambiental tendrán controles diferenciados. La primera versión permite ocultar zonas visualmente, sin prometer protección del archivo completo ya recibido. El GM utiliza mapas sin anotaciones secretas. La protección por regiones de H18 queda pospuesta; enemigos, PNJ, notas y escenas no revelados mantienen sus permisos antes de entregarse.

## 5 Biblioteca compartida y hojas

Mis personajes y Compartidos serán vistas distintas dentro de Personajes. El propietario será reconocible. Un personaje ajeno consultable se mostrará en lectura salvo permiso independiente y explícito.

El propietario dispone de Compartir con mi campaña y Retirar de compartidos. La audiencia no es pública ni seleccionable entre todas las cuentas: se limita a miembros de la misma campaña. Solo se muestran retrato y descripción; no hay botón de copiar o editar el original ajeno. Los permisos de ficha del GM durante la partida se mantienen separados.

La hoja conserva identidad, atributos, habilidades, combate, PG, recursos, conjuros, equipo y notas según los campos compatibles del original. Los ajustes manuales permanecen disponibles. Las notas personales se identifican como privadas. La revisión de cambios estructurales muestra diferencias y conflictos sin saturar el uso ordinario de la ficha.

La persistencia se comunica junto al contenido: Guardando, Guardado, Conflicto o Sin conexión. Un cambio visual inmediato no se etiqueta como confirmado antes de la respuesta del servidor.

## 6 Selección de imágenes

Cada escena, mapa o retrato tendrá su selector contextual, con imagen actual, vista previa y opción de reemplazo. No se necesita un catálogo multimedia global.

Se distinguirán archivo elegido, transferencia y disponibilidad confirmada. Se informará de formato o tamaño rechazados. Se admiten JPEG, PNG y WebP estáticos: retratos hasta 2 MB y 1024 × 1024; fondos/presentaciones hasta 4 MB y 2560 píxeles en el lado mayor; mapas hasta 8 MB y 4096 píxeles en el lado mayor. Se muestran las cuotas de 200 MB por campaña, 20 MB por usuario para retratos personales y 800 MB compartidos por toda la instalación, incluidas miniaturas. Los avisos aparecen al alcanzar 160 MB, 16 MB y 640 MB respectivamente. Se explica qué límite impide una nueva carga; lo existente sigue disponible y no se borra automáticamente. Los máximos individuales no son espacio reservado.

Una imagen ausente muestra un marcador comprensible, conservando el nombre y los datos del recurso. El propietario entiende si falló una carga o si perdió autorización; los mensajes no revelan datos privados a quien no los puede consultar.

Las cuotas usan MB decimales (1 MB = 1.000.000 bytes) e incluyen miniaturas y otras versiones almacenadas. Una reserva durante la carga no se presenta como archivo disponible. El aviso de cuota interna no promete disponibilidad si el proveedor ha interrumpido el servicio.

El propietario administra sus retratos personales y el GM las imágenes de campaña. Antes de Eliminar se muestra dónde se utiliza la imagen y cuánto espacio podría liberarse. Si está en uso, se explica qué referencias deben retirarse o sustituirse. Quitarla de una escena no borra las otras referencias. La confirmación de borrado informa de que no hay papelera y de que la recuperación requiere resubida o respaldo; no se borran fichas ni textos junto con la imagen.

## 7 Fuego, carga y rendimiento

La marca puede conservar llamas animadas durante la carga real. No se mantiene como requisito la espera fija de cinco segundos del original. La pantalla termina cuando la navegación y los datos necesarios estén listos o muestra un error recuperable.

La preferencia de reducir movimiento desactiva o sustituye llamas, partículas, transiciones intensas y dados animados. El aspecto estático sigue siendo reconociblemente Vulkan. No se añaden vídeos de fondo ni archivos de audio para ambientación.

Se cargan imágenes y herramientas bajo demanda, sin descargar escenas secretas para acelerar una transición. La optimización no elimina el permiso de acceso ni depende de que una pestaña permanezca abierta.

## 8 Móvil y accesibilidad

En pantallas pequeñas, la barra sigue ocupando todo el ancho inferior y el chat conserva su anclaje izquierdo encima del retrato. Los botones secundarios pueden agruparse en un menú, manteniendo ficha y dados accesibles. El panel de chat usa altura contenida y desplazamiento; al abrir el teclado no debe tapar el campo de escritura ni la acción de envío. No se añade una cabecera móvil. Los gestos de cámara y movimiento de tokens deben distinguirse para evitar arrastres accidentales.

Los controles dispondrán de etiquetas, foco visible, navegación por teclado y áreas táctiles suficientes. El color, sonido o movimiento no serán el único aviso. Las operaciones esenciales del tablero requieren alternativas específicas verificadas; la accesibilidad de formularios no certifica el lienzo.

## 9 Verificación visual prevista

- Reconocer la identidad de fuego del original sin ocultar el contenido de la escena.
- Narrar sin mapa, reproductor ni paneles tácticos abiertos.
- Abrir y cerrar el tablero sin perder contexto ni recursos.
- Consultar una ficha compartida sin ver notas ni controles de edición indebidos.
- Completar acceso, ficha y selección de escena con teclado y móvil.
- Utilizar la versión con movimiento reducido y dados sin animación.
- Distinguir guardado, conflicto, desconexión y error de carga.
- Comprender la invitación de una hora y distinguirla de una invitación de campaña.
- Ver y atender el aviso de inactividad cinco minutos antes del vencimiento, con teclado y móvil.
- Distinguir acceso vencido, encuentro pausado y falta de una de las tres plazas.
- Revisar una importación sin sobrescribir ficha ni escena activa.
- Identificar referencias que impiden borrar una imagen y comprender que no hay papelera.

Esta entrega establece la dirección visual; no contiene una maqueta, un rediseño implementado ni una certificación de contraste o accesibilidad.

## 10 Chat y tarjetas de actividad

Mensajes y tiradas utilizan una sola columna cronológica. Cada entrada aparece en un contenedor de bordes redondeados, oscuro y mayoritariamente opaco, pero con transparencia suficiente para entrever el mapa o fondo. La transparencia afecta al fondo del contenedor, no a las letras. El grado exacto se ajustará mediante pruebas de legibilidad sobre imágenes claras y oscuras; se podrá aumentar la opacidad para accesibilidad.

Cada mensaje muestra el usuario emisor. Si se añade contexto del personaje, la cuenta sigue siendo visible para distinguir persona y personaje. En la parte inferior del panel aparece el campo de texto y, cerca de él, el aviso temporal «Vulkano está escribiendo…». No se publica el borrador. Se distingue el mensaje pendiente del enviado.

Una tarjeta de tirada emplea el mismo estilo, con un distintivo de resultado oficial. Ejemplo de contenido: «Vulkano · 1d20 + 3 · dado: 14 · modificador: +3 · total: 17». El ejemplo ilustra la presentación, no un resultado de juego real. El color puede destacar el total sin ser el único indicador. Las tiradas privadas no aparecen en la cronología de destinatarios no autorizados.

El chat permanece disponible en la sala narrativa. La transición al tablero conserva la conversación y añade el mapa detrás, sin publicar dos veces la misma tirada.

## 11 Formato de texto

La referencia es el [formato Markdown de Discord](https://support.discord.com/hc/en-us/articles/210298617-Markdown-Text-101-Chat-Formatting-Bold-Italic-Underline): negrita, cursiva y combinaciones, subrayado, tachado, títulos, texto secundario, listas, citas, enlaces con etiqueta, texto monoespaciado y bloques de texto, además de spoilers. El objetivo es aceptar esos formatos de texto, no reproducir todas las funciones sociales de Discord.

Una ayuda breve junto al editor explica los delimitadores y puede ofrecer controles de formato. Los bloques monoespaciados se muestran como texto, nunca se ejecutan. Los spoilers se revelan al pulsarlos y no sustituyen permisos. Los enlaces no cargan automáticamente vistas previas ni archivos externos. No hay adjuntos, audio, vídeo ni botones de integración Discord.

El historial de texto y tiradas se conserva entre encuentros y se carga progresivamente. Los mensajes propios ofrecen Editar y Borrar; los editados muestran una marca visible. El GM puede borrar texto de campaña pero no editar mensajes ajenos. Las tarjetas de tirada confirmada no ofrecen editar ni borrar: la corrección utiliza una nueva entrada. En pausa el editor de texto sigue disponible y el control de dados indica que requiere reanudación del GM.

El GM dispone de Iniciar sesión y Finalizar sesión, integrados sin añadir cabecera al tablero. El encuentro muestra número, título opcional e inicio/cierre. Finalizar conserva el historial y el estado de juego; la interfaz no lo presenta como el único momento de guardado. La desconexión no equivale a finalizar.

## 12 Historial de presentaciones y referencia visual

El historial del GM muestra miniatura, título y descripción de presentaciones guardadas en la campaña. Elegir una permite revisar antes de mostrarla de nuevo. El historial se conserva entre sesiones y referencia las imágenes existentes para no duplicar almacenamiento. Se distingue del chat: un mensaje no se convierte automáticamente en presentación guardada.

La [guía oficial de escenas de Alchemy](https://help.alchemyrpg.com/en/articles/9821311-creating-a-scene) sirve de referencia funcional para fondo ambiental y mapa táctico asociado. Vulkan adopta la prioridad narrativa pedida por el usuario, con sus propios marcos, fuego, colores y distribución. No incorpora por esta referencia música, vídeo, tienda, recursos gráficos ni funciones adicionales de Alchemy.

El enlace de la aplicación no expuso una sala de juego en la consulta realizada; no se afirma haber inspeccionado una sesión autenticada ni validado semejanza visual. Esta definición se basa en los requisitos del usuario, el original de Vulkan y la documentación pública.

## 13 Registro, recuperación e inactividad

Las pantallas de acceso conservan el fuego y la tipografía de Vulkan en su dirección gratuita estable de Vercel. Solicitan usuario y contraseña, sin campo de correo ni teléfono obligatorio. La elección de Passport no debe aparecer como un detalle necesario para el jugador.

El registro solo se abre con una invitación válida. Se distingue entre disponible, utilizada, cancelada y vencida sin exponer secretos. La invitación administrativa dura una hora desde su creación y solo se consume al completar la cuenta; abrirla no consume. El administrador dispone de Crear invitación, Copiar enlace y Cancelar, con vencimiento y estado visibles, sin envío automático por correo o Discord. La invitación de campaña es otro flujo, con siete días de vigencia y aceptación.

La recuperación indica que hay que contactar al administrador. Tras su verificación, el enlace permite elegir contraseña nueva para la misma cuenta: una hora, cancelable y un solo uso al guardar. Emitir otro invalida el anterior. El administrador no ve la contraseña. La confirmación informa del cierre de accesos anteriores y conserva el contexto de personajes y campañas.

Cinco minutos antes de completar dos horas sin interacción se muestra un aviso accesible con Continuar conectado. No se crea una cabecera permanente en el tablero. El aviso no cuenta como actividad por aparecer; pulsar Continuar conectado sí expresa interacción. Eventos recibidos, animaciones o reconexiones no renuevan el tiempo. Al vencer se presenta Acceso vencido y se exige usuario/contraseña, distinguiendo los cambios confirmados de los no guardados.

La actividad de otra sesión en otro dispositivo no renueva esta. Pestañas que comparten una sesión muestran un estado coherente. Vencer el acceso no finaliza el encuentro ni libera plaza; si se pierde la última conexión válida del GM se aplica la pausa tras 60 segundos. Volver a entrar no reanuda automáticamente el juego.

## 14 Tres plazas de juego

El estado de campaña distingue preparación, encuentro abierto, pausa y encuentro finalizado. Iniciar sesión de juego ocupa una de tres plazas; Finalizar la libera. Pausar o desconectarse no libera plaza. Si las tres están ocupadas, se explica por qué no puede iniciarse otra y se mantiene el acceso autorizado a fichas y preparación de material.

El administrador puede finalizar un encuentro que quedó abierto por descuido, dejando claro que conserva datos e historial. El límite no se comunica como máximo de tres campañas guardadas. El objetivo de diez participantes por campaña queda sujeto a pruebas de consumo; no se presenta como capacidad gratuita garantizada.

## 15 Revisión de importación y respaldo

La importación muestra cuatro pasos: Leer, Revisar diferencias, Asignar destino y propietarios, Confirmar. Distingue personaje, mesa del GM y partida de jugador. Muestra campos incompatibles, imágenes faltantes y espacio necesario. No transforma una exportación parcial del jugador en respaldo completo del GM.

Una mesa se presenta como una escena nueva, no activa, dentro de la campaña seleccionada. Para cada personaje se ofrece vincular uno existente o crear uno nuevo asignando propietario, con las aprobaciones aplicables. El nombre por sí solo no decide el vínculo. La revisión explica que vincular conserva ficha, PG, equipo, recursos y nivel actuales; la mesa aporta únicamente la representación de escena. Restaurar una ficha anterior requiere un flujo separado y explícito.

Mientras se preparan imágenes y datos se muestra progreso real, sin anunciar éxito parcial. Ante fallo se informa de que la importación no se publicó y el estado previo se conserva. El original no se descarta antes de comprobar el traslado.

La copia administrativa es distinta de Exportar personaje o Exportar mesa. Se identifica fecha, versión y resultado de integridad. El administrador guarda las tres copias completas recientes fuera de Vulkan, al terminar encuentros y antes de actualizar. La restauración avisa de que afecta a toda la instalación y recupera hasta la fecha de la copia; requiere mantenimiento, ausencia de partidas activas y validación previa en entorno separado. Los accesos y enlaces temporales anteriores quedan invalidados. Las claves de infraestructura se custodian separadas y las copias automáticas están pospuestas.

## 16 Administración mínima, coste y límites

Solo hay un administrador inicialmente. Su recuperación de emergencia utiliza el entorno administrativo del proyecto; la interfaz no ofrece una contraseña maestra ni registro público de administradores. Debe existir un procedimiento probado para su alta inicial y recuperación.

No se añade un panel propio de monitorización ni botones de contratación automática. El administrador revisa consumo en los paneles de los proveedores y ajusta uso si hace falta. Una interrupción muestra el problema y el estado real de guardado sin borrar campañas, personajes ni historial. El coste cero es una restricción; su viabilidad con tres campañas sigue pendiente de medición.

Estos elementos están decididos en diseño. No hay maqueta ni pruebas de usabilidad, contraste, accesibilidad, rendimiento o revocación realizadas en esta entrega. Los detalles visuales exactos se ajustarán durante la implementación sin cambiar los acuerdos.
