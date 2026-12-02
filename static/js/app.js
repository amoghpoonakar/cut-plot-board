const $ = (id) => document.getElementById(id);
const state = {
  // Current CPB StoryVault schema; restoreState also accepts the previous Jakkanna export schema.
  schema: "CPB-storyvault-v1",
  username: "",
  brief: { theme: "", genre: "", characters: "", runtime: "", culture: "" },
  extraNotes: "",
  creativeMode: "collaborative",
  messages: [],
  story: null,
  storyVersions: [],
  approved: false,
  exploration: [],
  step: "name",
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0, requests: 0 }
};

const questions = [
  { key: "theme", label: "theme", prompt: "First, tell me the theme of your film. What central idea, emotion or question do you want the story to explore?" },
  { key: "genre", label: "genre", prompt: "Lovely. What genre are you imagining for this film?" },
  { key: "characters", label: "characters", prompt: "Now tell me about your characters: their names, personalities and relationships with one another. If you don't specify relationships, I'll treat the characters as friends." },
  { key: "runtime", label: "runtime", prompt: "How long do you imagine the film to be? For example, 20 minutes, 90 minutes or 2 hours 30 minutes." },
  { key: "culture", label: "cultural and linguistic context", prompt: "What language and cultural background should influence your film? You can specify a language, region, community, time period or cultural setting. If it is a silent film, mention that too; this is about cultural context, not dialogue writing." }
];

let dbPromise;
let autosaveEnabled = false;
let storyVaultFileHandle = null;
let fileSyncWarningShown = false;
let saveTimer = null;
let busy = false;

function showToast(message) {
  const toast = $("toast"); toast.textContent = message; toast.classList.remove("hidden");
  clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.add("hidden"), 4200);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function addMessage(text, role = "assistant", save = true) {
  // Keep the conversation in StoryVault without requiring the retired chat UI.
  state.messages.push({ role, text, at: new Date().toISOString() });
  if ($("chat")) renderMessage({ role, text });
  if (save) scheduleSave();
}
function renderMessage(msg) {
  const row = document.createElement("div"); row.className = `message ${msg.role}`;
  if (msg.role === "assistant") {
    const avatar = document.createElement("div"); avatar.className = "avatar"; avatar.textContent = "C"; row.appendChild(avatar);
  }
  const bubble = document.createElement("div"); bubble.className = "bubble"; bubble.textContent = msg.text; row.appendChild(bubble);
  $("chat").appendChild(row); $("chat").scrollTop = $("chat").scrollHeight;
}
function renderAllMessages() {
  $("chat").innerHTML = "";
  state.messages.forEach(renderMessage);
}
function setBusy(value) {
  busy = value;
  ["develop-button", "revise-button", "approve-button", "explore-button"].forEach(id => {
    const el = $(id);
    if (el) el.disabled = value || (id === "approve-button" && state.approved);
  });
  const developButton = $("develop-button");
  if (developButton) developButton.innerHTML = value
    ? 'Developing your story <span class="button-spinner" aria-hidden="true"></span>'
    : 'Develop my story <span>→</span>';
}
async function apiPost(url, payload) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await response.json().catch(() => ({ error: "The server returned an unreadable response." }));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}
function updateUsage(usage = {}) {
  for (const k of ["input_tokens", "output_tokens", "total_tokens"]) {
    if (Number.isFinite(usage[k])) state.usage[k] += usage[k];
  }
  state.usage.requests += 1; scheduleSave();
}
function setStep(step) {
  state.step = step;
  // Progress-rail elements belonged to the previous chat layout.
  const map = { interview: 1, developing: 2, review: 3, approved: 4 };
  const active = map[step] || 1;
  for (let i = 1; i <= 4; i++) {
    const rail = $(`rail-${i}`);
    if (rail) rail.classList.toggle("active", i === active);
  }
  const label = $("step-label");
  if (label) label.textContent = step.toUpperCase();
}
function openChat() {
  // The current interface collects all initial ideas on one page.
  showPage("ideas");
}
function beginInterview() {
  setStep("interview");
  addMessage(`Hello ${state.username}! 👋\n\nWant to develop a story for your film? I'll help you turn your idea into a complete cinematic story.\n\nI need five things from you. We'll take them one by one, so there's no rush.\n\n${questions[0].prompt}`);
}
function askCurrentQuestion() {
  const completed = questions.filter(q => state.brief[q.key].trim()).length;
  if (completed < questions.length) addMessage(questions[completed].prompt);
}
function currentQuestion() {
  return questions.find(q => !state.brief[q.key].trim());
}
function handleInterviewAnswer(answer) {
  const q = currentQuestion();
  if (!q) return;
  state.brief[q.key] = answer.trim();
  if (q.key === "characters" && !/\b(relationship|friends?|siblings?|brother|sister|father|mother|wife|husband|lover|partner|enemy|rival|colleague|cousin|uncle|aunt|son|daughter|married|romantic)\b/i.test(answer)) {
    state.brief.relationship_assumption = "Unspecified relationships are assumed to be friendships, as requested by the product rules.";
  }
  scheduleSave();
  const next = currentQuestion();
  if (next) {
    addMessage(next.prompt);
  } else {
    state.step = "extra";
    addMessage("Wonderful. I have all five details.\n\nBefore I develop the story, is there anything specific you'd like to see in your film? You can mention particular events, emotions, character moments, ideas, themes, or anything you want me to incorporate.\n\nThis is completely optional. Type 'No additional notes' if you'd like me to begin with what you've already shared.");
  }
}
async function startDevelopment(extra) {
  state.extraNotes = extra;
  state.step = "developing"; setStep("developing"); setBusy(true);
  addMessage("That's everything I need. Let me develop the story. I'll work on the narrative, characters, conflicts and ending. Give me a moment...");
  scheduleSave();
  try {
    const data = await apiPost("/api/develop", {
      brief: state.brief, extra_notes: state.extraNotes,
      creative_mode: state.creativeMode
    });
    updateUsage(data.usage); state.story = data.story; state.approved = false;
    state.storyVersions = [{ label: "Version 1", story: structuredClone(data.story), at: new Date().toISOString() }];
    state.step = "review"; setStep("review"); renderStory();
    addMessage("The story is ready. Take your time reviewing it. If you'd like anything changed, tell me what you have in mind. You remain the director.");
    $("output-tab").disabled = false; showPage("output");
    scheduleSave();
  } catch (err) {
    addMessage(`I couldn't complete the story yet: ${err.message}\n\nYour answers are still here. You can try again when you're ready.`);
    state.step = "extra"; setStep("interview"); showPage("ideas"); showToast(err.message);
  } finally { setBusy(false); }
}
function textBlock(heading, value) {
  if (!value) return "";
  if (Array.isArray(value)) return `<section class="story-section-block"><h3>${escapeHtml(heading)}</h3><ul>${value.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul></section>`;
  return `<section class="story-section-block"><h3>${escapeHtml(heading)}</h3><p>${escapeHtml(value)}</p></section>`;
}
function renderStory() {
  const s = state.story || {};
  $("story-title").textContent = s.title || "Your story";
  $("story-logline").textContent = s.logline || "";
  const dna = s.story_dna || {}, st = s.story || {};
  let html = "";
  html += textBlock("Story DNA", [
    dna.central_theme && `Central theme: ${dna.central_theme}`,
    dna.thematic_question && `Thematic question: ${dna.thematic_question}`,
    dna.emotional_core && `Emotional core: ${dna.emotional_core}`,
    dna.central_conflict && `Central conflict: ${dna.central_conflict}`,
    dna.what_makes_it_distinctive && `Distinctive element: ${dna.what_makes_it_distinctive}`
  ].filter(Boolean));
  html += textBlock("The world and cultural context", s.world_and_cultural_context);
  if (Array.isArray(s.characters) && s.characters.length) {
    html += `<section class="story-section-block"><h3>Characters and their journeys</h3>${s.characters.map(c => `<div class="character-card"><strong>${escapeHtml(c.name || "Character")} — ${escapeHtml(c.role || "")}</strong><p>${escapeHtml(c.personality || "")}</p><p><b>Motivation:</b> ${escapeHtml(c.motivation || "—")}</p><p><b>Fear / flaw:</b> ${escapeHtml(c.fear_or_flaw || "—")}</p><p><b>Relationships:</b> ${escapeHtml(c.relationships || "—")}</p><p><b>Character arc:</b> ${escapeHtml(c.character_arc || "—")}</p><p><b>Fate:</b> ${escapeHtml(c.fate || "—")}</p></div>`).join("")}</section>`;
  }
  html += textBlock("Act I — The beginning", st.act_one);
  html += textBlock("Act II — The confrontation", st.act_two);
  html += textBlock("Act III — The resolution", st.act_three);
  html += textBlock("Climax", st.climax);
  html += textBlock("Ending", st.ending);
  html += textBlock("Major turning points", s.major_turning_points);
  html += textBlock("Subplots", s.subplots);
  html += textBlock("Timeline and cause-and-effect", s.timeline_and_causality);
  html += textBlock("Foreshadowing and payoffs", s.foreshadowing_and_payoffs);
  html += textBlock("Open threads and intentional ambiguity", s.unresolved_or_intentionally_ambiguous_elements);
  html += textBlock("Creative assumptions", s.creative_assumptions);
  const qr = s.quality_review || {};
  html += textBlock("cut-plot-board's story review — strengths", qr.strengths);
  html += textBlock("Potential weaknesses", qr.potential_weaknesses);
  html += textBlock("Continuity checks", qr.continuity_checks);
  html += textBlock("Suggested improvements", qr.suggested_improvements);
  $("story-content").innerHTML = html || "<p>The story could not be displayed.</p>";
  $("approval-state").textContent = state.approved ? "APPROVED BY DIRECTOR" : "AWAITING YOUR REVIEW";
  $("approve-button").textContent = state.approved ? "Story approved ✓" : "Approve story →";
  $("approve-button").disabled = state.approved;
  $("story-section").classList.remove("hidden");
  $("output-tab").disabled = false;
}
async function reviseStory() {
  const instruction = $("revision-input").value.trim();
  if (!instruction || !state.story) return;
  setBusy(true);
  try {
    const data = await apiPost("/api/revise", {
      brief: state.brief, story: state.story, instruction,
      creative_mode: state.creativeMode
    });
    updateUsage(data.usage);
    state.story = data.story; state.approved = false;
    state.storyVersions.push({ label: `Version ${state.storyVersions.length + 1}`, story: structuredClone(data.story), at: new Date().toISOString() });
    $("revision-input").value = ""; renderStory(); addMessage("I've updated the story based on your note. Please review the new version.");
    scheduleSave();
  } catch (err) { showToast(err.message); }
  finally { setBusy(false); }
}
async function exploreStory() {
  const question = $("explore-input").value.trim();
  if (!question || !state.story) return;
  setBusy(true);
  try {
    const data = await apiPost("/api/explore", {
      brief: state.brief, story: state.story, question,
      creative_mode: state.creativeMode
    });
    updateUsage(data.usage); state.exploration.push({ question, result: data.result, at: new Date().toISOString() });
    $("explore-result").textContent = JSON.stringify(data.result, null, 2);
    $("explore-result").classList.remove("hidden"); scheduleSave();
  } catch (err) { showToast(err.message); }
  finally { setBusy(false); }
}
function approveStory() {
  if (!state.story) return;
  state.approved = true; state.step = "approved"; setStep("approved"); renderStory(); scheduleSave();
  addMessage("Story approved! It's your story now. You can download it, keep your StoryVault backup, or continue exploring ideas whenever you like.");
}
function storySections() {
  const s = state.story || {}, st = s.story || {}, dna = s.story_dna || {}, qr = s.quality_review || {};
  const arr = [];
  const add = (heading, body) => { if (body) arr.push({ heading, body: Array.isArray(body) ? body.map(x => "• " + x).join("\n") : String(body) }); };
  add("Logline", s.logline); add("Story DNA", Object.entries(dna).map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`).join("\n"));
  add("World and cultural context", s.world_and_cultural_context);
  (s.characters || []).forEach(c => add(c.name || "Character", Object.entries(c).filter(([k, v]) => v && k !== "name").map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`).join("\n")));
  add("Act I — The beginning", st.act_one); add("Act II — The confrontation", st.act_two); add("Act III — The resolution", st.act_three);
  add("Climax", st.climax); add("Ending", st.ending); add("Major turning points", s.major_turning_points);
  add("Subplots", s.subplots); add("Timeline and cause-and-effect", s.timeline_and_causality);
  add("Foreshadowing and payoffs", s.foreshadowing_and_payoffs); add("Open threads", s.unresolved_or_intentionally_ambiguous_elements);
  add("Creative assumptions", s.creative_assumptions); add("Story review", Object.entries(qr).map(([k, v]) => `${k.replaceAll("_", " ")}:\n${Array.isArray(v) ? v.map(x => "• " + x).join("\n") : v}`).join("\n\n"));
  return arr;
}
async function downloadPdf(title, sections) {
  try {
    // PDF endpoint returns binary data, so fetch it as a Blob.
    const response = await fetch("/api/export/pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, sections }) });
    if (!response.ok) throw new Error("PDF export failed.");
    const blob = await response.blob(); const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = (title || "cut-plot-board").toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".pdf"; a.click();
    URL.revokeObjectURL(url); showToast("Your PDF is ready.");
  } catch (err) { showToast(err.message); }
}
function conversationSections() {
  return state.messages.map((m, i) => ({ heading: `${m.role === "user" ? state.username : "cut-plot-board"} · ${i + 1}`, body: m.text }));
}
function backupObject() {
  return { ...state, exportedAt: new Date().toISOString(), product: "cut-plot-board StoryVault" };
}
function downloadJson() {
  const blob = new Blob([JSON.stringify(backupObject(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = `cut_plot_board_storyvault_${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url);
}
function openDb() {
  if (!("indexedDB" in window)) return Promise.reject(new Error("IndexedDB unavailable"));
  if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open("cut-plot-boardStoryVault", 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains("sessions")) req.result.createObjectStore("sessions") };
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
  return dbPromise;
}
async function dbPut(key, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("sessions", "readwrite"); tx.objectStore("sessions").put(value, key);
    tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
  });
}
async function dbGet(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("sessions", "readonly"); const req = tx.objectStore("sessions").get(key);
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
async function writeStoryVaultFile() {
  if (!storyVaultFileHandle) return;
  const writable = await storyVaultFileHandle.createWritable();
  await writable.write(new Blob([JSON.stringify(backupObject(), null, 2)], { type: "application/json" }));
  await writable.close();
}
function scheduleSave() {
  state.updatedAt = new Date().toISOString();
  if (!autosaveEnabled) return;
  clearTimeout(saveTimer); saveTimer = setTimeout(async () => {
    try {
      const snapshot = backupObject();
      await dbPut("current", snapshot);
      if (storyVaultFileHandle) {
        try { await writeStoryVaultFile(); fileSyncWarningShown = false; }
        catch (err) {
          if (!fileSyncWarningShown) {
            fileSyncWarningShown = true;
            showToast("Browser backup is saved, but file access needs permission. Turn Autosave off and on to reconnect the file.");
          }
        }
      }
    } catch { showToast("Autosave unavailable. Download a backup from StoryVault."); }
  }, 350);
}
async function setAutosave(enabled) {
  if (!enabled) {
    autosaveEnabled = false;
    // Legacy preference key retained to preserve the existing Autosave setting.
    localStorage.setItem("CPB_autosave", "no");
    showToast("Autosave disabled. Your existing StoryVault file is unchanged.");
    return;
  }

  // The file picker must be opened directly from this user click. Supported in
  // Chromium browsers (Chrome/Edge) on localhost or HTTPS.
  if (!window.showSaveFilePicker) {
    autosaveEnabled = false;
    $("autosave-toggle").checked = false;
    localStorage.setItem("CPB_autosave", "no");
    showToast("File autosave needs Chrome or Edge. Browser-only autosave was not enabled.");
    return;
  }
  try {
    storyVaultFileHandle = await window.showSaveFilePicker({
      suggestedName: "cut-plot-board_StoryVault.json",
      types: [{ description: "cut-plot-board StoryVault backup", accept: { "application/json": [".json"] } }]
    });
    autosaveEnabled = true;
    localStorage.setItem("CPB_autosave", "yes");
    await dbPut("file-handle", storyVaultFileHandle);
    await dbPut("current", backupObject());
    await writeStoryVaultFile();
    showToast("StoryVault connected. Your conversations will autosave to the selected file.");
  } catch (err) {
    autosaveEnabled = false;
    storyVaultFileHandle = null;
    $("autosave-toggle").checked = false;
    localStorage.setItem("CPB_autosave", "no");
    if (err && err.name === "AbortError") showToast("File selection cancelled. Autosave remains off.");
    else showToast(err?.message || "Could not connect the StoryVault file. Try again in Chrome or Edge.");
  }
}
function restoreState(saved) {
  const supportedSchemas = new Set(["CPB-storyvault-v1", "jakkanna-storyvault-v1"]);
  if (!saved || !supportedSchemas.has(saved.schema)) throw new Error("This doesn't look like a valid CUT-PLOT-BOARD StoryVault backup.");
  Object.assign(state, saved);
  // Normalize imported legacy backups to the current CPB schema.
  state.schema = "CPB-storyvault-v1";
  if ($("chat")) renderAllMessages();
  if (state.story) { renderStory(); $("story-section").classList.remove("hidden"); $("output-tab").disabled = false; showPage("output"); }
  else {
    $("username").value = state.username || "";
    for (const key of ["theme", "genre", "characters", "runtime", "culture"]) $(key).value = (state.brief && state.brief[key]) || "";
    $("extra-notes").value = state.extraNotes || "";
    showPage("ideas");
  }
  setStep(state.step || "interview");
  if ($("creative-mode")) $("creative-mode").value = state.creativeMode || "collaborative";
  scheduleSave();
  showToast("Your cut-plot-board session has been restored.");
}
async function checkStatus() {
  const badge = $("api-status");
  if (!badge) return;
  badge.classList.remove("offline");
  badge.innerHTML = '<i></i> CHECKING ENGINE';
  try {
    const r = await fetch("/api/status", { cache: "no-store" });
    if (!r.ok) throw new Error(`Status check failed (${r.status})`);
    const d = await r.json();
    badge.innerHTML = d.configured
      ? '<i></i>Connected and Online'
      : '<i></i>Internal Issue';
    badge.classList.toggle("offline", !d.configured);
  } catch (err) {
    badge.textContent = "ENGINE UNAVAILABLE";
    badge.classList.add("offline");
    console.error("cut-plot-board engine status check failed:", err);
  }
}
function showPage(which) {
  const ideas = which === "ideas";
  $("ideas-page").classList.toggle("hidden", !ideas);
  $("output-page").classList.toggle("hidden", ideas);
  $("ideas-tab").classList.toggle("active", ideas);
  $("output-tab").classList.toggle("active", !ideas);
  $("ideas-tab").setAttribute("aria-current", ideas ? "page" : "false");
  $("output-tab").setAttribute("aria-current", ideas ? "false" : "page");
  if (!ideas) window.scrollTo({ top: 0, behavior: "smooth" });
}
$("ideas-form").addEventListener("submit", e => {
  e.preventDefault(); if (busy) return;
  state.username = $("username").value.trim();
  state.brief = { theme: $("theme").value.trim(), genre: $("genre").value.trim(), characters: $("characters").value.trim(), runtime: $("runtime").value.trim(), culture: $("culture").value.trim() };
  state.extraNotes = $("extra-notes").value.trim();
  state.messages = [];
  scheduleSave();
  startDevelopment(state.extraNotes);
});
$("ideas-tab").addEventListener("click", () => showPage("ideas"));
$("output-tab").addEventListener("click", () => { if (state.story) showPage("output"); });
$("back-to-ideas").addEventListener("click", () => showPage("ideas"));
$("edit-ideas-bottom").addEventListener("click", () => showPage("ideas"));
$("revise-button").addEventListener("click", reviseStory);
$("approve-button").addEventListener("click", approveStory);
$("explore-button").addEventListener("click", exploreStory);
$("story-pdf").addEventListener("click", () => downloadPdf(state.story?.title || "cut-plot-board Story", storySections()));
$("conversation-pdf").addEventListener("click", () => downloadPdf("cut-plot-board Conversation", conversationSections()));
$("json-export").addEventListener("click", downloadJson);
$("vault-button").addEventListener("click", () => $("vault-modal").classList.remove("hidden"));
$("vault-close").addEventListener("click", () => $("vault-modal").classList.add("hidden"));
$("autosave-toggle").addEventListener("change", e => setAutosave(e.target.checked));
$("creative-mode").addEventListener("change", e => { state.creativeMode = e.target.value; scheduleSave(); showToast(`Creative freedom set to ${e.target.options[e.target.selectedIndex].text}.`); });
$("vault-download").addEventListener("click", downloadJson);
$("vault-import").addEventListener("change", async e => {
  const file = e.target.files[0]; if (!file) return;
  try { const data = JSON.parse(await file.text()); restoreState(data); $("vault-modal").classList.add("hidden"); }
  catch (err) { showToast(err.message || "Could not import this backup."); }
  e.target.value = "";
});
(async function init() {
  await checkStatus();
  autosaveEnabled = localStorage.getItem("CPB_autosave") === "yes";
  $("autosave-toggle").checked = autosaveEnabled;
  if (autosaveEnabled) {
    try {
      const saved = await dbGet("current");
      if (saved) { restoreState(saved); }
      storyVaultFileHandle = await dbGet("file-handle");
      if (storyVaultFileHandle) {
        const permission = await storyVaultFileHandle.queryPermission({ mode: "readwrite" });
        if (permission !== "granted") storyVaultFileHandle = null;
      }
      if (!storyVaultFileHandle && $("autosave-indicator")) {
        $("autosave-indicator").textContent = "StoryVault · browser backup active; reconnect file to sync";
      }
    } catch { $("autosave-toggle").checked = false; autosaveEnabled = false; }
  }
})();
