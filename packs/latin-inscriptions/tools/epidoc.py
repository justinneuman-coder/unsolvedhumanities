"""Read an EDH EpiDoc file into a list of tokens.

Each token is (text, clean). `clean` is True only for letters that are carved on
the stone and read with certainty: no editor's supplement, no abbreviation
expansion, no unclear letter, no gap, no correction. Only words made entirely of
clean letters may ever be hidden.

Standard library only.
"""
import re
from xml.etree import ElementTree as ET

TEI = '{http://www.tei-c.org/ns/1.0}'
XML_LANG = '{http://www.w3.org/XML/1998/namespace}lang'

# Elements whose text is never "clean".
UNCLEAN = {'supplied', 'ex', 'abbr', 'expan', 'unclear', 'del', 'choice', 'corr',
           'sic', 'surplus', 'am', 'g', 'gap', 'orig', 'reg', 'add'}
SKIP = {'note', 'certainty', 'head'}


def _tag(el):
    return el.tag.replace(TEI, '')


def read(path):
    """Return (hd, lang, tokens) or None if the file has no usable Latin edition."""
    try:
        root = ET.parse(path).getroot()
    except ET.ParseError:
        return None
    hd = None
    for idno in root.iter(TEI + 'idno'):
        if idno.get('type') == 'filename' and idno.text:
            hd = idno.text.strip()
            break
    if not hd:
        m = re.search(r'(HD\d{6})', path)
        hd = m.group(1) if m else path
    for div in root.iter(TEI + 'div'):
        if div.get('type') == 'edition':
            lang = div.get(XML_LANG) or ''
            out = []
            for child in div:
                if _tag(child) not in SKIP:
                    _walk(child, out, unclean=False)
            return hd, lang, out
    return None


def _emit(out, text, clean):
    if text:
        out.append((text, clean))


def _walk(el, out, unclean):
    t = _tag(el)
    if t in SKIP:
        _emit(out, _ws(el.tail), not unclean)
        return
    if t == 'lb':
        # break="no" joins a word across a line; otherwise a line break is a space.
        if el.get('break') != 'no':
            out.append((' ', True))
        _emit(out, _ws(el.tail), not unclean)
        return
    if t == 'gap':
        out.append(('[---]', False))
        _emit(out, _ws(el.tail), not unclean)
        return
    bad = unclean or t in UNCLEAN
    if t == 'expan':
        for c in el:
            ct = _tag(c)
            if ct == 'ex':
                out.append(('(', False))
                _emit(out, _ws(c.text), False)
                for g in c:
                    _walk(g, out, True)
                out.append((')', False))
            else:
                _walk(c, out, True)
            _emit(out, _ws(c.tail), False)
        _emit(out, _ws(el.text), False)
        _emit(out, _ws(el.tail), not unclean)
        return
    if t == 'am':
        _emit(out, _ws(el.tail), not unclean)
        return
    if t == 'choice':
        corr = next((c for c in el if _tag(c) in ('corr', 'reg')), None)
        out.append(('⸢', False))
        if corr is not None:
            _emit(out, _ws(corr.text), False)
            for c in corr:
                _walk(c, out, True)
        out.append(('⸣', False))
        _emit(out, _ws(el.tail), not unclean)
        return
    opener, closer = {
        'supplied': ('<', '>') if el.get('reason') == 'omitted' else ('[', ']'),
        'del': ('⟦', '⟧'),
        'surplus': ('{', '}'),
    }.get(t, ('', ''))
    if t == 'g':
        out.append((el.text.strip() if el.text and el.text.strip() else '◦', False))
        _emit(out, _ws(el.tail), not unclean)
        return
    if opener:
        out.append((opener, False))
    if t == 'unclear':
        _emit(out, ''.join(ch + '̣' for ch in _ws(el.text)), False)
    else:
        _emit(out, _ws(el.text), not bad)
    for c in el:
        _walk(c, out, bad)
    if closer:
        out.append((closer, False))
    _emit(out, _ws(el.tail), not unclean)


def _ws(s):
    return re.sub(r'\s+', ' ', s) if s else ''


def words(tokens):
    """Split tokens into words. Each word is (text, clean) where clean means every
    character in it is clean. Spaces separate words."""
    result, cur, ok = [], [], True
    for text, clean in tokens:
        for ch in text:
            if ch == ' ':
                if cur:
                    result.append((''.join(cur), ok))
                cur, ok = [], True
            else:
                cur.append(ch)
                ok = ok and clean
    if cur:
        result.append((''.join(cur), ok))
    return result


def norm(word):
    """Compare Latin words the way an epigrapher would: ignore case and treat u/v
    and i/j as one letter."""
    w = re.sub(r'[^a-z]', '', word.lower())
    return w.replace('v', 'u').replace('j', 'i')
