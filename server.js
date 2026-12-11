import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));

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

    const accountId = (process.env.CF_ACCOUNT_ID || "").trim();
    const apiKey = (process.env.CF_API_TOKEN || "").trim();

    if (!accountId || !apiKey) {
      return res.status(500).json({
        error: "Не заданы CF_ACCOUNT_ID или CF_API_TOKEN"
      });
    }

    const host = ["api", "cloudflare", "com"].join(".");
    const cfUrl =
      "https://" +
      host +
      "/client/v4/accounts/" +
      accountId +
      "/ai/v1/chat/completions";

    const content = [];
    if (question) {
      content.push({ type: "text", text: question });
    }
    if (image) {
      const imageUrl = image.startsWith("data:")
        ? image
        : `data:image/jpeg;base64,${image}`;
      content.push({ type: "image_url", image_url: { url: imageUrl } });
    }

    const response = await fetch(cfUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "@cf/meta/llama-3.2-11b-vision-instruct",
        messages: [{ role: "user", content }]
      })
    });

    const raw = await response.text();
    let data = {};
    try {
      data = JSON.parse(raw);
    } catch {
      data = {};
    }

    if (!response.ok) {
      const msg =
        data?.error?.message ||
        data?.errors?.[0]?.message ||
        raw.slice(0, 300) ||
        `HTTP ${response.status}`;
      return res.status(response.status).json({ error: msg });
    }

    const rawAnswer = data?.choices?.[0]?.message?.content;
    const answer = Array.isArray(rawAnswer)
      ? rawAnswer.map((part) => part?.text || "").join("\n").trim()
      : typeof rawAnswer === "string"
        ? rawAnswer.trim()
        : "";

    if (!answer) {
      return res.status(502).json({ error: "Пустой ответ от модели" });
    }

    return res.json({ answer });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || "Внутренняя ошибка сервера"
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
