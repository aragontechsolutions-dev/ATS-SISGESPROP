#!/usr/bin/env python3
"""
Genera el bloque de traducciones (en, pt, de) de apps/api/prisma/seed.sql a partir de los JSON de
esta carpeta (Etapa L4, ADR-023). Uso, desde la raíz del repositorio:

    python3 apps/api/prisma/i18n/generate-seed.py

- es.json: textos ORIGINALES en español (los del seed). en/pt/de.json: BORRADOR de traducción.
- Reemplaza el bloque entre los marcadores BEGIN/END de seed.sql (o lo agrega al final).
- Cada traducción se carga SOLO si el texto en español de esa parte sigue siendo el original (si el
  cliente lo editó desde el panel, la traducción ya no corresponde: se muestra el español y el panel
  la marca "sin traducir"). Nunca pisa una traducción existente. Idempotente.
- Las imágenes, destinos del menú, teléfono, WhatsApp y correo no se comparan ni se traducen: la API
  los toma siempre del español.
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
SEED = HERE.parent / 'seed.sql'
BEGIN = '-- BEGIN traducciones (generado por prisma/i18n/generate-seed.py; no editar a mano)'
END = '-- END traducciones'
LOCALES = ['en', 'pt', 'de']
# Secciones que no se traducen (ajustes y marca) o sin textos (pie: solo enlaces vacíos).
SKIP = {'settings', 'brand', 'footer'}
SHARED_KEYS = {'image', 'href', 'phone', 'whatsapp', 'email'}


def q(s: str) -> str:
    """Literal SQL con comillas simples escapadas."""
    return "'" + s.replace("'", "''") + "'"


def jq(v) -> str:
    return q(json.dumps(v, ensure_ascii=False)) + '::jsonb'


def leaf_conditions(value, path=()):
    """Condiciones `value #> '{ruta}' = '<json>'` para cada texto (no compartido) del español."""
    out = []
    if isinstance(value, dict):
        for k, v in value.items():
            if k in SHARED_KEYS:
                continue
            out += leaf_conditions(v, path + (k,))
    elif isinstance(value, list) and value and all(isinstance(x, dict) for x in value):
        out.append(f"jsonb_array_length(value #> '{{{','.join(path)}}}') = {len(value)}")
        for i, item in enumerate(value):
            out += leaf_conditions(item, path + (str(i),))
    else:
        out.append(f"value #> '{{{','.join(path)}}}' = {jq(value)}")
    return out


def check_same_shape(es, tr, where):
    if isinstance(es, dict):
        if not isinstance(tr, dict) or set(es) != set(tr):
            sys.exit(f'{where}: claves distintas del español ({sorted(set(es) ^ set(tr or {}))})')
        for k in es:
            check_same_shape(es[k], tr[k], f'{where}.{k}')
    elif isinstance(es, list) and es and all(isinstance(x, dict) for x in es):
        if not isinstance(tr, list) or len(tr) != len(es):
            sys.exit(f'{where}: cantidad de ítems distinta del español')
        for i, (a, b) in enumerate(zip(es, tr)):
            check_same_shape(a, b, f'{where}[{i}]')


def main():
    es = json.loads((HERE / 'es.json').read_text(encoding='utf-8'))
    lines = [
        BEGIN,
        '-- Etapa L4 (28/11/2026): BORRADOR de traducción al inglés, portugués (Brasil) y alemán, para',
        '-- revisión del cliente o de una persona nativa. Ver prisma/i18n/ y ADR-023.',
        '-- Cada parte se carga solo si su texto en español sigue siendo el original. Idempotente.',
    ]
    for loc in LOCALES:
        tr = json.loads((HERE / f'{loc}.json').read_text(encoding='utf-8'))
        lines.append(f'\n-- ---- {loc} ----')
        for name, es_value in es['sections'].items():
            if name in SKIP:
                continue
            if name not in tr['sections']:
                sys.exit(f'{loc}: falta la sección {name}')
            check_same_shape(es_value, tr['sections'][name], f'{loc}.{name}')
            conds = ' AND '.join(leaf_conditions(es_value))
            lines.append(
                f"INSERT INTO public.content_block (id, section, key, locale, value, updated_at)\n"
                f"SELECT gen_random_uuid(), {q(name)}, 'main', {q(loc)}, {jq(tr['sections'][name])}, now()\n"
                f"WHERE EXISTS (SELECT 1 FROM public.content_block WHERE section = {q(name)} AND key = 'main' AND locale = 'es' AND {conds})\n"
                f"ON CONFLICT (section, key, locale) DO NOTHING;"
            )
        if len(tr['levels']) != len(es['levels']):
            sys.exit(f'{loc}: cantidad de niveles distinta')
        for e, t in zip(es['levels'], tr['levels']):
            lines.append(
                f"INSERT INTO public.service_level_translation (id, level, locale, name, description, included_items)\n"
                f"SELECT gen_random_uuid(), {e['level']}, {q(loc)}, {q(t['name'])}, {q(t['description'])}, {jq(t['items'])}\n"
                f"WHERE EXISTS (SELECT 1 FROM public.service_level WHERE level = {e['level']} AND name = {q(e['name'])} AND description = {q(e['description'])})\n"
                f"ON CONFLICT (level, locale) DO NOTHING;"
            )
        if len(tr['faq']) != len(es['faq']):
            sys.exit(f'{loc}: cantidad de preguntas distinta del español')
        values = ',\n  '.join(
            f"({q(tr['faqCategories'][e['category']])}, {q(t['question'])}, {q(t['answer'])}, {e['sortOrder']})"
            for e, t in zip(es['faq'], tr['faq'])
        )
        es_questions = ', '.join(q(e['question']) for e in es['faq'])
        lines.append(
            f"INSERT INTO public.faq (id, category, question, answer, sort_order, visible, locale)\n"
            f"SELECT gen_random_uuid(), v.category, v.question, v.answer, v.sort_order, true, {q(loc)}\n"
            f"FROM (VALUES\n  {values}\n) AS v(category, question, answer, sort_order)\n"
            f"WHERE NOT EXISTS (SELECT 1 FROM public.faq WHERE locale = {q(loc)})\n"
            f"  AND (SELECT count(*) FROM public.faq WHERE locale = 'es' AND question IN ({es_questions})) = {len(es['faq'])};"
        )
    lines.append(END)
    block = '\n'.join(lines) + '\n'

    seed = SEED.read_text(encoding='utf-8')
    if BEGIN in seed:
        start = seed.index(BEGIN)
        end = seed.index(END, start) + len(END) + 1
        seed = seed[:start] + block + seed[end:]
    else:
        seed = seed.rstrip('\n') + '\n\n' + block
    SEED.write_text(seed, encoding='utf-8')
    print(f'seed.sql actualizado: {len(LOCALES)} idiomas')


if __name__ == '__main__':
    main()
