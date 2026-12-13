#!/usr/bin/env python3
# Rasi – extrait de la carte 3D (outils/carte/carte_3d_source.html) le résumé des 400 cases du jeu : data_carte_reelle.js.
# Usage : python3 outils/carte/extraire.py [carte.html] [sortie.js]
import base64, json, math, sys, collections
src = sys.argv[1] if len(sys.argv) > 1 else 'outils/carte/carte_3d_source.html'
out = sys.argv[2] if len(sys.argv) > 2 else 'data_carte_reelle.js'
line = [l for l in open(src, encoding='utf-8').read().split('\n') if l.startswith('<script>var DATA="')][0]
b = base64.b64decode(line[line.find('"') + 1:line.find('";')])
SI = json.loads(line[line.find('var SI=') + 7:line.rfind(';</script>')])
N, S, PX = 400, 20, 20          # 400 × 400 points de 250 m ; 20 × 20 cases de 5 km (20 points de côté)
HA = 6.25                        # un point = 250 m × 250 m = 6,25 ha
L = lambda k, o: b[k * N * N + o]
def elev(o):
    v = b[o] | (b[N * N + o] << 8)
    return v - 65536 if v > 32767 else v
# Couche 6 : 0 mer, 1 terre, 2 plage, 3 côte rocheuse, 4 lagune, 5 île disputée, 6 palmeraie ; couches 7 à 13 : épaisseur des gisements (× 3)
RES = {7: 'limestone', 8: 'limestone', 9: 'iron', 10: 'coal', 11: 'coal', 12: 'sulfur', 13: 'clay'}
kmx = lambda c: min(S - 1, int(c // 5))           # x en km → colonne
kmy = lambda c: min(S - 1, int((100 - c) // 5))   # y en km (0 au sud) → rangée (0 au nord)
cells, deposits = [], {}
for r in range(S):
    for c in range(S):
        land = lag = isl = 0; alt = sl = fo = pal = salt = 0; amin, amax = 1e9, -1e9; dep = collections.defaultdict(lambda: [0, 0.0])
        for j in range(r * PX, r * PX + PX):
            for i in range(c * PX, c * PX + PX):
                o = j * N + i; k = L(6, o)
                if k == 4: lag += 1; continue
                if k == 0: continue
                land += 1; isl += (k == 5); e = elev(o); alt += e; amin = min(amin, e); amax = max(amax, e)
                sl += L(2, o) / 4; fo += L(3, o) / 100 * HA; pal += (k == 6) * HA; salt += (L(14, o) > 0) * HA
                for q, t in RES.items():
                    v = L(q, o) / 3
                    if v >= 1: dep[t][0] += 0.0625; dep[t][1] = max(dep[t][1], v)
        n = max(1, land)
        cells.append([round(land / 400, 3), round(lag / 400, 3), round(alt / n), round(amin if land else 0), round(amax if land else 0), round(sl / n, 1), round(fo), round(pal), 0, 0, round(salt), round(isl / n, 2)])
        if dep: deposits[f'{c},{r}'] = {t: [round(v[0], 2), round(v[1])] for t, v in dep.items()}
# Cours d'eau : longueur et largeur maximale par case
for P in SI['rv']:
    for i in range(len(P) - 1):
        a, z = P[i], P[i + 1]; ci = kmy((a[1] + z[1]) / 2) * S + kmx((a[0] + z[0]) / 2); C = cells[ci]
        C[8] += math.hypot(z[0] - a[0], z[1] - a[1]); C[9] = max(C[9], (a[2] + z[2]) / 2)
for C in cells: C[8] = round(C[8], 1); C[9] = round(C[9])
# Le fleuve principal : le cours le plus large qui entre par le nord, suivi vers l'aval de tronçon en tronçon
start = max((P for P in SI['rv'] if P[0][1] >= 98), key=lambda P: max(p[2] for p in P))
chain, cur = [start], start
while True:
    nxt = next((P for P in SI['rv'] if P is not cur and abs(P[0][0] - cur[-1][0]) < 1e-6 and abs(P[0][1] - cur[-1][1]) < 1e-6), None)
    if not nxt: break
    chain.append(nxt); cur = nxt
path = []
def add(x, y):
    if [x, y] in path: del path[path.index([x, y]) + 1:]; return   # un méandre qui revient sur une case : la boucle est coupée
    if path and abs(path[-1][0] - x) + abs(path[-1][1] - y) == 2:   # pas en diagonale : on passe par la case de côté la plus proche du tracé
        path.append([x, path[-1][1]])
    path.append([x, y])
c0 = kmx(chain[0][0][0])
for y in range(0, kmy(chain[0][0][1])): add(c0, y)                # du bord nord au premier point
for P in chain:
    for p in P: add(kmx(p[0]), kmy(p[1]))
# Tracés simplifiés (pour le dessin) : un point tous les 500 m environ, en km, avec la largeur en m
def simplify(P, step=0.5):
    out, acc = [P[0]], 0
    for i in range(1, len(P)):
        acc += math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])
        if acc >= step or i == len(P) - 1: out.append(P[i]); acc = 0
    return [[round(p[0], 2), round(p[1], 2), round(p[2])] for p in out]
rivers = [simplify(P) for P in SI['rv']]
sites = [{'id': s['id'], 't': s['t'], 'x': kmx(s['x']), 'y': kmy(s['y']), 'km': [s['x'], s['y']]} for s in SI['sites']]
salt = [{'id': s['id'], 'x': kmx(s['x']), 'y': kmy(s['y']), 'ha': s['ha']} for s in SI['salt']]
J = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
with open(out, 'w', encoding='utf-8') as f:
    f.write("'use strict';\n// Rasi – la carte réelle (mise à jour géographique, lot G1) : le résumé des 400 cases tiré de la carte 3D du territoire.\n")
    f.write("// Fichier généré par outils/carte/extraire.py : ne pas le modifier à la main.\n\n")
    f.write("// cells[y * 20 + x] (y = 0 au nord) : [part de terre, part de lagune, altitude moyenne des terres (m), altitude min, altitude max, pente moyenne (°),\n")
    f.write("//   forêt (ha), palmeraie (ha), cours d'eau (km), largeur max d'un cours d'eau (m), marais salants (ha),\n//   part des terres sur l'île disputée]\n")
    f.write("// deposits['x,y'] : { type: [surface (km²), épaisseur max (m)] } ; riverPath : cases du fleuve principal, du nord à la lagune\n")
    f.write("// rivers : tracés des 89 cours d'eau [x km, y km (0 au sud), largeur m] ; sites : sites côtiers de la carte ; salt : marais salants\n")
    f.write(f"const MAP_REAL = {{\n  cells: {J(cells)},\n  deposits: {J(deposits)},\n  riverPath: {J(path)},\n  sites: {J(sites)},\n  salt: {J(salt)},\n  rivers: {J(rivers)},\n}};\n")
print('cases de terre (≥ 25 %) :', sum(1 for C in cells if C[0] >= .25), '· fleuve :', len(path), 'cases ·', ' '.join('ABCDEFGHIJKLMNOPQRST'[x] + str(y + 1) for x, y in path))
