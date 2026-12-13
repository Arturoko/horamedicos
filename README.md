# Hora Médico

Sitio para reservar horas médicas en línea: el paciente crea su cuenta, elige clínica, profesional, día y hora, y ve o cancela sus reservas. Cada clínica administra a sus médicos y especialidades, y cada médico gestiona su agenda.

Hecho con [Next.js](https://nextjs.org) 16 y [Supabase](https://supabase.com) (base de datos y cuentas de usuario).

## Qué incluye

- **Inicio** (`/`): presentación y botón para reservar.
- **Crear cuenta e ingresar** (`/registro`, `/ingresar`): con correo y contraseña. Se pide nombre, teléfono y previsión.
- **Clínicas** (`/clinicas`, `/clinicas/[slug]`): clínicas activas y sus médicos por especialidad.
- **Profesionales** (`/profesionales`): lista con filtros por especialidad y clínica.
- **Horas de un profesional** (`/profesionales/[id]`): calendario semanal con las horas libres (hora de Chile).
- **Confirmar reserva** (`/reservar/[id]`): pide previsión y motivo; requiere haber ingresado.
- **Mis horas** (`/mis-horas`): próximas reservas (con botón Cancelar, enlace a Google Calendar y archivo .ics) y anteriores.
- **Panel** (`/panel`): gestión según el rol de la cuenta:
  - *Administración de la plataforma*: crear clínicas, asignar su administrador por correo, ocultarlas o publicarlas.
  - *Clínica* (`/panel/clinica/[id]`): datos de la clínica, administradores, médicos y especialidades.
  - *Médico o clínica* (`/panel/agenda/[id]`): publicar horas en bloque, ver reservas con datos del paciente,
    borrar horas libres y cancelar reservas. Incluye un enlace de suscripción para ver las reservas en
    Google Calendar, Apple o Outlook (`/calendario/[token]`).

La base de datos impide que dos personas reserven la misma hora, y cada paciente solo ve sus propias reservas.
Las reglas de acceso (RLS) hacen que una clínica solo gestione a sus médicos y un médico solo su agenda.

## Roles y acceso

Los roles se asignan por correo. Cuando una persona crea su cuenta y confirma ese correo, al entrar al Panel
queda vinculada automáticamente.

- **Administrador de la plataforma**: se agrega una vez desde el *SQL Editor* de Supabase:
  `insert into public.platform_admins (email) values ('tu-correo@ejemplo.cl');`
  (no lo guardes en este repositorio, que es público).
- **Administrador de clínica**: lo asigna el administrador de la plataforma al crear la clínica, o otro
  administrador de la misma clínica.
- **Médico**: la clínica lo registra con su correo. El médico solo puede editar su presentación y su agenda.

## Puesta en marcha

1. **Reactiva tu proyecto de Supabase** si está pausado (Panel de Supabase > tu proyecto > Resume project).
2. **Crea las tablas.** En el panel de Supabase abre *SQL Editor* y ejecuta, en orden, los archivos de
   `supabase/migrations/` (`20261213000000_init.sql`, `20261213100000_clinicas.sql` y `20261213120000_calendario.sql`).
3. **(Opcional) Carga datos de ejemplo.** En el mismo editor ejecuta `supabase/seed.sql`: crea una clínica de ejemplo con 3 profesionales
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

## Publicar en internet

1. En [Vercel](https://vercel.com), importa este repositorio.
2. Agrega las mismas variables de `.env.local`, con `NEXT_PUBLIC_SITE_URL=https://horamedicos.cl`.
3. En Vercel > Settings > Domains agrega `horamedicos.cl` como dominio principal (en NIC Chile, servidores `ns1.vercel-dns.com` y `ns2.vercel-dns.com`). `horamedico.com` (GoDaddy) y las versiones con `www` redirigen a él.

## Ideas para seguir

- Correo de confirmación de la reserva.
- Avisar por correo al paciente cuando la clínica cancela su hora.
- Página de perfil para editar datos del paciente (RUT, teléfono, previsión).
- Evitar que Supabase pause el proyecto por falta de uso (se pausa tras 7 días sin actividad en el plan gratuito).
