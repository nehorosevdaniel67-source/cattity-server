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
    const question = (req.body?.question || "").trim();
    const image = req.body?.image || "";

    if (!question && !image) {
      return res.status(400).json({ error: "Нужен вопрос или фото" });
    }

    if (!process.env.MISTRAL_API_KEY) {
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

    const response = await fetch("https://mistral.ai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`
      },
      body: JSON.stringify({
        model: "pixtral-12b-2409",
        messages: [{ role: "user", content }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("Mistral error:", data);
      return res.status(response.status).json({
        error: data?.message || "Ошибка Mistral API"
      });
    }

    const answer = data?.choices?.[0]?.message?.content || "Пустой ответ";
    res.json({ answer });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Не удалось получить ответ от ИИ" });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => {
  console.log(`Server running on ${port}`);
});
