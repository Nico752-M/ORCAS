# Caja del Club

App web para la secretaria de un club de natación. Sirve para llevar el dinero dividido en **bolsas**, tomar **asistencia** de los nadadores y controlar **quién pagó**. Está pensada para usarse principalmente desde el celular.

## Resumen de lo que hace

| Pestaña | Para qué sirve |
|---|---|
| 💰 **Caja** | Saldo de cada bolsa y total general. Botones de **Entrada**, **Salida** y **Mover** entre bolsas. **Cierre del día**, con lo que entró y salió por bolsa. |
| 📅 **Asistencia** | Mini calendario del mes que muestra cuántos fueron cada día. Lista de nadadores del día con un toque para marcar asistencia, y estado de pago: *Pagó*, *Mensualidad* o *Debe*. Cobro individual o **pago grupal**. Tarifas sugeridas. |
| 🏊 **Nadadores** | Alta y edición de nadadores (nombre, grupo u horario, teléfono del acudiente). Ficha con asistencias del mes, mensualidad, últimos pagos y días sin pagar. Archivar o reactivar. |
| 📋 **Historial** | Todos los movimientos, con filtros por bolsa, tipo, fechas y texto. Borrar un movimiento y copiar la tabla para pegarla en Excel. |

Reglas importantes de la lógica:

- **Los saldos no se guardan, se calculan.** El saldo de una bolsa es la suma de sus entradas, menos sus salidas, más o menos sus traslados. Por eso, al borrar un movimiento todo se recalcula solo.
- **Un pago de nadador también es una entrada de dinero** (`tipo: "ingreso"`) con datos extra (`pago`, `nadadores`, `modo`). Así la caja siempre cuadra con los cobros.
- **Pago individual:** se guarda un movimiento por nadador. **Pago grupal:** se guarda un solo movimiento con varios nadadores y el monto total.
- **Cuándo un nadador está al día en una fecha:** cuando existe un pago de *entrada* para ese día, o un pago de *mensualidad* para ese mes.
- Al cobrar la entrada de un día, el nadador queda marcado como asistente ese día.
- Con Firestore, la app sigue funcionando sin señal y sincroniza cuando vuelve internet.

## Archivos

```
caja-club/
├── index.html          ← toda la app (HTML + CSS + JavaScript, sin compilar)
├── firebase-config.js  ← tus claves del proyecto de Firebase
├── firestore.rules     ← reglas de seguridad (quién puede leer y escribir)
└── README.md
```

No necesita `npm` ni compilar nada: es un sitio estático. Firebase se carga desde su CDN oficial (`gstatic.com`).

## Estructura de la base de datos (Firestore)

Son 5 colecciones. Cada documento usa un id generado por la app, salvo donde se indica otra cosa.

### `bolsas/{id}`
| Campo | Tipo | Ejemplo |
|---|---|---|
| `nombre` | string | `"Mensualidades"` |
| `color` | string (hex) | `"#0a6fb8"` |
| `orden` | number | `1` |
| `archivada` | boolean | `false` |

### `movs/{id}`: movimientos de dinero
| Campo | Tipo | Notas |
|---|---|---|
| `tipo` | `"ingreso"` \| `"egreso"` \| `"traslado"` | |
| `bolsa` | string (id de bolsa) | Bolsa a la que entra, o de la que sale |
| `destino` | string (id de bolsa) | Solo en `traslado` |
| `monto` | number | En pesos, entero y siempre positivo |
| `concepto` | string | Descripción libre |
| `fecha` | string `YYYY-MM-DD` | Fecha del movimiento |
| `ts` | number | Marca de tiempo (ms), sirve para ordenar |
| `pago` | `"entrada"` \| `"mes"` | *Solo en pagos de nadadores* |
| `nadadores` | string[] (ids) | *Solo en pagos.* Uno si es individual, varios si es grupal |
| `modo` | `"individual"` \| `"grupal"` | *Solo en pagos* |
| `diaClase` | string `YYYY-MM-DD` | *Solo si `pago:"entrada"`*: el día de clase que se paga |
| `mes` | string `YYYY-MM` | *Solo si `pago:"mes"`*: el mes que se paga |

### `nads/{id}`: nadadores
| Campo | Tipo |
|---|---|
| `nombre` | string |
| `grupo` | string (opcional) |
| `tel` | string (opcional) |
| `archivado` | boolean |

### `asis/{YYYY-MM-DD}`: asistencia, un documento por día
El id del documento **es la fecha**.
```json
{ "p": { "idNadador1": true, "idNadador2": true } }
```

### `config/general`: un único documento
| Campo | Tipo | Notas |
|---|---|---|
| `ent` | number | Valor sugerido de la entrada |
| `mes` | number | Valor sugerido de la mensualidad |
| `bolsa` | string (id de bolsa) | Bolsa por defecto para los pagos |

## Puesta en marcha

### 1. Firebase (gratis, plan Spark)
1. Entra a https://console.firebase.google.com y crea un proyecto.
2. **Build → Firestore Database → Crear base de datos.** Elige una región cercana (por ejemplo `us-east1` o `southamerica-east1`) y modo **producción**.
3. **Build → Authentication → Comenzar**. Activa el método **Correo electrónico/contraseña**.
4. En **Authentication → Usuarios → Agregar usuario**, crea el usuario de tu mamá y el tuyo, cada uno con su contraseña.
5. **Firestore → Reglas**: pega el contenido de `firestore.rules`, cambia los correos por los reales y dale a **Publicar**.
6. **⚙️ Configuración del proyecto → General → Tus apps → Web (</>)**. Registra la app y copia el objeto `firebaseConfig` dentro de `firebase-config.js`.

### 2. Vercel
1. Sube la carpeta a un repositorio de GitHub.
2. En https://vercel.com: **Add New → Project**, importa el repo, deja *Framework Preset* en **Other** y dale a **Deploy**.
3. En Firebase, ve a **Authentication → Settings → Authorized domains** y agrega tu dominio de Vercel (`tu-app.vercel.app`).

### 3. En el celular de tu mamá
Abre el link y entra con su correo. Luego, en el menú del navegador, toca **"Agregar a pantalla de inicio"** para que quede como una app.

### Probar en el computador
Abre una terminal en la carpeta y corre `npx serve .` (o `python3 -m http.server`). Luego abre la dirección que te muestre. Si `firebase-config.js` todavía no está configurado, la app arranca en **modo de prueba** y guarda los datos solo en ese navegador.

## Ideas para después
- Paginación o filtros por fecha en Firestore cuando haya miles de movimientos. Hoy se lee todo, lo cual va bien para varios años de un club pequeño.
- Reporte mensual por bolsa y por nadador.
- **Arqueo**: contar el efectivo de una bolsa y registrar la diferencia.
- Copia de seguridad: exportar desde Firestore, o usar el botón "Copiar para Excel" del Historial.