const express = require("express");
const axios = require("axios");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL;
const PORT = process.env.PORT || 3000;

// Helper to build a clear prompt for AI
function buildPrompt(payload) {
  const {
    post_text,
    reply_length,
    tone,
    style_level,
    checkboxes,
    sell_services,
    user_role,
    agency_name,
    agency_niche,
  } = payload;

  const boxes = Array.isArray(checkboxes) ? checkboxes.join(", ") : "";

  // Set limits dynamically based on reply_length
  let lengthRule = "";
  if (reply_length === "Short") lengthRule = "around 15–20 words (≈80–100 characters)";
  else if (reply_length === "Medium") lengthRule = "around 20–25 words (≈100–120 characters)";
  else lengthRule = "around 35–50 words (≈190–230 characters)";

  return `You are an advanced LinkedIn engagement assistant.
Generate one crisp, natural-sounding comment ${lengthRule} in a ${tone} tone and ${style_level} style.
Checkboxes: ${boxes}.
Post: "${post_text}".
If sell_services is true, subtly mention ${user_role} at ${agency_name} (${agency_niche}) within the limit.
Rules:
- No hashtags
- No emojis
- No quotes or markdown
- Avoid greetings or generic replies (like 'Thanks for sharing')
- Output only the raw comment text, nothing else.`;
}
// Route for AI comment generation
app.post("/generate", async (req, res) => {
  const payload = req.body || {};
  const prompt = buildPrompt(payload);

  try {
    const response = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        model: OPENROUTER_MODEL,
        messages: [
          { role: "system", content: "You are a LinkedIn comment generator." },
          { role: "user", content: prompt },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${OPENROUTER_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    let text = response.data.choices?.[0]?.message?.content || "";

    // Clean unwanted characters or wrapping quotes
    text = text
      .trim()
      .replace(/^["']|["']$/g, "") // Remove outer quotes if any
      .replace(/—/g, ",")
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .trim();

    res.json({ comment: text });
  } catch (err) {
    console.error("OpenRouter error:", err?.response?.data || err.message);

    // Fallback safe message
    const fallback = `Thanks for sharing this perspective — insightful and well explained.${
      payload.sell_services
        ? ` As a ${payload.user_role} at ${payload.agency_name} (${payload.agency_niche}), I can help implement similar ideas.`
        : ""
    }`;

    res.json({ comment: fallback });
  }
});

app.listen(PORT, () =>
  console.log(`🚀 Magic comment server running on port ${PORT}`)
);
