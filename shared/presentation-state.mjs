// Un estado publicado antes de entrar es historial; solo una publicación nueva abre la tarjeta.
export function presentationVisible(hasItem,key,dismissed,hasLoaded){return Boolean(hasItem&&hasLoaded&&key!==dismissed);}
