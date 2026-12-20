const express = require("express");
const rateLimit = require("express-rate-limit");

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "50kb" }));
app.use(express.static("public"));

const KEY = process.env.GEMINI_API_KEY;
const MODEL = "gemini-flash-latest";

app.use("/api/", rateLimit({ windowMs: 60000, max: 20 }));

const SYSTEM = "You are a helpful, friendly AI assistant.";

app.post("/api/chat", async (req, res) => {
  try {
    const messages = (req.body.messages || [])
      .slice(-20)
      .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content.slice(0, 4000) }],
      }));
    if (!messages.length || messages[messages.length - 1].role !== "user")
      return res.status(400).json({ error: "Bad request" });

    const r = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: messages,
          generationConfig: { maxOutputTokens: 1000 },
        }),
      }
    );
    const data = await r.json();
    if (!r.ok) { console.error(data); return res.status(500).json({ error: "Server error" }); }
    const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const text = parts.map(p => p.text || "").join("");
    res.json({ text: text || "Sorry, I couldn't answer that." });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Server error" });
  }
});

app.listen(process.env.PORT || 3000, () => console.log("Running"));
