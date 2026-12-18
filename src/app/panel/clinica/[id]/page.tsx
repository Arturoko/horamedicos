import { Suspense } from "react";
import { UseMyLocation } from "@/components/nearby-clinics";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getRoles } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import type { Clinic, Specialty } from "@/lib/types";
import { Button, Card, Field, inputClass } from "@/components/ui";
import { Stars } from "@/components/reviews";
import { formatDate } from "@/lib/format";
import { Flash, NoAccess, SectionTitle, dangerLink, smallButton } from "@/components/panel";
import { ImageUploader } from "@/components/image-uploader";
import { clinicImageUrl } from "@/lib/photo";
import { removeClinicCover, removeClinicLogo, uploadClinicCover, uploadClinicLogo } from "../../clinic-image-actions";
import {
  addClinicAdmin,
  addProfessional,
  deleteProfessional,
  removeClinicAdmin,
  setClinicActive,
  setReviewHidden,
  updateClinic,
  updateProfessional,
} from "../../actions";

export const metadata = { title: "Clínica · Panel · HoraMédicos" };

export default function ClinicPanelPage({ params, searchParams }: PageProps<"/panel/clinica/[id]">) {
  return (
    <div className="space-y-6">
      <Link href="/panel" className="text-sm text-teal-700">
        ← Panel
      </Link>
      <Suspense fallback={<p className="text-slate-500">Cargando…</p>}>
        <Flash searchParams={searchParams} />
        <ClinicPanel params={params} />
      </Suspense>
    </div>
  );
}

type Pro = {
  id: string;
  full_name: string;
  email: string | null;
  bio: string | null;
  education: string | null;
  experience: string | null;
  active: boolean;
  has_account: boolean;
  specialty_id: string;
  specialty: { name: string } | null;
};

type ClinicReview = {
  id: string;
  professional_id: string;
  rating: number;
  comment: string | null;
  hidden: boolean;
  created_at: string;
};

function SpecialtyPicker({ specialties, value }: { specialties: Specialty[]; value?: string }) {
  return (
    <>
      <Field label="Especialidad">
        <select name="specialty_id" defaultValue={value ?? ""} className={inputClass}>
          <option value="">Elige una…</option>
          {specialties.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="¿No está? Escríbela">
        <input name="new_specialty" className={inputClass} placeholder="Ej: Reumatología" />
      </Field>
    </>
  );
}

async function ClinicPanel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const roles = await getRoles({ claim: true });
  if (!roles) redirect(`/ingresar?next=/panel/clinica/${id}`);
  if (!roles.platform_admin && !roles.clinics.some((c) => c.id === id)) return <NoAccess />;

  const supabase = await createClient();
  const [{ data: clinic }, { data: members }, { data: rawPros }, { data: specialties }, { data: accounts }] = await Promise.all([
    supabase
      .from("clinics")
      .select("id, name, slug, address, commune, city, latitude, longitude, phone, description, active, logo_path, cover_path")
      .eq("id", id)
      .maybeSingle<Clinic>(),
    supabase.from("clinic_members").select("id, email, user_id").eq("clinic_id", id).order("email"),
    supabase
      .from("professionals")
      .select("id, full_name, bio, education, experience, active, specialty_id, specialty:specialties(name)")
      .eq("clinic_id", id)
      .order("full_name")
      .returns<Omit<Pro, "email" | "has_account">[]>(),
    supabase.from("specialties").select("id, name").order("name").returns<Specialty[]>(),
    // El correo y la cuenta de cada médico no son públicos: los entrega una función solo a su clínica.
    supabase
      .rpc("clinic_professional_accounts", { p_clinic_id: id }),
  ]);
  const accountRows = (accounts ?? []) as { id: string; email: string | null; has_account: boolean }[];
  const accountById = new Map(accountRows.map((a) => [a.id, a]));
  const pros: Pro[] = (rawPros ?? []).map((p) => ({
    ...p,
    email: accountById.get(p.id)?.email ?? null,
    has_account: accountById.get(p.id)?.has_account ?? false,
  }));
  if (!clinic) notFound();
  const specs = specialties ?? [];
  const proIds = (pros ?? []).map((p) => p.id);
  const proName = new Map((pros ?? []).map((p) => [p.id, p.full_name]));
  const { data: reviews } = proIds.length
    ? await supabase
        .from("reviews")
        .select("id, professional_id, rating, comment, hidden, created_at")
        .in("professional_id", proIds)
        .order("created_at", { ascending: false })
        .limit(50)
        .returns<ClinicReview[]>()
    : { data: [] as ClinicReview[] };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title">{clinic.name}</h1>
          <p className="text-sm text-slate-500">
            {clinic.active ? (
              <Link href={`/clinicas/${clinic.slug}`} className="text-teal-700">
                Ver página pública
              </Link>
            ) : (
              "Oculta al público"
            )}
          </p>
        </div>
        {roles.platform_admin && (
          <form action={setClinicActive}>
            <input type="hidden" name="clinic_id" value={clinic.id} />
            <input type="hidden" name="active" value={String(!clinic.active)} />
            <input type="hidden" name="path" value={`/panel/clinica/${clinic.id}`} />
            <button className={smallButton}>{clinic.active ? "Ocultar clínica" : "Publicar clínica"}</button>
          </form>
        )}
      </div>

      <Card>
        <SectionTitle>Médicos ({pros?.length ?? 0})</SectionTitle>
        {!pros?.length && <p className="mt-2 text-sm text-slate-500">Aún no hay médicos.</p>}
        <ul className="mt-3 divide-y divide-slate-100">
          {pros?.map((p) => (
            <li key={p.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {p.full_name} {!p.active && <span className="text-sm font-normal text-slate-500">(oculto)</span>}
                  </p>
                  <p className="text-sm text-slate-500">
                    {p.specialty?.name} ·{" "}
                    {p.email ? `${p.email}${p.has_account ? " · con cuenta" : " · aún no ingresa"}` : "sin correo"}
                  </p>
                </div>
                <Link href={`/panel/agenda/${p.id}`} className={smallButton}>
                  Agenda
                </Link>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-teal-700">Editar datos</summary>
                <form action={updateProfessional} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input type="hidden" name="clinic_id" value={clinic.id} />
                  <input type="hidden" name="professional_id" value={p.id} />
                  <Field label="Nombre">
                    <input name="full_name" defaultValue={p.full_name} required className={inputClass} />
                  </Field>
                  <Field label="Correo del médico">
                    <input name="email" type="email" defaultValue={p.email ?? ""} className={inputClass} />
                  </Field>
                  <SpecialtyPicker specialties={specs} value={p.specialty_id} />
                  <Field label="Presentación">
                    <textarea name="bio" defaultValue={p.bio ?? ""} rows={2} maxLength={1000} className={inputClass} />
                  </Field>
                  <Field label="Formación (dónde estudió)">
                    <textarea name="education" defaultValue={p.education ?? ""} rows={2} maxLength={2000} className={inputClass} />
                  </Field>
                  <Field label="Experiencia">
                    <textarea name="experience" defaultValue={p.experience ?? ""} rows={3} maxLength={4000} className={inputClass} />
                  </Field>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input type="checkbox" name="active" defaultChecked={p.active} /> Visible para pacientes
                  </label>
                  <div>
                    <Button type="submit">Guardar</Button>
                  </div>
                </form>
                <form action={deleteProfessional} className="mt-3">
                  <input type="hidden" name="clinic_id" value={clinic.id} />
                  <input type="hidden" name="professional_id" value={p.id} />
                  <button className={dangerLink}>Quitar médico</button>
                  <span className="ml-2 text-xs text-slate-500">
                    Solo si nunca tuvo reservas. Si cambias su correo, la cuenta anterior pierde el acceso.
                  </span>
                </form>
              </details>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle>Apariencia de la página</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          Sube el logo y una foto de la clínica para personalizar su página. Es la página a la que llega quien escanea el
          código QR. Los colores y la letra siguen siendo los de HoraMédicos.
        </p>
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-slate-700">Logo</p>
            <div className="mt-2">
              <ImageUploader
                fields={{ clinic_id: clinic.id }}
                currentUrl={clinicImageUrl(clinic.logo_path)}
                upload={uploadClinicLogo}
                remove={removeClinicLogo}
                mode="fit"
                outWidth={600}
                previewClass="h-24 w-24 rounded-2xl bg-white"
                previewFit="contain"
                texts={{
                  pick: "Subir logo",
                  change: "Cambiar logo",
                  remove: "Quitar logo",
                  empty: "Sin logo",
                  hint: "PNG con fondo transparente se ve mejor. También sirve JPG o WebP.",
                  cropTitle: "",
                  save: "Guardar logo",
                  alt: "Logo de la clínica",
                }}
              />
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-700">Foto de portada</p>
            <div className="mt-2">
              <ImageUploader
                fields={{ clinic_id: clinic.id }}
                currentUrl={clinicImageUrl(clinic.cover_path)}
                upload={uploadClinicCover}
                remove={removeClinicCover}
                aspect={3}
                viewWidth={330}
                outWidth={1800}
                previewClass="h-24 w-72 max-w-full rounded-2xl"
                texts={{
                  pick: "Subir foto",
                  change: "Cambiar foto",
                  remove: "Quitar foto",
                  empty: "Sin foto de portada",
                  hint: "Una foto horizontal de la fachada o la recepción. Después de elegirla, podrás encuadrarla.",
                  cropTitle: "Encuadra la portada",
                  save: "Guardar portada",
                  alt: "Foto de portada de la clínica",
                }}
              />
            </div>
          </div>
        </div>
        {clinic.active && (
          <p className="mt-4 text-sm">
            <Link href={`/clinicas/${clinic.slug}`} className="font-medium text-teal-700 hover:underline">
              Ver cómo queda la página →
            </Link>
          </p>
        )}
      </Card>

      <Card>
        <SectionTitle>Código QR del directorio</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          Quien lo escanee llega directo a la página de {clinic.name}, con su logo, su portada y sus médicos. Puedes imprimirlo en recepción, en la
          puerta o en folletos.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/clinicas/${clinic.slug}/qr?formato=svg`}
            alt={`Código QR de ${clinic.name}`}
            width={160}
            height={160}
            className="rounded-xl ring-1 ring-slate-200"
          />
          <div className="space-y-2 text-sm">
            <p className="text-slate-600">
              Lleva a{" "}
              <Link href={`/clinicas/${clinic.slug}`} className="font-medium break-all text-teal-700 hover:underline">
                horamedicos.cl/clinicas/{clinic.slug}
              </Link>
            </p>
            <div className="flex flex-wrap gap-2">
              <a href={`/clinicas/${clinic.slug}/qr?formato=png&descargar=1`} className={smallButton}>
                Descargar PNG
              </a>
              <a href={`/clinicas/${clinic.slug}/qr?formato=svg&descargar=1`} className={smallButton}>
                Descargar SVG (para imprenta)
              </a>
            </div>
            {!clinic.active && (
              <p className="text-amber-700">La clínica está oculta: el QR funcionará cuando la publiques.</p>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <SectionTitle>Opiniones de pacientes ({reviews?.length ?? 0})</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          Solo opinan pacientes que tuvieron hora. Si un comentario es ofensivo, ocúltalo y deja de verse en la página
          del médico.
        </p>
        {!reviews?.length && <p className="mt-2 text-sm text-slate-500">Aún no hay opiniones.</p>}
        <ul className="mt-3 divide-y divide-slate-100">
          {reviews?.map((r) => (
            <li key={r.id} className={`flex flex-wrap items-start justify-between gap-3 py-3 ${r.hidden ? "opacity-60" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <Stars value={r.rating} /> <span className="font-semibold">{proName.get(r.professional_id)}</span>
                  <span className="text-slate-500"> · {formatDate(r.created_at)}</span>
                  {r.hidden && <span className="ml-2 text-xs font-medium text-red-700">Oculta</span>}
                </p>
                {r.comment && <p className="mt-1 text-sm whitespace-pre-line text-slate-700">{r.comment}</p>}
              </div>
              <form action={setReviewHidden}>
                <input type="hidden" name="clinic_id" value={clinic.id} />
                <input type="hidden" name="review_id" value={r.id} />
                <input type="hidden" name="professional_id" value={r.professional_id} />
                <input type="hidden" name="hidden" value={String(!r.hidden)} />
                <button className={r.hidden ? smallButton : dangerLink}>{r.hidden ? "Mostrar" : "Ocultar"}</button>
              </form>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle>Agregar médico</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          Con su correo, el médico crea su cuenta en HoraMédicos (o ingresa, si ya tiene una) y queda a cargo solo
          de su propia agenda. No ve la de otros médicos.
        </p>
        <form action={addProfessional} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="clinic_id" value={clinic.id} />
          <Field label="Nombre *">
            <input name="full_name" required className={inputClass} placeholder="Dra. Ana Pérez" />
          </Field>
          <Field label="Correo del médico">
            <input name="email" type="email" className={inputClass} placeholder="opcional" />
          </Field>
          <SpecialtyPicker specialties={specs} />
          <Field label="Presentación">
            <textarea name="bio" rows={2} className={inputClass} />
          </Field>
          <div className="flex items-end">
            <Button type="submit">Agregar médico</Button>
          </div>
        </form>
      </Card>

      <Card>
        <SectionTitle>Datos de la clínica</SectionTitle>
        <form action={updateClinic} className="mt-4 grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="clinic_id" value={clinic.id} />
          <Field label="Nombre">
            <input name="name" defaultValue={clinic.name} required className={inputClass} />
          </Field>
          <Field label="Teléfono">
            <input name="phone" defaultValue={clinic.phone ?? ""} className={inputClass} />
          </Field>
          <Field label="Dirección">
            <input name="address" defaultValue={clinic.address ?? ""} className={inputClass} />
          </Field>
          <Field label="Comuna">
            <input name="commune" defaultValue={clinic.commune ?? ""} className={inputClass} />
          </Field>
          <Field label="Ciudad">
            <input name="city" defaultValue={clinic.city ?? ""} placeholder="Ej: Santiago, Concepción" className={inputClass} />
          </Field>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">Ubicación en el mapa</p>
            <p className="mt-1 text-xs text-slate-500">
              Sirve para que los pacientes encuentren la clínica con &quot;Clínicas cerca de mí&quot;. En Google Maps, haz clic
              derecho sobre la clínica y copia los dos números; o, si estás en la clínica, usa el botón.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Latitud">
                <input name="latitude" inputMode="decimal" defaultValue={clinic.latitude ?? ""} placeholder="-33.4372" className={inputClass} />
              </Field>
              <Field label="Longitud">
                <input name="longitude" inputMode="decimal" defaultValue={clinic.longitude ?? ""} placeholder="-70.6506" className={inputClass} />
              </Field>
            </div>
            <div className="mt-2">
              <UseMyLocation />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Field label="Descripción">
              <textarea name="description" defaultValue={clinic.description ?? ""} rows={3} className={inputClass} />
            </Field>
          </div>
          <div>
            <Button type="submit">Guardar datos</Button>
          </div>
        </form>
      </Card>

      <Card>
        <SectionTitle>Administradores de la clínica</SectionTitle>
        <p className="mt-1 text-sm text-slate-500">
          Pueden agregar médicos, cambiar horarios y ver las reservas de esta clínica, y de ninguna otra. Entran
          creando su cuenta con el correo que agregues aquí.
        </p>
        <ul className="mt-3 space-y-2">
          {members?.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
              <span>
                {m.email} <span className="text-slate-500">{m.user_id ? "· activo" : "· aún no ingresa"}</span>
              </span>
              <form action={removeClinicAdmin}>
                <input type="hidden" name="clinic_id" value={clinic.id} />
                <input type="hidden" name="member_id" value={m.id} />
                <button className={dangerLink}>Quitar</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addClinicAdmin} className="mt-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="clinic_id" value={clinic.id} />
          <Field label="Agregar por correo">
            <input name="email" type="email" required className={`${inputClass} w-72`} />
          </Field>
          <Button type="submit">Agregar</Button>
        </form>
      </Card>
    </>
  );
}
