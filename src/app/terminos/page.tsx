import Link from "next/link";

export const metadata = { title: "Términos y Condiciones · HoraMédicos" };

const sections: { title: string; body: React.ReactNode[] }[] = [
  {
    title: "1. Quiénes somos",
    body: [
      "HoraMédicos (en adelante, “la Plataforma”) es un servicio en línea disponible en horamedicos.cl, administrado por [RAZÓN SOCIAL], RUT [RUT], con domicilio en [DIRECCIÓN], Chile (en adelante, “el Administrador”). Puedes escribirnos a [CORREO DE CONTACTO].",
      "Al crear una cuenta o usar la Plataforma, declaras haber leído y aceptado estos Términos y Condiciones. Si no estás de acuerdo, no debes usar la Plataforma.",
    ],
  },
  {
    title: "2. Qué hace HoraMédicos",
    body: [
      "HoraMédicos es exclusivamente un servicio tecnológico de agendamiento: permite a los pacientes ver horas disponibles y reservarlas con profesionales de la salud y centros médicos (en adelante, “los Prestadores”), y permite a los Prestadores publicar y administrar su agenda.",
      "HoraMédicos no es un prestador de salud, no presta atención médica, no emite diagnósticos, indicaciones, recetas ni licencias, y no recomienda a ningún profesional en particular. La información de los Prestadores (nombre, especialidad, centro, previsiones y horarios) es entregada por ellos mismos o por sus centros.",
    ],
  },
  {
    title: "3. Responsabilidad por la atención de salud",
    body: [
      "La atención de salud es de exclusiva responsabilidad del Prestador que la realiza. El Administrador no responde por los actos, omisiones, diagnósticos, tratamientos, procedimientos, indicaciones ni decisiones clínicas o administrativas de los Prestadores, antes, durante o después de la consulta.",
      "Tampoco responde por la calidad, oportunidad o resultado de la atención, por el cobro de la consulta, por la cobertura de tu previsión o seguro, ni por atrasos, cambios o suspensiones de la atención decididos por el Prestador.",
      "Tus derechos como paciente, incluidos los de la Ley N° 20.584 sobre derechos y deberes de las personas en atención de salud, los ejerces directamente ante el Prestador y ante las autoridades de salud competentes (como la Superintendencia de Salud).",
      "HoraMédicos no es un servicio de urgencia. Ante una emergencia, llama al 131 (SAMU) o acude al servicio de urgencia más cercano.",
    ],
  },
  {
    title: "4. Tu cuenta",
    body: [
      "Para reservar necesitas una cuenta personal, con tu propio RUT y datos verdaderos y actualizados. Eres responsable de mantener tu contraseña en reserva y de las reservas hechas desde tu cuenta.",
      "Podemos suspender o cerrar cuentas que entreguen información falsa, reserven horas que no piensan usar de forma reiterada o usen la Plataforma de mala fe.",
    ],
  },
  {
    title: "5. Reservas y cancelaciones",
    body: [
      "Una reserva queda confirmada cuando la Plataforma la muestra en Mis horas. La disponibilidad de horas depende de cada Prestador y puede cambiar.",
      "Puedes cancelar tu hora desde Mis horas mientras la Plataforma lo permita. Si no puedes asistir, te pedimos cancelar con anticipación para liberar la hora a otro paciente.",
      "Las condiciones de pago, cobros por inasistencia o reembolsos, si existen, las fija cada Prestador y se rigen por lo que acuerdes con él. El uso de HoraMédicos para pacientes es gratuito, salvo que se informe otra cosa de forma previa y expresa.",
    ],
  },
  {
    title: "6. Datos personales",
    body: [
      "Tratamos tus datos conforme a la Ley N° 19.628 sobre protección de la vida privada y sus modificaciones, incluida la Ley N° 21.719.",
      "Recopilamos los datos que nos entregas al registrarte (nombre, RUT, correo, teléfono y previsión) y los de tus reservas. Los usamos solo para crear y administrar tu cuenta, gestionar tus reservas, enviarte avisos sobre ellas y mejorar el servicio.",
      "Tu RUT lo usamos para identificarte y evitar cuentas duplicadas: cada RUT puede tener una sola cuenta. No lo mostramos públicamente.",
      "Compartimos con el Prestador que elijas los datos necesarios para tu atención (nombre, RUT, contacto, previsión y la reserva). No vendemos tus datos ni los usamos para publicidad de terceros.",
      "Algunos datos pueden revelar información sobre tu salud, como la especialidad con la que reservas. Los tratamos con especial cuidado y solo para los fines indicados. Usamos proveedores tecnológicos para alojar la Plataforma y enviar correos, que tratan los datos por encargo nuestro.",
      "Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición y portabilidad escribiendo a [CORREO DE CONTACTO].",
    ],
  },
  {
    title: "7. Limitación de responsabilidad",
    body: [
      "La Plataforma se ofrece tal como está. Hacemos lo razonable para que funcione de forma continua y segura, pero no garantizamos que esté libre de interrupciones o errores. No respondemos por daños derivados de fallas técnicas ajenas a nuestro control, de la información entregada por los Prestadores o del uso indebido de tu cuenta por terceros por causas que no nos sean imputables.",
      "Nada de lo anterior limita los derechos irrenunciables que te otorga la Ley N° 19.496 sobre protección de los derechos de los consumidores.",
    ],
  },
  {
    title: "8. Cambios a estos términos",
    body: [
      "Podemos actualizar estos Términos. Publicaremos la nueva versión en esta página con su fecha y, si el cambio es relevante, te lo avisaremos y te pediremos aceptarlo de nuevo.",
    ],
  },
  {
    title: "9. Ley aplicable",
    body: [
      "Estos Términos se rigen por las leyes de la República de Chile. Cualquier controversia se someterá a los tribunales competentes de Chile, sin perjuicio de tu derecho a recurrir al Servicio Nacional del Consumidor (SERNAC) o a los juzgados de policía local según la Ley N° 19.496.",
    ],
  },
];

export default function TerminosPage() {
  return (
    <article className="mx-auto max-w-3xl animate-fade-up">
      <p className="eyebrow">Legal</p>
      <h1 className="page-title mt-2">Términos y Condiciones</h1>
      <p className="mt-2 text-sm text-slate-500">Última actualización: 14 de diciembre de 2026</p>
      <div className="card mt-6 space-y-8 p-6 sm:p-8">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-lg font-semibold text-slate-900">{s.title}</h2>
            <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-slate-700">
              {s.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-slate-500">
        <Link href="/registro" className="font-medium text-teal-700">
          Volver a crear cuenta
        </Link>
      </p>
    </article>
  );
}
