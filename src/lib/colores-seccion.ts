/*
 * Antes cada tipo de sección tenía su color; ahora todo es neutro (grises) y solo el menú usa el color de
 * marca (índigo) para lo activo. Así el color queda para lo que importa: el estado de las asistencias y
 * las acciones principales. Se conservan los nombres para no cambiar cada pantalla.
 */
const NEUTRO = {
    suave: 'bg-muted text-muted-foreground',
    fuerte: 'bg-foreground text-background',
    texto: 'text-muted-foreground',
    marcado: 'border-foreground/20 bg-muted/60',
  }

export const COLOR_SECCION = {
  menu: {
    suave: 'bg-primary/[0.07] text-primary',
    fuerte: 'bg-primary text-primary-foreground',
    texto: 'text-primary',
    marcado: 'border-primary/30 bg-primary/[0.04]',
  },
  indicadores: NEUTRO,
  personas: NEUTRO,
  control: NEUTRO,
  dispositivos: NEUTRO,
}
