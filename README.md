# CUT-PLOT-BOARD (CPB)

### From a raw idea to a complete cinematic story.

**CUT-PLOT-BOARD** is an AI-powered movie story development assistant designed to help filmmakers, aspiring directors, writers and creative thinkers transform rough ideas into detailed, structured movie stories.

You bring the idea. CPB helps shape the story.

<p align="center">

**Live Website:** https://cut-plot-board.onrender.com

**GitHub Repository:** https://github.com/amoghpoonakar/cut-plot-board

</p>

---

## About the Project

Every great film begins with an idea.

But turning that idea into a compelling movie story requires much more than a concept. It requires characters, motivations, conflicts, emotional depth, turning points, narrative structure and a satisfying resolution.

CUT-PLOT-BOARD was created to make this creative development process easier.

Instead of overwhelming users with complicated writing tools, CPB follows a simple, guided approach. It collects the essential elements of a movie idea and uses a Large Language Model (LLM) to develop them into a detailed cinematic story.

**CPB focuses on story development, not screenplay writing.**

It helps develop the narrative foundation of a film without generating shooting scripts, camera directions, shot lists or screenplay formatting.

---

## Core Features

### 1. Guided Story Development

CPB collects five essential elements before developing a story:

- **Theme:** The central idea, emotion or question behind the film.
- **Genre:** The cinematic genre and storytelling direction.
- **Characters:** Character names, personalities and relationships.
- **Runtime:** The intended duration of the film.
- **Cultural & Linguistic Context:** The language, region, community, traditions and cultural environment influencing the story.

Users can also provide additional creative notes to guide the development process.

### 2. AI-Powered Story Generation

CPB transforms the collected inputs into a detailed movie story with elements such as:

- Story premise and logline
- Central theme and thematic question
- Emotional core and central conflict
- Character profiles and character arcs
- Three-act story structure
- Major turning points
- Climax and resolution
- Subplots
- Timeline and cause-and-effect
- Foreshadowing and narrative payoffs
- Creative assumptions
- Story quality review

The generated story is designed to provide a strong narrative foundation rather than a simple synopsis.

### 3. Creative Freedom Modes

Users can choose how much creative flexibility they want from the AI:

- **Strict:** Follow the user's creative direction closely.
- **Collaborative:** Balance the user's ideas with AI suggestions. (Default)
- **Exploratory:** Allow greater creative exploration and alternative possibilities.

### 4. Story Revision

The first generated story is not necessarily the final one.

Users can request revisions, refine characters, modify conflicts, explore different narrative directions and improve the overall story.

CPB maintains story versions so users can follow the development of their narrative.

### 5. What-If Exploration

Users can explore alternative creative possibilities and examine how different decisions could affect the story.

This helps writers experiment with narrative possibilities without immediately changing their approved story.

### 6. StoryVault — Local Autosave

StoryVault helps preserve creative work.

Features include:

- Browser-based local storage using IndexedDB.
- Optional file-based autosave.
- Automatic synchronization to a user-selected JSON file on supported browsers.
- JSON backup export.
- JSON backup import.
- Conversation and story preservation.

Users can select a local JSON file through the browser's file picker. Once permission is granted, CPB can automatically update the selected file as the session changes.

**Important:** StoryVault is designed for local storage. CPB does not require a server-side conversation database.

### 7. Export Options

Users can export their work in different formats:

- **Story PDF:** Export the developed movie story.
- **Conversation PDF:** Preserve the conversation history.
- **JSON Backup:** Export the complete StoryVault session.

JSON backups preserve structured data and Unicode text.

---

## User Experience

CPB follows a simple creative workflow:

1. Enter the initial movie idea.
2. Provide the five essential story details.
3. Add optional creative notes.
4. Choose a creative freedom mode.
5. Generate the movie story.
6. Review and revise the result.
7. Approve the story or explore further.
8. Export and preserve the work.

The interface separates the initial idea submission from the generated story, keeping the experience focused and straightforward.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| Python | Backend application |
| Flask | Web framework and API routes |
| Groq API | LLM inference |
| OpenAI GPT-OSS 120B | Default AI model |
| HTML5 | Application structure |
| CSS3 | Responsive HUD / Sci-Fi interface |
| JavaScript | Frontend interactions and application logic |
| IndexedDB | Local browser storage |
| File System Access API | User-selected file autosave |
| ReportLab | PDF generation |
| Gunicorn | Production WSGI server |
| Render | Cloud deployment |
| Git & GitHub | Version control and source hosting |

---

## Architecture

CPB follows a frontend-backend architecture.

**Frontend**
- Collects user inputs.
- Displays generated stories.
- Handles revisions and exploration.
- Manages StoryVault and exports.

**Backend**
- Receives requests from the frontend.
- Validates and processes story inputs.
- Communicates with the Groq API.
- Generates and revises story content.
- Handles PDF exports.

**AI Layer**
- Uses Groq for model inference.
- Uses GPT-OSS 120B as the default model.
- Separates creative story generation from deterministic application operations.

**Local Storage Layer**
- Uses IndexedDB for browser-side persistence.
- Uses the browser's File System Access API for optional file synchronization.
- Supports JSON import and export.

---

## Project Structure

```text
CUT-PLOT-BOARD/
│
├── backend/
│   ├── ai.py
│   ├── prompts.py
│   └── pdf_export.py
│
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
│
├── templates/
│   └── index.html
│
├── app.py
├── config.py
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
└── START_HERE.txt
```

---

## Installation & Local Setup

### Prerequisites

- Python 3.10 or newer.
- Git.
- A Groq API key.
- A modern web browser (Chrome or Edge recommended for file-based autosave).

### 1. Clone the repository

```bash
git clone https://github.com/amoghpoonakar/cut-plot-board.git
```

```bash
cd cut-plot-board
```

### 2. Create a virtual environment

**Windows:**

```bash
py -m venv .venv
```

Activate it:

```powershell
.\.venv\Scripts\Activate.ps1
```

**macOS / Linux:**

```bash
python3 -m venv .venv
```

```bash
source .venv/bin/activate
```

### 3. Upgrade pip

```bash
python -m pip install --upgrade pip
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

### 5. Configure environment variables

Create a `.env` file in the project's root directory.

You can copy the example file:

```bash
# Windows PowerShell
Copy-Item .env.example .env
```

Configure your Groq credentials:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Add any additional configuration variables required by your `.env.example`.

**Never upload your actual `.env` file or API key to GitHub.**

### 6. Start the application

```bash
python app.py
```

Open your browser:

```text
http://127.0.0.1:5000
```

You should now be able to use CUT-PLOT-BOARD locally.

---

## API Configuration

CPB currently uses the Groq API for AI-powered story development.

**Default model:**

```text
openai/gpt-oss-120b
```

The model can be configured through the `GROQ_MODEL` environment variable.

A valid Groq API key is required for AI-powered operations. API availability and usage limits depend on the provider and account.

---

## Deployment

CUT-PLOT-BOARD is deployed using **Render**.

**Live Application:**

https://cut-plot-board.onrender.com

### Deployment Configuration

| Setting | Value |
|---|---|
| Platform | Render |
| Service Type | Web Service |
| Runtime | Python 3 |
| Branch | main |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `gunicorn app:app` |

Configure the required environment variables in the Render dashboard:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Render automatically provides the `PORT` environment variable. The application must listen on the port provided by the hosting platform.

The free Render instance may spin down after inactivity, which can cause a delay on the first request.

---

## Privacy & Data Handling

CPB is designed around local-first conversation storage.

- No user login or account registration is required.
- No application-level server-side conversation database is required.
- StoryVault stores session data in the user's browser and can optionally synchronize it to a user-selected local JSON file.
- The Groq API receives the prompts and story content needed to generate responses.
- The Groq API key must remain on the backend and must never be exposed in frontend JavaScript.

**Note:** Local browser storage is device- and browser-specific. Clearing browser data can remove locally stored sessions. Users should export JSON backups to preserve important work.

---

## Future Possibilities

Potential future directions for CUT-PLOT-BOARD include:

- More AI model providers.
- Improved story consistency analysis.
- Advanced character relationship mapping.
- More detailed narrative exploration.
- Expanded export formats.
- Improved story version comparison.
- Additional creative development tools.

These are potential enhancements, not necessarily features currently implemented.

---

## Contributing

Suggestions, bug reports and feature ideas are welcome.

If you would like to contribute:

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your implementation.
5. Submit a pull request.

For major feature changes, consider opening an issue first to discuss the proposed direction.

---

## Author

**Amogh Poonakar**

Creator and developer of CUT-PLOT-BOARD.

- GitHub: https://github.com/amoghpoonakar
- Project Repository: https://github.com/amoghpoonakar/cut-plot-board
- Live Application: https://cut-plot-board.onrender.com

---

## License

No open-source license has been specified yet. Unless a license is added to the repository, the project remains under its default copyright protection.

---

<p align="center">

### Every film begins with an idea.
### Let's give that idea a story.

**CUT-PLOT-BOARD — From thought to story.**

</p>
