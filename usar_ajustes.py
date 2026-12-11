#!/usr/bin/env python3
# Uso: python3 usar_ajustes.py  (junto a index.html; cajas.js ya instalado)
import sys
h = open('index.html', encoding='utf-8').read()
tag = '<script src="ajustes.js"></script>\n'
if tag in h: sys.exit('Ya estaba instalado.')
c = '<script src="cajas.js"></script>\n'
if h.count(c) != 1: sys.exit('Primero instala cajas.js (usar_cajas.py). No se cambió nada.')
open('index.html', 'w', encoding='utf-8').write(h.replace(c, c + tag))
print('Listo.')