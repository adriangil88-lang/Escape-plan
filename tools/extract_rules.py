#!/usr/bin/env python3
# Extrae las frases del reglamento (Base 2022 + Upgrade Pack) de los PDF, POR COLUMNAS (3 por página), con huella sha1 del texto normalizado.
# Salida JSON por stdout: [{doc,page,col,i,fp,head,text}]. El texto NO se guarda en el repositorio (solo huella + primeras palabras en data/rules_index.json).
import sys, json, re, hashlib, warnings
warnings.filterwarnings('ignore')
import pymupdf
DOCS = [('Base', 'base_rules_2022.pdf'), ('Upgrade', 'upgrade_pack_rules_v22.pdf')]
def norm(t): return re.sub(r'\s+', ' ', t.replace('\u00ad', '').replace('\u2019', "'").replace('\u2018', "'").replace('\u201c', '"').replace('\u201d', '"').replace('\u2013', '-').replace('\u2014', '-')).strip().lower()
def fp(t): return hashlib.sha1(norm(t).encode()).hexdigest()[:12]
def sentences_of(blocks):
    out, carry = [], ''
    for b in blocks:
        t = re.sub(r'[ \t]+', ' ', b.replace('\u00ad\n', '').replace('-\n', '-').replace('\n', ' ')).strip()
        if not t: continue
        if carry and (t[0].islower() or carry.endswith(',')): t = carry + ' ' + t
        elif carry: out.append(carry)
        carry = ''
        parts = re.split(r'(?<=[.!?:])\s+(?=[A-Z0-9•(\u2022])', t)
        for k, p in enumerate(parts):
            p = p.strip()
            if not p: continue
            if k == len(parts) - 1 and not re.search(r'[.!?:]$', p) and len(p) > 25: carry = p
            else: out.append(p)
    if carry: out.append(carry)
    return out
def main(root='.'):
    res = []
    for label, f in DOCS:
        d = pymupdf.open(f'{root}/{f}')
        for pn, p in enumerate(d):
            W = p.rect.width
            bl = [b for b in p.get_text('blocks') if b[6] == 0 and b[4].strip()]
            cols = {}
            for b in bl: cols.setdefault(min(2, int(b[0] // (W / 3))), []).append(b)
            for c in sorted(cols):
                blocks = [b[4] for b in sorted(cols[c], key=lambda b: (round(b[1] / 4), b[0]))]
                for i, s in enumerate(sentences_of(blocks)):
                    if len(s.split()) < 2: continue
                    res.append({'doc': label, 'page': pn + 1, 'col': c, 'i': i, 'fp': fp(s), 'head': ' '.join(s.split()[:8]), 'text': s})
    return res
if __name__ == '__main__': json.dump(main(sys.argv[1] if len(sys.argv) > 1 else '.'), sys.stdout, ensure_ascii=False)
