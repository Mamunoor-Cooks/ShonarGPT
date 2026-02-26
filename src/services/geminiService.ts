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
  apiKey?: string
): Promise<ChatMessage> {
  const key = apiKey || process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("API Key is required. Please provide it in the settings or environment.");
  }

  const ai = new GoogleGenAI({ apiKey: key });
  
  // We use gemini-3-flash-preview for thinking and multimodal capabilities
  const modelName = "gemini-3-flash-preview";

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

  // Fallback to response.text if parts didn't yield text
  if (!text) text = response.text || "";

  return {
    role: "model",
    content: text,
    thinking: thinking
  };
}
