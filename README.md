# circuloDelLectorBDNoSql

## Probar el registro y el perfil

Configura `MONGO_URI` en `api/.env` y arranca la API desde una terminal.

```powershell
cd api
npm.cmd install
node server.js
```

Desde otra terminal, en la raíz del proyecto, arranca el frontend.

```powershell
cd frontend
npm.cmd install
npm.cmd start
```

Abre [Círculo Lector](http://localhost:5002). Crea una cuenta, inicia sesión y entra a **Mi cuenta** para editar tus datos y guardar tus géneros favoritos. La lista de géneros se carga de la colección `generos` de MongoDB.

La configuración local usa `http://localhost:5002` para el frontend y `http://localhost:3000` para la API. Si cambias la dirección del frontend, ajusta `FRONTEND_ORIGIN` en `api/.env`. Si cambias la dirección de la API, ajusta `API_BASE` en `frontend/public/js/confi.js`.

Los perfiles anteriores necesitan un `usuario_id` que los vincule a una cuenta para aparecer en **Mi cuenta**. Las cuentas existentes pueden iniciar sesión si `contrasena_hash` contiene un hash de bcrypt válido.
