import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));

const MISTRAL_URL = [
  "https://",
  "api.mistral.ai",
  "/v1/chat/completions"
].join("");

app.get("/", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/ask", async (req, res) => {
  try {
    const question = typeof req.body?.question === "string"
      ? req.body.question.trim()
      : "";
    const image = typeof req.body?.image === "string"
      ? req.body.image.trim()
      : "";

    if (!question && !image) {
      return res.status(400).json({ error: "Нужен вопрос или фото" });
    }

    const apiKey = (process.env.MISTRAL_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(500).json({ error: "Не задан MISTRAL_API_KEY" });
    }

    const content = [];
    if (question) {
      content.push({ type: "text", text: question });
    }
    if (image) {
      const imageUrl = image.startsWith("data:")
        ? image
        : `data:image/jpeg;base64,${image}`;
      content.push({ type: "image_url", image_url: imageUrl });
    }

    const response = await fetch(MISTRAL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "pixtral-12b-2409",
        messages: [{ role: "user", content }]
      })
    });

    const raw = await response.text();
    let data = {};
    try {
      data = JSON.parse(raw);
    } catch {
      console.error("Mistral non-JSON:", response.status, raw.slice(0, 300));
      return res.status(502).json({
        error: `Mistral вернул не JSON (${response.status})`
      });
    }

    if (!response.ok) {
      console.error("Mistral error:", response.status, data);
      return res.status(response.status).json({
        error: data?.message || data?.error?.message || `Ошибка Mistral (${response.status})`
      });
    }

    const messageContent = data?.choices?.[0]?.message?.content;
    const answer = Array.isArray(messageContent)
      ? messageContent.map((part) => part?.text || "").join("\n").trim()
      : (messageContent || "").trim();

    res.json({ answer: answer || "Пустой ответ" });
  } catch (error) {
    console.error("Server catch:", error);
    res.status(500).json({
      error: error?.message || "Не удалось получить ответ от ИИ"
    });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => {
  console.log(`Server running on ${port}`);
});
