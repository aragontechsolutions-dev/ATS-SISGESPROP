import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminJson, send } from '../http';
import { emptyValue, SECTIONS, type FieldMeta } from '../fields';
import { ImageSelect } from '../media';
import { Alert, errorStatus, PageTitle, Panel, TextField, useLoad, type Status } from '../ui';

interface ContentData {
  locale: 'es';
  sections: Record<string, Record<string, unknown>>;
  missingSections: string[];
  services: Array<{ level: number; name: string; description: string; items: string[] }>;
  faq: Array<{ id: string; category: string; question: string; answer: string; sortOrder: number; visible: boolean }>;
  testimonials: Array<{ id: string; author: string; text: string; authorizedAt: string; visible: boolean }>;
}

/** Contenido de un idioma traducido (en, pt, de): lo traducido y el español como referencia. */
interface TranslationData {
  locale: Exclude<Lang, 'es'>;
  sections: Record<string, Record<string, unknown>>;
  sectionNames: string[];
  missing: string[];
  reference: { sections: Record<string, Record<string, unknown>>; services: ContentData['services'] };
  services: ContentData['services'];
  faq: ContentData['faq'];
}

type Lang = 'es' | 'en' | 'pt' | 'de';
const LANGS: Array<{ id: Lang; label: string }> = [
  { id: 'es', label: 'Español' },
  { id: 'en', label: 'English' },
  { id: 'pt', label: 'Português' },
  { id: 'de', label: 'Deutsch' },
];

export function ContentPage() {
  const [lang, setLang] = useState<Lang>('es');
  return (
    <>
      <PageTitle hint="Los cambios se guardan como borrador. Llegan a la web al pulsar Publicar.">Contenidos</PageTitle>
      <nav aria-label="Idioma del contenido" className="mb-6">
        <ul className="flex flex-wrap gap-2">
          {LANGS.map((l) => (
            <li key={l.id}>
              <button type="button" aria-pressed={l.id === lang} onClick={() => setLang(l.id)}
                className={`rounded-md border px-4 py-2 text-sm font-semibold ${l.id === lang ? 'border-primary bg-primary text-text-on-dark' : 'border-border bg-surface hover:border-primary'}`}>
                {l.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {lang === 'es' ? <SpanishContent /> : <TranslationContent key={lang} lang={lang} />}
    </>
  );
}

function SpanishContent() {
  const load = useCallback(() => adminJson<ContentData>('/admin/content'), []);
  const { data, status, reload } = useLoad(load);
  const [current, setCurrent] = useState(SECTIONS[0]!.id);

  if (!data) return status ? <Alert {...status} /> : <p role="status">Cargando…</p>;
  const section = SECTIONS.find((s) => s.id === current)!;

  return (
    <>
      {data.missingSections.length > 0 && (
        <Alert kind="info" message="Secciones sin contenido (no se puede publicar hasta completarlas):" details={data.missingSections} />
      )}
      <div className="mt-4 grid gap-6 lg:grid-cols-[220px_1fr]">
        <SectionNav sections={SECTIONS} current={current} onSelect={setCurrent} flagged={data.missingSections} flagLabel="(vacía)" />
        <div>
          <SectionForm key={section.id} section={section} initial={data.sections[section.id]} onSaved={reload} />
          {section.id === 'services' && <ServiceLevels services={data.services} onSaved={reload} />}
        </div>
      </div>
      <FaqEditor lang="es" items={data.faq} onChanged={reload} />
      <TestimonialEditor items={data.testimonials} onChanged={reload} />
    </>
  );
}

/**
 * Traducción (ADR-023). Se precarga con el español y se muestra el original como referencia.
 * Lo compartido (imágenes, destinos del menú, teléfono, WhatsApp, correo) no se edita aquí.
 */
function TranslationContent({ lang }: { lang: Exclude<Lang, 'es'> }) {
  const load = useCallback(() => adminJson<TranslationData>(`/admin/content?locale=${lang}`), [lang]);
  const { data, status, reload } = useLoad(load);
  const sections = SECTIONS.filter((s) => data?.sectionNames.includes(s.id));
  const [current, setCurrent] = useState('seo');

  if (!data) return status ? <Alert {...status} /> : <p role="status">Cargando…</p>;
  const section = sections.find((s) => s.id === current) ?? sections[0]!;
  const name = LANGS.find((l) => l.id === lang)!.label;

  return (
    <>
      <Alert kind="info" message={`Traducción al ${name}: lo que no traduzcas se muestra en español.`}
        details={[
          'Las traducciones iniciales son un borrador: revísalas con una persona nativa antes de quitar "Contenido provisorio".',
          'Imágenes, menú, teléfono, WhatsApp y correo son los del español (se editan en la pestaña Español).',
          ...(data.missing.length ? [`Sin traducir: ${data.missing.map((m) => SECTIONS.find((s) => s.id === m)?.title ?? (m === 'faq' ? 'Preguntas frecuentes' : m === 'niveles' ? 'Niveles de servicio' : m)).join(', ')}.`] : []),
        ]} />
      <div className="mt-4 grid gap-6 lg:grid-cols-[220px_1fr]">
        <SectionNav sections={sections} current={section.id} onSelect={setCurrent} flagged={data.missing} flagLabel="(sin traducir)" />
        <div>
          <SectionForm key={`${lang}-${section.id}`} section={section} lang={lang}
            initial={data.sections[section.id] ?? data.reference.sections[section.id]}
            reference={data.reference.sections[section.id]}
            translated={Boolean(data.sections[section.id])} onSaved={reload} />
          {section.id === 'services' && (
            <ServiceLevels lang={lang} reference={data.reference.services}
              services={data.reference.services.map((r) => data.services.find((t) => t.level === r.level) ?? r)} onSaved={reload} />
          )}
        </div>
      </div>
      <FaqEditor lang={lang} items={data.faq} onChanged={reload} />
    </>
  );
}

function SectionNav({ sections, current, onSelect, flagged, flagLabel }: {
  sections: typeof SECTIONS;
  current: string;
  onSelect: (id: string) => void;
  flagged: string[];
  flagLabel: string;
}) {
  return (
    <nav aria-label="Secciones">
      <ul className="space-y-1">
        {sections.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              aria-current={s.id === current ? 'true' : undefined}
              onClick={() => onSelect(s.id)}
              className={`w-full rounded-md px-3 py-2 text-left text-sm ${s.id === current ? 'bg-primary text-text-on-dark' : 'hover:bg-surface'}`}
            >
              {s.title}
              {flagged.includes(s.id) && <span className="ml-1 text-xs">{flagLabel}</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Campos comunes a todos los idiomas: no se muestran al traducir (los toma la API del español). */
function isShared(sectionId: string, f: FieldMeta): boolean {
  return f.kind === 'image' || f.kind === 'enum' || f.kind === 'bool' || f.kind === 'email' || (sectionId === 'contact' && (f.key === 'phone' || f.key === 'whatsapp'));
}

// ---------------- Editor genérico de sección ----------------

function SectionForm({ section, initial, onSaved, lang = 'es', reference, translated = true }: {
  section: (typeof SECTIONS)[number];
  initial?: Record<string, unknown>;
  onSaved: () => void;
  lang?: Lang;
  /** Al traducir: el texto en español de la sección (se muestra como referencia). */
  reference?: Record<string, unknown>;
  /** Al traducir: false si todavía no hay traducción guardada (se precargó el español). */
  translated?: boolean;
}) {
  const translating = lang !== 'es';
  const build = () => Object.fromEntries(section.fields.map((f) => [f.key, initial?.[f.key] ?? emptyValue(f)]));
  const [value, setValue] = useState<Record<string, unknown>>(build);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setValue(build()), [initial]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminJson(`/admin/content/sections/${section.id}${translating ? `?locale=${lang}` : ''}`, send('PUT', { value }));
      setStatus({ kind: 'ok', message: 'Guardado en borrador.' });
      onSaved();
    } catch (err) {
      setStatus(errorStatus(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title={section.title}>
      <form onSubmit={save} className="space-y-4">
        {translating && !translated && (
          <p className="rounded-md bg-background p-3 text-sm">Todavía no hay traducción: se precargó el texto en español para que lo reemplaces.</p>
        )}
        {section.fields.filter((f) => !translating || !isShared(section.id, f)).map((f) => (
          <FieldInput key={f.key} id={`${section.id}-${f.key}`} field={f} value={value[f.key]} onChange={(v) => setValue({ ...value, [f.key]: v })}
            translating={translating} sectionId={section.id}
            reference={translating && (f.kind === 'text' || f.kind === 'textarea') ? (reference?.[f.key] as string | null | undefined) : undefined} />
        ))}
        <button className="btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar borrador'}</button>
        {status && <Alert {...status} />}
      </form>
    </Panel>
  );
}

function FieldInput({ id, field, value, onChange, translating = false, sectionId = '', reference }: {
  id: string;
  field: FieldMeta;
  value: unknown;
  onChange: (v: unknown) => void;
  translating?: boolean;
  sectionId?: string;
  /** Texto original en español (solo al traducir). */
  reference?: string | null;
}) {
  switch (field.kind) {
    case 'text':
    case 'textarea':
      return (
        <TextField id={id} label={field.label} value={(value as string | null) ?? ''} maxLength={field.max}
          hint={reference ? `Español: ${reference}` : field.hint}
          multiline={field.kind === 'textarea'} onChange={(v) => onChange(field.optional && v === '' ? null : v)} />
      );
    case 'url':
    case 'email':
      return <TextField id={id} label={field.label} type={field.kind} value={(value as string | null) ?? ''} onChange={(v) => onChange(v === '' ? null : v)} />;
    case 'bool':
      return (
        <label className="flex items-center gap-3">
          <input type="checkbox" className="h-5 w-5" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
          <span>{field.label}</span>
        </label>
      );
    case 'enum':
      return (
        <div>
          <label htmlFor={id} className="label">{field.label}</label>
          <select id={id} className="field" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      );
    case 'image':
      return <ImageSelect id={id} label={field.label} value={String(value ?? 'ninguna')} onChange={onChange} />;
    case 'list': {
      const list = (value as string[]) ?? [];
      return (
        <fieldset className="rounded-md border border-border p-3">
          <legend className="px-1 text-sm font-semibold">{field.label}</legend>
          {list.map((item, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <input aria-label={`${field.label} ${i + 1}`} className="field" value={item} maxLength={field.max}
                onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))} />
              <button type="button" className="btn-secondary" onClick={() => onChange(list.filter((_, j) => j !== i))}>Quitar</button>
            </div>
          ))}
          {list.length < field.maxItems && <button type="button" className="btn-secondary" onClick={() => onChange([...list, ''])}>Agregar</button>}
        </fieldset>
      );
    }
    case 'objectList': {
      const list = (value as Array<Record<string, unknown>>) ?? [];
      return (
        <fieldset className="rounded-md border border-border p-3">
          <legend className="px-1 text-sm font-semibold">{field.label}</legend>
          {list.map((item, i) => (
            <div key={i} className="mb-4 space-y-2 border-b border-border pb-4">
              {field.fields.filter((sub) => !translating || !isShared(sectionId, sub)).map((sub) => (
                <FieldInput key={sub.key} id={`${id}-${i}-${sub.key}`} field={sub} value={item[sub.key]} translating={translating} sectionId={sectionId}
                  onChange={(v) => onChange(list.map((x, j) => (j === i ? { ...x, [sub.key]: v } : x)))} />
              ))}
              {/* Al traducir, la lista tiene los mismos ítems que en español: solo se traducen sus textos. */}
              {!translating && <button type="button" className="btn-secondary" onClick={() => onChange(list.filter((_, j) => j !== i))}>Quitar</button>}
            </div>
          ))}
          {!translating && list.length < field.maxItems && (
            <button type="button" className="btn-secondary" onClick={() => onChange([...list, Object.fromEntries(field.fields.map((s) => [s.key, emptyValue(s)]))])}>Agregar</button>
          )}
        </fieldset>
      );
    }
  }
}

// ---------------- Niveles de servicio ----------------

function ServiceLevels({ services, onSaved, lang = 'es', reference }: {
  services: ContentData['services'];
  onSaved: () => void;
  lang?: Lang;
  reference?: ContentData['services'];
}) {
  return (
    <>
      {services.map((s) => (
        <ServiceLevelForm key={`${lang}-${s.level}`} service={s} onSaved={onSaved} lang={lang} reference={reference?.find((r) => r.level === s.level)} />
      ))}
    </>
  );
}

function ServiceLevelForm({ service, onSaved, lang, reference }: {
  service: ContentData['services'][number];
  onSaved: () => void;
  lang: Lang;
  reference?: ContentData['services'][number];
}) {
  const [name, setName] = useState(service.name);
  const [description, setDescription] = useState(service.description);
  const [items, setItems] = useState(service.items.join('\n'));
  const [status, setStatus] = useState<Status>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      await adminJson(`/admin/content/service-levels/${service.level}${lang !== 'es' ? `?locale=${lang}` : ''}`, send('PUT', { name, description, items: items.split('\n').map((i) => i.trim()).filter(Boolean) }));
      setStatus({ kind: 'ok', message: 'Guardado en borrador.' });
      onSaved();
    } catch (err) {
      setStatus(errorStatus(err));
    }
  }
  const id = `lvl${service.level}`;
  return (
    <Panel title={`Nivel ${service.level}`}>
      <form onSubmit={save} className="space-y-3">
        <TextField id={`${id}-name`} label="Nombre" value={name} onChange={setName} maxLength={80} required hint={reference && `Español: ${reference.name}`} />
        <TextField id={`${id}-desc`} label="Descripción" value={description} onChange={setDescription} maxLength={400} multiline required hint={reference && `Español: ${reference.description}`} />
        <TextField id={`${id}-items`} label="Qué incluye (una línea por ítem)" value={items} onChange={setItems} multiline hint={reference && `Español: ${reference.items.join(' · ')}`} />
        <button className="btn-primary">Guardar borrador</button>
        {status && <Alert {...status} />}
      </form>
    </Panel>
  );
}

// ---------------- Preguntas frecuentes ----------------

function FaqEditor({ items, onChanged, lang }: { items: ContentData['faq']; onChanged: () => void; lang: Lang }) {
  const [status, setStatus] = useState<Status>(null);
  const categories = [...new Set(items.map((f) => f.category))];
  const nextOrder = items.reduce((m, f) => Math.max(m, f.sortOrder), 0) + 10;
  const empty = { id: null as string | null, category: categories[0] ?? '', question: '', answer: '', sortOrder: Math.min(nextOrder, 999), visible: true };
  const [draft, setDraft] = useState(empty);

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      setStatus({ kind: 'ok', message: ok });
      onChanged();
      return true;
    } catch (err) {
      setStatus(errorStatus(err));
      return false;
    }
  }
  const body = (f: Pick<typeof draft, 'category' | 'question' | 'answer' | 'sortOrder' | 'visible'>) => ({
    category: f.category,
    question: f.question,
    answer: f.answer,
    sortOrder: f.sortOrder,
    visible: f.visible,
  });

  async function save(e: FormEvent) {
    e.preventDefault();
    const ok = draft.id
      ? await run(() => adminJson(`/admin/content/faq/${draft.id}`, send('PUT', body(draft))), 'Pregunta actualizada.')
      : await run(() => adminJson('/admin/content/faq', send('POST', { ...body(draft), locale: lang })), 'Pregunta agregada.');
    if (ok) setDraft(empty);
  }

  return (
    <Panel title={lang === 'es' ? 'Preguntas frecuentes (sin preguntas, la sección no se muestra)' : `Preguntas frecuentes en ${LANGS.find((l) => l.id === lang)!.label} (sin preguntas, se muestran las del español)`}>
      <p className="mb-4 text-sm text-text-secondary">
        Las preguntas se agrupan por categoría en la web. El orden es numérico (menor primero); cada categoría aparece en
        el orden de su primera pregunta.
      </p>
      {categories.map((cat) => (
        <div key={cat} className="mb-4">
          <h3 className="font-bold">{cat}</h3>
          <ul className="divide-y divide-border">
            {items.filter((f) => f.category === cat).map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{f.sortOrder}. {f.question} {!f.visible && <em className="text-text-secondary">(oculta)</em>}</span>
                <span className="flex gap-2">
                  <button type="button" className="btn-secondary" onClick={() => setDraft({ ...f })}>Editar</button>
                  <button type="button" className="btn-secondary" onClick={() => void run(() => adminJson(`/admin/content/faq/${f.id}`, send('PUT', body({ ...f, visible: !f.visible }))), 'Actualizada.')}>
                    {f.visible ? 'Ocultar' : 'Mostrar'}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => window.confirm('¿Eliminar la pregunta?') && void run(() => adminJson(`/admin/content/faq/${f.id}`, { method: 'DELETE' }), 'Eliminada.')}>Eliminar</button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <form className="mt-6 space-y-3 border-t border-border pt-4" onSubmit={(e) => void save(e)}>
        <h3 className="font-bold">{draft.id ? 'Editar pregunta' : 'Agregar pregunta'}</h3>
        <div>
          <label htmlFor="faq-cat" className="label">Categoría</label>
          <input id="faq-cat" className="field" list="faq-cats" value={draft.category} maxLength={60} required onChange={(e) => setDraft({ ...draft, category: e.target.value })} />
          <datalist id="faq-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          <p className="mt-1 text-xs text-text-secondary">Elige una existente o escribe una nueva.</p>
        </div>
        <TextField id="faq-q" label="Pregunta" value={draft.question} onChange={(v) => setDraft({ ...draft, question: v })} maxLength={200} required />
        <TextField id="faq-a" label="Respuesta" value={draft.answer} onChange={(v) => setDraft({ ...draft, answer: v })} maxLength={2000} multiline required hint="Los saltos de línea se respetan en la web (útil para listas con •)." />
        <TextField id="faq-order" label="Orden" type="number" inputMode="numeric" value={String(draft.sortOrder)} onChange={(v) => setDraft({ ...draft, sortOrder: Number(v) || 0 })} required />
        <div className="flex gap-3">
          <button className="btn-primary">{draft.id ? 'Guardar cambios' : 'Agregar pregunta'}</button>
          {draft.id && <button type="button" className="btn-secondary" onClick={() => setDraft(empty)}>Cancelar</button>}
        </div>
      </form>
      {status && <div className="mt-3"><Alert {...status} /></div>}
    </Panel>
  );
}

// ---------------- Testimonios ----------------

function TestimonialEditor({ items, onChanged }: { items: ContentData['testimonials']; onChanged: () => void }) {
  const [status, setStatus] = useState<Status>(null);
  const empty = { author: '', text: '', authorizedAt: '', visible: false };
  const [draft, setDraft] = useState(empty);

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      setStatus({ kind: 'ok', message: ok });
      onChanged();
    } catch (err) {
      setStatus(errorStatus(err));
    }
  }

  return (
    <Panel title="Testimonios (solo reales y con autorización escrita del autor)">
      <ul className="mb-4 divide-y divide-border">
        {items.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>{t.author} · autorizado el {t.authorizedAt.slice(0, 10)} {!t.visible && <em className="text-text-secondary">(oculto)</em>}</span>
            <span className="flex gap-2">
              <button type="button" className="btn-secondary" onClick={() => void run(() => adminJson(`/admin/content/testimonials/${t.id}`, send('PUT', { author: t.author, text: t.text, authorizedAt: t.authorizedAt.slice(0, 10), visible: !t.visible })), 'Actualizado.')}>
                {t.visible ? 'Ocultar' : 'Publicar'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => window.confirm('¿Eliminar el testimonio?') && void run(() => adminJson(`/admin/content/testimonials/${t.id}`, { method: 'DELETE' }), 'Eliminado.')}>Eliminar</button>
            </span>
          </li>
        ))}
      </ul>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void run(() => adminJson('/admin/content/testimonials', send('POST', draft)), 'Testimonio agregado.').then(() => setDraft(empty)); }}>
        <TextField id="t-author" label="Autor" value={draft.author} onChange={(v) => setDraft({ ...draft, author: v })} maxLength={120} required />
        <TextField id="t-text" label="Texto" value={draft.text} onChange={(v) => setDraft({ ...draft, text: v })} maxLength={1000} multiline required />
        <TextField id="t-date" label="Fecha de la autorización del autor" type="date" value={draft.authorizedAt} onChange={(v) => setDraft({ ...draft, authorizedAt: v })} required />
        <label className="flex items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={draft.visible} onChange={(e) => setDraft({ ...draft, visible: e.target.checked })} /> Visible al publicar</label>
        <button className="btn-primary">Agregar testimonio</button>
      </form>
      {status && <div className="mt-3"><Alert {...status} /></div>}
    </Panel>
  );
}
