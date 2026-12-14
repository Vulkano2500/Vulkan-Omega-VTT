// ============================================================
// dom.js — Referencias cacheadas a elementos del DOM
// Centralizar los getElementById evita repetir búsquedas y hace
// explícito qué IDs consume la aplicación.
// ============================================================

export const el = {};

export function cacheDom() {
  const ids = [
    // Landing (index.html) — elegir crear sala como GM o unirse como jugador
    'homeScreen',
    'landingStatus',
    'landingCards', 'landingCardGm', 'landingCardPlayer',
    'landingModeGm', 'landingModePlayer',
    'landingGmName', 'landingCreateBtn',
    'landingJoinName', 'landingJoinCode', 'landingJoinBtn',
    'landingCharacterBtn',

    // Pantalla de carga (loading.html) — transición entre landing y tablero
    'loadingScreen', 'loadingBarFill',

    // Tablero (app)
    'tabletopScreen', 'boardStatus', 'boardStatusHome',

    // Multijugador (dentro del widget de sala, ver roomInfoWidget más abajo)
    'mpRoomLabel', 'mpRoleLabel', 'mpCopyLink',

    // Mapa
    'mapInput', 'mapWidthInput', 'mapHeightInput', 'lockAspect', 'resetMapSize',
    'mapaSection',

    // Grid
    'gridToggle', 'gridSize', 'gridSizeRange', 'gridSizeMinus', 'gridSizePlus',
    'metersPerSquare', 'gridColor', 'gridSection',

    // Dibujo (libre)
    'drawColor', 'drawWidth', 'undoDraw', 'clearDraw', 'drawSection',

    // Dibujo — herramientas de formas (GM, dentro de drawSection)
    'shapeToolFreehand', 'shapeToolCircle', 'shapeToolSquare', 'shapeToolRectangle', 'shapeToolTriangle',
    'shapesListSection', 'shapesList',
    'shapeInspector', 'shapeInspTitle', 'shapeInspClose',
    'shapeInspDim1Row', 'shapeInspDim1Label', 'shapeInspDim1',
    'shapeInspDim2Row', 'shapeInspDim2Label', 'shapeInspDim2',
    'shapeInspDelete',

    // Niebla de guerra (GM, ver fog.js). El selector de tipo de niebla
    // ('Sin niebla'/'Oculta'/'Ambiente') no se cachea por id: vive en
    // dos ventanas (Mapa y Niebla) y se maneja por [data-fog-type].
    'fogSection',
    'fogBrushSizeInput', 'fogBrushSizeRange', 'fogBrushSizeMinus', 'fogBrushSizePlus',
    'fogOpacityInput', 'fogOpacityRange', 'fogOpacityMinus', 'fogOpacityPlus',
    'fogToolReveal', 'fogToolHide', 'fogRevealAll', 'fogCoverAll',

    // Fichas (creación) — el botón abre el modal de configuración
    // (ver tokenCreateModal.js); nombre/tipo/color/imagen/PG/
    // visibilidad se recogen ahí, no en el panel lateral.
    'addTokenBtn',

    // Objetos (creación)
    'objectName', 'objectInput', 'objectImageStatus', 'addObjectBtn', 'objectsSection',

    // Guardar/Cargar
    'exportBtn', 'importInput',

    // Viewport
    'viewport', 'world', 'mapImg', 'gridOverlay', 'drawLayer', 'shapesLayer', 'objectLayer',
    'tokenLayer', 'fogLayer', 'rulerLine', 'rulerLabel',
    'modeMove', 'modeRuler', 'modeDraw',
    'zoomIn', 'zoomOut', 'zoomReset', 'zoomPct',

    // Dados
    'diceStepperList', 'modifier', 'modifierMinus', 'modifierPlus',
    'diceExpression', 'rollBtn', 'clearDiceBtn', 'diceTray', 'diceLog',
    'diceSkinPicker',

    // Barra de personaje (vista de jugador)
    'playerBar', 'playerBarPanel', 'playerBarActions', 'playerBarHideBtn', 'playerBarDeleteBtn',
    'playerBarPortrait', 'playerBarName', 'playerBarHpGlow', 'playerBarHpFill', 'playerBarHpText',
    'playerBarImportWrap', 'playerCharacterInput',

    // Menú lateral plegable (vista de jugador)
    'playerMenuToggle', 'playerMenuBackdrop', 'playerMenu',
    'playerMenuImportInput',

    // Panel de dibujo (vista de jugador)
    'playerDrawTool', 'playerDrawToolHeader', 'playerDrawToolClose', 'playerDrawToolMinimize',
    'playerDrawModeToggle',
    'playerDrawColor', 'playerDrawWidth', 'playerDrawUndo', 'playerDrawClear',
    'playerShapeToolFreehand', 'playerShapeToolCircle', 'playerShapeToolSquare',
    'playerShapeToolRectangle', 'playerShapeToolTriangle',

    // Panel de detalles de ficha
    'characterPanel', 'charPanelName', 'charPanelContent', 'charPanelClose',
    'charPanelSave', 'charPanelExport', 'charPanelSaveStatus',

    // Widget de información de sala (panel fijo multijugador, GM y jugador)
    'roomInfoWidget', 'roomInfoToggle', 'roomInfoGmName', 'roomInfoPlayersList',
    'roomInfoStatusDot', 'roomInfoStatus', 'roomInfoLeaveBtn',
    'roomInfoJoinLink', 'roomInfoCopyCode',

    // Menú principal del GM (esquina superior derecha, sustituye los
    // antiguos paneles laterales — ver gmMenu.js)
    'gmMenuToggle', 'gmMenuBackdrop', 'gmMenu',

    // Ventanas flotantes de herramientas del GM (ver gmWindows.js)
    'gmWindowDock',

    // Columna de herramientas minimizadas de la vista de jugador
    // (ver playerWindowDock.js)
    'playerWindowDock',
    'winMapa', 'winMapaHeader', 'winDados', 'winDadosHeader',
    'winDibujar', 'winDibujarHeader', 'winFichas', 'winFichasHeader',
    'winObjetos', 'winObjetosHeader', 'winMusica', 'winMusicaHeader',
    'winPantalla', 'winPantallaHeader',

    // Panel "Pantalla" (ver screen.js). Los `screen*Input/Btn` son los
    // controles del GM; el bloque `screenOverlay*` es el panel que ven
    // TODOS los roles, jugadores incluidos.
    'screenImageInput', 'screenClearBtn', 'screenPreview',
    'screenTitleInput', 'screenTextInput',
    'screenShowBtn', 'screenHideBtn', 'screenStatus',
    'screenOverlay', 'screenOverlayInner', 'screenOverlayClose',
    'screenOverlayImg', 'screenOverlayTitle', 'screenOverlayText',

    // Reproductor de música (GM, ver music.js). El player de YouTube en
    // sí es invisible (musicPlayerContainer, fuera de pantalla); el
    // botón de "activar sonido" es la única pieza que puede llegar a
    // verse, y le aparece a CUALQUIER rol (GM o jugador) si el
    // navegador bloqueó el autoplay con audio de esa pestaña.
    'musicUrlInput', 'musicAddBtn', 'musicStatus', 'musicDiagBtn',
    'musicNowPlaying', 'musicPrevBtn', 'musicPlayPauseBtn', 'musicNextBtn',
    'musicVolumeInput', 'musicVolumeRange', 'musicVolumeMinus', 'musicVolumePlus',
    'musicQueueList', 'musicPlayerContainer', 'musicUnmuteBtn',

    // Panel flotante de dados 3D
    'dice3dBackdrop', 'dice3dPanel', 'dice3dClose', 'dice3dStage', 'dice3dCanvas', 'dice3dTitle',
    'dice3dBadges', 'dice3dExpr', 'dice3dResult', 'dice3dTotal', 'dice3dBreakdown',

    // Listas
    'tokenList', 'objectList', 'objectsListSection',

    // Inspector de ficha
    'inspector', 'insName', 'insTypePick', 'insColor',
    'insSize', 'insSizePx', 'insSizeMinus', 'insSizePlus',
    'insVisibilityRow', 'insVisibilityBtn',
    'insImage', 'insClearImage', 'insDelete', 'closeInspector',
    'insClassRow', 'insClass', 'insSheetRow', 'insViewSheetBtn',
    'insEnemyHpRow', 'insEnemyHpCurrent', 'insEnemyHpMax',

    // Modal de creación de ficha
    'tokenCreateBackdrop', 'tokenCreateModal', 'tokenCreateClose',
    'tcName', 'tcTypePick', 'tcImage', 'tcImagePreviewRow', 'tcImagePreview',
    'tcImageClear', 'tcColor', 'tcHpRow', 'tcHp', 'tcVisibilityBtn', 'tcHint',
    'tcCancelBtn', 'tcConfirmBtn',

    // Inspector de objeto
    'objectInspector', 'objName', 'objWidth', 'objWidthRange', 'objWidthMinus', 'objWidthPlus',
    'objHeight', 'objHeightRange', 'objHeightMinus', 'objHeightPlus',
    'objLockAspect', 'objVisibilityBtn', 'objDelete', 'closeObjectInspector',
  ];
  ids.forEach(id => { el[id] = document.getElementById(id); });
}
