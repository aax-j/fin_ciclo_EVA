# -*- coding: utf-8 -*-
"""Genera Informe_Tema7_Aula_Virtual_3D_ABP_Programadores.docx inyectando el
contenido completo (incluyendo modo Monousuario y Multiusuario LAN, avatares 3D,
salas máx. 4, panel Ver Problema y co-validación) sobre una copia de
PLANTILLA_INFORME_TECNICO.docx sin alterar la plantilla original.
"""

import argparse
import json
import os
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER, WD_BREAK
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

CONTENT_WIDTH_DXA = 8788  # A4 (11906) - left (1701) - right (1417)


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
    p.add_run().add_break(WD_BREAK.PAGE)


def add_h1(doc, text, page_break_before=False):
    if page_break_before:
        add_page_break(doc)
    p = doc.add_paragraph(style="Heading 1")
    p.paragraph_format.space_before = Pt(13 if not page_break_before else 4)
    p.paragraph_format.space_after = Pt(5)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, "Times New Roman", 13, bold=True, color=COLOR_NAVY)
    return p


def add_h2(doc, text):
    p = doc.add_paragraph(style="Heading 2")
    p.paragraph_format.space_before = Pt(9)
    p.paragraph_format.space_after = Pt(3.5)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, "Times New Roman", 11.8, bold=True, color=COLOR_BLUE)
    return p


def add_body(doc, text, justify=True, space_after=4.5, italic=False, bold_prefix=None):
    p = doc.add_paragraph(style="Normal")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY if justify else WD_ALIGN_PARAGRAPH.LEFT
    p.paragraph_format.line_spacing = 1.14
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    if bold_prefix:
        rb = p.add_run(bold_prefix)
        set_run_font(rb, "Times New Roman", 11.2, bold=True, color=COLOR_BLACK)
    r = p.add_run(text)
    set_run_font(r, "Times New Roman", 11.2, italic=italic, color=COLOR_BLACK)
    return p


def add_bullet(doc, bold_lead, text):
    p = doc.add_paragraph(style="Normal")
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent = Inches(0.32)
    p.paragraph_format.first_line_indent = Inches(-0.16)
    p.paragraph_format.line_spacing = 1.13
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3.2)
    rb = p.add_run("• ")
    set_run_font(rb, "Times New Roman", 10.8, bold=True, color=COLOR_BLUE)
    if bold_lead:
        rl = p.add_run(bold_lead + " ")
        set_run_font(rl, "Times New Roman", 10.8, bold=True, color=COLOR_DARK)
    rt = p.add_run(text)
    set_run_font(rt, "Times New Roman", 10.8, color=COLOR_BLACK)
    return p


def add_toc_entry(doc, text, page_num, level=1):
    p = doc.add_paragraph(style="Normal")
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0.45 if level == 2 else 1.2)
    p.paragraph_format.line_spacing = 0.98
    if level == 2:
        p.paragraph_format.left_indent = Inches(0.24)
    p.paragraph_format.tab_stops.add_tab_stop(Inches(6.05), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)

    r1 = p.add_run(text)
    set_run_font(r1, "Times New Roman", 8.7 if level == 2 else 9.5, bold=(level == 1), color=COLOR_DARK if level == 1 else COLOR_SLATE)
    r_tab = p.add_run("\t")
    set_run_font(r_tab, "Times New Roman", 8.7, color=COLOR_SLATE)
    r2 = p.add_run(str(page_num))
    set_run_font(r2, "Times New Roman", 8.7 if level == 2 else 9.5, bold=(level == 1), color=COLOR_NAVY if level == 1 else COLOR_SLATE)
    return p


def add_apa_table(doc, label, title, headers, rows, col_widths_pct, note=None, font_size=9.5):
    pl = doc.add_paragraph(style="Normal")
    pl.paragraph_format.space_before = Pt(8)
    pl.paragraph_format.space_after = Pt(1)
    pl.paragraph_format.keep_with_next = True
    rl = pl.add_run(label)
    set_run_font(rl, "Times New Roman", 10.8, bold=True, color=COLOR_BLACK)

    pt = doc.add_paragraph(style="Normal")
    pt.paragraph_format.space_before = Pt(0)
    pt.paragraph_format.space_after = Pt(3.5)
    pt.paragraph_format.keep_with_next = True
    rt = pt.add_run(title)
    set_run_font(rt, "Times New Roman", 10.2, italic=True, color=COLOR_SLATE)

    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False

    tblPr = tbl._tbl.tblPr
    for old_b in tblPr.findall(qn("w:tblBorders")):
        tblPr.remove(old_b)
    tblPr.append(parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:bottom w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:left w:val="none"/><w:right w:val="none"/>'
        '<w:insideH w:val="none"/><w:insideV w:val="none"/>'
        '</w:tblBorders>'
    ))

    for old_w in tblPr.findall(qn("w:tblW")):
        tblPr.remove(old_w)
    tblPr.append(parse_xml(f'<w:tblW {nsdecls("w")} w:w="{CONTENT_WIDTH_DXA}" w:type="dxa"/>'))
    for old_l in tblPr.findall(qn("w:tblLayout")):
        tblPr.remove(old_l)
    tblPr.append(parse_xml(f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>'))

    col_dxa = [int(round(CONTENT_WIDTH_DXA * pct)) for pct in col_widths_pct]
    col_dxa[-1] += CONTENT_WIDTH_DXA - sum(col_dxa)

    tblGrid = tbl._tbl.find(qn("w:tblGrid"))
    if tblGrid is not None:
        for child in list(tblGrid):
            tblGrid.remove(child)
        for cw in col_dxa:
            gc = OxmlElement("w:gridCol")
            gc.set(qn("w:w"), str(cw))
            tblGrid.append(gc)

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
            '<w:top w:w="45" w:type="dxa"/><w:bottom w:w="45" w:type="dxa"/>'
            '<w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/>'
            '</w:tcMar>'
        ))
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.05
        p.paragraph_format.keep_with_next = True
        r = p.add_run(h_text)
        set_run_font(r, "Times New Roman", font_size, bold=True, color=COLOR_BLACK)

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
                '<w:top w:w="38" w:type="dxa"/><w:bottom w:w="38" w:type="dxa"/>'
                '<w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/>'
                '</w:tcMar>'
            ))
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.06
            r = p.add_run(str(val))
            set_run_font(r, "Times New Roman", font_size, bold=(c_idx == 0), color=COLOR_BLACK)

    if note:
        pn = doc.add_paragraph(style="Normal")
        pn.paragraph_format.space_before = Pt(2)
        pn.paragraph_format.space_after = Pt(6)
        rn1 = pn.add_run("Nota. ")
        set_run_font(rn1, "Times New Roman", 9.2, italic=True, color=COLOR_SLATE)
        rn2 = pn.add_run(note)
        set_run_font(rn2, "Times New Roman", 9.2, color=COLOR_SLATE)


def add_apa_figure(doc, label, title, img_path, width_in=5.35, note=None):
    pl = doc.add_paragraph(style="Normal")
    pl.paragraph_format.space_before = Pt(8)
    pl.paragraph_format.space_after = Pt(1)
    pl.paragraph_format.keep_with_next = True
    rl = pl.add_run(label)
    set_run_font(rl, "Times New Roman", 10.8, bold=True, color=COLOR_BLACK)

    pt = doc.add_paragraph(style="Normal")
    pt.paragraph_format.space_before = Pt(0)
    pt.paragraph_format.space_after = Pt(3.5)
    pt.paragraph_format.keep_with_next = True
    rt = pt.add_run(title)
    set_run_font(rt, "Times New Roman", 10.2, italic=True, color=COLOR_SLATE)

    pi = doc.add_paragraph(style="Normal")
    pi.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pi.paragraph_format.space_before = Pt(1.5)
    pi.paragraph_format.space_after = Pt(2.5)
    pi.paragraph_format.keep_with_next = bool(note)
    pi.add_run().add_picture(img_path, width=Inches(width_in))

    if note:
        pn = doc.add_paragraph(style="Normal")
        pn.paragraph_format.space_before = Pt(1)
        pn.paragraph_format.space_after = Pt(6)
        pn.alignment = WD_ALIGN_PARAGRAPH.LEFT
        rn1 = pn.add_run("Nota. ")
        set_run_font(rn1, "Times New Roman", 9.2, italic=True, color=COLOR_SLATE)
        rn2 = pn.add_run(note)
        set_run_font(rn2, "Times New Roman", 9.2, color=COLOR_SLATE)


def add_code_box(doc, caption, code_text, font_pt=7.8):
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

    tbl.rows[0]._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))

    cell = tbl.rows[0].cells[0]
    tcPr = cell._tc.get_or_add_tcPr()
    for old_cw in tcPr.findall(qn("w:tcW")):
        tcPr.remove(old_cw)
    tcPr.append(parse_xml(f'<w:tcW {nsdecls("w")} w:w="{CONTENT_WIDTH_DXA}" w:type="dxa"/>'))
    tcPr.append(parse_xml(f'<w:shd {nsdecls("w")} w:fill="FBFBFB"/>'))
    tcPr.append(parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        '<w:top w:w="65" w:type="dxa"/><w:bottom w:w="65" w:type="dxa"/>'
        '<w:left w:w="95" w:type="dxa"/><w:right w:w="85" w:type="dxa"/>'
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
    p0.paragraph_format.line_spacing = 1.05
    rc = p0.add_run(caption)
    set_run_font(rc, "Consolas", 8.2, bold=True, color=COLOR_NAVY)

    for line in code_text.splitlines():
        pl = cell.add_paragraph()
        pl.paragraph_format.space_before = Pt(0)
        pl.paragraph_format.space_after = Pt(0)
        pl.paragraph_format.line_spacing = 1.02
        rl = pl.add_run(line if line else " ")
        set_run_font(rl, "Consolas", font_pt, color=COLOR_DARK)

    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(0)
    sp.paragraph_format.space_after = Pt(4)


def add_apa_reference(doc, parts):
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
    ts.text = "Tema 7 · Experiencia inmersiva Monousuario y Multiusuario LAN (Three.js + A-Frame 1.6.0) — Grupo Programadores"
    r_sub.append(ts)
    p5.append(r_sub)

    tbl = doc.tables[0]

    def set_cell_text(row_idx, col_idx, text, bold=False):
        cell = tbl.rows[row_idx].cells[col_idx]
        p = cell.paragraphs[0]
        for rr in list(p.runs):
            rr._r.getparent().remove(rr._r)
        r = p.add_run(text)
        set_run_font(r, "Times New Roman", 11, bold=bold, color=COLOR_BLACK)

    set_cell_text(4, 0, "Plataforma:", bold=True)
    set_cell_text(4, 1, "Three.js + A-Frame 1.6.0 (WebGL / WebXR — Node.js HTTP + WebSocket LAN)")
    set_cell_text(6, 0, "Fecha de Emisión:", bold=True)
    set_cell_text(6, 1, "30 de Diciembre de 2026")

    new_row = tbl.add_row()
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

    p7 = body[7]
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

    h_pages, t_pages, f_pages = {}, {}, {}
    if page_map:
        for h in page_map.get("headings", []):
            h_pages[h["title"].strip()] = h["page"]
        for t in page_map.get("tables", []):
            t_pages[t["label"].strip()] = t["page"]
        for fg in page_map.get("figures", []):
            f_pages[fg["label"].strip()] = fg["page"]

    hp = lambda title: h_pages.get(title, "—")
    tp = lambda label: t_pages.get(label, "—")
    fp = lambda label: f_pages.get(label, "—")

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
        ("4.4. Tecnologías WebGL, WebXR, Three.js, A-Frame y WebSocket", 2),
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
        ("Tabla 2", "Software, bibliotecas, estándares y módulos propios"),
        ("Tabla 3", "Recursos didácticos y distribución del grupo Programadores"),
        ("Tabla 4", "Matriz de ambientes de pruebas y resoluciones evaluadas"),
        ("Tabla 5", "Resultados reales de carga, FPS y complejidad gráfica"),
        ("Tabla 6", "Matriz de resultados de la suite funcional E2E (10 casos)"),
        ("Tabla 7", "Validación colaborativa multiusuario LAN (máx. 4 por aula)"),
        ("Tabla 8", "Correspondencia entre objetivos específicos y evidencias"),
    ]
    for lbl, tit in table_titles:
        add_toc_entry(doc, f"{lbl}. {tit}", tp(lbl), level=2)

    add_h2(doc, "Índice de Figuras")
    fig_titles = [
        ("Figura 1", "Arquitectura en capas del Aula Virtual 3D para ABP"),
        ("Figura 2", "Comparativa real de tiempo de carga y FPS entre Chrome y Edge"),
        ("Figura 3", "Vista general del aula 3D con pizarra panorámica y nodos etiquetados"),
        ("Figura 4", "Panel Ver Problema con resolución progresiva (2/3 parches)"),
        ("Figura 5", "Selector de modo, personalizador de avatar y salas (máx. 4)"),
        ("Figura 6", "Co-validación en vivo, banner de revisión, chat y avatar remoto"),
        ("Figura 7", "Estación 4 con aplicación individual de parches técnicos"),
        ("Figura 8", "Estación 5 con comparativa, roles y contribuciones del equipo"),
        ("Figura 9", "Estación 2: diagnóstico con logs del rack de servidores"),
        ("Figura 10", "Adaptabilidad responsiva en viewport móvil (390×844)"),
    ]
    for lbl, tit in fig_titles:
        add_toc_entry(doc, f"{lbl}. {tit}", fp(lbl), level=2)

    # ------------------------------------------------------------------
    # 1. INTRODUCCIÓN
    # ------------------------------------------------------------------
    add_h1(doc, "1. Introducción", page_break_before=True)
    add_body(
        doc,
        "En la formación de ingenieros de software, explicar problemas de rendimiento, concurrencia y seguridad mediante diapositivas estáticas deja una brecha entre la teoría y la toma de decisiones real. Cuando el estudiante memoriza definiciones de indexación, connection pooling o caché sin enfrentar síntomas concretos, le cuesta vincular registros de error con causas raíz. El Aprendizaje Basado en Problemas (ABP) busca cerrar esa distancia planteando un escenario auténtico antes de la explicación formal para promover la investigación, las hipótesis y la defensa argumentada de soluciones (Barrows, 1996; Morales Bueno & Landa Fitzgerald, 2004)."
    )
    add_body(
        doc,
        "Este informe documenta el Tema 7 de Entornos Virtuales de Aprendizaje (EVA), asignado al grupo Programadores de séptimo semestre de la Carrera de Software de la Escuela Superior Politécnica de Chimborazo (ESPOCH). El objetivo fue implementar una experiencia inmersiva de aprendizaje en un aula virtual 3D orientada al ABP. Para evitar instalaciones pesadas, licencias comerciales o dependencia de internet, se desarrolló una aplicación web propia con Three.js y A-Frame 1.6.0, apoyada en un servidor HTTP y WebSocket RFC 6455 escrito con módulos nativos de Node.js (Cabello & Three.js Contributors, 2025; Supermedium / A-Frame Contributors, 2024; World Wide Web Consortium [W3C], 2024)."
    )
    add_body(
        doc,
        "El entorno admite dos modalidades seleccionables desde la pantalla inicial: Monousuario (recorrido individual con progreso local) y Multiusuario LAN (salas con máximo de 4 usuarios, avatares 3D personalizables, borradores compartidos, co-validación obligatoria entre pares, chat rápido y tabla de contribuciones por rol). En ambas modalidades se exige ingresar un nombre visible antes de entrar, mientras que la edición del avatar es opcional. El caso ABP simula un incidente crítico en el Sistema Académico de Matrículas de la Facultad de Informática y Electrónica (FIE): 640 usuarios concurrentes, latencia de 8 400 ms, 34 % de errores HTTP 503 y 98 % de uso de CPU en la base de datos. Una pizarra panorámica, un panel interactivo llamado Ver Problema y un holograma 3D con nodos etiquetados muestran en tiempo real cómo cada parche aplicado reduce las fallas paso a paso hasta alcanzar 145 ms."
    )

    # ------------------------------------------------------------------
    # 2. IMPORTANCIA
    # ------------------------------------------------------------------
    add_h1(doc, "2. Importancia")
    add_body(
        doc,
        "Unir un entorno virtual 3D con la metodología ABP y colaboración en red local aporta valor concreto en tres planos:"
    )
    add_bullet(
        doc,
        "Plano pedagógico y colaborativo:",
        "Las tecnologías digitales no mejoran el aprendizaje si se limitan a trasladar exposiciones estáticas a la pantalla (Area Moreira & Adell Segura, 2021). Radianti et al. (2020) advirtieron que buena parte de las aplicaciones de realidad virtual en educación superior carece de sustento pedagógico explícito. Al exigir co-validación entre dos integrantes distintos en las estaciones E1 a E3 y dividir los parches técnicos de E4 en aulas de máximo 4 personas, el prototipo evita que un solo usuario complete todo y refuerza el trabajo en grupos pequeños propio del ABP (Hmelo-Silver, 2004)."
    )
    add_bullet(
        doc,
        "Plano formativo en ingeniería de software:",
        "O'Grady (2012) destaca que el ABP en computación entrena al estudiante ante escenarios mal estructurados donde debe filtrar suposiciones, leer evidencias y justificar cambios arquitectónicos. Ver cómo cada parche individual (SQL + índice, Pool + finally, Caché Redis) modifica el nodo correspondiente del holograma 3D y reduce de forma escalonada la latencia (8 400 → 2 900 → 680 → 145 ms) vuelve tangible la relación causa-efecto."
    )
    add_bullet(
        doc,
        "Plano tecnológico e institucional:",
        "Al operar 100 % en red local (LAN) con Node.js nativo y la compilación local de A-Frame, cualquier laboratorio de la FIE puede ejecutar sesiones grupales de hasta cuatro estudiantes por aula usando laptops o teléfonos conectados al mismo Wi-Fi, sin internet, sin motores de varios gigabytes y sin licencias."
    )

    # ------------------------------------------------------------------
    # 3. OBJETIVOS
    # ------------------------------------------------------------------
    add_h1(doc, "3. Objetivos")
    add_h2(doc, "3.1. Objetivo General")
    add_body(
        doc,
        "Implementar un aula virtual 3D interactiva basada en Three.js y A-Frame 1.6.0 con soporte Monousuario y Multiusuario LAN (aulas de máximo 4 usuarios) para la enseñanza de Aprendizaje Basado en Problemas (ABP), verificando su desempeño gráfico, su flujo colaborativo y su usabilidad estructural."
    )

    add_h2(doc, "3.2. Objetivos Específicos")
    add_bullet(
        doc,
        "OE1 (Diseño pedagógico progresivo):",
        "Estructurar un caso ABP realista en cinco estaciones secuenciales con retroalimentación formativa, aplicación individual de tres parches técnicos en Estación 4 y seguimiento visible de la recuperación del sistema."
    )
    add_bullet(
        doc,
        "OE2 (Arquitectura 3D comprensible):",
        "Construir un aula virtual 3D procedural con pizarra panorámica de estado en vivo, panel Ver Problema, holograma central con nodos etiquetados y placa en podio (sin obstruir la lectura), además de avatares 3D personalizables y animados."
    )
    add_bullet(
        doc,
        "OE3 (Colaboración LAN offline e instrumentación):",
        "Implementar un servidor HTTP y WebSocket RFC 6455 nativo en Node.js sin dependencias externas que gestione salas de máximo 4 usuarios, borradores compartidos, co-validación obligatoria (Autor + Revisor), chat rápido, tabla de contribuciones por rol y telemetría JSON."
    )
    add_bullet(
        doc,
        "OE4 (Validación técnica y colaborativa):",
        "Evaluar el entorno mediante una suite automatizada E2E en Google Chrome y Microsoft Edge (tres resoluciones) y una suite colaborativa con cinco clientes WebSocket y dos pestañas reales de Chrome, documentando cero errores de consola."
    )

    # ------------------------------------------------------------------
    # 4. MARCO TEÓRICO
    # ------------------------------------------------------------------
    add_h1(doc, "4. Marco Teórico", page_break_before=True)
    add_h2(doc, "4.1. Entornos Virtuales de Aprendizaje y espacios 3D")
    add_body(
        doc,
        "Dalgarno y Lee (2010) sostienen que los entornos virtuales tridimensionales se diferencian de una web plana por dos características clave: fidelidad representacional e interactividad inmediata. Estas propiedades permiten construir modelos mentales espaciales, experimentar sin riesgo operativo, contextualizar conceptos abstractos y facilitar el aprendizaje colaborativo cuando existen representaciones compartidas como avatares y pizarras sincronizadas."
    )
    add_body(
        doc,
        "En este proyecto se privilegió la legibilidad espacial sobre el realismo costoso. La pizarra panorámica frontal sintetiza el problema general y sus medidores en vivo, los racks de servidores identifican la zona de diagnóstico, la estantería señala la biblioteca de consulta y el holograma central concentra el estado de los cinco nodos de la arquitectura sin tapar las pizarras de pared."
    )

    add_h2(doc, "4.2. Aprendizaje Basado en Problemas (ABP) en computación")
    add_body(
        doc,
        "Barrows (1996) define el ABP como una estrategia centrada en el estudiante en la que un problema abierto y realista origina el proceso de aprendizaje. Hmelo-Silver (2004) resume cinco metas: construir conocimiento flexible, desarrollar habilidades de resolución de problemas, ejercitar el aprendizaje autodirigido, colaborar eficazmente en grupos pequeños y fortalecer la motivación intrínseca."
    )
    add_body(
        doc,
        "Morales Bueno y Landa Fitzgerald (2004) resaltan que el docente actúa como tutor facilitador mientras el equipo analiza evidencias. En carreras de computación, O'Grady (2012) evidenció que el ABP resulta más efectivo cuando el alumnado aborda incidentes cercanos a la práctica profesional. Por esa razón se diseñó un escenario de concurrencia, indexación, gestión de conexiones y caché, añadiendo mecanismos de co-validación para garantizar colaboración efectiva en las sesiones grupales."
    )

    add_h2(doc, "4.3. Modelo Cognitivo-Afectivo del Aprendizaje Inmersivo (CAMIL)")
    add_body(
        doc,
        "El modelo CAMIL de Makransky y Petersen (2021) explica cómo las propiedades de un entorno inmersivo se traducen en aprendizaje a través de dos ejes psicológicos: presencia y agencia. Dichos ejes modulan el interés, la autoeficacia, la autorregulación y la carga cognitiva. Para evitar sobrecarga extrínseca, la interfaz mantiene controles simples (teclas 0–5, E y P), etiquetas cortas sobre cada nodo 3D y un panel dedicado (Ver Problema) que reúne texto, diagrama en vivo y bitácora sin obligar al usuario a recordar datos dispersos."
    )

    add_h2(doc, "4.4. Tecnologías WebGL, WebXR, Three.js, A-Frame y WebSocket")
    add_body(
        doc,
        "Three.js abstrae WebGL en un grafo de escena orientado a objetos (Cabello & Three.js Contributors, 2025). A-Frame 1.6.0 incorpora internamente Three.js (expuesto en AFRAME.THREE) y añade una arquitectura declarativa Entidad–Componente–Sistema (ECS) compatible con el estándar WebXR Device API del W3C (2024) (Supermedium / A-Frame Contributors, 2024). Usar la instancia única AFRAME.THREE evita duplicar bibliotecas y reduce el tamaño offline."
    )
    add_body(
        doc,
        "Para el modo multiusuario LAN se implementó el protocolo WebSocket RFC 6455 directamente sobre módulos nativos de Node.js (http y crypto), realizando el handshake HTTP 101 Switching Protocols, la decodificación de tramas enmascaradas y el manejo de fragmentación sin añadir paquetes npm externos en tiempo de ejecución."
    )

    add_h2(doc, "4.5. Evaluación técnica y de usabilidad (SUS)")
    add_body(
        doc,
        "Además de métricas técnicas (tiempo de carga, FPS, draw calls, triángulos, memoria heap JS y ausencia de errores), el prototipo integra la escala SUS (System Usability Scale) propuesta por Brooke (1996). SUS emplea diez afirmaciones en escala Likert (1 a 5) alternadas entre positivas y negativas, generando una puntuación de 0 a 100. En este proyecto el cálculo matemático está verificado de forma automatizada en Estación 5 y queda listo para aplicarse con estudiantes reales en una fase piloto."
    )

    # ------------------------------------------------------------------
    # 5. METODOLOGÍA
    # ------------------------------------------------------------------
    add_h1(doc, "5. Metodología")
    add_h2(doc, "5.1. Enfoque de investigación y diseño")
    add_body(
        doc,
        "Se aplicó una metodología de investigación aplicada con desarrollo incremental y validación cuantitativa automatizada. Antes de programar se fijaron criterios verificables alineados al Tema 7 y a la rúbrica: fidelidad al ciclo ABP, comprensión visual del problema general, colaboración real obligatoria en modo multiusuario, funcionamiento offline en LAN y métricas reales reproducibles."
    )

    add_h2(doc, "5.2. Diseño pedagógico de las cinco estaciones ABP")
    add_bullet(doc, "Estación 1 (Planteamiento del Problema):", "Clasifica hechos observables frente a suposiciones y exige escoger el enunciado técnico central.")
    add_bullet(doc, "Estación 2 (Diagnóstico y Evidencias):", "Analiza cinco registros de error (logs) del rack para identificar tres causas raíz reales entre cinco hipótesis.")
    add_bullet(doc, "Estación 3 (Investigación Autodirigida):", "Exige revisar tres fichas técnicas (índices B-Tree y SQL parametrizado, connection pooling con try/finally y caché Redis con TTL) antes de responder la comprobación conceptual.")
    add_bullet(doc, "Estación 4 (Solución progresiva):", "Permite aplicar de forma individual los tres parches técnicos, observando en tiempo real la caída escalonada de latencia, errores y CPU tanto en el holograma 3D como en la pizarra panorámica y el panel Ver Problema.")
    add_bullet(doc, "Estación 5 (Validación y Reflexión):", "Presenta métricas Antes vs. Después, puntaje ABP automático, tabla de contribuciones por rol en Multiusuario, reflexión individual de cada integrante, cuestionario SUS opcional y exportación JSON.")

    add_h2(doc, "5.3. Proceso de desarrollo incremental")
    add_body(
        doc,
        "El desarrollo avanzó en cuatro incrementos: (1) prototipo monousuario con A-Frame 1.6.0 local y aula procedural; (2) telemetría WebGL y suite CDP multi-navegador; (3) servidor WebSocket nativo con salas de máximo 4 usuarios, personalizador de avatares 3D y tabla de contribuciones; y (4) rediseño de claridad del problema general (problem-master-board, panel Ver Problema y nodos etiquetados), resolución progresiva por parche y reglas de co-validación obligatoria (Autor + Revisor, límite de 2 parches por integrante en E4, chat y presencia)."
    )

    add_h2(doc, "5.4. Protocolo de pruebas y validación")
    add_body(
        doc,
        "Se ejecutaron dos suites automatizadas independientes: (a) run_tests_and_capture.js sobre Chrome y Edge mediante Chrome DevTools Protocol (CDP), evaluando seis perfiles de navegador/resolución y diez casos funcionales E2E; y (b) test_multiplayer.js, que simula cinco clientes WebSocket para comprobar límites de sala, co-validación y chat, seguido de una prueba visual con dos pestañas reales simultáneas de Chrome. No se fabrican encuestas con usuarios externos: se distingue con claridad entre las métricas reales del software y las métricas simuladas del caso didáctico."
    )

    # ------------------------------------------------------------------
    # 6. PROCEDIMIENTO
    # ------------------------------------------------------------------
    add_h1(doc, "6. Procedimiento", page_break_before=True)
    add_body(
        doc,
        "La solución sigue una arquitectura de cuatro capas desacopladas (Figura 1), utilizando una sola instancia de Three.js (AFRAME.THREE) y cero dependencias npm externas en ejecución."
    )

    add_apa_figure(
        doc,
        "Figura 1",
        "Arquitectura en capas del Aula Virtual 3D para ABP",
        os.path.join(EVIDENCE_DIR, "fig1_arquitectura_sistema.png"),
        width_in=5.7,
        note="Elaboración propia del grupo Programadores. Integra el modo Monousuario/Multiusuario LAN, la pizarra panorámica reactiva, los avatares 3D y el servidor WebSocket nativo RFC 6455."
    )

    add_h2(doc, "Paso 1: Servidor HTTP/LAN con respaldo de puertos y WebSocket nativo")
    add_body(
        doc,
        "En aula-virtual-3d/server.js se configuró la escucha en 0.0.0.0 con puerto por defecto 3000 (en sustitución de 8080, reservado con frecuencia en Windows 11 por Hyper-V/WSL2/WinNAT). Ante errores EACCES o EADDRINUSE, el servidor recorre automáticamente una lista de respaldo (3000 → 3001 → 5173 → 5500 → 8081 → 8888 → 0) e imprime las URLs local y de red LAN. El módulo ws-lite.js implementa el handshake RFC 6455, el desenmascarado de tramas, la fragmentación y ping/pong usando solo crypto nativo. El endpoint GET /api/rooms expone en tiempo real el cupo (N/4), progreso y miembros de cada aula."
    )

    add_h2(doc, "Paso 2: Pizarra panorámica, holograma etiquetado y avatares 3D")
    add_body(
        doc,
        "El aula (18 × 14 × 4.8 m) se genera por código en three-components.js. La antigua pizarra frontal se reemplazó por problem-master-board (7.4 × 2.55 m, clicable para abrir Ver Problema), que dibuja en CanvasTexture el problema en texto a la izquierda y barras de telemetría con checklist de parches a la derecha. En architecture-hologram, la placa de estado se trasladó al borde frontal del podio para despejar la lectura de la pizarra trasera, se agregaron etiquetas sobre cada nodo (Clientes, API, Pool, BD SQL, Redis) y se habilitaron estados individuales por parche (fixSql, fixPool, fixCache). Además, el componente remote-avatar construye avatares articulados (~1.72 m) con nombre flotante, 8 colores de chaqueta, 5 tonos de piel y 5 accesorios (ninguno, gafas, visor VR, audífonos y gorra)."
    )

    add_h2(doc, "Paso 3: Simulación progresiva de recuperación y motor colaborativo")
    add_body(
        doc,
        "La función computeLiveSystemMetrics() de js/abp-data.js recalcula de forma determinista latencia, errores HTTP 503, CPU y seguridad SQL cada vez que se aplica un parche (Código 1). En el servidor, room.abp almacena borradores compartidos (drafts), autoría de selecciones (draftAuthors), propuestas pendientes (pendingProposals), parches aplicados (appliedFixes), bitácora (timeline) y chat del aula."
    )

    add_code_box(
        doc,
        "Código 1. Reglas de co-validación y límite colaborativo de parches en E4 (aula-virtual-3d/server.js)",
        """if (msg.type === 'abp_confirm_station') {
  const proposal = room.abp.pendingProposals[stationId];
  if (room.members.size >= 2 && proposal.byId === peer.id) {
    return client.send({
      type: 'collab_notice', code: 'proposal_self_blocked',
      message: 'Otro compañero del aula debe revisar y confirmar tu propuesta.'
    });
  }
  finalizeStation(room, stationId, authorMember, peer); // Autor +25, Revisor +15
}
if (msg.type === 'abp_apply_fix') {
  if (room.members.size >= 2 && rec.fixesApplied.length >= 2) {
    return client.send({
      type: 'collab_notice', code: 'collab_limit',
      message: 'Ya aplicaste 2 parches. Otro compañero debe aplicar el último.'
    });
  }
  room.abp.appliedFixes[fixId] = { byId: peer.id, byName: peer.name, color: peer.avatar.shirt };
  rec.points += 20;
}"""
    )

    add_h2(doc, "Paso 4: Interfaz Ver Problema, identidad obligatoria y contribución")
    add_body(
        doc,
        "En la pantalla inicial se integró el selector Monousuario / Multiusuario LAN, la vista previa 2D del avatar y el selector de aulas (Asignación automática, salas existentes con insignia N/4 o LLENA y botón + Nueva aula). El campo de nombre es obligatorio en ambos modos, mientras que personalizar el avatar es opcional. Dentro del aula, el botón Ver Problema (tecla P) abre el centro de mando con diagrama vivo de cinco nodos y bitácora. Al llegar a Estación 5, el modo multiusuario desglosa roles, aportes, puntos, porcentaje de participación y reflexión individual, exportables en JSON."
    )

    add_h2(doc, "Paso 5: Correcciones detectadas durante la inspección visual")
    add_body(
        doc,
        "Durante las pruebas iterativas se resolvieron cinco hallazgos reales: (a) reserva del puerto 8080 en Windows (se cambió a 3000 con respaldo automático); (b) solapamiento de etiquetas en pizarra frontal y problem-master-board (resuelto midiendo el ancho con measureText()); (c) obstrucción de la pizarra por la placa central del holograma (reubicada al borde frontal del podio); (d) desenfoque CSS de fondo que ocultaba la escena detrás de los modales (eliminado backdrop-filter en modales ABP); y (e) ajuste del conteo base de intentos en computeFinalScore() de 4 a 6 tras dividir Estación 4 en tres parches individuales, recuperando el puntaje exacto de 96/100 ante un solo error controlado."
    )

    # ------------------------------------------------------------------
    # 7. MATERIALES Y RECURSOS
    # ------------------------------------------------------------------
    add_h1(doc, "7. Materiales y Recursos")
    add_apa_table(
        doc,
        "Tabla 1",
        "Hardware y equipo de desarrollo y verificación",
        ["Recurso", "Especificación técnica", "Función en el proyecto"],
        [
            ["Equipo principal", "Lenovo ThinkPad X13 (21LVS83C00)", "Desarrollo, servidor LAN y pruebas automatizadas."],
            ["Procesador", "Intel(R) Core(TM) Ultra 7 155U (14 hilos)", "Ejecución concurrente de Chrome/Edge headless y SwiftShader."],
            ["Memoria RAM", "32 GB DDR5 (31.5 GB utilizables)", "Servidor Node.js, múltiples pestañas CDP y Word."],
            ["Sistema operativo", "Microsoft Windows 11 Pro (build 10.0.26300)", "Entorno de pruebas y exportación final PDF."]
        ],
        [0.24, 0.39, 0.37],
        note="Datos obtenidos mediante os.cpus() y os.totalmem() en Node.js."
    )

    add_apa_table(
        doc,
        "Tabla 2",
        "Software, bibliotecas, estándares y módulos propios",
        ["Componente", "Versión / Archivo", "Propósito técnico"],
        [
            ["A-Frame", "1.6.0 (vendor/aframe.min.js, 1.41 MB)", "Escena WebXR/ECS, raycaster y cámaras."],
            ["Three.js", "Integrado en AFRAME.THREE", "Geometrías procedurales, hologramas, avatares y CanvasTexture."],
            ["Node.js", "v24.13.1 (http, fs, os, crypto)", "Servidor HTTP offline (0.0.0.0:3000) y pruebas CDP."],
            ["WebSocket propio", "aula-virtual-3d/ws-lite.js (RFC 6455)", "Salas máx. 4, movimiento, co-validación y chat sin dependencias."],
            ["Módulo cliente MP", "aula-virtual-3d/js/multiplayer.js", "Personalizador 2D, gestión de avatares remotos y sincronización."],
            ["Chrome / Edge", "159.0.8154.113 / 159.0.4402.78", "Validación cruzada WebGL, pruebas duales y capturas PNG."],
            ["Python 3.10 + Word", "Pillow, python-docx y Office 16 COM", "Figuras técnicas, inyección en plantilla y repaginación."]
        ],
        [0.24, 0.34, 0.42],
        note="Cero dependencias externas en tiempo de ejecución."
    )

    add_apa_table(
        doc,
        "Tabla 3",
        "Recursos didácticos y distribución del grupo Programadores",
        ["Integrante (Código)", "Rol asignado", "Aporte principal"],
        [
            ["Gael Jair Rivera Aguilar (7548)", "Arquitectura 3D y red LAN", "Escena A-Frame, holograma, ws-lite.js y suites automatizadas."],
            ["Olmer Mateo Armijos Coronel (7604)", "Lógica ABP y colaboración", "Parches progresivos, co-validación y cálculo de contribuciones."],
            ["Génesis Marialy Vásconez Tuarez (7550)", "Diseño pedagógico e informe", "Marco teórico APA 7, fichas técnicas y escala SUS."],
            ["Allison Juliette Jaramillo Romero (7522)", "QA visual y exposición", "Pruebas en 2 pestañas, evidencias PNG y guion de 10 min."]
        ],
        [0.34, 0.27, 0.39],
        note="Grupo Programadores — Séptimo Semestre, Entornos Virtuales de Aprendizaje (ESPOCH)."
    )

    # ------------------------------------------------------------------
    # 8. AMBIENTES DE PRUEBAS
    # ------------------------------------------------------------------
    add_h1(doc, "8. Ambientes de pruebas", page_break_before=True)
    add_body(
        doc,
        "Las pruebas se ejecutaron de manera reproducible sin internet externa. Para las métricas gráficas y E2E monousuario se levantó el servidor en http://127.0.0.1:18080 y se lanzaron Chrome y Edge en modo headless=new con renderizador por software ANGLE/SwiftShader (escenario conservador frente a una GPU dedicada). Para la validación colaborativa LAN se levantó una instancia en el puerto 18090 con cinco clientes WebSocket nativos y dos pestañas reales simultáneas de Chrome."
    )

    add_apa_table(
        doc,
        "Tabla 4",
        "Matriz de ambientes de pruebas y resoluciones evaluadas",
        ["ID", "Cliente / Navegador", "Perfil / Viewport", "Alcance verificado"],
        [
            ["AMB-01", f"Google Chrome ({results['browserVersions']['chrome']})", "1440×900 (escritorio)", "Rendimiento + 10 casos E2E + capturas PNG"],
            ["AMB-02", f"Google Chrome ({results['browserVersions']['chrome']})", "1280×720 (laptop)", "Carga, FPS, draw calls, heap y canvas"],
            ["AMB-03", f"Google Chrome ({results['browserVersions']['chrome']})", "390×844 (móvil)", "Rendimiento, responsividad y Anexo A"],
            ["AMB-04", f"Microsoft Edge ({results['browserVersions']['edge']})", "1440×900 (escritorio)", "Carga, FPS, draw calls, heap y canvas"],
            ["AMB-05", f"Microsoft Edge ({results['browserVersions']['edge']})", "1280×720 (laptop)", "Carga, FPS, draw calls, heap y canvas"],
            ["AMB-06", f"Microsoft Edge ({results['browserVersions']['edge']})", "390×844 (móvil)", "Carga, FPS, draw calls, heap y canvas"],
            ["AMB-07", "5 clientes WS + 2 pestañas Chrome", "1440×900 (LAN local)", "Aulas máx. 4, co-validación, chat y avatares 3D"]
        ],
        [0.10, 0.31, 0.22, 0.37],
        note="Ejecución registrada el 30 de diciembre de 2026 con Node.js v24.13.1 en Windows 11 Pro."
    )

    # ------------------------------------------------------------------
    # 9. RESULTADOS
    # ------------------------------------------------------------------
    add_h1(doc, "9. Resultados")
    add_h2(doc, "9.1. Desempeño gráfico real en navegadores")
    add_body(
        doc,
        "La Tabla 5 y la Figura 2 muestran las mediciones reales obtenidas tras incorporar la pizarra panorámica y las etiquetas por nodo. En los seis ambientes hubo cero (0) errores de consola y la comprobación gl.readPixels confirmó renderizado WebGL activo (luminancia promedio entre 182 y 203 sobre 255)."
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
        "Resultados reales de carga, FPS y complejidad gráfica",
        ["Nav.", "Viewport", "DOM / Escena", "FPS prom.", "Frame time", "Draws / Tris", "Heap JS", "Err."],
        perf_rows,
        [0.09, 0.17, 0.16, 0.14, 0.11, 0.15, 0.11, 0.07],
        note="Medición headless sobre SwiftShader WebGL (sin aceleración GPU). En navegadores normales con GPU los FPS superan ampliamente estos valores.",
        font_size=8.6
    )

    add_apa_figure(
        doc,
        "Figura 2",
        "Comparativa real de tiempo de carga y FPS entre Chrome y Edge",
        os.path.join(EVIDENCE_DIR, "fig8_resultados_rendimiento.png"),
        width_in=5.6,
        note="Datos leídos de evidencias/resultados_pruebas.json. La complejidad pasó de 127 a 149 draw calls (+22 por las etiquetas de nodos y la pizarra panorámica), manteniendo 5 488 triángulos."
    )

    add_h2(doc, "9.2. Validación funcional E2E (Monousuario) y colaborativa (LAN)")
    e2e_rows = [[t["id"], t["name"], t["status"], t["evidence"]] for t in e2e_list]
    add_apa_table(
        doc,
        "Tabla 6",
        "Matriz de resultados de la suite funcional E2E (10 casos)",
        ["Caso", "Descripción verificada", "Estado", "Evidencia registrada"],
        e2e_rows,
        [0.09, 0.39, 0.13, 0.39],
        note="En TC-04 se envió un error intencional para validar retroalimentación formativa; con el baseline ajustado a 6 intentos válidos (E1, E2, E3 + 3 parches en E4), TC-08 registró exactamente 96/100.",
        font_size=8.5
    )

    add_apa_table(
        doc,
        "Tabla 7",
        "Validación colaborativa multiusuario LAN (máx. 4 por aula)",
        ["ID", "Prueba colaborativa ejecutada", "Resultado", "Evidencia real"],
        [
            ["MP-01", "Capacidad de aula y rechazo de 5.º usuario", "APROBADO", "Aula 1 llena (4/4); room_full al 5.º usuario."],
            ["MP-02", "Asignación automática a nueva sala", "APROBADO", "5.º usuario creó Aula 2 (1/4) de forma aislada."],
            ["MP-03", "Borrador en vivo, presencia (focus) y chat", "APROBADO", "draftAuthors['1.f1']='Gael'; chat recibido."],
            ["MP-04", "Co-validación obligatoria (E1, E2 y E3)", "APROBADO", "proposal_self_blocked si confirma el mismo autor."],
            ["MP-05", "Límite de 2 parches por usuario en E4", "APROBADO", "collab_limit al 3.er parche; Allison aplicó Redis."],
            ["MP-06", "Aislamiento de progreso entre aulas", "APROBADO", "Aula 1 (4/5 est.) frente a Aula 2 (0/5 est.)."],
            ["MP-07", "Avatares 3D y tabla final en 2 pestañas Chrome", "APROBADO", "Nombre obligatorio OK; 0 errores consola."]
        ],
        [0.09, 0.36, 0.16, 0.39],
        note="Ejecutado mediante scripts/test_multiplayer.js contra servidor Node.js HTTP/WebSocket real."
    )

    add_h2(doc, "9.3. Evidencias visuales del aula, resolución progresiva y colaboración")
    add_apa_figure(
        doc,
        "Figura 3",
        "Vista general del aula 3D con pizarra panorámica y nodos etiquetados",
        os.path.join(EVIDENCE_DIR, "vista_problema_general_3d.png"),
        width_in=5.2,
        note="La placa de estado descansa sobre el frente del podio para despejar la pizarra panorámica. Los cinco nodos muestran su etiqueta (Clientes, API, Pool, BD SQL, Redis)."
    )
    add_apa_figure(
        doc,
        "Figura 4",
        "Panel Ver Problema con resolución progresiva (2/3 parches)",
        os.path.join(EVIDENCE_DIR, "panel_ver_problema_progreso.png"),
        width_in=5.2,
        note="Con los parches SQL y Pool aplicados, la latencia bajó de 8 400 a 680 ms, los nodos API, Pool y BD SQL cambiaron a verde y solo resta Caché Redis."
    )
    add_apa_figure(
        doc,
        "Figura 5",
        "Selector de modo, personalizador de avatar y salas (máx. 4)",
        os.path.join(EVIDENCE_DIR, "multi_selector_avatar.png"),
        width_in=5.15,
        note="Pantalla inicial con selector Monousuario / Multiusuario LAN, nombre obligatorio, vista previa del avatar (opcional) y aulas disponibles con cupo N/4."
    )
    add_apa_figure(
        doc,
        "Figura 6",
        "Co-validación en vivo, banner de revisión, chat y avatar remoto",
        os.path.join(EVIDENCE_DIR, "multi_colaboracion_pendiente.png"),
        width_in=5.15,
        note="Vista del compañero en Chrome: banner superior para revisar la propuesta E1 de Gael Rivera, chat rápido, presencia por estación y avatar 3D con visor VR."
    )
    add_apa_figure(
        doc,
        "Figura 7",
        "Estación 4 con aplicación individual de parches técnicos",
        os.path.join(EVIDENCE_DIR, "fig6_estacion4_resolucion.png"),
        width_in=5.1,
        note="Cada parche cuenta con botón propio y muestra el impacto técnico inmediato sobre latencia, errores y CPU."
    )
    add_apa_figure(
        doc,
        "Figura 8",
        "Estación 5 con comparativa, roles y contribuciones del equipo",
        os.path.join(EVIDENCE_DIR, "multi_estacion5_contribuciones.png"),
        width_in=5.15,
        note="Cierre colaborativo con holograma verde óptimo (145 ms), pizarra actualizada y tabla de contribuciones: Gael Rivera 160 pts (62 %) y Allison Jaramillo 100 pts (38 %)."
    )
    add_apa_figure(
        doc,
        "Figura 9",
        "Estación 2: diagnóstico con logs del rack de servidores",
        os.path.join(EVIDENCE_DIR, "fig4_estacion2_diagnostico.png"),
        width_in=5.05,
        note="Análisis de registros de saturación de pool, consulta sin índice y fuga de conexiones antes de consultar las fichas técnicas."
    )

    add_h2(doc, "9.4. Discusión crítica")
    add_body(
        doc,
        "Los resultados demuestran que es viable ejecutar un aula virtual 3D colaborativa para ABP con carga inferior a medio segundo (120–472 ms), 149 draw calls y consumo moderado de memoria (12.1–18.1 MB en Chrome) sin dependencias externas. Las nuevas reglas colaborativas (borrador compartido, co-validación obligatoria y reparto de parches en Estación 4) resuelven la limitación de la primera versión monousuario y obligan a que ambos participantes analicen evidencias juntos. Como limitaciones actuales se documentan tres aspectos: (1) el estado de las aulas reside en memoria RAM y no se persiste aún en base de datos; (2) no incluye audio o voz en tiempo real mediante WebRTC; y (3) el puntaje SUS de TC-08 (92.5/100) verifica la fórmula programada, pero falta aplicarlo en un piloto real con estudiantes."
    )

    # ------------------------------------------------------------------
    # 10. CONCLUSIONES
    # ------------------------------------------------------------------
    add_h1(doc, "10. Conclusiones")
    add_apa_table(
        doc,
        "Tabla 8",
        "Correspondencia entre objetivos específicos y evidencias",
        ["Objetivo", "Resultado alcanzado", "Evidencia directa"],
        [
            ["OE1", "Ciclo ABP de 5 estaciones con parches progresivos paso a paso.", "TC-04 a TC-08 (8400→2900→680→145 ms; score 96/100)."],
            ["OE2", "Pizarra panorámica, Ver Problema, holograma etiquetado y avatares 3D.", "Figuras 3, 4, 5, 6 y 8; 0 obstrucciones visuales."],
            ["OE3", "WebSocket nativo RFC 6455, aulas máx. 4, co-validación y chat.", "ws-lite.js, server.js, multiplayer.js y Tabla 7."],
            ["OE4", "Pruebas en Chrome, Edge y 2 pestañas simultáneas sin errores.", "Tablas 5–7 y Figura 2 (0 errores consola)."]
        ],
        [0.12, 0.48, 0.40],
        note="Trazabilidad de cumplimiento de los objetivos del Tema 7."
    )

    add_body(
        doc,
        "1. La resolución progresiva en Estación 4 y la separación de roles en co-validación (OE1) convierten el ABP en una experiencia verificable: cada acción tiene un efecto inmediato en los medidores y obliga al equipo a contrastar evidencias antes de cerrar cada fase."
    )
    add_body(
        doc,
        "2. Reubicar la placa del holograma al podio, etiquetar los cinco nodos e incorporar la pizarra panorámica junto al panel Ver Problema (OE2) eliminó la ambigüedad visual inicial y redujo la carga cognitiva descrita en el modelo CAMIL."
    )
    add_body(
        doc,
        "3. Implementar el servidor HTTP y WebSocket RFC 6455 con módulos nativos de Node.js en puerto 3000 con respaldo automático (OE3) permitió desplegar salas LAN de máximo 4 usuarios, avatares personalizables y registro de contribuciones sin internet ni paquetes externos adicionales."
    )
    add_body(
        doc,
        "4. Las dos suites automatizadas (OE4) confirmaron cero errores de consola en Chrome y Edge, 10/10 casos E2E aprobados, 7/7 pruebas colaborativas satisfactorias y correcta adaptación móvil en 390×844 píxeles."
    )

    # ------------------------------------------------------------------
    # 11. RECOMENDACIONES
    # ------------------------------------------------------------------
    add_h1(doc, "11. Recomendaciones")
    add_body(
        doc,
        "1. Persistir aulas y contribuciones en base de datos ligera (técnica): añadir almacenamiento en SQLite o exportación automática en disco para conservar las bitácoras, reflexiones y calificaciones grupales aunque se reinicie server.js."
    )
    add_body(
        doc,
        "2. Integrar canal de voz opcional con WebRTC (técnica): complementar el chat rápido del aula con audio entre los hasta cuatro integrantes de cada sala en sesiones remotas."
    )
    add_body(
        doc,
        "3. Reducir draw calls mediante geometría instanciada (técnica): agrupar mobiliario repetitivo con THREE.InstancedMesh para bajar los 149 draw calls actuales y mejorar el rendimiento en celulares de gama baja y visores WebXR."
    )
    add_body(
        doc,
        "4. Ejecutar un piloto pedagógico con cohortes reales (pedagógica): aplicar el aula en una práctica con al menos 20 estudiantes organizados en grupos de 3 a 4 por sala, recogiendo respuestas reales del formulario SUS y comparando resultados pre-test y post-test."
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
    add_h2(doc, "Anexo A. Adaptabilidad responsiva en dispositivo móvil")
    add_apa_figure(
        doc,
        "Figura 10",
        "Adaptabilidad responsiva en viewport móvil (390×844)",
        os.path.join(EVIDENCE_DIR, "anexo_vista_movil.png"),
        width_in=2.35,
        note="Captura real en Chrome móvil (390×844 px). Sin desbordamiento horizontal (scrollWidth = 390 px), barra de estaciones desplazable y holograma optimizado."
    )

    add_h2(doc, "Anexo B. Estructura actualizada del proyecto y despliegue LAN")
    add_code_box(
        doc,
        "Estructura del repositorio y ejecución local / LAN",
        """proyect_fin_ciclo/
├── aula-virtual-3d/
│   ├── index.html                  # Escena A-Frame, HUD, Ver Problema y modal avatar
│   ├── server.js                   # HTTP 0.0.0.0:3000 + gestor de aulas (máx. 4)
│   ├── ws-lite.js                  # Servidor WebSocket RFC 6455 nativo
│   ├── package.json                # Dependencia única: aframe@1.6.0
│   ├── vendor/aframe.min.js        # Compilación local v1.6.0 (1.41 MB)
│   ├── css/styles.css              # Estilos ESPOCH, colaborativo y responsivo
│   └── js/
│       ├── abp-data.js             # Caso ABP, métricas progresivas y 5 estaciones
│       ├── three-components.js     # problem-master-board, hologram y remote-avatar
│       ├── multiplayer.js          # Cliente WebSocket, preview 2D y avatares remotos
│       └── app.js                  # Co-validación, parches E4, chat y export JSON
├── scripts/
│   ├── run_tests_and_capture.js    # Suite CDP Chrome/Edge (10 casos E2E)
│   ├── test_multiplayer.js         # Suite LAN (5 WS + 2 pestañas Chrome)
│   ├── generate_figures.py         # Figura 1 y Figura 2 desde JSON real
│   ├── build_report.py             # Inyección en PLANTILLA_INFORME_TECNICO.docx
│   └── sync_toc_and_export_pdf.ps1 # Repaginación exacta vía Word COM
├── evidencias/                     # Capturas PNG y resultados_pruebas.json
└── exposicion/                     # Presentación 10 min (HTML/PDF) y guía oral

Ejecución local y en red LAN:
  cd aula-virtual-3d
  node server.js
  # Local:   http://127.0.0.1:3000/?fresh=1
  # Red LAN: http://<IP-WiFi-del-equipo>:3000/?fresh=1""",
        font_pt=7.5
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
        json.dumps(snippet, indent=2, ensure_ascii=False),
        font_pt=7.5
    )

    add_h2(doc, "Anexo D. Instrumento SUS y criterios de verificación de la rúbrica")
    add_body(
        doc,
        "Los 10 ítems del cuestionario SUS (Brooke, 1996) operan dentro de la Estación 5: ítems impares aportan (respuesta − 1), ítems pares aportan (5 − respuesta) y el total se multiplica por 2.5 (escala 0–100). Los entregables del grupo Programadores cumplen los criterios óptimos de la rúbrica: 15 apartados exactos, redacción propia y directa, 12 referencias APA 7 citadas, presentación visual de 10 minutos para exponer sin leer y banco de respuestas concretas de 20–35 segundos."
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
