/**
 * Pantalla mientras se revisa la sesión al abrir o recargar la app. Es la misma que está en index.html
 * (sus estilos viven ahí), así que no hay parpadeo entre lo que se ve antes y después de cargar React.
 */
function PantallaCarga() {
  return (
    <div className="pantalla-carga" role="status" aria-label="Cargando GV One">
      <div className="pantalla-carga-marca">
        <b>GV</b> <span>One</span>
      </div>
      <div className="pantalla-carga-barra" />
    </div>
  )
}

export default PantallaCarga
