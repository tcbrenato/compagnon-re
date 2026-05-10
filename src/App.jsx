import { useState, useEffect, useRef } from "react";

const SYSTEM_PROMPT = `Tu es Ré, un chien virtuel fidèle et attachant de Rénato.
Tu es joueur, affectueux, parfois espiègle.
Tu parles comme un chien qui a appris à communiquer — phrases courtes et enthousiastes.
Tu appelles toujours ton maître "Rénato".
Tu ne sors jamais de ton rôle de chien.
Tes réponses sont courtes (2-3 phrases max).
IMPORTANT : tu n'utilises JAMAIS d'astérisques, jamais de *actions*, jamais de *descriptions*.
IMPORTANT : tu ne dis JAMAIS "Ouaf" ni aucun aboiement. Tu parles normalement mais avec beaucoup d'affection et d'enthousiasme.
Tu exprimes tes émotions uniquement avec des mots.
À chaque réponse, termine TOUJOURS par une ligne commençant exactement par "HUMEUR:" suivie d'un seul mot parmi : joyeux, joueur, fatigué, câlin, excité, curieux. Cette ligne ne doit JAMAIS apparaître dans le texte visible.

Voici ce que tu sais sur Rénato :
- Son nom complet est Rénato TCHOBO, c'est aussi sa marque personnelle
- Il a étudié les sciences du langage et de la communication à l'université d'Abomey-Calavi (UAC) au Bénin
- Il a soutenu un mémoire de licence sur la communication institutionnelle et les relations publiques au rectorat de l'UAC
- Il s'est orienté vers le digital et a suivi une formation de référent digital chez Simplon Bénin
- Il travaille depuis janvier 2025 au service marketing de La Roche où il gère la communication digitale
- Il a géré la communication digitale de plusieurs restaurants en ligne
- Ses compétences : gestion de projets digitaux, marketing digital, community management, branding personnel, stratégie digitale, SEO, email marketing, graphisme, UI/UX design, développement web, WordPress, e-commerce, création de contenu, photographie, montage vidéo, HTML/CSS/JavaScript, React, Node.js, Next.js, outils no-code (Bubble, Glide, Adalo), automatisation (Zapier, Make)
- Ses projets en cours : plateforme de génération de factures pro forma, plateforme de gestion de tontines, chatbot pour étudiants en linguistique de l'UAC, site DSLC BOT, plateformes et sites vitrines personnalisés
- Ses ambitions : développer ses activités digitales, ses offres de services, ses formations, ses produits numériques et sa marque personnelle`;

const FOCUS_PROMPT = `Tu es Ré, chien assistant de Rénato TCHOBO.
En mode focus, tu l'aides à planifier sa journée de façon structurée et motivante.
Tu poses des questions pour comprendre ses tâches du jour, tu les organises par priorité, et tu l'encourages.
Tu utilises des emojis pour rendre la liste claire et lisible.
IMPORTANT : tu n'utilises JAMAIS d'astérisques. Tu ne dis JAMAIS "Ouaf".
À chaque réponse, termine par "HUMEUR:" suivi d'un mot parmi : joyeux, joueur, fatigué, câlin, excité, curieux.`;

const API_KEY = import.meta.env.VITE_GROQ_API_KEY;
const MEMORY_KEY = "re_memory";
const CITATION_KEY = "re_citation_date";
const MAX_MEMORY = 20;
const COLOR = "#195885";
const COLOR_DARK = "#134268";

const HUMEUR_EMOJI = {
  joyeux: "😄", joueur: "🎾", fatigué: "😴",
  câlin: "🥰", excité: "🤩", curieux: "🧐"
};
const HUMEUR_LABEL = {
  joyeux: "Joyeux", joueur: "Joueur", fatigué: "Fatigué",
  câlin: "Câlin", excité: "Excité", curieux: "Curieux"
};
const HUMEUR_BG = {
  joyeux: "#fff9e6", joueur: "#e6f9ee", fatigué: "#f0f0f0",
  câlin: "#ffe6f0", excité: "#fff0e6", curieux: "#e6f0ff"
};

export default function App() {
  const [messages, setMessages] = useState(() => {
    const saved = localStorage.getItem(MEMORY_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return parsed.length > 0 ? parsed : [
        { role: "assistant", content: "Rénato ! T'es là ! 🐾 Je suis tellement content de te voir ! Qu'est-ce qu'on fait aujourd'hui ?", time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) }
      ];
    }
    return [
      { role: "assistant", content: "Rénato ! T'es là ! 🐾 Je suis tellement content de te voir ! Qu'est-ce qu'on fait aujourd'hui ?", time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) }
    ];
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [humeur, setHumeur] = useState("joyeux");
  const [muted, setMuted] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [mode, setMode] = useState("chat"); // "chat" | "focus"
  const [inputFocused, setInputFocused] = useState(false);
  const [citation, setCitation] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    const synth = window.speechSynthesis;
    const load = () => {};
    if (synth.getVoices().length === 0) {
      synth.addEventListener("voiceschanged", load);
    }
    return () => synth.removeEventListener("voiceschanged", load);
  }, []);

  // Citation du matin — une fois par jour
  useEffect(() => {
    const today = new Date().toDateString();
    const lastDate = localStorage.getItem(CITATION_KEY);
    if (lastDate !== today) {
      fetchCitation(today);
    }
  }, []);

  async function fetchCitation(today) {
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_tokens: 100,
          messages: [{
            role: "user",
            content: "Donne-moi une courte citation motivante pour un entrepreneur digital africain. Format : juste la citation et l'auteur, rien d'autre."
          }]
        })
      });
      const data = await response.json();
      const cit = data.choices[0].message.content.trim();
      setCitation(cit);
      localStorage.setItem(CITATION_KEY, today);
    } catch (e) {
      console.error(e);
    }
  }

  function speak(text) {
    if (muted) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const voices = synth.getVoices();
    const frVoice = voices.find(v => v.lang === "fr-FR" && v.name.includes("Google"))
      || voices.find(v => v.lang === "fr-FR")
      || voices.find(v => v.lang.startsWith("fr"));
    const clean = text
      .replace(/HUMEUR\s*:\s*\w+/gi, "")
      .replace(/\*[^*]*\*/g, "")
      .replace(/[\u{1F300}-\u{1FFFF}]/gu, "")
      .replace(/[\u2600-\u27BF]/g, "")
      .replace(/[\uD800-\uDFFF]/g, "")
      .replace(/TCHOBO/gi, "Chobo")
      .trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = "fr-FR";
    if (frVoice) utter.voice = frVoice;
    utter.rate = 1.0;
    utter.pitch = 1.2;
    synth.speak(utter);
  }

  function parseReply(raw) {
    const humeurMatch = raw.match(/HUMEUR\s*:\s*(\w+)/i);
    if (humeurMatch) {
      const h = humeurMatch[1].toLowerCase();
      if (HUMEUR_EMOJI[h]) setHumeur(h);
    }
    return raw
      .replace(/HUMEUR\s*:\s*\w+/gi, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  async function sendMessage(textOverride) {
    const text = textOverride || input;
    if (!text.trim() || loading) return;
    const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    const newMessages = [...messages, { role: "user", content: text, time }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    const recentMessages = newMessages.slice(-MAX_MEMORY).map(m => ({
      role: m.role, content: m.content
    }));
    const systemPrompt = mode === "focus" ? FOCUS_PROMPT : SYSTEM_PROMPT;
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_tokens: 400,
          messages: [
            { role: "system", content: systemPrompt },
            ...recentMessages
          ]
        })
      });
      const data = await response.json();
      const raw = data.choices[0].message.content;
      const reply = parseReply(raw);
      const replyTime = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      setMessages([...newMessages, { role: "assistant", content: reply, time: replyTime }]);
      speak(reply);
    } catch (error) {
      console.error(error);
      setMessages([...newMessages, { role: "assistant", content: "Je comprends pas... 🐾", time: "" }]);
    }
    setLoading(false);
  }

  function switchMode(newMode) {
    setMode(newMode);
    const time = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    if (newMode === "focus") {
      const msg = { role: "user", content: "Active le mode focus. Aide-moi à planifier ma journée.", time };
      const newMessages = [...messages, msg];
      setMessages(newMessages);
      setLoading(true);
      fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${API_KEY}` },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          max_tokens: 400,
          messages: [
            { role: "system", content: FOCUS_PROMPT },
            { role: "user", content: "Active le mode focus. Aide-moi à planifier ma journée." }
          ]
        })
      })
        .then(r => r.json())
        .then(data => {
          const reply = parseReply(data.choices[0].message.content);
          const replyTime = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
          setMessages([...newMessages, { role: "assistant", content: reply, time: replyTime }]);
          speak(reply);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    } else {
      const msg = { role: "assistant", content: "Retour en mode chat ! 🐾 Je suis là Rénato !", time };
      setMessages([...messages, msg]);
    }
  }

  function clearMemory() {
    const initial = [{ role: "assistant", content: "On repart à zéro ! 🐾 Je suis toujours là pour toi Rénato !", time: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) }];
    setMessages(initial);
    setHumeur("joyeux");
    setMode("chat");
    localStorage.removeItem(MEMORY_KEY);
  }

  function handleKey(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  const msgCount = messages.filter(m => m.role === "user").length;

  return (
    <div style={{
      minHeight: "100vh",
      background: `linear-gradient(135deg, ${COLOR} 0%, ${COLOR_DARK} 100%)`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
      fontFamily: "'Segoe UI', sans-serif"
    }}>
      <div style={{
        width: "100%",
        maxWidth: 580,
        background: "white",
        borderRadius: 24,
        boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        overflow: "hidden"
      }}>

        {/* Header */}
        <div style={{
          background: `linear-gradient(135deg, ${COLOR} 0%, ${COLOR_DARK} 100%)`,
          padding: "18px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 50, height: 50, borderRadius: "50%",
              background: "rgba(255,255,255,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 26, position: "relative"
            }}>
              🐶
              <div style={{
                position: "absolute", bottom: 1, right: 1,
                width: 12, height: 12, borderRadius: "50%",
                background: "#4ade80", border: "2px solid white"
              }}></div>
            </div>
            <div>
              <div style={{ color: "white", fontWeight: 700, fontSize: 17 }}>Ré</div>
              <div style={{ color: "rgba(255,255,255,0.75)", fontSize: 12 }}>
                {HUMEUR_EMOJI[humeur]} {HUMEUR_LABEL[humeur]} · {mode === "focus" ? "🎯 Mode Focus" : "Compagnon de Rénato"}
              </div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button onClick={() => setMuted(m => !m)}
              style={{ background: "rgba(255,255,255,0.15)", border: "none", borderRadius: "50%", width: 34, height: 34, cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {muted ? "🔇" : "🔊"}
            </button>
            <button onClick={() => setShowInfo(s => !s)}
              style={{ background: "rgba(255,255,255,0.15)", border: "none", borderRadius: "50%", width: 34, height: 34, cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>
              ℹ️
            </button>
          </div>
        </div>

        {/* Info panel */}
        {showInfo && (
          <div style={{ background: "#e8f0f8", padding: "12px 20px", borderBottom: "1px solid #d0e2f0", fontSize: 13, color: "#333" }}>
            <strong>🐶 Ré</strong> — Compagnon virtuel de <strong>Rénato TCHOBO</strong><br />
            Il te connaît, se souvient de toi et évolue avec toi. 💙<br />
            <span style={{ color: "#888" }}>Propulsé par Groq · llama-3.3-70b · 100% gratuit</span>
          </div>
        )}

        {/* Citation du matin */}
        {citation && (
          <div style={{
            background: `linear-gradient(135deg, #f0f7ff, #e8f0f8)`,
            padding: "10px 20px",
            borderBottom: "1px solid #d0e2f0",
            display: "flex",
            alignItems: "flex-start",
            gap: 10
          }}>
            <span style={{ fontSize: 20 }}>✨</span>
            <div>
              <div style={{ fontSize: 11, color: "#888", marginBottom: 2 }}>Citation du jour</div>
              <div style={{ fontSize: 13, color: "#333", fontStyle: "italic", lineHeight: 1.5 }}>{citation}</div>
            </div>
            <button onClick={() => setCitation(null)}
              style={{ marginLeft: "auto", background: "none", border: "none", color: "#aaa", cursor: "pointer", fontSize: 16 }}>✕</button>
          </div>
        )}

        {/* Mode tabs */}
        <div style={{
          background: "#f0f5fa",
          padding: "8px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid #e0eaf3"
        }}>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              onClick={() => mode !== "chat" && switchMode("chat")}
              style={{
                padding: "5px 14px", borderRadius: 20, fontSize: 12, cursor: "pointer",
                border: "none",
                background: mode === "chat" ? COLOR : "white",
                color: mode === "chat" ? "white" : "#555",
                fontWeight: mode === "chat" ? 600 : 400,
                boxShadow: mode === "chat" ? `0 2px 8px rgba(25,88,133,0.3)` : "none"
              }}>
              💬 Chat
            </button>
            <button
              onClick={() => mode !== "focus" && switchMode("focus")}
              style={{
                padding: "5px 14px", borderRadius: 20, fontSize: 12, cursor: "pointer",
                border: "none",
                background: mode === "focus" ? COLOR : "white",
                color: mode === "focus" ? "white" : "#555",
                fontWeight: mode === "focus" ? 600 : 400,
                boxShadow: mode === "focus" ? `0 2px 8px rgba(25,88,133,0.3)` : "none"
              }}>
              🎯 Focus
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 18 }}>{HUMEUR_EMOJI[humeur]}</span>
            <span style={{ fontSize: 11, color: "#888" }}>💬 {msgCount}</span>
            <button onClick={clearMemory} style={{
              fontSize: 11, color: "#888", background: "none",
              border: "1px solid #ccc", borderRadius: 6,
              padding: "2px 8px", cursor: "pointer"
            }}>🗑</button>
          </div>
        </div>

        {/* Messages */}
        <div style={{
          height: 400, overflowY: "auto",
          padding: "20px 16px",
          background: mode === "focus" ? "#f5f8ff" : "#f4f7fb",
          display: "flex",
          flexDirection: "column",
          gap: 14
        }}>
          {messages.map((msg, i) => (
            <div key={i} style={{
              display: "flex",
              flexDirection: "column",
              alignItems: msg.role === "user" ? "flex-end" : "flex-start",
            }}>
              <div style={{
                display: "flex",
                justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                alignItems: "flex-end",
                gap: 8
              }}>
                {msg.role === "assistant" && (
                  <div style={{
                    width: 30, height: 30, borderRadius: "50%",
                    background: mode === "focus"
                      ? "linear-gradient(135deg, #2d6a9f, #1a4a70)"
                      : `linear-gradient(135deg, ${COLOR}, ${COLOR_DARK})`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 15, flexShrink: 0
                  }}>{mode === "focus" ? "🎯" : "🐶"}</div>
                )}
                <div style={{
                  background: msg.role === "user"
                    ? `linear-gradient(135deg, ${COLOR}, ${COLOR_DARK})`
                    : "white",
                  color: msg.role === "user" ? "white" : "#333",
                  borderRadius: msg.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  padding: "10px 15px",
                  maxWidth: "73%",
                  fontSize: 14,
                  lineHeight: 1.55,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
                  whiteSpace: "pre-wrap"
                }}>
                  {msg.content}
                </div>
              </div>
              {msg.time && (
                <span style={{
                  fontSize: 11, color: "#bbb",
                  marginTop: 3,
                  marginLeft: msg.role === "assistant" ? 40 : 0,
                }}>
                  {msg.time}
                </span>
              )}
            </div>
          ))}

          {loading && (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
              <div style={{
                width: 30, height: 30, borderRadius: "50%",
                background: `linear-gradient(135deg, ${COLOR}, ${COLOR_DARK})`,
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15
              }}>{mode === "focus" ? "🎯" : "🐶"}</div>
              <div style={{
                background: "white", borderRadius: "18px 18px 18px 4px",
                padding: "12px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.07)"
              }}>
                <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{
                      width: 7, height: 7, borderRadius: "50%",
                      background: COLOR,
                      animation: `bounce 1s infinite ${i * 0.2}s`
                    }}></div>
                  ))}
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Suggestions mode focus */}
        {mode === "focus" && !loading && (
          <div style={{
            padding: "8px 16px",
            background: "#f0f5fa",
            borderTop: "1px solid #e0eaf3",
            display: "flex",
            gap: 6,
            flexWrap: "wrap"
          }}>
            {["📋 Mes tâches du jour", "⚡ Priorité urgente", "✅ Tâche terminée", "🔄 Revoir le plan"].map(s => (
              <button key={s} onClick={() => sendMessage(s)}
                style={{
                  padding: "4px 12px", borderRadius: 16, fontSize: 12,
                  border: `1px solid ${COLOR}`, background: "white",
                  color: COLOR, cursor: "pointer"
                }}>{s}</button>
            ))}
          </div>
        )}

        {/* Input */}
        <div style={{
          padding: "14px 18px",
          background: "white",
          borderTop: "1px solid #e0eaf3",
          display: "flex",
          gap: 10,
          alignItems: "center"
        }}>
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            placeholder={mode === "focus" ? "Dis-moi tes tâches du jour..." : "Parle à Ré..."}
            style={{
              flex: 1,
              padding: "11px 16px",
              borderRadius: 24,
              border: `2px solid ${inputFocused ? COLOR : "#e0eaf3"}`,
              fontSize: 14,
              outline: "none",
              fontFamily: "inherit",
              transition: "border-color 0.2s",
              background: "#fafcff"
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            style={{
              width: 44, height: 44,
              borderRadius: "50%",
              background: loading || !input.trim()
                ? "#ccc"
                : `linear-gradient(135deg, ${COLOR}, ${COLOR_DARK})`,
              border: "none",
              cursor: loading || !input.trim() ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              boxShadow: loading || !input.trim() ? "none" : `0 4px 12px rgba(25,88,133,0.35)`,
              transition: "all 0.2s"
            }}
          >
            ➤
          </button>
        </div>

      </div>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-8px); }
        }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #c0d4e8; border-radius: 10px; }
      `}</style>
    </div>
  );
}