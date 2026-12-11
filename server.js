import express from "express";
import OpenAI from "openai";

const app = express();
app.use(express.json({ limit: "10mb" }));

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

app.post("/api/ask", async (req, res) => {
  try {
    const question = req.body?.question;
    if (!question) return res.status(400).json({ error: "Укажите question" });

    const response = await client.responses.create({
      model: "gpt-4o-mini",
      input: question
    });

    res.json({ answer: response.output_text });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Не удалось получить ответ от ИИ" });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, "0.0.0.0", () => console.log(`Server running on ${port}`));
