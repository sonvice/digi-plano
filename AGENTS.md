# AGENTS.md

Guía de contexto y operación para agentes de IA que trabajen en este repositorio de planos arquitectónicos (**Planta Alta — 5.00 × 21.00 m**) construidos con **ArchLang** (`floor plans as code`).

---

## 1. Resumen del proyecto

Este proyecto digitaliza y mejora un plano arquitectónico original dibujado a mano (`2023_04_06 13_50-planta-alta.pdf`, originalmente de `5.30 × 21.00 m`) adaptándolo a medidas exteriores exactas de **`5.00 × 21.00 m`** (dos departamentos de 1 dormitorio alrededor de una escalera central en Planta Alta).

Cada versión se mantiene en código declarativo `.arch` y se compila a:
- **2D:** `.svg` (vectorial), `.pdf` (A3 escala 1:100 listo para obra), `.dxf` (AutoCAD/LibreCAD) y `.png` (vista previa).
- **3D:** `.glb` (modelo 3D glTF validado) y `-3d.html` (visor 3D interactivo offline).
- **Metadatos:** `.describe.json` (usado por el visor local para mostrar tooltips interactivos en metros y centímetros).

---

## 2. Entorno y herramientas

- **Runtime JavaScript:** **Deno** (`/home/wilson/.deno/bin/deno`). No hay `node`/`npm` en el PATH por defecto; usar Deno con paquetes `npm:` ya cacheados.
- **Compilador 2D:** `npm:@chanmeng666/archlang` (`v1.72.1`).
- **Compilador 3D:** `npm:@chanmeng666/archlang-3d` (`v0.11.1`).
- **Extensión VS Code instalada:** `ChanMeng.archlang`.
- **Visor web (local y Netlify):** `index.html` + `versions.json` (estático puro listo para Netlify) y `visor.py` para desarrollo local en vivo en `http://127.0.0.1:8765`.

> **Nota offline:** Una vez cacheados por Deno, ambos compiladores funcionan 100% sin red pasando `--cached-only`.

---

## 3. Convención de versiones y archivos

Las versiones se nombran secuencialmente y el visor (`visor.py`) las detecta y ordena automáticamente:

| Versión | Archivo fuente | Descripción |
| :--- | :--- | :--- |
| **Referencia** | `2023_04_06 13_50-planta-alta.pdf` | Plano original escaneado (5.30 × 21.00 m). **No modificar.** |
| **Original** | `planta-alta-original.arch` | Digitalización fiel del original adaptada a `5.00 × 21.00 m`. |
| **V2** | `planta-alta-v2.arch` | Versión modificada final alineada con la fachada real (`frontal-casa.jpeg`, en `.gitignore`): fachada calle abajo con retiro real de `0.50 m` y ventanal frontal izquierdo (`180 cm`), ventanas laterales a la derecha, medianera ciega + eje húmedo a la izquierda, **Lavandería N y S con puertas plegables (`bifold` 80 cm)**, **distribuidor privado (`Dist. N` y `Dist. S`) ocultando ambos baños**, **puertas abatibles herméticas de `78 cm` (hoja `72.5 cm`) en ambos baños**, Dormitorio Frente con cama en medianera izquierda y clóset en muro ciego frontal derecho, nota de tragaluz/extractor en techo para Baño Frente, hueco de escalera (`void`), PDF A1 escala 1:50 (`-obra-1-50.pdf`), PNG HD (`-s 2`) y cómputo métrico CSV (`-materiales.csv`). |
| **V3** | `planta-alta-v3.arch` | **Distribución eléctrica preliminar (Guayaquil 110V/220V 60 Hz)** basada en V2 con `archlang-mep`: luminarias, interruptores, tomas generales y GFCI, **2 tableros independientes (`TD-N` y `TD-S`)** en las paredes de escalera junto a las cocinas, **4 puntos A/C Split 220V** en la pared derecha (lado ventanas: Dorm. Fondo, Sala Fondo, Sala Frente, Dorm. Frente) visibles también en 3D, y Excel de replanteo/materiales (`planta-alta-v3-materiales-electrico.xlsx`). |

Al crear una nueva versión, seguir el patrón `planta-alta-v<N>.arch` (ej. `planta-alta-v4.arch`) y generar todos sus artefactos con el mismo prefijo (`planta-alta-v<N>.{svg,png,pdf,dxf,glb,describe.json}` y `planta-alta-v<N>-3d.html`).

---

## 4. Comandos de compilación y validación

Reemplazar `<STEM>` por el nombre base (por ejemplo, `planta-alta-v3`):

### Validar sintaxis y reglas arquitectónicas
```bash
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang validate <STEM>.arch --json
```

### Compilar 2D + metadatos para tooltips
```bash
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang compile <STEM>.arch -o <STEM>.svg
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang compile <STEM>.arch -f png -o <STEM>.png
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang compile <STEM>.arch -f pdf -o <STEM>.pdf
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang compile <STEM>.arch -f dxf -o <STEM>.dxf
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang describe <STEM>.arch --json > <STEM>.describe.json
```

### Compilar 3D (`.glb` + visor HTML interactivo)
```bash
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang-3d build <STEM>.arch -o <STEM>.glb --doors plan
/home/wilson/.deno/bin/deno run -A --cached-only npm:@chanmeng666/archlang-3d view <STEM>.arch --replay -o <STEM>-3d.html --doors plan
```

### Actualizar `versions.json` (para Netlify) y levantar el visor local
```bash
python3 visor.py
# Regenera versions.json al iniciar y sirve en http://127.0.0.1:8765
```

---

## 5. Reglas arquitectónicas y decisiones de diseño (OBLIGATORIAS)

1. **Medidas exteriores exactas `5.00 × 21.00 m`:**
   - ArchLang mide las habitaciones **a ejes de muro**.
   - Con muros exteriores de **`150 mm`** (`75 mm` por lado) y tabiques interiores de **`100 mm`**:
     - Ancho a ejes = **`4850 mm`** → exterior exacto = `4850 + 150 = 5000 mm` (`5.00 m`).
     - Balcón Norte exterior = `at (-75, 0) size 5000x1200` (`y = 0..1200`).
     - Largo edificado a ejes = **`19650 mm`** (`y = 1275..20925`) → exterior edificado = `19800 mm` + `1200 mm` balcón = **`21000 mm`** (`21.00 m`).
   - Altura piso-techo: `2800 mm` (`2.80 m`), altura libre: `2600 mm` (`2.60 m`).
2. **Escalera en Planta Alta (`void`, NO `stair dir up`):**
   - Este plano corresponde a una **Planta Alta** (la escalera llega desde Planta Baja).
   - Usar `stair dir up` en una sola planta hace que `archlang-3d` extruya una escalera de `2.80 m + 1.00 m` de baranda **por encima** de las paredes.
   - En su lugar, representar el hueco de llegada con `void id=hueco_escalera polygon ... rail ...` para obtener un corte real en la losa con baranda de `1.00 m` en 3D.
3. **Eje húmedo alineado al oeste (`x = 0`):**
   - Mantener todas las instalaciones sanitarias sobre el muro oeste: **Baño N → Lav. N → Cocina N → Lav. S → Cocina S → Baño S**.
   - En V3+, `Lav. N` y el fregadero de `Cocina N` van **espalda con espalda** compartiendo el mismo tabique hidráulico.
4. **Acceso a baños:**
   - Cada baño debe estar **junto al dormitorio** mediante un **distribuidor privado** (`Dist. N` / `Dist. S`) para dar comodidad nocturna y permitir acceso de visitas sin cruzar el dormitorio ni abrir la puerta frente al sofá.
5. **Plano 2D limpio y legible para obra:**
   - **No usar `schedule openings`** (ensucia el plano 2D con círculos `D01/W01`).
   - Dejar las etiquetas de ambientes limpias y nativas; las medidas detalladas en `m` y `cm` para cada ambiente, puerta y ventana se muestran interactivamente vía **tooltips** en `visor.html` (alimentados desde `<STEM>.describe.json`) y resumidas en el bloque `notes`.
   - Mantener las cotas exteriores explícitas en metros (`ANCHO EXTERIOR TOTAL: 5.00 m` y `LARGO TOTAL EXTERIOR: 21.00 m`).
   - **Nota sobre áreas netas:** ArchLang calcula `net_area_m2` restando medio tabique (`5 cm`) en los cuatro lados de cada habitación, incluso cuando un borde está marcado como `open` (p. ej. `Sala N` + `Cocina N`). Tenerlo en cuenta al explicar superficies al cliente.

---

## 6. Flujo recomendado para futuros agentes

1. **Leer siempre la especificación** si hay dudas de sintaxis ArchLang: `deno run -A --cached-only npm:@chanmeng666/archlang spec`.
2. **No sobrescribir versiones anteriores** salvo que el usuario lo pida explícitamente (por ejemplo, *"sobre esta misma v2"*). Por defecto, crear la siguiente versión `planta-alta-v<N>.arch`.
3. **Validar e inspeccionar visualmente:** tras compilar, revisar `validate --json` (0 errores, 0 colisiones de muebles, 0 puertas bloqueadas) y **abrir el `.png` generado** para verificar que no haya solapes visuales ni cotas invertidas dentro del dibujo.
4. **Regenerar siempre el paquete completo** (`svg`, `png`, `pdf`, `dxf`, `glb`, `-3d.html` y `.describe.json`) para que el visor en `http://127.0.0.1:8765` muestre 2D, tooltips y 3D sincronizados.
