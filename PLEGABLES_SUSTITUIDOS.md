# Plegables sustituidos · Vulkan 0.6.5

Todos estos apartados pasan a un botón que abre un panel superpuesto, con fondo
oscurecido, cierre propio y conservación de sus controles y datos.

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

## Comprobaciones de cada panel

1. Abrir con clic y teclado; verificar que aparece sobre la página y oscurece el fondo.
2. Comprobar distribución, espaciado y desplazamiento del contenido.
3. Cerrar con Cerrar o Escape y volver a abrir, sin perder datos ni duplicar controles.
4. Repetir en pantalla pequeña y dentro de otro diálogo, como Crear escena o Importar.
5. Confirmar que las acciones conservan sus permisos y avisos de éxito/error.

## Casos específicos

- **Retratos:** buscar por uso/campaña/identificador, filtrar tipo y uso; elegir uno
  compatible y borrar uno sin uso. No se pueden borrar imágenes referenciadas ni
  modificar campañas archivadas. Se muestran cargas propias de campañas que el usuario
  todavía dirige; la propiedad del archivo no recupera acceso a campañas ajenas.
- **Galerías:** seleccionar imágenes, cerrar el panel y comprobar la preview de destino.
- **PG:** guardar valores y verificar permisos de sesión/pausa; no se muestran PG exactos
  ajenos a los jugadores. Cambiar de ficha debe cerrar el panel de la anterior.
- **Control:** aprobar solicitudes y asignar controlador como GM; revisar el resultado
  desde un jugador y comprobar que no gana acceso a otras criaturas.
- **Historial:** abrir, cargar anteriores, cerrar y reabrir sin duplicar entradas.
- **JSON:** llegar a Asignar destino y comprobar subida automática; usar papelera y
  subir otro retrato, reintentar si falla, y confirmar que se importa la selección final.
- **Acceso:** comprobar que la ayuda se abre sin iniciar sesión.

Esta lista es la revisión estática de la entrega. Las comprobaciones de uso quedan
pendientes del usuario; el asistente no ejecutó la aplicación, compilaciones ni tests.
