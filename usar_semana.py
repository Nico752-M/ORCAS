#!/usr/bin/env python3
# Uso: python3 usar_semana.py  (junto a index.html y styles.css)
import sys
h = open('index.html', encoding='utf-8').read()
tag = '<script src="extras.js"></script>\n'
if tag in h: sys.exit('Ya estaba instalado.')
m = '<!-- ================= CONTRASEÑA'
if h.count(m) == 1: h = h.replace(m, tag + m)
elif h.count('</body>') == 1: h = h.replace('</body>', tag + '</body>')
else: sys.exit('No encontré dónde poner extras.js. No se cambió nada.')
open('index.html', 'w', encoding='utf-8').write(h)
open('styles.css', 'a', encoding='utf-8').write('''
.ghead{background:var(--pri2);color:var(--pri);font-weight:700;font-size:.9rem;padding:8px 10px;margin:10px -10px 0;border-radius:8px}
#semana{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:12px 0 0}
#semana button{border:1px solid var(--line);background:var(--card);border-radius:10px;padding:6px 0;font-size:.82rem;font-weight:600;min-height:54px}
#semana button.sel{background:var(--pri);color:#fff;border-color:var(--pri)}
#semana small{display:block;font-weight:700;color:var(--pri);min-height:1em}#semana .sel small{color:#fff}
.aviso{background:#fff8e1;border:1px solid #f1dfa6;color:#5c4500;border-radius:12px;padding:10px 12px;margin-bottom:12px;font-size:.95rem}
.aviso b{display:block;margin:4px 0}.aviso .rojo{color:var(--out);font-weight:600}
''')
print('Listo.')