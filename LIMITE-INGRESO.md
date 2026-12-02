# Límite de intentos del portal de abogados

Solo para la rama `preludio-legal-limite-intentos` y su despliegue **Preview**. No se cambia el proveedor de login, la contraseña de nadie ni el segundo factor. El contador dura 15 minutos desde el primer intento; llegar a cero impide verificar contraseñas hasta que venza esa ventana. Un acceso con credenciales válidas borra el contador. Una interrupción del proveedor no se anuncia como contraseña incorrecta.

1. En el SQL Editor del proyecto **Preludio Legal**, ejecute `supabase/migrations/20261202_limite_ingreso.sql`. Solo agrega tablas privadas y una función para el contador; no cambia usuarios, perfiles ni expedientes.
2. En PowerShell local, ejecute:
   ```powershell
   $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
   $bytes = New-Object byte[] 32
   $rng.GetBytes($bytes)
   $key = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
   $sha = [System.Security.Cryptography.SHA256]::Create()
   $fingerprint = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($key))).Replace('-', '').ToLowerInvariant()
   Set-Clipboard -Value $key
   Write-Output "Huella para Supabase (no es la clave): $fingerprint"
   ```
   La clave queda copiada. Péguela directamente en Vercel, variable nueva `PRELUDIO_LOGIN_LIMIT_KEY`, **solo Preview**, idealmente restringida a esta rama. No pegue la clave en Supabase, en GitHub ni en un chat. Si el portapapeles usa historial/sincronización, desactívelos antes.
3. En una consulta nueva del SQL Editor registre **solo la huella** mostrada en PowerShell:
   ```sql
   insert into preludio_auth_private.login_limit_settings (singleton, key_digest)
   values (true, decode('PEGUE_AQUI_LA_HUELLA_DE_64_CARACTERES', 'hex'))
   on conflict (singleton) do update set key_digest = excluded.key_digest;
   ```
4. Confirme que `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` aplican al Preview nuevo y redespliegue solo ese Preview. En PowerShell puede limpiar el portapapeles con `Set-Clipboard -Value ' '`. No comparte clave administrativa de Supabase con Vercel.
5. Con una cuenta ficticia haga cinco intentos incorrectos. Debe ver 4, 3, 2 y 1 intentos restantes; al quinto, el tiempo de espera. Un sexto intento no debe consultar la contraseña. Use un segundo correo de prueba para verificar que su contador es independiente. Tras vencer la ventana, inicie sesión correctamente con un abogado ficticio activo; el siguiente error debe contar como el primero.

La medida es deliberadamente por correo, incluso para correos inexistentes. No reemplaza los límites generales de Supabase ni una defensa de tráfico por IP. Un tercero puede agotar temporalmente los intentos de un correo conocido; no se debe usar como bloqueo indefinido. La base guarda un identificador pseudónimo con HMAC, la caducidad y recibos aleatorios, no correos ni contraseñas. La limpieza oportunista purga registros vencidos desde hace más de un día.

