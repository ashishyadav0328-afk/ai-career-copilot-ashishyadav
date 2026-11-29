const MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

async function callGeminiWithFallback(apiKey, prompt) {
  let lastError = "Gemini API error";

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      const response = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2048
          }
        })
      });

      const data = await response.json();

      if (response.ok) {
        return { ok: true, data };
      }

      lastError = data.error?.message || `HTTP ${response.status}`;

      // Retry briefly on 503 (high demand) or 429 (rate limit), otherwise switch model
      if ((response.status === 503 || response.status === 429) && attempt === 1) {
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      break;
    }
  }

  return { ok: false, error: lastError };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is missing in Vercel settings" });
  }

  try {
    const { prompt } = req.body || {};
    if (!prompt) {
      return res.status(400).json({ error: "No prompt received" });
    }

    const result = await callGeminiWithFallback(apiKey, prompt);
    if (!result.ok) {
      return res.status(503).json({ error: result.error });
    }

    return res.status(200).json(result.data);
  } catch (error) {
    return res.status(500).json({ error: error.message || "Server error" });
  }
}
