import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));

const ACCOUNT_ID = (process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CF_ACCOUNT_ID || "").trim();
const API_TOKEN = (process.env.CLOUDFLARE_API_TOKEN || process.env.CF_API_TOKEN || "").trim();
const MODEL = (process.env.CLOUDFLARE_MODEL || "@cf/meta/llama-3.2-11b-vision-instruct").trim();

app.get("/", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/ask", async (req, res) => {
  try {
    if (!ACCOUNT_ID || !API_TOKEN) {
      return res.status(500).json({
        error: "Не заданы CLOUDFLARE_ACCOUNT_ID или CLOUDFLARE_API_TOKEN на Render"
      });
    }

    const question = String(req.body?.question || req.body?.prompt || "").trim();
    const rawImage = req.body?.image || req.body?.photo || null;

    if (!question && !rawImage) {
      return res.status(400).json({ error: "Пустой запрос" });
    }

    const payload =
      question.toLowerCase() === "agree" && !rawImage
        ? { prompt: "agree" }
        : {
            prompt: question || "Что на фото?",
            ...(rawImage ? { image: dataUrlToByteArray(rawImage) } : {})
          };

    const cfUrl = [
      "https://",
      "api",
      ".cloudflare.com",
      "/client/v4/accounts/",
      ACCOUNT_ID,
      "/ai/run/",
      MODEL
    ].join("");

    const cfRes = await fetch(cfUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await cfRes.json();

    if (!cfRes.ok || !data.success) {
      const msg =
        data?.errors?.map((e) => e.message).join("; ") ||
        JSON.stringify(data);
      return res.status(cfRes.status || 500).json({ error: msg });
    }

    const reply =
      data?.result?.response ||
      data?.result?.description ||
      JSON.stringify(data.result);

    res.json({ reply });
  } catch (err) {
    res.status(500).json({ error: err?.message || "Ошибка сервера" });
  }
});

function dataUrlToByteArray(dataUrl) {
  const base64 = String(dataUrl).includes(",")
    ? String(dataUrl).split(",")[1]
    : String(dataUrl);
  return Array.from(Buffer.from(base64, "base64"));
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
