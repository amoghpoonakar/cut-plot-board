# CUT-PLOT-BOARD (CPB) V1 — Groq Edition

CUT-PLOT-BOARD (CPB) is an AI-assisted movie-story development tool. It helps a user turn a rough film idea into a detailed story. It develops **stories only**; it does not write screenplays, shooting scripts, dialogue, camera directions, or shot lists.

## AI provider

This build uses **GroqCloud** through the official Python SDK.

- Default model: `openai/gpt-oss-120b`
- Alternative model: `openai/gpt-oss-20b`
- API key variable: `GROQ_API_KEY`
- Model variable: `GROQ_MODEL`
- API docs: https://console.groq.com/docs
- Create a key: https://console.groq.com/keys

The default is a free-tier model selection, not a promise of unlimited free usage. Groq applies account/model rate and token limits; check the current limits shown in your Groq Console. Long story responses may hit token-per-minute or daily limits. The alternative 20B model must be selected manually in `.env`; automatic failover is not enabled.

## Features

- Sequential five-question interview: theme, genre, characters, runtime, and cultural/linguistic context.
- Optional creative notes after the five required inputs.
- Three Creative Freedom modes: Strict, Collaborative, and Exploratory.
- Detailed story development with three-act structure, character arcs, conflicts, turning points, climax, resolution, subplots, chronology, foreshadowing, and quality review.
- Story revision and optional What-If exploration.
- Browser-side StoryVault with IndexedDB autosave when enabled, JSON export/import, and PDF export.
- No login and no server-side conversation database.

## Requirements

- Windows 10/11
- Python 3.11 or 3.12 (64-bit recommended)
- Visual Studio Code or another terminal
- A Groq API key

## Windows setup

### 1. Create and activate a virtual environment

In VS Code, open the project folder and choose Terminal → New Terminal. In PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If you installed Python 3.11, use `py -3.11` instead. If PowerShell blocks activation, switch the terminal profile to Command Prompt and run:

```bat
py -3.12 -m venv .venv
.venv\Scripts\activate.bat
```

### 2. Install dependencies

With `(.venv)` visible:

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### 3. Configure Groq

Create a key at https://console.groq.com/keys. In the project terminal:

```powershell
Copy-Item .env.example .env
```

Open `.env` and replace the placeholder:

```env
GROQ_API_KEY=your_actual_groq_key
GROQ_MODEL=openai/gpt-oss-120b
```

Save the file. Do not add quotes or spaces around the equals sign. Never paste the key into chat, screenshots, frontend JavaScript, or GitHub. The `.gitignore` excludes `.env`.

### 4. Run

```powershell
python app.py
```

Keep the terminal open and visit http://127.0.0.1:5000.

Stop the server with `Ctrl+C`.

### 5. Verify

- http://127.0.0.1:5000/health should return `{"status":"ok"}`.
- http://127.0.0.1:5000/api/status should show `"configured": true`, `"provider": "Groq"`, and the selected model.

`configured: true` only confirms that a non-empty key was detected. It does not verify the key, model access, or available quota. Run a small story-generation test to confirm the full API call.

## Model selection

Default:

```env
GROQ_MODEL=openai/gpt-oss-120b
```

Alternative:

```env
GROQ_MODEL=openai/gpt-oss-20b
```

Change `.env` and restart the Flask process to apply the setting. The smaller model is not selected automatically if the primary model fails.

GPT-OSS uses reasoning tokens as part of the completion budget. cut-plot-board sets `REASONING_EFFORT=medium` by default. If generations run into output/token limits, try `REASONING_EFFORT=low` and/or adjust `MAX_OUTPUT_TOKENS` while staying within your account's free limits.

## Troubleshooting

- `configured: false`: confirm `.env` is in the same folder as `app.py` and the variable is spelled `GROQ_API_KEY`.
- `401` / `403`: check that the key is active and correctly copied.
- `404`: verify `GROQ_MODEL` in Groq Console.
- `429`: rate/token quota exceeded; wait for reset, check Groq Console limits, or switch to `openai/gpt-oss-20b`.
- Port 5000 already in use: stop the other local server or set `PORT=5001` in `.env` and restart.
- If generation fails, read the Flask terminal. Provider exceptions are logged there; never share secret-bearing environment values.

## Privacy and data handling

There is no login and no server-side conversation database in this V1. Browser autosave uses local IndexedDB when enabled. Story prompts and story content are sent to Groq to generate responses. Review Groq's current terms and privacy documentation before submitting confidential or sensitive material; do not assume provider-side zero retention.

## Exports and known limitations

- Story PDF and JSON backup are supported.
- JSON preserves Unicode text. The bundled PDF font may not render every complex script (including some Indic scripts) correctly.
- A downloaded JSON backup is user-controlled; browser autosave is local to that browser profile.


## Interface
The interface presents all five initial story inputs and optional creative notes together on the Initial Ideas page. Generated stories appear on a separate Your Story page, with top navigation to return to Initial Ideas. The visual theme uses a dark sci-fi HUD design with cyan and blue accents.

## StoryVault autosave
When the user enables Autosave, supported Chromium browsers (Chrome and Edge) on localhost or HTTPS prompt the user to choose a JSON file. CPB then updates that selected file as the session changes, while keeping a browser-side IndexedDB backup. If file access is unavailable or permission is revoked, the browser backup remains the fallback. The user must grant file access; browsers do not allow silent arbitrary file writes.

The JSON importer accepts both the current `CPB-storyvault-v1` schema and the previous `jakkanna-storyvault-v1` schema, then normalizes imported data to the current CPB schema.

## Render deployment
- Build command: `pip install -r requirements.txt`
- Start command: `gunicorn --bind 0.0.0.0:$PORT app:app`
- Add `GROQ_API_KEY` and `GROQ_MODEL` as Render environment variables. Do not upload `.env`.
- The Render service needs outbound access to Groq's API.
