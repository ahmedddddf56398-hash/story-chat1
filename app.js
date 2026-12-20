/* ========= قاعدة البيانات المحلية IndexedDB ========= */
const DB_NAME = "StoryChatDB";
const DB_VERSION = 1;
let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains("settings")) d.createObjectStore("settings", { keyPath: "key" });
      if (!d.objectStoreNames.contains("characters")) d.createObjectStore("characters", { keyPath: "id" });
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = (e) => reject(e);
  });
}

function dbGetAll(store) {
  return new Promise((res, rej) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

function dbPut(store, val) {
  return new Promise((res, rej) => {
    const tx = db.transaction(store, "readwrite");
    const req = tx.objectStore(store).put(val);
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

function dbDelete(store, key) {
  return new Promise((res, rej) => {
    const tx = db.transaction(store, "readwrite");
    const req = tx.objectStore(store).delete(key);
    req.onsuccess = () => res();
    req.onerror = () => rej(req.error);
  });
}

/* ========= الحالة العامة والإعدادات ========= */
const DEFAULT_AVATAR = "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#1f2433"/>
    <circle cx="50" cy="38" r="18" fill="#7c5cff"/>
    <path d="M20 88 C20 65 80 65 80 88" fill="#7c5cff"/>
  </svg>`
);

let state = {
  settings: {
    userName: "أحمد",
    userBio: "طالب جامعي، هادئ وذكي ولا ينخدع بسهولة.",
    googleKey: "",
    googleModel: "gemma-4-31b-it",
    orKey: "",
    orModel: "deepseek/deepseek-chat-v3-0324:free"
  },
  characters: [],
  currentCharId: null,
  engine: "google", // google | openrouter
  isBusy: false
};

/* ========= قصتان جاهزتان للتجربة الفورية ========= */
const STARTER_CHARACTERS = [
  {
    id: "starter-duo-1",
    name: "ليلى ونادين — صفقة منتصف الليل",
    type: "duo",
    avatar: DEFAULT_AVATAR,
    tagline: "طالبة متغطرسة وأختها الكبرى الباردة جاءتا لبيتك لسحب شكوى",
    persona:
      "- ليلى (22 سنة): طالبة جامعية ثرية، متغطرسة، مندفعة، ساخرة وتستفزك بسرعة، تكره شعور الضعف.\n" +
      "- نادين (34 سنة): أختها الكبرى، باردة الأعصاب، حادة الذكاء، تبتسم ظاهرياً لكنها تخطط وتناور للسيطرة على الموقف.",
    scenario:
      "رفعت شكوى رسمية ضد ليلى في الجامعة بسبب تنمرها المتكرر، فتم إيقافها وأصبحت على وشك الفصل. جاءت الآن إلى بيتك مع أختها الكبرى نادين لمساومتك على سحب الشكوى مقابل المال قبل انتهاء المهلة.",
    firstMsg:
      "*طرق خفيف على الباب، وحين فتحته وقفت نادين بابتسامة باردة، وبجانبها ليلى تضع يديها في جيبيها وتنظر إليك باستخفاف.*\n\n" +
      "نادين: مساء الخير يا أحمد. أعتذر عن الزيارة المفاجئة، لكننا نحتاج عشر دقائق فقط لحل مسألة ليلى في الجامعة. المال ليس مشكلة.\n\n" +
      "*تقدمت ليلى خطوة وهي ترفع حاجبها بسخرية.*\n\n" +
      "ليلى: اختصر علينا الوقت يا أحمد. قل الرقم الذي تريده ووقّع الورقة، عندي ما هو أهم من الوقوف هنا.\n\n" +
      "💭 أفكار ليلى: [لا أصدق أنني أقف على بابه. سأجعله يندم بعد أن تنتهي هذه الورقة اللعينة.]\n" +
      "💭 أفكار نادين: [شاب هادئ أكثر مما توقعت. المال عادةً يحل كل شيء، لكن عينيه تقولان إنه يريد شيئاً آخر.]",
    messages: [],
    summary: "",
    updatedAt: Date.now()
  },
  {
    id: "starter-single-1",
    name: "سارة — القهوة المتأخرة",
    type: "single",
    avatar: DEFAULT_AVATAR,
    tagline: "زميلة ذكية وجريئة تختبرك دائماً بنقاشات حادة ومناورات نفسية",
    persona:
      "- سارة (24 سنة): زميلة جامعية ذكية، سريعة البديهة، لا تجامل أحداً، تنتقدك بصراحة وتحب اللعب بالأفكار والمناورة النفسية لتكتشف حقيقتك، تخفي خلف سخريتها اهتماماً حقيقياً بك.",
    scenario:
      "الساعة العاشرة مساءً في مقهى هادئ قرب الجامعة. جلست سارة أمامك فجأة دون استئذان وهي تحمل كوب قهوتها وتبتسم ابتسامة غامضة.",
    firstMsg:
      "*سحبت سارة الكرسي المقابل لك وجلست دون أن تستأذن، ثم وضعت كوب القهوة بينكما ونظرت في عينيك مباشرة.*\n\n" +
      "سارة: غريب... كنت أظنك تختفي بعد المحاضرات لتذاكر، لكن يبدو أنك تجيد الهروب من الناس أكثر مما تجيد الدراسة. قل لي يا أحمد، هل تتجنبني فعلاً منذ الأسبوع الماضي أم أنك خائف من خسارة النقاش القادم؟\n\n" +
      "💭 أفكار سارة: [لنرَ كيف سيرد هذه المرة. إن ارتبك فقد انتصرت، وإن رد ببرود... فالأمر سيصير ممتعاً فعلاً.]",
    messages: [],
    summary: "",
    updatedAt: Date.now() - 1000
  }
];

/* ========= بناء التوجيه النظامي (القالب السينمائي الجاف) ========= */
function buildSystemPrompt(char) {
  const userName = state.settings.userName || "أحمد";
  const userBio = state.settings.userBio || "";
  const isDuo = char.type === "duo";

  return [
    "أنت محرك سرد تفاعلي لقصص واقعية باللغة العربية السليمة والمباشرة.",
    `المستخدم اسمه "${userName}". ${userBio ? "معلومات عنه: " + userBio : ""}`,
    `الشخصيات وطباعها:\n${char.persona}`,
    `خلفية الموقف:\n${char.scenario}`,
    char.summary ? `ملخص الأحداث السابقة (ذاكرة طويلة الأمد):\n${char.summary}` : "",
    "قواعد الأسلوب الصارمة (التزم بها حرفياً):",
    "1. ابدأ المشهد مباشرة بلا أي مقدمات أو تعليقات تمهيدية.",
    "2. ممنوع الأسلوب الأدبي المنمّق أو الاستعارات المبالغ فيها أو الفقرات الطويلة. استخدم جملاً قصيرة وجافة وواقعية.",
    "3. قطّع الرد بتبادل سريع: سطر قصير يصف حركة أو نظرة بين نجمتين *هكذا*، يليه سطر حوار بصيغة (الاسم: الكلام).",
    isDuo
      ? "4. أظهر التضاد الواضح بين الشخصيتين وتفاعلهما مع بعضهما ومع المستخدم في نفس الرد."
      : "4. حافظ على استقلالية الشخصية ونبرتها الخاصة؛ لا توافق المستخدم بسهولة بل ناقشه وناوره.",
    "5. لا تتحدث أبداً بلسان المستخدم ولا تصف أفعاله.",
    "6. في نهاية كل رد فقط، اكتب الأفكار الداخلية الخام والمتقطعة لكل شخصية في سطر مستقل يبدأ برمز 💭 هكذا:\n💭 أفكار [الاسم]: [...]"
  ].filter(Boolean).join("\n\n");
}

/* ========= استدعاء Google AI Studio مع تدوير تلقائي ========= */
async function callGoogleAPI(char, historyMsgs) {
  const apiKey = state.settings.googleKey.trim();
  if (!apiKey) throw new Error("أضف مفتاح Google AI Studio من الإعدادات ⚙️ أولاً.");

  const fallbackOrder = [
    state.settings.googleModel,
    "gemma-4-31b-it",
    "gemma-4-26b-a4b-it",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite"
  ].filter((v, i, a) => v && a.indexOf(v) === i);

  const sysPrompt = buildSystemPrompt(char);
  const recent = historyMsgs.slice(-16); // آخر 16 رسالة لحماية التوكنز

  let lastErr = null;
  for (const model of fallbackOrder) {
    const isGemma = model.startsWith("gemma");
    const contents = [];

    if (isGemma) {
      contents.push({ role: "user", parts: [{ text: "[تعليمات النظام]\n" + sysPrompt }] });
      contents.push({ role: "model", parts: [{ text: "فهمت. سألتزم بكل القواعد وأبدأ المشهد مباشرة." }] });
    }

    for (const m of recent) {
      contents.push({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.text }]
      });
    }

    const body = {
      contents,
      generationConfig: { temperature: 0.8, maxOutputTokens: 1024 },
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
      ]
    };
    if (!isGemma) {
      body.systemInstruction = { parts: [{ text: sysPrompt }] };
    }

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });

      if (res.status === 429 || res.status === 503) {
        lastErr = new Error(`النموذج ${model} مزدحم، جارٍ تجربة البديل...`);
        continue;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || `خطأ ${res.status}`);

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        const reason = data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || "فارغ";
        throw new Error(`توقف الرد بسبب الفلتر (${reason}). يمكنك التبديل إلى OpenRouter من الزر العلوي.`);
      }
      return { text: text.trim(), usedModel: model };
    } catch (err) {
      lastErr = err;
      if (!err.message.includes("مزدحم")) break;
    }
  }
  throw lastErr || new Error("فشل الاتصال بـ Google AI Studio.");
}

/* ========= استدعاء OpenRouter (المسار الحر) ========= */
async function callOpenRouterAPI(char, historyMsgs) {
  const apiKey = state.settings.orKey.trim();
  if (!apiKey) throw new Error("أضف مفتاح OpenRouter من الإعدادات ⚙️ أولاً.");

  const model = state.settings.orModel.trim() || "deepseek/deepseek-chat-v3-0324:free";
  const messages = [{ role: "system", content: buildSystemPrompt(char) }];
  for (const m of historyMsgs.slice(-16)) {
    messages.push({ role: m.role === "user" ? "user" : "assistant", content: m.text });
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer": location.href,
      "X-Title": "StoryChat"
    },
    body: JSON.stringify({ model, messages, temperature: 0.85, max_tokens: 1024 })
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `خطأ OpenRouter (${res.status})`);
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("لم يرجع OpenRouter نصاً.");
  return { text: text.trim(), usedModel: model };
}

/* ========= تنسيق الرسائل السينمائي ========= */
function escapeHTML(str) {
  return str.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function formatStoryText(raw) {
  const lines = raw.split("\n");
  return lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("💭")) {
      return `<div class="thought-box">${escapeHTML(trimmed)}</div>`;
    }
    let safe = escapeHTML(line);
    safe = safe.replace(/\*([^*]+)\*/g, '<em class="action-text">*$1*</em>');
    safe = safe.replace(/^([^\s:]{2,18}):/, '<strong class="speaker-name">$1:</strong>');
    return safe;
  }).join("\n");
}

/* ========= عرض الواجهة ========= */
const $ = (id) => document.getElementById(id);

function renderHome(filter = "") {
  const list = $("char-list");
  list.innerHTML = "";
  const q = filter.trim().toLowerCase();
  const items = state.characters
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.tagline.toLowerCase().includes(q))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  for (const c of items) {
    const card = document.createElement("div");
    card.className = "char-card";
    card.innerHTML = `
      <img class="avatar" src="${c.avatar || DEFAULT_AVATAR}" alt="" />
      <div class="char-info">
        <div class="char-info-top">
          <h3>${escapeHTML(c.name)}</h3>
          <span class="type-tag">${c.type === "duo" ? "ثنائية" : "فردية"}</span>
        </div>
        <p>${escapeHTML(c.tagline || c.scenario || "")}</p>
      </div>
    `;
    card.onclick = () => openChat(c.id);
    list.appendChild(card);
  }
}

function getCurrentChar() {
  return state.characters.find((c) => c.id === state.currentCharId);
}

function openChat(id) {
  state.currentCharId = id;
  const c = getCurrentChar();
  if (!c) return;

  if (!c.messages || c.messages.length === 0) {
    c.messages = [{ role: "ai", text: c.firstMsg }];
    dbPut("characters", c);
  }

  $("chat-avatar").src = c.avatar || DEFAULT_AVATAR;
  $("chat-title").textContent = c.name;
  $("chat-subtitle").textContent = state.engine === "google" ? "متصل (Google)" : "متصل (OpenRouter)";
  $("view-home").classList.remove("active");
  $("view-chat").classList.add("active");
  renderMessages();
}

function renderMessages() {
  const c = getCurrentChar();
  const box = $("chat-messages");
  box.innerHTML = "";
  for (const m of c.messages) {
    const div = document.createElement("div");
    if (m.hidden) continue;
    div.className = `msg ${m.role === "user" ? "user" : "ai"}`;
    div.innerHTML = m.role === "user" ? escapeHTML(m.text) : formatStoryText(m.text);
    box.appendChild(div);
  }
  box.scrollTop = box.scrollHeight;
}

/* ========= إرسال رسالة وتوليد الرد ========= */
async function sendMessage(text, { isHiddenPrompt = false } = {}) {
  if (state.isBusy) return;
  const c = getCurrentChar();
  if (!c) return;

  state.isBusy = true;
  $("btn-send").disabled = true;
  $("chat-subtitle").textContent = "تكتب الآن...";

  if (text) {
    c.messages.push({ role: "user", text, hidden: isHiddenPrompt });
    c.updatedAt = Date.now();
    await dbPut("characters", c);
    renderMessages();
  }

  try {
    const result = state.engine === "google"
      ? await callGoogleAPI(c, c.messages)
      : await callOpenRouterAPI(c, c.messages);

    c.messages.push({ role: "ai", text: result.text });
    c.updatedAt = Date.now();
    await dbPut("characters", c);
    renderMessages();
    $("chat-subtitle").textContent = `متصل (${result.usedModel.split("/").pop()})`;
  } catch (err) {
    const note = document.createElement("div");
    note.className = "msg system-note";
    note.textContent = "⚠️ " + err.message;
    $("chat-messages").appendChild(note);
    $("chat-messages").scrollTop = $("chat-messages").scrollHeight;
    $("chat-subtitle").textContent = "حدث خطأ";
  } finally {
    state.isBusy = false;
    $("btn-send").disabled = false;
  }
}

/* ========= ضغط صورة الشخصية ========= */
function compressImage(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 240;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const min = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ========= الأحداث والأزرار ========= */
function bindEvents() {
  $("search-input").oninput = (e) => renderHome(e.target.value);

  $("btn-back").onclick = () => {
    $("view-chat").classList.remove("active");
    $("view-home").classList.add("active");
    renderHome($("search-input").value);
  };

  // تبديل المحرك
  $("btn-mode-toggle").onclick = () => {
    state.engine = state.engine === "google" ? "openrouter" : "google";
    const btn = $("btn-mode-toggle");
    btn.textContent = state.engine === "google" ? "Google" : "OpenRouter";
    btn.classList.toggle("or-active", state.engine === "openrouter");
    $("chat-subtitle").textContent = state.engine === "google" ? "متصل (Google)" : "متصل (OpenRouter)";
  };

  // إرسال الرسالة
  const triggerSend = () => {
    const inp = $("msg-input");
    const val = inp.value.trim();
    if (!val) return;
    inp.value = "";
    inp.style.height = "auto";
    sendMessage(val);
  };
  $("btn-send").onclick = triggerSend;
  $("msg-input").oninput = function () {
    this.style.height = "auto";
    this.style.height = Math.min(this.scrollHeight, 110) + "px";
  };

  // أزرار المخرج
  document.querySelectorAll(".dir-btn").forEach((btn) => {
    btn.onclick = async () => {
      const act = btn.dataset.action;
      const c = getCurrentChar();
      if (!c || state.isBusy) return;

      if (act === "continue") {
        sendMessage("[توجيه مخرج: المستخدم صامت. أكمل المشهد وتفاعل الشخصيات تلقائياً.]", { isHiddenPrompt: true });
      } else if (act === "timeskip") {
        const dur = prompt("كم مرّ من الوقت؟ (مثلاً: يومين، أسبوع)", "يومين");
        if (!dur) return;
        sendMessage(`[توجيه مخرج: قفزة زمنية — مرت مدة (${dur}). صف ما حدث خلال هذه المدة وما تغيّر في الشخصيات، ثم افتح المشهد الجديد.]`, { isHiddenPrompt: true });
      } else if (act === "behind") {
        sendMessage("[توجيه مخرج: مشهد خلف الكواليس في غياب المستخدم تماماً. اعرض ما تقوله وتخطط له الشخصيات سراً.]", { isHiddenPrompt: true });
      } else if (act === "regen") {
        if (c.messages.length > 1 && c.messages[c.messages.length - 1].role === "ai") {
          c.messages.pop();
          await dbPut("characters", c);
          renderMessages();
          sendMessage(null);
        }
      }
    };
  });

  // إعادة ضبط المحادثة
  $("btn-reset-chat").onclick = async () => {
    const c = getCurrentChar();
    if (!c || !confirm("بدء هذه القصة من المشهد الأول؟")) return;
    c.messages = [{ role: "ai", text: c.firstMsg }];
    c.summary = "";
    await dbPut("characters", c);
    renderMessages();
  };

  // نافذة الإعدادات
  $("btn-open-settings").onclick = () => {
    $("input-user-name").value = state.settings.userName;
    $("input-user-bio").value = state.settings.userBio;
    $("input-google-key").value = state.settings.googleKey;
    $("input-google-model").value = state.settings.googleModel;
    $("input-or-key").value = state.settings.orKey;
    $("input-or-model").value = state.settings.orModel;
    $("modal-settings").classList.remove("hidden");
  };

  $("btn-save-settings").onclick = async () => {
    state.settings = {
      userName: $("input-user-name").value.trim() || "أحمد",
      userBio: $("input-user-bio").value.trim(),
      googleKey: $("input-google-key").value.trim(),
      googleModel: $("input-google-model").value,
      orKey: $("input-or-key").value.trim(),
      orModel: $("input-or-model").value.trim()
    };
    await dbPut("settings", { key: "main", value: state.settings });
    $("modal-settings").classList.add("hidden");
  };

  // النسخ الاحتياطي والاستعادة
  $("btn-export-json").onclick = () => {
    const payload = { settings: { ...state.settings, googleKey: "", orKey: "" }, characters: state.characters };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `storychat-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  $("input-import-json").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (Array.isArray(data.characters)) {
        for (const ch of data.characters) await dbPut("characters", ch);
        state.characters = await dbGetAll("characters");
        renderHome();
        alert("تمت استعادة القصص بنجاح!");
      }
    } catch { alert("ملف النسخة الاحتياطية غير صالح."); }
  };

  // نافذة إنشاء / تعديل قصة
  const openCharModal = (char = null) => {
    $("modal-char-title").textContent = char ? "تعديل القصة" : "قصة / شخصية جديدة";
    $("char-id").value = char ? char.id : "";
    $("char-name").value = char ? char.name : "";
    $("char-type").value = char ? char.type : "duo";
    $("char-tagline").value = char ? char.tagline : "";
    $("char-persona").value = char ? char.persona : "";
    $("char-scenario").value = char ? char.scenario : "";
    $("char-first-msg").value = char ? char.firstMsg : "";
    $("char-avatar-file").value = "";
    $("btn-delete-char").classList.toggle("hidden", !char);
    $("modal-char").classList.remove("hidden");
  };

  $("btn-new-char").onclick = () => openCharModal(null);
  $("btn-edit-current").onclick = () => openCharModal(getCurrentChar());

  $("btn-save-char").onclick = async () => {
    const id = $("char-id").value || ("char-" + Date.now());
    const existing = state.characters.find((c) => c.id === id);
    const file = $("char-avatar-file").files[0];
    const avatar = file ? await compressImage(file) : (existing?.avatar || DEFAULT_AVATAR);

    const charObj = {
      id,
      name: $("char-name").value.trim() || "قصة بلا عنوان",
      type: $("char-type").value,
      avatar,
      tagline: $("char-tagline").value.trim(),
      persona: $("char-persona").value.trim(),
      scenario: $("char-scenario").value.trim(),
      firstMsg: $("char-first-msg").value.trim() || "*بدأ المشهد.*",
      messages: existing?.messages || [],
      summary: existing?.summary || "",
      updatedAt: Date.now()
    };

    await dbPut("characters", charObj);
    state.characters = await dbGetAll("characters");
    $("modal-char").classList.add("hidden");
    renderHome();
    if (state.currentCharId === id) {
      $("chat-title").textContent = charObj.name;
      $("chat-avatar").src = charObj.avatar;
    }
  };

  $("btn-delete-char").onclick = async () => {
    const id = $("char-id").value;
    if (!id || !confirm("حذف هذه القصة ومحادثتها نهائياً؟")) return;
    await dbDelete("characters", id);
    state.characters = await dbGetAll("characters");
    $("modal-char").classList.add("hidden");
    $("view-chat").classList.remove("active");
    $("view-home").classList.add("active");
    renderHome();
  };

  // إغلاق النوافذ
  document.querySelectorAll(".close-modal").forEach((b) => {
    b.onclick = () => b.closest(".modal").classList.add("hidden");
  });
}

/* ========= التشغيل الأولي ========= */
(async function init() {
  await openDB();
  const savedSettings = await dbGetAll("settings");
  const mainSet = savedSettings.find((s) => s.key === "main");
  if (mainSet) state.settings = { ...state.settings, ...mainSet.value };

  let chars = await dbGetAll("characters");
  if (chars.length === 0) {
    for (const sc of STARTER_CHARACTERS) await dbPut("characters", sc);
    chars = await dbGetAll("characters");
  }
  state.characters = chars;

  bindEvents();
  renderHome();
})();
