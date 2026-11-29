"""Read an Oracc corpusjson file (ePSD2 Ur III corpus) into lines of words.

Each word carries what the model is shown (the transliterated form) and what the
scorer checks against (ePSD2's citation form, guide word, sense and part of speech).
Standard library only.
"""
import json, re, unicodedata

NAME_POS = {'PN', 'RN', 'DN', 'GN', 'MN', 'SN', 'TN', 'WN', 'FN', 'ON', 'AN', 'EN', 'LN', 'QN', 'YN', 'CN', 'KN'}
UNITS = {'diš': 1, 'aš': 1, 'u': 10, 'geš₂': 60, "geš'u": 600, 'šar₂': 3600}
OK_D = {'object', 'surface', 'line-start', 'field-start', 'field-end', 'column'}


def read(path):
    """Return (pid, lines, intact). lines: [{'label': 'o 1', 'words': [word, ...]}].
    intact is False if any sign is missing, damaged, unknown or queried, any
    word is unglossed, or the text has a gap."""
    d = json.load(open(path, encoding='utf-8'))
    lines, intact = [], True
    surface = ''

    def damaged(g):
        if isinstance(g, dict):
            if g.get('break') or g.get('x') or g.get('queried') or g.get('ho') or g.get('hc') or g.get('statusStart'):
                return True
            return any(damaged(v) for v in g.values() if isinstance(v, (list, dict)))
        if isinstance(g, list):
            return any(damaged(x) for x in g)
        return False

    def walk(n):
        nonlocal intact, surface
        if isinstance(n, list):
            for x in n:
                walk(x)
            return
        if not isinstance(n, dict):
            return
        kind = n.get('node')
        if kind == 'd':
            t = n.get('type')
            if t not in OK_D:
                intact = False
            if t == 'line-start':
                lines.append({'label': n.get('label', ''), 'words': []})
        elif kind == 'l':
            f = n.get('f', {})
            form = f.get('form', '')
            if not lines:
                lines.append({'label': '', 'words': []})
            w = {'form': form, 'cf': f.get('cf'), 'gw': f.get('gw'), 'sense': f.get('sense'),
                 'pos': f.get('pos')}
            if damaged(f.get('gdl', [])) or 'x' in re.split(r'[-.{}()]', form.lower()):
                intact = False
            if w['pos'] == 'n':
                w['value'] = number(form)
                if w['value'] is None:
                    intact = False
            elif not w['cf'] or not w['gw']:
                intact = False
            lines[-1]['words'].append(w)
        if 'cdl' in n:
            walk(n['cdl'])

    walk(d.get('cdl', []))
    lines = [ln for ln in lines if ln['words']]
    return d.get('textid'), lines, intact


def number(form):
    """Value of a numeral token such as 2(diš), 1(u), 1/2(diš), 1(diš)-kam. None if unknown."""
    m = re.fullmatch(r'(\d+)(?:/(\d+))?\(([^)]+)\)(?:-kam(?:-ma)?)?', form)
    if not m or m.group(3) not in UNITS:
        return None
    a, b = int(m.group(1)), m.group(2)
    v = a * UNITS[m.group(3)] / (int(b) if b else 1)
    return int(v) if v == int(v) else round(v, 4)


def skeleton(s):
    """Spelling-blind form of a name: Ludiŋirak, Lu-dingira and lu₂-dingir-ra all reduce alike."""
    s = (s or '').lower().replace('ŋ', 'g').replace('š', 's').replace('ḫ', 'h').replace('ṣ', 's').replace('ṭ', 't')
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if c.isascii() and c.isalpha())
    s = s.replace('ng', 'g')
    return re.sub(r'(.)\1+', r'\1', s)
