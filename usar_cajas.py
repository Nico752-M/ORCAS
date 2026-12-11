#!/usr/bin/env python3
# Uso: python3 usar_cajas.py  (junto a index.html y styles.css; extras.js ya instalado)
import sys
h = open('index.html', encoding='utf-8').read()
tag = '<script src="cajas.js"></script>\n'
if tag in h: sys.exit('Ya estaba instalado.')
ex = '<script src="extras.js"></script>\n'
if h.count(ex) != 1: sys.exit('Primero instala extras.js (usar_semana.py). No se cambió nada.')
open('index.html', 'w', encoding='utf-8').write(h.replace(ex, ex + tag))
open('styles.css', 'a', encoding='utf-8').write('''
.a-pay{background:var(--pri)}
.acts .act{padding:16px 6px}
#pkOk:disabled{opacity:.5}
''')
print('Listo.')