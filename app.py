import os
from io import BytesIO
from dotenv import load_dotenv

# Load .env BEFORE importing modules that read configuration at import time.
load_dotenv()

from flask import Flask, render_template, request, jsonify, send_file
from backend.ai import CutPlotBoardAI, AIConfigurationError, AIProviderError
from backend.pdf_export import build_pdf

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 3 * 1024 * 1024
ai = CutPlotBoardAI()

@app.get("/")
def index():
    return render_template("index.html")

@app.get("/api/status")
def status():
    return jsonify({"configured": ai.is_configured, "model": ai.model_name, "provider": "Groq"})

def read_payload():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        raise ValueError("Invalid request.")
    return data

@app.post("/api/develop")
def develop():
    try:
        data = read_payload()
        brief = data.get("brief") or {}
        required = ["theme", "genre", "characters", "runtime", "culture"]
        missing = [key for key in required if not str(brief.get(key, "")).strip()]
        if missing:
            return jsonify(error="Please complete all five required details."), 400
        result, usage = ai.develop_story(brief, data.get("creative_mode", "collaborative"), data.get("extra_notes", ""))
        return jsonify(story=result, usage=usage)
    except AIConfigurationError as exc:
        return jsonify(error=str(exc)), 503
    except AIProviderError as exc:
        return jsonify(error=str(exc)), 502
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    except Exception:
        app.logger.exception("Unexpected story development error")
        return jsonify(error="Something unexpected happened. Check the Flask terminal for diagnostic details."), 500

@app.post("/api/revise")
def revise():
    try:
        data = read_payload()
        story = data.get("story")
        instruction = str(data.get("instruction", "")).strip()
        if not story or not instruction:
            return jsonify(error="A story and revision instruction are required."), 400
        result, usage = ai.revise_story(data.get("brief") or {}, story, instruction, data.get("creative_mode", "collaborative"))
        return jsonify(story=result, usage=usage)
    except AIConfigurationError as exc:
        return jsonify(error=str(exc)), 503
    except AIProviderError as exc:
        return jsonify(error=str(exc)), 502
    except Exception:
        app.logger.exception("Unexpected revision error")
        return jsonify(error="Revision failed. Check the Flask terminal for diagnostic details. Your previous story is unchanged."), 500

@app.post("/api/explore")
def explore():
    try:
        data = read_payload()
        story = data.get("story")
        question = str(data.get("question", "")).strip()
        if not story or not question:
            return jsonify(error="A story and an exploration question are required."), 400
        result, usage = ai.explore_story(data.get("brief") or {}, story, question, data.get("creative_mode", "collaborative"))
        return jsonify(result=result, usage=usage)
    except AIConfigurationError as exc:
        return jsonify(error=str(exc)), 503
    except AIProviderError as exc:
        return jsonify(error=str(exc)), 502
    except Exception:
        app.logger.exception("Unexpected exploration error")
        return jsonify(error="Exploration failed. Check the Flask terminal for diagnostic details."), 500

@app.post("/api/export/pdf")
def export_pdf():
    data = read_payload()
    title = str(data.get("title") or "cut-plot-board Story")
    sections = data.get("sections") or []
    if not isinstance(sections, list):
        return jsonify(error="Invalid export content."), 400
    return send_file(BytesIO(build_pdf(title, sections)), mimetype="application/pdf", as_attachment=True, download_name="cut_plot_board_story.pdf")

@app.get("/health")
def health():
    return jsonify(status="ok")

if __name__ == "__main__":
    debug = os.getenv("FLASK_DEBUG", "0") == "1"
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", "5000")), debug=debug)
