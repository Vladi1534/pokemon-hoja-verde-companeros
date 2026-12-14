# Cuentas de entrenador

El inicio de sesión es opcional. GitHub Pages y Kanto Online comparten proyecto de Supabase, pero cada sitio mantiene su propia sesión del navegador y su partida local. «Mi partida» abre la nube también durante la aventura. Almacenamos tres copias manuales por cuenta y guardamos la versión local anterior antes de cargar una copia.

- La transferencia se realiza en solitario y fuera de combate. En una sala, usa «Guardar y seguir solo» antes de transferir.
- El contenido de cada copia incluye la identidad de entrenador y la partida portátil de Kanto. No incluye la sesión de Supabase, la sesión del mundo ni Team Rocket Edition.
- Al salir de la cuenta, la partida de ese navegador sigue accesible. Conviene evitar cargar partidas en equipos compartidos.
- Para confirmar o recuperar la cuenta, abre el enlace en el navegador que inició la solicitud. El cliente usa PKCE. La recuperación vuelve al mismo dominio.

## Administración

Aplica la migración de esta carpeta en una base nueva. No repitas la migración en el proyecto de producción. Las políticas de la tabla limitan cada fila al propietario autenticado. Cada cambio genera una revisión nueva. El cliente solo puede actualizar la revisión que vio al abrir la lista.

El cliente usa únicamente la clave publicable en kanto-account.js y el SDK de npm fijado en package-lock.json. Si actualizas el SDK, actualiza la ruta versionada y el hash de integridad del archivo UMD en el cliente y en build.cjs. No pongas secretos administrativos en el juego.

Registra las direcciones exactas de GitHub Pages y Kanto Online en Supabase Auth. Mantén la confirmación por correo activa y configura SMTP antes de abrir el registro a personas ajenas al equipo del proyecto.

## Pruebas

Tras ejecutar npm ci y npm run build, ejecuta npm test. El control de cuentas usa el SDK con respuestas locales y dos navegadores simulados. El control de la base ejecuta la migración en PostgreSQL aislado con dos identidades ficticias. Estas pruebas no envían correos ni escriben en producción.
