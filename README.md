# Hora Médico

Sitio para reservar horas médicas en línea: el paciente crea su cuenta, elige profesional, día y hora, y ve o cancela sus reservas.

Hecho con [Next.js](https://nextjs.org) 16 y [Supabase](https://supabase.com) (base de datos y cuentas de usuario).

## Qué incluye

- **Inicio** (`/`): presentación y botón para reservar.
- **Crear cuenta e ingresar** (`/registro`, `/ingresar`): con correo y contraseña. Se pide nombre, teléfono y previsión.
- **Profesionales** (`/profesionales`): lista por especialidad.
- **Horas de un profesional** (`/profesionales/[id]`): solo muestra las horas libres, agrupadas por día (hora de Chile).
- **Confirmar reserva** (`/reservar/[id]`): pide previsión y motivo; requiere haber ingresado.
- **Mis horas** (`/mis-horas`): próximas reservas (con botón Cancelar) y anteriores.

La base de datos impide que dos personas reserven la misma hora, y cada paciente solo ve sus propias reservas.

## Puesta en marcha

1. **Reactiva tu proyecto de Supabase** si está pausado (Panel de Supabase > tu proyecto > Resume project).
2. **Crea las tablas.** En el panel de Supabase abre *SQL Editor*, pega el contenido de
   `supabase/migrations/20261213000000_init.sql` y ejecútalo.
3. **(Opcional) Carga datos de ejemplo.** En el mismo editor ejecuta `supabase/seed.sql`: crea 3 profesionales
   y horas de lunes a viernes de 9:00 a 13:00 para las próximas 2 semanas.
4. **Configura las claves.** Copia `.env.example` como `.env.local` y completa la URL y la clave pública
   (Panel de Supabase > Project Settings > API).
5. **En Supabase, Authentication > URL Configuration**, agrega `http://localhost:3000/auth/callback`
   (y luego `https://horamedicos.cl/auth/callback`) a *Redirect URLs*.
6. **Corre el sitio:**

   ```bash
   npm install
   npm run dev
   ```

   y abre http://localhost:3000.

## Administrar profesionales y horas

Por ahora se hace desde el panel de Supabase (*Table Editor*):

- `professionals`: nombre, especialidad, descripción y `active` (para ocultar a alguien sin borrarlo).
- `slots`: cada hora de atención, con `starts_at` y `ends_at`. Puedes copiar la consulta de `supabase/seed.sql`
  para generar horas en bloque.
- `appointments`: las reservas hechas por los pacientes.

## Publicar en internet

1. En [Vercel](https://vercel.com), importa este repositorio.
2. Agrega las mismas variables de `.env.local`, con `NEXT_PUBLIC_SITE_URL=https://horamedicos.cl`.
3. En Vercel > Settings > Domains agrega `horamedicos.cl` como dominio principal (en NIC Chile, servidores `ns1.vercel-dns.com` y `ns2.vercel-dns.com`). `horamedico.com` (GoDaddy) y las versiones con `www` redirigen a él.

## Ideas para seguir

- Correo de confirmación de la reserva.
- Panel para que los profesionales vean su agenda y creen horas.
- Página de perfil para editar datos del paciente (RUT, teléfono, previsión).
- Evitar que Supabase pause el proyecto por falta de uso (se pausa tras 7 días sin actividad en el plan gratuito).
