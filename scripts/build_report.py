# -*- coding: utf-8 -*-
"""Genera Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.docx inyectando el
contenido completo sobre una copia de PLANTILLA_INFORME_TECNICO.docx sin
alterar la plantilla original ni perder sus estilos institucionales ESPOCH.
"""

import argparse
import json
import os
import sys
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
from docx.shared import Inches, Pt, RGBColor

WORKSPACE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATE_PATH = os.path.join(WORKSPACE, "PLANTILLA_INFORME_TECNICO.docx")
OUTPUT_PATH = os.path.join(WORKSPACE, "Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.docx")
EVIDENCE_DIR = os.path.join(WORKSPACE, "evidencias")
RESULTS_JSON = os.path.join(EVIDENCE_DIR, "resultados_pruebas.json")

COLOR_NAVY = RGBColor(0x0B, 0x3B, 0x60)
COLOR_BLUE = RGBColor(0x1D, 0x63, 0xB8)
COLOR_DARK = RGBColor(0x0F, 0x17, 0x2A)
COLOR_SLATE = RGBColor(0x47, 0x55, 0x69)
COLOR_BLACK = RGBColor(0x00, 0x00, 0x00)

CONTENT_WIDTH_DXA = 8788  # A4 (11906) - left (1701) - right (1417) = 8788 dxa (~15.5 cm)


def set_run_font(run, name="Times New Roman", size_pt=12, bold=False, italic=False, color=COLOR_BLACK):
    run.font.name = name
    rpr = run._r.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    rfonts.set(qn("w:ascii"), name)
    rfonts.set(qn("w:hAnsi"), name)
    rfonts.set(qn("w:cs"), name)
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    if color is not None:
        run.font.color.rgb = color


def add_page_break(doc):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run()
    run.add_break(docx_break_type())


def docx_break_type():
    from docx.enum.text import WD_BREAK
    return WD_BREAK.PAGE


def add_h1(doc, text, page_break_before=False):
    if page_break_before:
        add_page_break(doc)
    p = doc.add_paragraph(style="Heading 1")
    p.paragraph_format.space_before = Pt(14 if not page_break_before else 4)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, "Times New Roman", 13, bold=True, color=COLOR_NAVY)
    return p


def add_h2(doc, text):
    p = doc.add_paragraph(style="Heading 2")
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, "Times New Roman", 12, bold=True, color=COLOR_BLUE)
    return p


def add_h3(doc, text):
    p = doc.add_paragraph(style="Heading 3")
    p.paragraph_format.space_before = Pt(7)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, "Times New Roman", 11.5, bold=True, color=COLOR_DARK)
    return p


def add_body(doc, text, justify=True, space_after=5, italic=False, bold_prefix=None):
    p = doc.add_paragraph(style="Normal")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY if justify else WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        set_run_font(rb, "Times New Roman", 11.5, bold=True, color=COLOR_BLACK)
    r = p.add_run(text)
    set_run_font(r, "Times New Roman", 11.5, italic=italic, color=COLOR_BLACK)
    return p


def add_bullet(doc, bold_lead, text):
    p = doc.add_paragraph(style="Normal")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent = Inches(0.32)
    p.paragraph_format.first_line_indent = Inches(-0.16)
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3.5)
    rb = p.add_run("• ")
    set_run_font(rb, "Times New Roman", 11, bold=True, color=COLOR_BLUE)
    if bold_lead:
        rl = p.add_run(bold_lead + " ")
        set_run_font(rl, "Times New Roman", 11, bold=True, color=COLOR_DARK)
    rt = p.add_run(text)
    set_run_font(rt, "Times New Roman", 11, color=COLOR_BLACK)
    return p


def add_toc_entry(doc, text, page_num, level=1):
    p = doc.add_paragraph(style="Normal")
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0.6 if level == 2 else 1.5)
    p.paragraph_format.line_spacing = 1.0
    if level == 2:
        p.paragraph_format.left_indent = Inches(0.24)
    p.paragraph_format.tab_stops.add_tab_stop(Inches(6.05), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)

    r1 = p.add_run(text)
    set_run_font(r1, "Times New Roman", 9.0 if level == 2 else 9.8, bold=(level == 1), color=COLOR_DARK if level == 1 else COLOR_SLATE)
    r_tab = p.add_run("\t")
    set_run_font(r_tab, "Times New Roman", 9.0, color=COLOR_SLATE)
    r2 = p.add_run(str(page_num))
    set_run_font(r2, "Times New Roman", 9.0 if level == 2 else 9.8, bold=(level == 1), color=COLOR_NAVY if level == 1 else COLOR_SLATE)
    return p


def add_apa_table(doc, label, title, headers, rows, col_widths_pct, note=None, font_size=9.8):
    # Encabezado APA: Tabla X (negrita) + Título (cursiva)
    pl = doc.add_paragraph(style="Normal")
    pl.paragraph_format.space_before = Pt(9)
    pl.paragraph_format.space_after = Pt(1)
    pl.paragraph_format.keep_with_next = True
    rl = pl.add_run(label)
    set_run_font(rl, "Times New Roman", 11, bold=True, color=COLOR_BLACK)

    pt = doc.add_paragraph(style="Normal")
    pt.paragraph_format.space_before = Pt(0)
    pt.paragraph_format.space_after = Pt(4)
    pt.paragraph_format.keep_with_next = True
    rt = pt.add_run(title)
    set_run_font(rt, "Times New Roman", 10.5, italic=True, color=COLOR_SLATE)

    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False

    # Propiedades APA 7 idénticas a TBL[46] de la plantilla
    tblPr = tbl._tbl.tblPr
    for old_b in tblPr.findall(qn("w:tblBorders")):
        tblPr.remove(old_b)
    borders_xml = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:bottom w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:left w:val="none"/>'
        '<w:right w:val="none"/>'
        '<w:insideH w:val="none"/>'
        '<w:insideV w:val="none"/>'
        '</w:tblBorders>'
    )
    tblPr.append(borders_xml)

    # Ancho fijo
    for old_w in tblPr.findall(qn("w:tblW")):
        tblPr.remove(old_w)
    tblPr.append(parse_xml(f'<w:tblW {nsdecls("w")} w:w="{CONTENT_WIDTH_DXA}" w:type="dxa"/>'))
    for old_l in tblPr.findall(qn("w:tblLayout")):
        tblPr.remove(old_l)
    tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))

    col_dxa = [int(round(CONTENT_WIDTH_DXA * pct)) for pct in col_widths_pct]
    diff = CONTENT_WIDTH_DXA - sum(col_dxa)
    col_dxa[-1] += diff

    tblGrid = tbl._tbl.find(qn("w:tblGrid"))
    if tblGrid is not None:
        for child in list(tblGrid):
            tblGrid.remove(child)
        for cw in col_dxa:
            gc = OxmlElement("w:gridCol")
            gc.set(qn("w:w"), str(cw))
            tblGrid.append(gc)

    # Fila cabecera
    hdr_tr = tbl.rows[0]._tr
    trPr = hdr_tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))
    trPr.append(OxmlElement("w:tblHeader"))

    for c_idx, h_text in enumerate(headers):
        cell = tbl.rows[0].cells[c_idx]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        tcPr = cell._tc.get_or_add_tcPr()
        for old_cw in tcPr.findall(qn("w:tcW")):
            tcPr.remove(old_cw)
        tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{col_dxa[c_idx]}" w:type="dxa"/>'))
        tcPr.append(parse_xml(
            f'<w:tcBorders {nsdecls("w")}>'
            '<w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
            '<w:top w:val="none"/><w:left w:val="none"/><w:right w:val="none"/>'
            '</w:tcBorders>'
        ))
        tcPr.append(parse_xml(
            f'<w:tcMar {nsdecls("w")}>'
            '<w:top w:w="50" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/>'
            '<w:left w:w="65" w:type="dxa"/><w:right w:w="65" w:type="dxa"/>'
            '</w:tcMar>'
        ))
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.05
        p.paragraph_format.keep_with_next = True
        r = p.add_run(h_text)
        set_run_font(r, "Times New Roman", font_size, bold=True, color=COLOR_BLACK)

    # Filas de datos
    for r_idx, row_vals in enumerate(rows):
        tr = tbl.rows[r_idx + 1]._tr
        trPr = tr.get_or_add_trPr()
        trPr.append(OxmlElement("w:cantSplit"))
        for c_idx, val in enumerate(row_vals):
            cell = tbl.rows[r_idx + 1].cells[c_idx]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            tcPr = cell._tc.get_or_add_tcPr()
            for old_cw in tcPr.findall(qn("w:tcW")):
                tcPr.remove(old_cw)
            tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{col_dxa[c_idx]}" w:type="dxa"/>'))
            tcPr.append(parse_xml(
                f'<w:tcMar {nsdecls("w")}>'
                '<w:top w:w="42" w:type="dxa"/><w:bottom w:w="42" w:type="dxa"/>'
                '<w:left w:w="65" w:type="dxa"/><w:right w:w="65" w:type="dxa"/>'
                '</w:tcMar>'
            ))
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.08
            r = p.add_run(str(val))
            set_run_font(r, "Times New Roman", font_size, bold=(c_idx == 0), color=COLOR_BLACK)

    if note:
        pn = doc.add_paragraph(style="Normal")
        pn.paragraph_format.space_before = Pt(2)
        pn.paragraph_format.space_after = Pt(7)
        rn1 = pn.add_run("Nota. ")
        set_run_font(rn1, "Times New Roman", 9.5, italic=True, color=COLOR_SLATE)
        rn2 = pn.add_run(note)
        set_run_font(rn2, "Times New Roman", 9.5, italic=False, color=COLOR_SLATE)


def add_apa_figure(doc, label, title, img_path, width_in=5.55, note=None):
    pl = doc.add_paragraph(style="Normal")
    pl.paragraph_format.space_before = Pt(9)
    pl.paragraph_format.space_after = Pt(1)
    pl.paragraph_format.keep_with_next = True
    rl = pl.add_run(label)
    set_run_font(rl, "Times New Roman", 11, bold=True, color=COLOR_BLACK)

    pt = doc.add_paragraph(style="Normal")
    pt.paragraph_format.space_before = Pt(0)
    pt.paragraph_format.space_after = Pt(4)
    pt.paragraph_format.keep_with_next = True
    rt = pt.add_run(title)
    set_run_font(rt, "Times New Roman", 10.5, italic=True, color=COLOR_SLATE)

    pi = doc.add_paragraph(style="Normal")
    pi.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pi.paragraph_format.space_before = Pt(2)
    pi.paragraph_format.space_after = Pt(3)
    pi.paragraph_format.keep_with_next = bool(note)
    run_img = pi.add_run()
    run_img.add_picture(img_path, width=Inches(width_in))

    if note:
        pn = doc.add_paragraph(style="Normal")
        pn.paragraph_format.space_before = Pt(1)
        pn.paragraph_format.space_after = Pt(7)
        pn.alignment = WD_ALIGN_PARAGRAPH.LEFT
        rn1 = pn.add_run("Nota. ")
        set_run_font(rn1, "Times New Roman", 9.5, italic=True, color=COLOR_SLATE)
        rn2 = pn.add_run(note)
        set_run_font(rn2, "Times New Roman", 9.5, color=COLOR_SLATE)


def add_code_box(doc, caption, code_text):
    """Caja de código idéntica a TBL[52] de PLANTILLA_INFORME_TECNICO.docx."""
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False

    tblPr = tbl._tbl.tblPr
    for old_w in tblPr.findall(qn("w:tblW")):
        tblPr.remove(old_w)
    tblPr.append(parse_xml(f'<w:tblW {nsdecls("w")} w:w="{CONTENT_WIDTH_DXA}" w:type="dxa"/>'))
    for old_l in tblPr.findall(qn("w:tblLayout")):
        tblPr.remove(old_l)
    tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))

    tblGrid = tbl._tbl.find(qn("w:tblGrid"))
    if tblGrid is not None:
        for child in list(tblGrid):
            tblGrid.remove(child)
        gc = OxmlElement("w:gridCol")
        gc.set(qn("w:w"), str(CONTENT_WIDTH_DXA))
        tblGrid.append(gc)

    trPr = tbl.rows[0]._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))

    cell = tbl.rows[0].cells[0]
    tcPr = cell._tc.get_or_add_tcPr()
    for old_cw in tcPr.findall(qn("w:tcW")):
        tcPr.remove(old_cw)
    tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{CONTENT_WIDTH_DXA}" w:type="dxa"/>'))
    tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="FBFBFB"/>'))
    tcPr.append(parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        '<w:top w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/>'
        '<w:left w:w="100" w:type="dxa"/><w:right w:w="90" w:type="dxa"/>'
        '</w:tcMar>'
    ))
    tcPr.append(parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        '<w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '<w:left w:val="single" w:sz="12" w:space="0" w:color="000000"/>'
        '<w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/>'
        '</w:tcBorders>'
    ))

    p0 = cell.paragraphs[0]
    p0.paragraph_format.space_before = Pt(0)
    p0.paragraph_format.space_after = Pt(2)
    p0.paragraph_format.line_spacing = 1.08
    rc = p0.add_run(caption)
    set_run_font(rc, "Consolas", 8.5, bold=True, color=COLOR_NAVY)

    for line in code_text.splitlines():
        pl = cell.add_paragraph()
        pl.paragraph_format.space_before = Pt(0)
        pl.paragraph_format.space_after = Pt(0)
        pl.paragraph_format.line_spacing = 1.05
        rl = pl.add_run(line if line else " ")
        set_run_font(rl, "Consolas", 8.0, color=COLOR_DARK)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(5)


def add_apa_reference(doc, parts):
    """parts: lista de tuplas (texto, italic_bool) para formato APA 7 con sangría francesa."""
    p = doc.add_paragraph(style="Normal")
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.left_indent = Inches(0.5)
    p.paragraph_format.first_line_indent = Inches(-0.5)
    p.paragraph_format.line_spacing = 1.15
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(5.5)
    for txt, is_it in parts:
        r = p.add_run(txt)
        set_run_font(r, "Times New Roman", 11, italic=is_it, color=COLOR_BLACK)
    return p


def update_cover(doc):
    body = doc._body._body
    # P[4]: Título principal
    p4 = body[4]
    for r in list(p4.findall(qn("w:r"))):
        p4.remove(r)
    r_title = OxmlElement("w:r")
    r_title.append(parse_xml(
        f'<w:rPr {nsdecls("w")}>'
        '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'
        '<w:b/><w:color w:val="0B3B60"/><w:sz w:val="32"/>'
        '</w:rPr>'
    ))
    t = OxmlElement("w:t")
    t.text = "IMPLEMENTACIÓN DE UN AULA VIRTUAL 3D PARA LA ENSEÑANZA DE APRENDIZAJE BASADO EN PROBLEMAS"
    r_title.append(t)
    p4.append(r_title)

    # P[5]: Subtítulo descriptivo
    p5 = body[5]
    for r in list(p5.findall(qn("w:r"))):
        p5.remove(r)
    r_sub = OxmlElement("w:r")
    r_sub.append(parse_xml(
        f'<w:rPr {nsdecls("w")}>'
        '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'
        '<w:color w:val="475569"/><w:sz w:val="22"/>'
        '</w:rPr>'
    ))
    ts = OxmlElement("w:t")
    ts.text = "Tema 7 · Experiencia inmersiva en WebGL/WebXR con Three.js y A-Frame 1.6.0 — Grupo Programadores"
    r_sub.append(ts)
    p5.append(r_sub)

    # TBL[6]: Tabla de portada (preservando integrantes y docente de la plantilla)
    tbl = doc.tables[0]
    # Actualizar Plataforma (fila 4) y Fecha (fila 6)
    def set_cell_text(row_idx, col_idx, text, bold=False):
        cell = tbl.rows[row_idx].cells[col_idx]
        p = cell.paragraphs[0]
        for rr in list(p.runs):
            rr._r.getparent().remove(rr._r)
        r = p.add_run(text)
        set_run_font(r, "Times New Roman", 11, bold=bold, color=COLOR_BLACK)

    set_cell_text(4, 0, "Plataforma:", bold=True)
    set_cell_text(4, 1, "Three.js + A-Frame 1.6.0 (WebGL / WebXR — Node.js local)")
    set_cell_text(6, 0, "Fecha de Emisión:", bold=True)
    set_cell_text(6, 1, "26 de Diciembre de 2026")

    # Insertar fila "Grupo:" después de "Integrantes:" (índice 3)
    new_row = tbl.add_row()
    # Moverla justo debajo de Integrantes (índice 4)
    tbl._tbl.insert(list(tbl._tbl).index(tbl.rows[3]._tr) + 1, new_row._tr)
    for c_idx, txt, is_b in [(0, "Grupo:", True), (1, "Programadores (Tema 7)", False)]:
        cell = new_row.cells[c_idx]
        tcPr = cell._tc.get_or_add_tcPr()
        w_val = 3024 if c_idx == 0 else 6336
        for old in tcPr.findall(qn("w:tcW")):
            tcPr.remove(old)
        tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{w_val}" w:type="dxa"/>'))
        tcPr.append(parse_xml(
            f'<w:tcMar {nsdecls("w")}>'
            '<w:top w:w="12" w:type="dxa"/><w:bottom w:w="12" w:type="dxa"/>'
            '<w:left w:w="25" w:type="dxa"/><w:right w:w="25" w:type="dxa"/>'
            '</w:tcMar>'
        ))
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(txt)
        set_run_font(r, "Times New Roman", 11, bold=is_b, color=COLOR_BLACK)

    # P[7]: Pie de portada sin corchetes de plantilla
    p7 = body[7]
    # Reajustar índice si tbl añadió XML dentro de TBL[6] (no altera índice en body)
    for r in list(p7.findall(qn("w:r"))):
        p7.remove(r)
    r_ft = OxmlElement("w:r")
    r_ft.append(parse_xml(
        f'<w:rPr {nsdecls("w")}>'
        '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'
        '<w:color w:val="475569"/><w:sz w:val="20"/>'
        '</w:rPr>'
    ))
    tf1 = OxmlElement("w:t")
    tf1.text = "Riobamba — Ecuador"
    r_ft.append(tf1)
    r_ft.append(OxmlElement("w:br"))
    tf2 = OxmlElement("w:t")
    tf2.text = "Período Académico: Octubre 2026 – Febrero 2027"
    r_ft.append(tf2)
    p7.append(r_ft)

    # Eliminar todos los elementos de ejemplo de Claroline a partir de índice 8, preservando sectPr
    while len(body) > 9:
        el = body[8]
        if el.tag.endswith("sectPr"):
            break
        body.remove(el)


def build_report(page_map=None):
    with open(RESULTS_JSON, "r", encoding="utf-8") as f:
        results = json.load(f)

    perf_by = {(r["browserId"], r["viewportId"]): r for r in results["performance"]}
    e2e_list = results["e2e"]

    doc = Document(TEMPLATE_PATH)
    update_cover(doc)

    # ------------------------------------------------------------------
    # ÍNDICE (Página 2)
    # ------------------------------------------------------------------
    add_h1(doc, "Índice General de Contenidos", page_break_before=True)

    # Mapeo dinámico desde page_map.json si fue generado por Word
    h_pages = {}
    t_pages = {}
    f_pages = {}
    if page_map:
        for h in page_map.get("headings", []):
            h_pages[h["title"].strip()] = h["page"]
        for t in page_map.get("tables", []):
            t_pages[t["label"].strip()] = t["page"]
        for fg in page_map.get("figures", []):
            f_pages[fg["label"].strip()] = fg["page"]

    def hp(title, fallback="—"):
        return h_pages.get(title, fallback)

    def tp(label, fallback="—"):
        return t_pages.get(label, fallback)

    def fp(label, fallback="—"):
        return f_pages.get(label, fallback)

    toc_items = [
        ("1. Introducción", 1),
        ("2. Importancia", 1),
        ("3. Objetivos", 1),
        ("3.1. Objetivo General", 2),
        ("3.2. Objetivos Específicos", 2),
        ("4. Marco Teórico", 1),
        ("4.1. Entornos Virtuales de Aprendizaje y espacios 3D", 2),
        ("4.2. Aprendizaje Basado en Problemas (ABP) en computación", 2),
        ("4.3. Modelo Cognitivo-Afectivo del Aprendizaje Inmersivo (CAMIL)", 2),
        ("4.4. Tecnologías WebGL, WebXR, Three.js y A-Frame", 2),
        ("4.5. Evaluación técnica y de usabilidad (SUS)", 2),
        ("5. Metodología", 1),
        ("5.1. Enfoque de investigación y diseño", 2),
        ("5.2. Diseño pedagógico de las cinco estaciones ABP", 2),
        ("5.3. Proceso de desarrollo incremental", 2),
        ("5.4. Protocolo de pruebas y validación", 2),
        ("6. Procedimiento", 1),
        ("7. Materiales y Recursos", 1),
        ("8. Ambientes de pruebas", 1),
        ("9. Resultados", 1),
        ("10. Conclusiones", 1),
        ("11. Recomendaciones", 1),
        ("12. Referencias Bibliográficas", 1),
        ("13. Anexos", 1),
    ]
    for title, lvl in toc_items:
        add_toc_entry(doc, title, hp(title), level=lvl)

    add_h2(doc, "Índice de Tablas")
    table_titles = [
        ("Tabla 1", "Hardware y equipo de desarrollo y verificación"),
        ("Tabla 2", "Software, bibliotecas, estándares y herramientas empleadas"),
        ("Tabla 3", "Recursos didácticos y distribución de responsabilidades del grupo Programadores"),
        ("Tabla 4", "Matriz de ambientes de pruebas y resoluciones evaluadas"),
        ("Tabla 5", "Resultados reales de carga, FPS y complejidad gráfica por navegador y resolución"),
        ("Tabla 6", "Matriz de resultados de la suite funcional E2E (10 casos de prueba)"),
        ("Tabla 7", "Correspondencia entre objetivos específicos y evidencias verificadas"),
    ]
    for lbl, tit in table_titles:
        add_toc_entry(doc, f"{lbl}. {tit}", tp(lbl), level=2)

    add_h2(doc, "Índice de Figuras")
    fig_titles = [
        ("Figura 1", "Arquitectura en capas del Aula Virtual 3D para ABP"),
        ("Figura 2", "Comparativa real de tiempo de carga y FPS entre Chrome y Edge"),
        ("Figura 3", "Vista general del aula virtual 3D y holograma en estado inicial"),
        ("Figura 4", "Estación 1: planteamiento del problema y clasificación de hechos"),
        ("Figura 5", "Estación 2: análisis de logs del rack y selección de causas raíz"),
        ("Figura 6", "Estación 3: biblioteca de fichas técnicas y verificación conceptual"),
        ("Figura 7", "Estación 4: refactorización técnica y transición del holograma a óptimo"),
        ("Figura 8", "Estación 5: comparativa Antes vs. Después, reflexión y escala SUS"),
        ("Figura 9", "Adaptabilidad responsiva del aula virtual 3D en viewport móvil (390×844)"),
    ]
    for lbl, tit in fig_titles:
        add_toc_entry(doc, f"{lbl}. {tit}", fp(lbl), level=2)

    # ------------------------------------------------------------------
    # 1. INTRODUCCIÓN
    # ------------------------------------------------------------------
    add_h1(doc, "1. Introducción", page_break_before=True)
    add_body(
        doc,
        "En la formación de ingenieros de software, explicar problemas de rendimiento, concurrencia y seguridad mediante diapositivas estáticas suele dejar una brecha entre la teoría y la toma de decisiones real. Cuando un estudiante solo memoriza conceptos como indexación de bases de datos, gestión de conexiones o caché en memoria, le cuesta reconocer qué síntoma en un registro de errores corresponde a cada causa raíz. El Aprendizaje Basado en Problemas (ABP) nació justamente para cerrar esa distancia, poniendo un escenario auténtico antes de la explicación formal para que el estudiante investigue, formule hipótesis y defienda una solución (Barrows, 1996; Morales Bueno & Landa Fitzgerald, 2004)."
    )
    add_body(
        doc,
        "El presente trabajo corresponde al Tema 7 de la asignatura Entornos Virtuales de Aprendizaje (EVA), asignado al grupo Programadores de séptimo semestre de la Carrera de Software de la Escuela Superior Politécnica de Chimborazo (ESPOCH). El encargo exige implementar una experiencia inmersiva de aprendizaje en un aula virtual 3D orientada a la enseñanza de ABP. Para responder a ese requerimiento sin depender de instalaciones pesadas ni de servicios externos con conexión obligatoria, se construyó un prototipo web propio ejecutado localmente sobre Three.js y A-Frame 1.6.0, estándares abiertos compatibles con WebGL y WebXR (Cabello & Three.js Contributors, 2025; Supermedium / A-Frame Contributors, 2024; World Wide Web Consortium [W3C], 2024)."
    )
    add_body(
        doc,
        "Dentro del aula virtual, el estudiante recorre cinco estaciones espacialmente diferenciadas que reproducen el ciclo completo del ABP sobre un caso realista: un incidente crítico en el Sistema Académico de Matrículas de la Facultad de Informática y Electrónica (FIE), con latencia promedio de 8 400 ms, 34 % de respuestas HTTP 503 y 98 % de uso de CPU en la base de datos. En el centro del salón opera un holograma tridimensional de la arquitectura que responde visualmente al avance del estudiante, pasando de estado crítico (rojo) a diagnosticado (ámbar) y finalmente a optimizado (verde). El documento detalla el sustento teórico, la metodología, el procedimiento de construcción, los ambientes de pruebas, las métricas reales obtenidas en Google Chrome y Microsoft Edge, y las conclusiones alineadas con los objetivos propuestos."
    )

    # ------------------------------------------------------------------
    # 2. IMPORTANCIA
    # ------------------------------------------------------------------
    add_h1(doc, "2. Importancia")
    add_body(
        doc,
        "Integrar un entorno virtual 3D con la metodología ABP aporta valor en tres planos concretos: pedagógico, tecnológico e institucional."
    )
    add_bullet(
        doc,
        "Plano pedagógico:",
        "Diversos estudios advierten que las tecnologías digitales por sí solas no mejoran el aprendizaje si solo digitalizan clases expositivas (Area Moreira & Adell Segura, 2021). En una revisión sistemática sobre realidad virtual en educación superior, Radianti et al. (2020) encontraron que muchas aplicaciones carecen de una teoría pedagógica explícita. Al estructurar el aula 3D alrededor de las fases del ABP (presentación, diagnóstico, consulta autodirigida, solución y reflexión), cada elemento espacial cumple una función didáctica medible."
    )
    add_bullet(
        doc,
        "Plano formativo en ingeniería de software:",
        "O'Grady (2012) destaca que el ABP en carreras de computación prepara al estudiante para escenarios mal estructurados, donde hay que filtrar ruido, leer evidencias técnicas y justificar cambios arquitectónicos. Ver cómo un parche sobre el pool de conexiones y la consulta SQL transforma un modelo 3D congestionado en un flujo estable refuerza la relación causa-efecto de decisiones técnicas abstractas."
    )
    add_bullet(
        doc,
        "Plano tecnológico e institucional:",
        "Al ejecutar toda la aplicación en un navegador estándar y con la biblioteca A-Frame servida de forma local, cualquier laboratorio de la FIE puede utilizar el recurso sin pagar licencias comerciales, sin instalar motores gráficos de varios gigabytes y sin depender de acceso a internet durante la práctica o la defensa académica."
    )

    # ------------------------------------------------------------------
    # 3. OBJETIVOS
    # ------------------------------------------------------------------
    add_h1(doc, "3. Objetivos")
    add_h2(doc, "3.1. Objetivo General")
    add_body(
        doc,
        "Implementar un aula virtual 3D interactiva basada en Three.js y A-Frame 1.6.0 que soporte la enseñanza de Aprendizaje Basado en Problemas (ABP) mediante un caso práctico de ingeniería de software, verificando su desempeño técnico en navegadores reales y su usabilidad estructural."
    )

    add_h2(doc, "3.2. Objetivos Específicos")
    add_bullet(
        doc,
        "OE1 (Diseño pedagógico):",
        "Estructurar un escenario ABP realista de cinco estaciones secuenciales que guíe al estudiante desde la delimitación de hechos hasta la reflexión metacognitiva, incorporando retroalimentación formativa ante errores y cálculo automático de desempeño."
    )
    add_bullet(
        doc,
        "OE2 (Arquitectura 3D):",
        "Desarrollar un aula virtual 3D procedural con navegación en primera persona, teletransporte rápido por estación, pizarras de alta nitidez y un holograma central interactivo de la arquitectura cliente-servidor que refleje en tiempo real el avance del caso."
    )
    add_bullet(
        doc,
        "OE3 (Despliegue offline e instrumentación):",
        "Desplegar la aplicación sobre un servidor HTTP local en Node.js con dependencias empaquetadas localmente (sin internet) e instrumentar un monitor de telemetría WebGL capaz de registrar carga, FPS, draw calls, triángulos, memoria JS y trazas de sesión en JSON."
    )
    add_bullet(
        doc,
        "OE4 (Validación técnica):",
        "Evaluar el funcionamiento de extremo a extremo (E2E) y el rendimiento gráfico real del entorno en Google Chrome y Microsoft Edge bajo tres resoluciones de pantalla (escritorio, laptop y móvil), documentando evidencias verificables sin errores de consola."
    )

    # ------------------------------------------------------------------
    # 4. MARCO TEÓRICO
    # ------------------------------------------------------------------
    add_h1(doc, "4. Marco Teórico", page_break_before=True)
    add_h2(doc, "4.1. Entornos Virtuales de Aprendizaje y espacios 3D")
    add_body(
        doc,
        "Un entorno virtual tridimensional aporta dos características que lo distinguen de un aula web bidimensional: fidelidad representacional e interactividad inmediata del usuario con el espacio y los objetos (Dalgarno & Lee, 2010). A partir de esas dos propiedades se derivan ventajas concretas para la enseñanza: mejor representación espacial de sistemas complejos, aprendizaje experiencial sin riesgo operativo, mayor motivación contextual y posibilidad de situar las actividades en un escenario reconocible."
    )
    add_body(
        doc,
        "En esta propuesta no se busca hiperrealismo visual costoso para la tarjeta gráfica, sino claridad espacial y funcional. Cada zona del aula tiene una identidad visual inmediata (pizarra principal para el problema, racks con indicadores para el diagnóstico, estantería técnica para la investigación, estación de código para la solución y panel comparativo para la validación), unidas por senderos luminosos hacia el holograma central."
    )

    add_h2(doc, "4.2. Aprendizaje Basado en Problemas (ABP) en computación")
    add_body(
        doc,
        "Barrows (1996) resume el ABP como un método centrado en el estudiante donde un problema real y abierto actúa como punto de partida del aprendizaje, en lugar de presentarse al final como ejercicio repetitivo. Hmelo-Silver (2004) señala cinco metas del enfoque: construir conocimiento flexible, desarrollar habilidades efectivas de resolución de problemas, fomentar el aprendizaje autodirigido, fortalecer el trabajo colaborativo y elevar la motivación intrínseca."
    )
    add_body(
        doc,
        "En Iberoamérica, Morales Bueno y Landa Fitzgerald (2004) subrayan la transición del docente desde expositor hacia facilitador que orienta la discusión mediante preguntas y criterios de evidencia. En educación en computación, O'Grady (2012) comprobó que las experiencias ABP más sólidas articulan problemas auténticos de ingeniería, donde el alumnado debe leer registros, priorizar causas y validar mejoras antes de cerrar el ciclo. Esa secuencia se tradujo directamente en las cinco estaciones del aula virtual 3D."
    )

    add_h2(doc, "4.3. Modelo Cognitivo-Afectivo del Aprendizaje Inmersivo (CAMIL)")
    add_body(
        doc,
        "Makransky y Petersen (2021) propusieron el modelo CAMIL para explicar cómo las características técnicas de los entornos inmersivos se convierten en resultados de aprendizaje. El modelo identifica dos facilitadores psicológicos centrales: presencia (sensación de estar dentro del entorno) y agencia (control percibido sobre las acciones). Ambos influyen en factores mediadores como el interés, la motivación intrínseca, la autoeficacia, la carga cognitiva y la autorregulación."
    )
    add_body(
        doc,
        "Una advertencia relevante de CAMIL es controlar la carga cognitiva extrínseca. Por eso la interfaz del aula separa con nitidez el escenario 3D del panel modal interactivo, mantiene controles cortos (teclas 1 a 5, 0 y E) y evita animaciones distractivas. La agencia se materializa en el holograma central: el usuario observa de inmediato la consecuencia de resolver el diagnóstico y aplicar los parches técnicos."
    )

    add_h2(doc, "4.4. Tecnologías WebGL, WebXR, Three.js y A-Frame")
    add_body(
        doc,
        "Three.js abstrae la programación de WebGL mediante un grafo de escena orientado a objetos (geometrías, materiales, luces, cámaras y texturas), permitiendo construir visualizaciones interactivas con JavaScript puro (Cabello & Three.js Contributors, 2025). A-Frame 1.6.0 se apoya internamente sobre Three.js (expuesto mediante AFRAME.THREE) y añade una arquitectura declarativa Entidad–Componente–Sistema (ECS) diseñada para experiencias 3D y realidad virtual en la web (Supermedium / A-Frame Contributors, 2024)."
    )
    add_body(
        doc,
        "Usar una única instancia de Three.js a través de AFRAME.THREE evita conflictos de versiones y reduce el tamaño del paquete offline. Además, el estándar WebXR Device API del W3C (2024) ofrece una ruta directa para proyectar la misma escena en visores de realidad virtual compatibles sin reescribir la lógica pedagógica."
    )

    add_h2(doc, "4.5. Evaluación técnica y de usabilidad (SUS)")
    add_body(
        doc,
        "La validación de un entorno virtual educativo requiere tanto métricas técnicas objetivas (tiempo de carga, fluidez de renderizado, consumo de memoria y ausencia de errores de ejecución) como instrumentos estandarizados para evaluar la experiencia del estudiante. La escala SUS (System Usability Scale) propuesta por Brooke (1996) consta de 10 ítems tipo Likert (1 a 5) alternados entre afirmaciones positivas y negativas, que producen una puntuación de 0 a 100 rápida de aplicar y ampliamente aceptada en ingeniería de software. El prototipo incluye el formulario SUS integrado en la Estación 5 para futuras pruebas con cohortes estudiantiles reales."
    )

    # ------------------------------------------------------------------
    # 5. METODOLOGÍA
    # ------------------------------------------------------------------
    add_h1(doc, "5. Metodología")
    add_h2(doc, "5.1. Enfoque de investigación y diseño")
    add_body(
        doc,
        "Se aplicó un enfoque de investigación aplicada con desarrollo tecnológico e inspección cuantitativa de desempeño. El trabajo partió de los requerimientos del Tema 7 y de la rúbrica de evaluación, definiendo criterios verificables antes de escribir código: cobertura real de las fases del ABP, funcionamiento autónomo sin internet, trazabilidad técnica de cada componente y recolección de evidencia medible en navegadores comerciales."
    )

    add_h2(doc, "5.2. Diseño pedagógico de las cinco estaciones ABP")
    add_body(
        doc,
        "El caso didáctico elegido representa una problemática cercana a estudiantes de séptimo semestre de Software: la saturación del Sistema Académico de Matrículas de la FIE ante 640 usuarios concurrentes. Las estaciones se desbloquean de forma progresiva para asegurar que el estudiante no salte directamente a la solución sin antes analizar el problema:"
    )
    add_bullet(doc, "Estación 1 (Planteamiento del Problema):", "Distingue hechos verificables de suposiciones y exige formular el enunciado técnico central.")
    add_bullet(doc, "Estación 2 (Diagnóstico y Evidencias):", "Presenta logs reales de API, base de datos y seguridad para seleccionar las tres causas raíz verdaderas entre cinco hipótesis.")
    add_bullet(doc, "Estación 3 (Investigación Autodirigida):", "Ofrece tres fichas técnicas breves (índices B-Tree y consultas parametrizadas, connection pooling con finally, caché Redis con TTL y paginación) seguidas de una comprobación conceptual.")
    add_bullet(doc, "Estación 4 (Diseño e Implementación):", "Obliga a escoger la corrección técnica adecuada en tres bloques de código. Al validar, el holograma central se actualiza en vivo.")
    add_bullet(doc, "Estación 5 (Validación y Reflexión):", "Compara métricas Antes vs. Después (escenario simulado), calcula el puntaje ABP penalizando errores previos (4 puntos por intento adicional), solicita una reflexión escrita, incluye el cuestionario SUS opcional y exporta la sesión en JSON.")

    add_h2(doc, "5.3. Proceso de desarrollo incremental")
    add_body(
        doc,
        "El prototipo se construyó en cuatro incrementos cortos: (1) servidor local estático y estructura base HTML/CSS con A-Frame 1.6.0 empaquetado localmente; (2) generación procedural del aula y componentes Three.js reutilizables (pizarras en CanvasTexture, holograma de arquitectura y pedestales interactivos); (3) máquina de estados ABP, retroalimentación formativa y persistencia en localStorage; y (4) telemetría en vivo, optimización visual y batería de pruebas automatizadas."
    )

    add_h2(doc, "5.4. Protocolo de pruebas y validación")
    add_body(
        doc,
        "En lugar de depender de inspecciones manuales subjetivas, se implementó un script automatizado en Node.js que se comunica directamente con Google Chrome y Microsoft Edge mediante el protocolo Chrome DevTools Protocol (CDP), sin bibliotecas de terceros. El protocolo levantó el servidor local en el puerto 18080, verificó las tres resoluciones objetivo, comprobó mediante gl.readPixels que el lienzo WebGL no produjera imágenes vacías, ejecutó diez casos de prueba E2E de extremo a extremo y generó las capturas PNG del informe. Por honestidad metodológica, el reporte no inventa encuestas con estudiantes externos: la escala SUS se entrega implementada y validada funcionalmente, lista para aplicarse en una fase piloto posterior."
    )

    # ------------------------------------------------------------------
    # 6. PROCEDIMIENTO
    # ------------------------------------------------------------------
    add_h1(doc, "6. Procedimiento", page_break_before=True)
    add_body(
        doc,
        "La implementación se ejecutó siguiendo una arquitectura en cuatro capas desacopladas (Figura 1). Todas las dependencias externas se consolidaron en una única descarga de aframe@1.6.0, copiando su compilación minificada a aula-virtual-3d/vendor/aframe.min.js para garantizar el arranque sin conexión a internet."
    )

    add_apa_figure(
        doc,
        "Figura 1",
        "Arquitectura en capas del Aula Virtual 3D para ABP",
        os.path.join(EVIDENCE_DIR, "fig1_arquitectura_sistema.png"),
        width_in=5.85,
        note="Elaboración propia del grupo Programadores. Las cuatro capas separan la interfaz HUD, los componentes ECS de A-Frame, el renderizado WebGL con Three.js (instancia única AFRAME.THREE) y la lógica pedagógica ABP servida localmente."
    )

    add_h2(doc, "Paso 1: Servidor local offline en Node.js")
    add_body(
        doc,
        "Se programó aula-virtual-3d/server.js usando únicamente módulos nativos (http, fs y path). El servidor resuelve rutas de forma segura para impedir navegación fuera del directorio raíz (path traversal), asigna encabezados MIME adecuados y sirve la escena en http://127.0.0.1:8080 (o en el puerto indicado mediante la variable de entorno PORT)."
    )

    add_h2(doc, "Paso 2: Construcción procedural del aula con AFRAME.THREE")
    add_body(
        doc,
        "Para evitar archivos pesados de modelos 3D externos (.glb) y mejorar el tiempo de carga, el entorno completo (18 m × 14 m × 4.8 m) se genera por código dentro del componente procedural-classroom. Las texturas de baldosas, listones de madera acústica, frente de los racks de servidores y el ventanal con silueta andina se dibujan dinámicamente con CanvasTexture. Asimismo, el componente canvas-board genera las cinco pizarras de pared en alta resolución para conservar la nitidez del texto en español desde cualquier ángulo, ajustando de forma dinámica el ancho de la insignia para evitar solapamientos con el título."
    )

    add_h2(doc, "Paso 3: Holograma central reactivo y pedestales interactivos")
    add_body(
        doc,
        "El núcleo visual del aula es el componente architecture-hologram, ubicado sobre el podio central. Modela cinco nodos (Clientes, API Gateway, Pool API, BD SQL y Caché Redis), enlaces vectoriales y doce paquetes esféricos animados en cada fotograma mediante tick(). Cuando el estudiante resuelve la Estación 2, la propiedad state cambia de faulty a diagnosed; al completar la Estación 4, cambia a optimized, activando el nodo de caché Redis y acelerando el flujo en color verde (ver bloque de código 1)."
    )

    add_code_box(
        doc,
        "Código 1. Transición de estado visual en architecture-hologram (aula-virtual-3d/js/three-components.js)",
        """applyState: function (state) {
  const palette = {
    faulty:    { ring: '#ef4444', db: '#ef4444', cacheOp: 0.20,
                 title: 'ARQUITECTURA EN ESTADO CRÍTICO' },
    diagnosed: { ring: '#f59e0b', db: '#f59e0b', cacheOp: 0.55,
                 title: 'CAUSAS RAÍZ IDENTIFICADAS' },
    optimized: { ring: '#10b981', db: '#059669', cacheOp: 1.00,
                 title: 'ARQUITECTURA OPTIMIZADA (OK)' }
  };
  const cfg = palette[state] || palette.faulty;
  this.speed = state === 'optimized' ? 0.85 : (state === 'diagnosed' ? 0.45 : 0.22);
  this.ringMat.color.set(cfg.ring);
  this.linkMat.color.set(cfg.ring);
  this.nodes.db.material.color.set(cfg.db);
  this.nodes.cache.material.opacity = cfg.cacheOp;
  this.labelTex.needsUpdate = true;
}"""
    )

    add_h2(doc, "Paso 4: Navegación, telemetría e integración pedagógica")
    add_body(
        doc,
        "El componente student-rig gestiona el desplazamiento WASD y flechas con límites de colisión suaves dentro de los muros del aula, junto con un teletransporte interpolado desde los botones inferiores o las teclas 0 a 5. Cada pedestal (abp-station) responde al cursor y al clic mediante raycaster, o a la tecla E cuando el usuario se aproxima a menos de 3 metros. Por su parte, telemetry-monitor lee cada 500 ms los contadores reales de A-Frame y Three.js (renderer.info.render.calls, triangles, geometries, textures y performance.memory) para nutrir tanto el panel flotante de métricas como el archivo JSON exportable."
    )

    add_code_box(
        doc,
        "Código 2. Captura de métricas reales de renderizado en telemetry-monitor (js/three-components.js)",
        """const fps = Math.round((this.frames * 1000) / this.elapsed);
const frameTimeMs = Number((this.elapsed / Math.max(1, this.frames)).toFixed(2));
const info = this.el.renderer ? this.el.renderer.info : null;
const mem = performance && performance.memory
  ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(2)) : null;

Object.assign(window.__ABP_TELEMETRY__, {
  fpsCurrent: fps, fpsAvg: avg, fpsMin: min, frameTimeMs,
  drawCalls: info ? info.render.calls : 0,
  triangles: info ? info.render.triangles : 0,
  geometries: info ? info.memory.geometries : 0,
  textures: info ? info.memory.textures : 0,
  jsHeapMB: mem
});"""
    )

    add_h2(doc, "Paso 5: Ajustes visuales detectados durante la inspección")
    add_body(
        doc,
        "La primera corrida de capturas permitió detectar tres detalles de acabado que se corrigieron antes de la medición definitiva: (a) la insignia de la pizarra frontal rozaba el título porque tenía ancho fijo de 150 px, por lo que se calculó su ancho dinámico con measureText(); (b) la iluminación ambiental inicial dejaba demasiado claro el piso, ajustándose la intensidad ambiental de 0.90 a 0.58 y oscureciendo las losetas; y (c) el desenfoque CSS detrás de los modales ocultaba el holograma 3D, eliminándose backdrop-filter en el fondo modal para mantener visible la escena mientras el estudiante responde. Además, se añadió la propiedad xr-mode-ui=\"enabled: false\" para retirar el botón duplicado de A-Frame 1.6.0."
    )

    # ------------------------------------------------------------------
    # 7. MATERIALES Y RECURSOS
    # ------------------------------------------------------------------
    add_h1(doc, "7. Materiales y Recursos")
    add_body(
        doc,
        "Las tablas 1, 2 y 3 resumen los recursos de hardware, software y coordinación académica utilizados en la construcción y verificación del entorno virtual 3D."
    )

    add_apa_table(
        doc,
        "Tabla 1",
        "Hardware y equipo de desarrollo y verificación",
        ["Recurso", "Especificación técnica", "Función en el proyecto"],
        [
            ["Equipo principal", "Lenovo ThinkPad X13 (21LVS83C00)", "Desarrollo, servidor local y pruebas automatizadas."],
            ["Procesador", "Intel(R) Core(TM) Ultra 7 155U (14 núcleos lógicos)", "Compilación, ejecución de Chrome/Edge headless y SwiftShader."],
            ["Memoria RAM", "32 GB DDR5 (31.5 GB utilizables)", "Ejecución simultánea de servidor Node.js, navegadores y Word."],
            ["Sistema operativo", "Microsoft Windows 11 Pro (build 10.0.26300)", "Entorno operativo de desarrollo y validación."]
        ],
        [0.24, 0.39, 0.37],
        note="Datos del equipo obtenidos directamente mediante os.cpus() y os.totalmem() en Node.js."
    )

    add_apa_table(
        doc,
        "Tabla 2",
        "Software, bibliotecas, estándares y herramientas empleadas",
        ["Componente", "Versión / Fuente", "Propósito técnico"],
        [
            ["A-Frame", "1.6.0 (vendor/aframe.min.js, 1.41 MB)", "Framework ECS WebXR/3D para la escena y raycaster."],
            ["Three.js", "Integrado en AFRAME.THREE", "Geometrías procedurales, luces, materiales y CanvasTexture."],
            ["Node.js", "v24.13.1 (WebSocket nativo)", "Servidor HTTP local offline y ejecución de suite CDP."],
            ["Google Chrome / Edge", "159.0.8154.113 / 159.0.4402.78", "Validación cruzada WebGL y capturas automatizadas."],
            ["Python 3.10 + Pillow / python-docx", "Bibliotecas locales", "Generación de figuras técnicas e inyección sobre plantilla Word."],
            ["Microsoft Word (Office 16)", "Automatización COM", "Repaginación exacta del índice y exportación de vista previa PDF."]
        ],
        [0.26, 0.32, 0.42],
        note="No se instalaron dependencias externas adicionales para la interfaz web ni para el cliente CDP."
    )

    add_apa_table(
        doc,
        "Tabla 3",
        "Recursos didácticos y distribución de responsabilidades del grupo Programadores",
        ["Integrante (Código)", "Rol asignado en el grupo", "Aporte en el entregable"],
        [
            ["Gael Jair Rivera Aguilar (7548)", "Arquitectura 3D y coordinación", "Escena A-Frame, holograma central y suite automatizada."],
            ["Olmer Mateo Armijos Coronel (7604)", "Lógica ABP e interactividad", "Diseño del caso de matrículas, validaciones y puntaje."],
            ["Génesis Marialy Vásconez Tuarez (7550)", "Diseño pedagógico e informe", "Sustento bibliográfico APA 7, fichas técnicas y escala SUS."],
            ["Allison Juliette Jaramillo Romero (7522)", "Pruebas QA y exposición", "Verificación responsiva, evidencias visuales y guion de defensa."]
        ],
        [0.34, 0.28, 0.38],
        note="Grupo Programadores — Séptimo Semestre, Entornos Virtuales de Aprendizaje (ESPOCH)."
    )

    # ------------------------------------------------------------------
    # 8. AMBIENTES DE PRUEBAS
    # ------------------------------------------------------------------
    add_h1(doc, "8. Ambientes de pruebas", page_break_before=True)
    add_body(
        doc,
        "Todas las pruebas se ejecutaron en entorno controlado sin conexión a internet externa, levantando el servidor HTTP local en http://127.0.0.1:18080 dentro de la misma ejecución del script de verificación. Los navegadores se lanzaron en modo headless=new con perfiles temporales aislados y renderizado WebGL por software mediante ANGLE/SwiftShader (--use-gl=angle --use-angle=swiftshader-webgl --enable-unsafe-swiftshader). Esta configuración garantiza reproducibilidad absoluta y representa un escenario conservador de rendimiento frente a un navegador normal con aceleración GPU."
    )

    add_apa_table(
        doc,
        "Tabla 4",
        "Matriz de ambientes de pruebas y resoluciones evaluadas",
        ["ID", "Navegador y versión", "Perfil / Viewport", "Modo", "Verificaciones aplicadas"],
        [
            ["AMB-01", f"Google Chrome ({results['browserVersions']['chrome']})", "Escritorio 1440×900", "No móvil", "Rendimiento + 10 casos E2E + capturas PNG"],
            ["AMB-02", f"Google Chrome ({results['browserVersions']['chrome']})", "Laptop 1280×720", "No móvil", "Carga, FPS, draw calls, heap y canvas"],
            ["AMB-03", f"Google Chrome ({results['browserVersions']['chrome']})", "Móvil 390×844", "Móvil", "Rendimiento, responsividad y captura Anexo A"],
            ["AMB-04", f"Microsoft Edge ({results['browserVersions']['edge']})", "Escritorio 1440×900", "No móvil", "Carga, FPS, draw calls, heap y canvas"],
            ["AMB-05", f"Microsoft Edge ({results['browserVersions']['edge']})", "Laptop 1280×720", "No móvil", "Carga, FPS, draw calls, heap y canvas"],
            ["AMB-06", f"Microsoft Edge ({results['browserVersions']['edge']})", "Móvil 390×844", "Móvil", "Carga, FPS, draw calls, heap y canvas"]
        ],
        [0.10, 0.30, 0.21, 0.11, 0.28],
        note="Ejecución registrada el 26 de diciembre de 2026 con Node.js v24.13.1 sobre Windows 11 Pro."
    )

    # ------------------------------------------------------------------
    # 9. RESULTADOS
    # ------------------------------------------------------------------
    add_h1(doc, "9. Resultados")
    add_h2(doc, "9.1. Desempeño gráfico real en navegadores")
    add_body(
        doc,
        "La Tabla 5 y la Figura 2 presentan las mediciones reales obtenidas en los seis ambientes de prueba. En todos los casos el contador de errores de consola, excepciones JavaScript y solicitudes fallidas fue cero (0), y la verificación gl.readPixels confirmó un lienzo WebGL activo con variedad cromática entre 12 y 21 cubetas de color y luminancia promedio superior a 176/255."
    )

    perf_rows = []
    for key in [
        ("chrome", "desktop"),
        ("chrome", "laptop"),
        ("chrome", "mobile"),
        ("edge", "desktop"),
        ("edge", "laptop"),
        ("edge", "mobile"),
    ]:
        r = perf_by[key]
        perf_rows.append([
            "Chrome" if r["browserId"] == "chrome" else "Edge",
            r["viewportLabel"].replace(" (", "\n("),
            f"{r['domContentLoadedMs']} / {r['sceneLoadedMs']} ms",
            f"{r['fpsAvg']} (mín {r['fpsMin']})",
            f"{r['frameTimeMs']} ms",
            f"{r['drawCalls']} / {r['triangles']}",
            f"{r['jsHeapMB']} MB",
            str(r["consoleErrors"])
        ])

    add_apa_table(
        doc,
        "Tabla 5",
        "Resultados reales de carga, FPS y complejidad gráfica por navegador y resolución",
        ["Nav.", "Viewport", "DOM / Escena", "FPS prom.", "Frame time", "Draws / Tris", "Heap JS", "Err."],
        perf_rows,
        [0.09, 0.17, 0.16, 0.14, 0.11, 0.15, 0.11, 0.07],
        note="Medición headless sobre renderizador por software SwiftShader WebGL. En navegadores de usuario final con GPU integrada o dedicada los FPS son sustancialmente mayores.",
        font_size=8.9
    )

    add_apa_figure(
        doc,
        "Figura 2",
        "Comparativa real de tiempo de carga y FPS entre Chrome y Edge",
        os.path.join(EVIDENCE_DIR, "fig8_resultados_rendimiento.png"),
        width_in=5.75,
        note="Datos leídos directamente de evidencias/resultados_pruebas.json. La complejidad geométrica se mantiene acotada (127 draw calls y 5 324 triángulos en 1440×900; 70 draw calls en 390×844 por recorte de frustum)."
    )

    add_body(
        doc,
        "El tiempo de carga completa de la escena osciló entre 105 ms (Chrome móvil) y 408 ms (Edge escritorio), muy por debajo del segundo pese a incluir el motor A-Frame y la generación procedural de texturas. En resoluciones de escritorio bajo SwiftShader, Chrome superó ligeramente a Edge tanto en carga (314 ms frente a 408 ms) como en fluidez promedio (17 FPS frente a 14 FPS), mientras que en viewport móvil ambos navegadores alcanzaron entre 48 y 50 FPS gracias al menor conteo de píxeles rasterizados y al recorte automático de objetos fuera de cámara (frustum culling)."
    )

    add_h2(doc, "9.2. Validación funcional de extremo a extremo (E2E)")
    add_body(
        doc,
        "Los diez casos de prueba automatizados se aprobaron en su totalidad (10/10), verificando desde la carga sin errores hasta la exportación de telemetría JSON y el ajuste responsivo en pantalla móvil (Tabla 6)."
    )

    e2e_rows = [[t["id"], t["name"], t["status"], t["evidence"]] for t in e2e_list]
    add_apa_table(
        doc,
        "Tabla 6",
        "Matriz de resultados de la suite funcional E2E (10 casos de prueba)",
        ["Caso", "Descripción verificada", "Estado", "Evidencia registrada"],
        e2e_rows,
        [0.10, 0.39, 0.14, 0.37],
        note="En TC-04 se envió deliberadamente una respuesta errónea antes de la correcta para comprobar la retroalimentación formativa; por ello el puntaje ABP final en TC-08 fue 96/100 (100 − 4 puntos por intento adicional).",
        font_size=8.8
    )

    add_h2(doc, "9.3. Evidencias visuales del recorrido ABP en el aula virtual 3D")
    add_body(
        doc,
        "Las Figuras 3 a 8 documentan el estado real del aula virtual 3D y de cada una de sus cinco estaciones interactivas capturadas durante la ejecución automatizada en Google Chrome (1440×900)."
    )

    add_apa_figure(
        doc,
        "Figura 3",
        "Vista general del aula virtual 3D y holograma en estado inicial",
        os.path.join(EVIDENCE_DIR, "fig2_vista_general_aula3d.png"),
        width_in=5.4,
        note="Estado inicial (0/5 estaciones, 0%) con panel de telemetría en vivo visible, mesas colaborativas, racks de servidores y holograma central rojo indicando latencia de 8 400 ms."
    )
    add_apa_figure(
        doc,
        "Figura 4",
        "Estación 1: planteamiento del problema y clasificación de hechos",
        os.path.join(EVIDENCE_DIR, "fig3_estacion1_problema.png"),
        width_in=5.2,
        note="Pedestal azul E1 activo frente a la pizarra principal y modal interactivo para distinguir hechos medibles de suposiciones."
    )
    add_apa_figure(
        doc,
        "Figura 5",
        "Estación 2: análisis de logs del rack y selección de causas raíz",
        os.path.join(EVIDENCE_DIR, "fig4_estacion2_diagnostico.png"),
        width_in=5.2,
        note="Estación de diagnóstico junto al rack de servidores, mostrando los registros de saturación de pool, escaneo completo SQL y fuga de conexiones."
    )
    add_apa_figure(
        doc,
        "Figura 6",
        "Estación 3: biblioteca de fichas técnicas y verificación conceptual",
        os.path.join(EVIDENCE_DIR, "fig5_estacion3_investigacion.png"),
        width_in=5.2,
        note="Al completar la Estación 2, el holograma y la insignia superior cambian a estado ámbar (DIAGNOSTICADO) y se habilitan las tres fichas de consulta."
    )
    add_apa_figure(
        doc,
        "Figura 7",
        "Estación 4: refactorización técnica y transición del holograma a óptimo",
        os.path.join(EVIDENCE_DIR, "fig6_estacion4_resolucion.png"),
        width_in=5.2,
        note="Al aplicar las tres correcciones técnicas, el holograma 3D activa el nodo Redis y pasa a color verde estable (145 ms, CPU 24%)."
    )
    add_apa_figure(
        doc,
        "Figura 8",
        "Estación 5: comparativa Antes vs. Después, reflexión y escala SUS",
        os.path.join(EVIDENCE_DIR, "fig7_estacion5_validacion.png"),
        width_in=5.2,
        note="Cierre del ciclo ABP con métricas simuladas del caso, puntaje automático, reflexión escrita y formulario SUS de 10 ítems (Brooke, 1996)."
    )

    add_h2(doc, "9.4. Discusión crítica")
    add_body(
        doc,
        "Los resultados confirman la viabilidad técnica de desarrollar un aula virtual 3D educativa sin recurrir a plataformas propietarias ni motores pesados. Mantener los draw calls en 127 y el heap JavaScript entre 8.77 y 18.11 MB permite desplegar el entorno incluso en laptops estudiantiles de recursos modestos. Al mismo tiempo, se reconocen dos limitaciones actuales que conviene transparentar: primero, la experiencia es monousuario (no incluye aún sincronización de avatares ni chat en tiempo real); y segundo, el cálculo SUS registrado en TC-08 (92.5/100) proviene de una prueba automatizada de fórmula y no de una encuesta aplicada a un curso real, por lo que no debe interpretarse como validación estadística con usuarios humanos."
    )

    # ------------------------------------------------------------------
    # 10. CONCLUSIONES
    # ------------------------------------------------------------------
    add_h1(doc, "10. Conclusiones")
    add_body(
        doc,
        "La Tabla 7 sintetiza la trazabilidad entre los objetivos específicos planteados y las evidencias reales obtenidas durante el proyecto."
    )

    add_apa_table(
        doc,
        "Tabla 7",
        "Correspondencia entre objetivos específicos y evidencias verificadas",
        ["Objetivo", "Resultado alcanzado", "Evidencia directa"],
        [
            ["OE1", "Ciclo ABP completo en 5 estaciones con bloqueo progresivo y feedback formativo.", "TC-04 a TC-08; puntaje automático 96/100 con penalización por error."],
            ["OE2", "Aula virtual 3D procedural con pizarras nítidas y holograma central reactivo.", "Figuras 3 a 8; 3 estados visuales (faulty, diagnosed, optimized)."],
            ["OE3", "Ejecución 100% offline sobre Node.js con A-Frame local y telemetría JSON.", "server.js, vendor/aframe.min.js (1.41 MB) y TC-09."],
            ["OE4", "Suite CDP ejecutada en Chrome y Edge bajo 3 viewports sin errores.", "Tabla 5, Figura 2, Tabla 6 (10/10 aprobados, 0 errores consola)."]
        ],
        [0.12, 0.48, 0.40],
        note="Resumen de cumplimiento de objetivos del Tema 7."
    )

    add_body(
        doc,
        "1. En cuanto al diseño pedagógico (OE1), trasladar las fases del ABP a cinco estaciones secuenciales con retroalimentación inmediata impide que el estudiante avance por azar y lo obliga a distinguir hechos observables, leer logs, consultar conceptos y justificar correcciones técnicas antes de evaluar los resultados."
    )
    add_body(
        doc,
        "2. Respecto a la arquitectura 3D (OE2), combinar Three.js (vía la instancia interna AFRAME.THREE) con A-Frame 1.6.0 permitió crear un aula procedural ligera y un holograma central que hace visibles decisiones abstractas de ingeniería de software, reduciendo la carga cognitiva extrínseca descrita en el modelo CAMIL."
    )
    add_body(
        doc,
        "3. Sobre el despliegue offline y la instrumentación (OE3), empaquetar localmente A-Frame y servir el entorno con Node.js nativo eliminó dependencias de internet y licencias, logrando tiempos de carga de escena entre 105 y 408 ms y exportación estructurada de la sesión en JSON."
    )
    add_body(
        doc,
        "4. Finalmente, en la validación técnica (OE4), los seis ambientes evaluados en Chrome y Edge operaron con cero errores de consola y la suite E2E aprobó los diez casos funcionales, incluyendo la adaptación responsiva en pantallas móviles de 390×844 píxeles."
    )

    # ------------------------------------------------------------------
    # 11. RECOMENDACIONES
    # ------------------------------------------------------------------
    add_h1(doc, "11. Recomendaciones")
    add_body(
        doc,
        "1. Incorporar modo colaborativo multiusuario (técnica): integrar WebSockets o WebRTC mediante Node.js para que equipos de tres a cuatro estudiantes compartan simultáneamente el aula virtual con avatares ligeros y resuelvan el caso ABP de forma sincrónica, alineándose con el trabajo en grupos pequeños descrito por Hmelo-Silver (2004)."
    )
    add_body(
        doc,
        "2. Optimizar el renderizado con geometría instanciada (técnica): agrupar mobiliario repetitivo (sillas, mesas y paneles de techo) con THREE.InstancedMesh para reducir los 127 draw calls actuales a menos de 60, mejorando aún más la fluidez en dispositivos móviles de gama baja y visores VR autónomos."
    )
    add_body(
        doc,
        "3. Ejecutar un estudio piloto con estudiantes reales (pedagógica): aplicar el entorno en una clase práctica de Entornos Virtuales de Aprendizaje o Ingeniería Web con al menos 20 estudiantes, recogiendo las respuestas reales de la escala SUS integrada en la Estación 5 y comparando el desempeño pre-test y post-test."
    )
    add_body(
        doc,
        "4. Desacoplar el contenido del caso ABP en archivos JSON configurables (pedagógica): permitir que el docente cargue nuevos escenarios (por ejemplo, seguridad OWASP, pruebas unitarias o microservicios) sin modificar el código fuente 3D, convirtiendo el prototipo en una plantilla reutilizable para toda la Carrera de Software."
    )

    # ------------------------------------------------------------------
    # 12. REFERENCIAS BIBLIOGRÁFICAS
    # ------------------------------------------------------------------
    add_h1(doc, "12. Referencias Bibliográficas", page_break_before=True)
    refs = [
        [("Area Moreira, M., & Adell Segura, J. (2021). Tecnologías digitales y cambio educativo. Una aproximación crítica. ", False),
         ("REICE. Revista Iberoamericana sobre Calidad, Eficacia y Cambio en Educación", True),
         (", 19(4), 83–96. https://doi.org/10.15366/reice2021.19.4.005", False)],
        [("Barrows, H. S. (1996). Problem-based learning in medicine and beyond: A brief overview. ", False),
         ("New Directions for Teaching and Learning", True),
         (", 1996(68), 3–12. https://doi.org/10.1002/tl.37219966804", False)],
        [("Brooke, J. (1996). SUS: A quick and dirty usability scale. En P. W. Jordan, B. Thomas, B. A. Weerdmeester, & I. L. McClelland (Eds.), ", False),
         ("Usability evaluation in industry", True),
         (" (pp. 189–194). Taylor & Francis.", False)],
        [("Cabello, R. [mrdoob], & Three.js Contributors. (2025). ", False),
         ("Three.js documentation: JavaScript 3D library", True),
         (". https://threejs.org/docs/", False)],
        [("Dalgarno, B., & Lee, M. J. W. (2010). What are the learning affordances of 3-D virtual environments? ", False),
         ("British Journal of Educational Technology", True),
         (", 41(1), 10–32. https://doi.org/10.1111/j.1467-8535.2009.01038.x", False)],
        [("Hmelo-Silver, C. E. (2004). Problem-based learning: What and how do students learn? ", False),
         ("Educational Psychology Review", True),
         (", 16(3), 235–266. https://doi.org/10.1023/B:EDPR.0000034022.16470.f3", False)],
        [("Makransky, G., & Petersen, G. B. (2021). The Cognitive Affective Model of Immersive Learning (CAMIL): A theoretical research-based model of learning in immersive virtual reality. ", False),
         ("Educational Psychology Review", True),
         (", 33(3), 937–958. https://doi.org/10.1007/s10648-020-09586-2", False)],
        [("Morales Bueno, P., & Landa Fitzgerald, V. (2004). Aprendizaje basado en problemas. ", False),
         ("Theoria", True),
         (", 13(1), 145–157.", False)],
        [("O'Grady, M. J. (2012). Practical problem-based learning in computing education. ", False),
         ("ACM Transactions on Computing Education (TOCE)", True),
         (", 12(3), Artículo 11, 1–16. https://doi.org/10.1145/2275597.2275599", False)],
        [("Radianti, J., Majchrzak, T. A., Fromm, J., & Wohlgenannt, I. (2020). A systematic review of immersive virtual reality applications for higher education: Design elements, lessons learned, and research agenda. ", False),
         ("Computers & Education", True),
         (", 147, Artículo 103778. https://doi.org/10.1016/j.compedu.2019.103778", False)],
        [("Supermedium / A-Frame Contributors. (2024). ", False),
         ("A-Frame documentation (v1.6.0): A web framework for building 3D/AR/VR experiences", True),
         (". https://aframe.io/docs/1.6.0/introduction/", False)],
        [("World Wide Web Consortium (W3C). (2024). ", False),
         ("WebXR Device API", True),
         (". https://www.w3.org/TR/webxr/", False)],
    ]
    for r_parts in refs:
        add_apa_reference(doc, r_parts)

    # ------------------------------------------------------------------
    # 13. ANEXOS
    # ------------------------------------------------------------------
    add_h1(doc, "13. Anexos", page_break_before=True)
    add_h2(doc, "Anexo A. Evidencia visual de adaptabilidad en dispositivo móvil")
    add_apa_figure(
        doc,
        "Figura 9",
        "Adaptabilidad responsiva del aula virtual 3D en viewport móvil (390×844)",
        os.path.join(EVIDENCE_DIR, "anexo_vista_movil.png"),
        width_in=2.45,
        note="Captura real en Chrome móvil (390×844 px). Sin desbordamiento horizontal (scrollWidth = 390 px), barra de estaciones desplazable y holograma en estado optimizado."
    )

    add_h2(doc, "Anexo B. Estructura del proyecto e instrucciones de ejecución local")
    add_code_box(
        doc,
        "Estructura del directorio del entregable",
        """proyect_fin_ciclo/
├── aula-virtual-3d/
│   ├── index.html                  # Escena A-Frame, HUD y pantalla de bienvenida
│   ├── server.js                   # Servidor HTTP estático nativo (100% offline)
│   ├── package.json                # Dependencia única: aframe@1.6.0
│   ├── vendor/aframe.min.js        # Compilación local v1.6.0 (1.41 MB)
│   ├── css/styles.css              # Estilos institucionales ESPOCH y responsivo
│   └── js/
│       ├── abp-data.js             # Caso ABP de 5 estaciones y presets de cámara
│       ├── three-components.js     # Componentes AFRAME.THREE y telemetría
│       └── app.js                  # Máquina de estados, validación y export JSON
├── scripts/
│   ├── run_tests_and_capture.js    # Suite automatizada CDP (Chrome + Edge)
│   ├── generate_figures.py         # Generación de Figura 1 y Figura 8
│   ├── build_report.py             # Inyección en PLANTILLA_INFORME_TECNICO.docx
│   └── sync_toc_and_export_pdf.ps1 # Sincronización de páginas vía Word COM
├── evidencias/                     # Capturas PNG y resultados_pruebas.json
└── exposicion/                     # Presentación 10 min y guía de defensa oral

Ejecución local:
  cd aula-virtual-3d
  node server.js
  # Abrir http://127.0.0.1:8080 en Chrome o Edge"""
    )

    add_h2(doc, "Anexo C. Extracto real de resultados_pruebas.json")
    def compact(r):
        return {
            "sceneLoadedMs": r["sceneLoadedMs"],
            "fpsAvg": r["fpsAvg"],
            "frameTimeMs": r["frameTimeMs"],
            "drawCalls": r["drawCalls"],
            "triangles": r["triangles"],
            "jsHeapMB": r["jsHeapMB"],
            "consoleErrors": r["consoleErrors"],
            "canvasOK": r["canvasCheck"]["ok"]
        }
    snippet = {
        "executedAt": results["executedAt"],
        "browsers": results["browserVersions"],
        "chrome_1440x900": compact(perf_by[("chrome", "desktop")]),
        "chrome_390x844": compact(perf_by[("chrome", "mobile")]),
        "edge_1440x900": compact(perf_by[("edge", "desktop")]),
        "e2e_summary": f"{sum(1 for t in e2e_list if t['status']=='APROBADO')}/{len(e2e_list)} APROBADO"
    }
    add_code_box(
        doc,
        "Extracto JSON de telemetría real (evidencias/resultados_pruebas.json)",
        json.dumps(snippet, indent=2, ensure_ascii=False)
    )

    add_h2(doc, "Anexo D. Instrumento SUS y criterios de verificación de la rúbrica")
    add_body(
        doc,
        "Los 10 ítems del cuestionario SUS (Brooke, 1996) están incorporados directamente en el panel interactivo de la Estación 5. Para los ítems impares se suma (respuesta − 1); para los pares se suma (5 − respuesta); el total se multiplica por 2.5 para obtener la escala 0–100. Además, los entregables del grupo Programadores fueron contrastados frente a la rúbrica oficial de la asignatura: informe con los 15 apartados exactos, redacción en palabras propias con 12 referencias APA 7 verificadas, presentación visual de 10 minutos para evitar la lectura de diapositivas y banco de respuestas concretas para la ronda de preguntas."
    )

    doc.save(OUTPUT_PATH)
    print(f"Informe guardado exitosamente en: {OUTPUT_PATH}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--page-map", default=None, help="Ruta a page_map.json generado por Word COM")
    args = parser.parse_args()

    pmap = None
    if args.page_map and os.path.exists(args.page_map):
        with open(args.page_map, "r", encoding="utf-8-sig") as fh:
            pmap = json.load(fh)
    build_report(pmap)
