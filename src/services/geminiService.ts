import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

export interface ChatAttachment {
  mimeType: string;
  data: string; // base64
  name?: string;
}

export interface ChatMessage {
  role: "user" | "model";
  content: string;
  thinking?: string;
  attachments?: ChatAttachment[];
}

export async function sendMessage(
  prompt: string,
  history: ChatMessage[],
  attachments: ChatAttachment[],
  apiKey?: string,
  modelName: string = "gemini-3-flash-preview",
  baseUrl: string = "https://generativelanguage.googleapis.com/v1beta"
): Promise<ChatMessage> {
  const key = apiKey || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("API Key is required. Please provide it in the settings or environment.");
  }

  const isGoogle = baseUrl.includes("googleapis.com");
  const isOpenRouter = baseUrl.includes("openrouter.ai");

  if (isGoogle) {
    const ai = new GoogleGenAI({ apiKey: key });
    const contents = [
      ...history.map(msg => ({
        role: msg.role,
        parts: [
          { text: msg.content },
          ...(msg.attachments || []).map(att => ({
            inlineData: {
              mimeType: att.mimeType,
              data: att.data
            }
          }))
        ]
      })),
      {
        role: "user",
        parts: [
          { text: prompt },
          ...attachments.map(att => ({
            inlineData: {
              mimeType: att.mimeType,
              data: att.data
            }
          }))
        ]
      }
    ];

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: modelName,
      contents: contents,
    });

    let text = "";
    let thinking = "";

    const candidate = response.candidates?.[0];
    if (candidate?.content?.parts) {
      for (const part of candidate.content.parts) {
        if ('text' in part && part.text) {
          text += part.text;
        } else if ('thought' in part && (part as any).thought) {
          thinking += (part as any).thought;
        }
      }
    }

    if (!text) text = response.text || "";

    return {
      role: "model",
      content: text,
      thinking: thinking
    };
  } else {
    // OpenAI-compatible format (OpenRouter, etc.)
    const messages = [
      ...history.map(msg => ({
        role: msg.role === "model" ? "assistant" : "user",
        content: msg.content
      })),
      {
        role: "user",
        content: prompt
      }
    ];

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`,
        ...(isOpenRouter ? { "HTTP-Referer": window.location.origin, "X-Title": "ShonarGPT" } : {})
      },
      body: JSON.stringify({
        model: modelName,
        messages: messages,
        include_reasoning: true // Some providers use this
      })
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error?.message || "Failed to fetch from provider");
    }

    const data = await response.json();
    const choice = data.choices?.[0];
    const content = choice?.message?.content || "";
    const reasoning = choice?.message?.reasoning || choice?.message?.reasoning_content || "";

    return {
      role: "model",
      content: content,
      thinking: reasoning
    };
  }
}
