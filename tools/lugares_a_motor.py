# Congela la detección automática de Lugares (test/oracle_lugares.json, hecha sólo desde las imágenes por tools/oracle_lugares.py)
# como forma de los Lugares para la extracción de bordes del motor: data/lugares_forma.json = {loseta: [['c',cx,cy,r] | ['p',[[x,y],...]]]}
import json
au = json.load(open('test/oracle_lugares.json')); out = {}
for t, L in au.items():
    out[t] = [['c', round(a[0]), round(a[1]), round(a[2]/2)] if a[5] is None else ['p', a[5]] for a in L]
json.dump(out, open('data/lugares_forma.json', 'w'), separators=(',', ':'))
print('ok', sum(len(v) for v in out.values()), 'lugares')
