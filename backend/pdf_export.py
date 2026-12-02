from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, KeepTogether
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.enums import TA_LEFT
import os
import reportlab

def _register_font():
    font_dir = os.path.join(os.path.dirname(reportlab.__file__), "fonts")
    regular = os.path.join(font_dir, "Vera.ttf")
    bold = os.path.join(font_dir, "VeraBd.ttf")
    if os.path.exists(regular):
        try:
            pdfmetrics.registerFont(TTFont("cut-plot-board", regular))
            if os.path.exists(bold):
                pdfmetrics.registerFont(TTFont("cut-plot-board-Bold", bold))
            return "cut-plot-board", "cut-plot-board-Bold" if os.path.exists(bold) else "cut-plot-board"
        except Exception:
            pass
    return "Helvetica", "Helvetica-Bold"

def build_pdf(title, sections):
    buffer = BytesIO()
    regular, bold = _register_font()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=20*mm, leftMargin=20*mm,
        topMargin=20*mm, bottomMargin=20*mm,
        title=title, author="cut-plot-board"
    )
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="JTitle", parent=styles["Title"], fontName=bold,
        fontSize=23, leading=28, textColor=colors.HexColor("#B88A43"),
        alignment=TA_LEFT, spaceAfter=14
    ))
    styles.add(ParagraphStyle(
        name="JHeading", parent=styles["Heading2"], fontName=bold,
        fontSize=13, leading=17, textColor=colors.HexColor("#9A7136"),
        spaceBefore=13, spaceAfter=6
    ))
    styles.add(ParagraphStyle(
        name="JBody", parent=styles["BodyText"], fontName=regular,
        fontSize=9.5, leading=14, textColor=colors.HexColor("#262626"),
        spaceAfter=7, wordWrap="CJK"
    ))
    story = [Paragraph(_escape(title), styles["JTitle"])]
    for section in sections:
        heading = str(section.get("heading", "")).strip()
        body = str(section.get("body", "")).strip()
        if heading:
            story.append(Paragraph(_escape(heading), styles["JHeading"]))
        if body:
            for paragraph in body.split("\n"):
                paragraph = paragraph.strip()
                if paragraph:
                    story.append(Paragraph(_escape(paragraph), styles["JBody"]))
    doc.build(story)
    return buffer.getvalue()

def _escape(text):
    return (str(text).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace("\n", "<br/>"))
