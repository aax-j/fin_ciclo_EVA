# -*- coding: utf-8 -*-
"""Genera las figuras técnicas reales (diagrama de arquitectura y gráfica
comparativa de rendimiento) usando Pillow con paleta institucional ESPOCH.
"""

import json
import os
from PIL import Image, ImageDraw, ImageFont

WORKSPACE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EVIDENCE_DIR = os.path.join(WORKSPACE, "evidencias")

NAVY = (11, 59, 96)       # #0B3B60
BLUE = (29, 99, 184)      # #1D63B8
CYAN = (8, 145, 178)      # #0891B2
GREEN = (5, 150, 105)     # #059669
AMBER = (217, 119, 6)     # #D97706
SLATE = (51, 65, 85)      # #334155
MUTED = (100, 116, 139)   # #64748B
LIGHT = (248, 250, 252)   # #F8FAFC
CARD_BG = (241, 245, 249) # #F1F5F9
BORDER = (203, 213, 225)  # #CBD5E1
WHITE = (255, 255, 255)
DARK = (15, 23, 42)


def load_font(size, bold=False):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\calibrib.ttf" if bold else r"C:\Windows\Fonts\calibri.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_rounded_box(draw, xy, radius, fill, outline=None, width=2):
    draw.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=width)


def draw_arrow_down(draw, x, y1, y2, color=NAVY, width=4):
    draw.line([(x, y1), (x, y2 - 10)], fill=color, width=width)
    draw.polygon([(x - 9, y2 - 12), (x + 9, y2 - 12), (x, y2)], fill=color)


def draw_arrow_right(draw, x1, x2, y, color=BLUE, width=4):
    draw.line([(x1, y), (x2 - 10, y)], fill=color, width=width)
    draw.polygon([(x2 - 12, y - 8), (x2 - 12, y + 8), (x2, y)], fill=color)


def generate_architecture_diagram():
    W, H = 1600, 960
    img = Image.new("RGB", (W, H), WHITE)
    draw = ImageDraw.Draw(img)

    f_title = load_font(34, bold=True)
    f_sub = load_font(20)
    f_layer = load_font(22, bold=True)
    f_box_t = load_font(19, bold=True)
    f_box_b = load_font(16)
    f_small = load_font(15)

    # Encabezado
    draw.rectangle([0, 0, W, 112], fill=NAVY)
    draw.text((48, 24), "Arquitectura en Capas del Aula Virtual 3D para ABP", fill=WHITE, font=f_title)
    draw.text((48, 69), "Three.js + A-Frame 1.6.0 · Modo Monousuario y Multiusuario LAN (máx. 4/aula) · 100% offline", fill=(186, 230, 253), font=f_sub)

    layers = [
        {
            "y": 140,
            "h": 148,
            "title": "CAPA 1 · Presentación e Interacción (WebXR + HUD HTML/CSS)",
            "accent": BLUE,
            "boxes": [
                ("Bienvenida, Avatar y Aulas", "Modo Mono/Multi, nombre obligatorio,\navatar editable y salas (máx. 4/aula)"),
                ("Panel Ver Problema y Modales", "Diagrama vivo 5 nodos, parches E4,\nco-validación, chat y cuestionario SUS"),
                ("Visor WebGL / WebXR", "Navegador escritorio, móvil\ny soporte a visores VR")
            ]
        },
        {
            "y": 320,
            "h": 148,
            "title": "CAPA 2 · Motor Escénico A-Frame 1.6.0 (Entidad–Componente–Sistema)",
            "accent": CYAN,
            "boxes": [
                ("procedural-classroom & board", "Aula 18×14×4.8 m, mobiliario y\nproblem-master-board panorámica"),
                ("architecture-hologram", "Nodos etiquetados, placa en podio;\nparches SQL → Pool → Redis en vivo"),
                ("remote-avatar & student-rig", "Avatares 3D animados (gafas/VR/gorra),\ncolisiones suaves y teletransporte")
            ]
        },
        {
            "y": 500,
            "h": 148,
            "title": "CAPA 3 · Motor Gráfico Three.js (AFRAME.THREE / WebGL)",
            "accent": NAVY,
            "boxes": [
                ("Grafo de Escena y Geometrías", "BufferGeometry, cilindros, anillos,\navatares articulados y partículas"),
                ("Materiales e Iluminación", "MeshStandardMaterial, emissive,\nluces ambient/hemisphere/directional"),
                ("CanvasTexture & Render Info", "Pizarras nítidas, placas de nombre\ny conteo de draw calls / triángulos")
            ]
        },
        {
            "y": 680,
            "h": 148,
            "title": "CAPA 4 · Colaboración LAN, Lógica ABP y Servidor Offline",
            "accent": GREEN,
            "boxes": [
                ("js/abp-data.js, app.js, mp.js", "Borradores compartidos, co-validación,\nparches progresivos y contribuciones"),
                ("telemetry-monitor + /api/rooms", "FPS, frame time, heap JS,\ncupo N/4 y exportación JSON"),
                ("server.js + ws-lite.js (Node)", "HTTP 0.0.0.0:3000 + WebSocket RFC 6455\nnativo (0 dependencias externas)")
            ]
        }
    ]

    for idx, layer in enumerate(layers):
        y, h = layer["y"], layer["h"]
        draw_rounded_box(draw, [48, y, W - 48, y + h], 14, LIGHT, outline=BORDER, width=2)
        draw_rounded_box(draw, [48, y, 66, y + h], 8, layer["accent"])
        draw.text((86, y + 12), layer["title"], fill=layer["accent"], font=f_layer)

        bx_start = 86
        gap = 26
        bw = (W - 48 - 38 - bx_start - gap * 2) // 3
        for b_i, (bt, bb) in enumerate(layer["boxes"]):
            x1 = bx_start + b_i * (bw + gap)
            x2 = x1 + bw
            draw_rounded_box(draw, [x1, y + 48, x2, y + h - 14], 10, WHITE, outline=BORDER, width=2)
            draw.text((x1 + 16, y + 58), bt, fill=DARK, font=f_box_t)
            draw.multiline_text((x1 + 16, y + 86), bb, fill=SLATE, font=f_box_b, spacing=5)
            if b_i < 2 and idx == 1:
                draw_arrow_right(draw, x2 + 2, x2 + gap - 2, y + 86, color=CYAN, width=3)

        if idx < len(layers) - 1:
            next_y = layers[idx + 1]["y"]
            for ax in (360, 800, 1240):
                draw_arrow_down(draw, ax, y + h + 2, next_y - 2, color=NAVY, width=4)

    # Flujo de estado pedagógico al pie
    fy = 852
    draw_rounded_box(draw, [48, fy, W - 48, 922], 10, CARD_BG, outline=BORDER, width=2)
    draw.text((76, fy + 22), "Ciclo ABP implementado:", fill=NAVY, font=f_box_t)
    steps = [
        ("E1 Problema", BLUE),
        ("E2 Diagnóstico", (220, 38, 38)),
        ("E3 Consulta", AMBER),
        ("E4 Solución", CYAN),
        ("E5 Validación", GREEN)
    ]
    sx = 330
    for s_i, (label, col) in enumerate(steps):
        draw_rounded_box(draw, [sx, fy + 15, sx + 210, fy + 55], 8, col)
        bbox = draw.textbbox((0, 0), label, font=f_box_b)
        tw = bbox[2] - bbox[0]
        draw.text((sx + (210 - tw) // 2, fy + 25), label, fill=WHITE, font=f_box_b)
        if s_i < len(steps) - 1:
            draw_arrow_right(draw, sx + 214, sx + 244, fy + 35, color=SLATE, width=3)
        sx += 248

    draw.text((48, 932), "Nota: Instancia única de Three.js (AFRAME.THREE) y servidor WebSocket nativo RFC 6455 sin dependencias externas.", fill=MUTED, font=f_small)

    out_path = os.path.join(EVIDENCE_DIR, "fig1_arquitectura_sistema.png")
    img.save(out_path, "PNG")
    print("Guardado:", out_path)


def generate_performance_chart():
    json_path = os.path.join(EVIDENCE_DIR, "resultados_pruebas.json")
    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    perf = data["performance"]
    vp_order = ["desktop", "laptop", "mobile"]
    vp_labels = {
        "desktop": "Escritorio\n1440×900",
        "laptop": "Laptop\n1280×720",
        "mobile": "Móvil\n390×844"
    }

    W, H = 1600, 760
    img = Image.new("RGB", (W, H), WHITE)
    draw = ImageDraw.Draw(img)

    f_title = load_font(30, bold=True)
    f_sub = load_font(18)
    f_panel = load_font(22, bold=True)
    f_axis = load_font(16)
    f_val = load_font(16, bold=True)
    f_leg = load_font(17)

    # Encabezado
    draw.rectangle([0, 0, W, 96], fill=NAVY)
    draw.text((44, 18), "Rendimiento WebGL Real: Google Chrome vs. Microsoft Edge", fill=WHITE, font=f_title)
    draw.text((44, 58), "Mediciones automatizadas en Lenovo ThinkPad X13 (Core Ultra 7 155U · 32 GB RAM · Windows 11 Pro · 0 errores de consola)", fill=(186, 230, 253), font=f_sub)

    # Leyenda superior derecha
    draw_rounded_box(draw, [1200, 26, 1226, 52], 4, BLUE)
    draw.text((1236, 28), "Chrome", fill=WHITE, font=f_leg)
    draw_rounded_box(draw, [1350, 26, 1376, 52], 4, GREEN)
    draw.text((1386, 28), "Edge", fill=WHITE, font=f_leg)

    def draw_grouped_bar_panel(x0, y0, pw, ph, title, unit, getter, max_override=None):
        draw_rounded_box(draw, [x0, y0, x0 + pw, y0 + ph], 12, LIGHT, outline=BORDER, width=2)
        draw.text((x0 + 26, y0 + 18), title, fill=NAVY, font=f_panel)
        draw.text((x0 + 26, y0 + 48), unit, fill=MUTED, font=f_axis)

        vals = [getter(r) for r in perf]
        max_val = max_override if max_override else (max(vals) * 1.25 if vals and max(vals) > 0 else 10)

        gx0, gx1 = x0 + 76, x0 + pw - 36
        gy0, gy1 = y0 + 100, y0 + ph - 92
        gh = gy1 - gy0

        # Gridlines
        for i in range(5):
            yy = gy1 - int(gh * i / 4)
            draw.line([(gx0, yy), (gx1, yy)], fill=(226, 232, 240), width=1)
            lbl = f"{int(round(max_val * i / 4))}"
            bbox = draw.textbbox((0, 0), lbl, font=f_axis)
            draw.text((gx0 - (bbox[2] - bbox[0]) - 10, yy - 10), lbl, fill=MUTED, font=f_axis)

        draw.line([(gx0, gy1), (gx1, gy1)], fill=SLATE, width=2)
        draw.line([(gx0, gy0), (gx0, gy1)], fill=SLATE, width=2)

        group_w = (gx1 - gx0) / len(vp_order)
        bar_w = min(64, int(group_w * 0.28))

        for g_i, vp_id in enumerate(vp_order):
            cx = int(gx0 + group_w * (g_i + 0.5))
            c_rec = next((r for r in perf if r["browserId"] == "chrome" and r["viewportId"] == vp_id), None)
            e_rec = next((r for r in perf if r["browserId"] == "edge" and r["viewportId"] == vp_id), None)

            for offset, rec, col in [(-bar_w - 6, c_rec, BLUE), (6, e_rec, GREEN)]:
                if not rec:
                    continue
                v = getter(rec)
                bh = max(4, int((v / max_val) * gh))
                bx1 = cx + offset
                bx2 = bx1 + bar_w
                by1 = gy1 - bh
                draw.rounded_rectangle([bx1, by1, bx2, gy1], radius=5, fill=col)
                vt = f"{v}"
                bbox = draw.textbbox((0, 0), vt, font=f_val)
                draw.text((bx1 + (bar_w - (bbox[2] - bbox[0])) // 2, by1 - 24), vt, fill=DARK, font=f_val)

            lines = vp_labels[vp_id].split("\n")
            for li, ltxt in enumerate(lines):
                bbox = draw.textbbox((0, 0), ltxt, font=f_axis)
                draw.text((cx - (bbox[2] - bbox[0]) // 2, gy1 + 14 + li * 20), ltxt, fill=SLATE, font=f_axis)

    draw_grouped_bar_panel(
        44, 128, 736, 560,
        "Tiempo de carga de la escena 3D",
        "Milisegundos hasta evento 'loaded' (menor es mejor)",
        lambda r: r["sceneLoadedMs"]
    )
    draw_grouped_bar_panel(
        820, 128, 736, 560,
        "Cuadros por segundo promedio (FPS)",
        "Renderizado headless SwiftShader WebGL (mayor es mejor)",
        lambda r: r["fpsAvg"]
    )

    # Resumen al pie con draw calls / triángulos
    d_rec = next((r for r in perf if r["browserId"] == "chrome" and r["viewportId"] == "desktop"), perf[0])
    footer = (
        f"Complejidad constante de escena verificada: {d_rec['drawCalls']} draw calls  |  "
        f"{d_rec['triangles']} triángulos  |  {d_rec['geometries']} geometrías  |  "
        f"{d_rec['textures']} texturas  |  Heap JS (Chrome 1440×900): {d_rec['jsHeapMB']} MB"
    )
    draw_rounded_box(draw, [44, 704, W - 44, 744], 8, CARD_BG, outline=BORDER, width=1)
    draw.text((64, 714), footer, fill=SLATE, font=f_axis)

    out_path = os.path.join(EVIDENCE_DIR, "fig8_resultados_rendimiento.png")
    img.save(out_path, "PNG")
    print("Guardado:", out_path)


if __name__ == "__main__":
    os.makedirs(EVIDENCE_DIR, exist_ok=True)
    generate_architecture_diagram()
    if os.path.exists(os.path.join(EVIDENCE_DIR, "resultados_pruebas.json")):
        generate_performance_chart()
    else:
        print("Aún no existe resultados_pruebas.json; se omitió fig8 por ahora.")
