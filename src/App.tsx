import { useState, useRef, useEffect } from "react";
import { Send, Settings, Sparkles, User, Loader2, X, Image as ImageIcon, Paperclip, Mic, MicOff, FileText, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { sendMessage, type ChatMessage, type ChatAttachment } from "./services/geminiService";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("gemini_api_key") || "");
  const [baseUrl, setBaseUrl] = useState(() => localStorage.getItem("gemini_base_url") || "https://generativelanguage.googleapis.com/v1beta");
  const [selectedModel, setSelectedModel] = useState(() => localStorage.getItem("gemini_model") || "gemini-3-flash-preview");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if ((!input.trim() && attachments.length === 0) || isLoading) return;

    const userMessage: ChatMessage = { 
      role: "user", 
      content: input,
      attachments: attachments.length > 0 ? [...attachments] : undefined
    };
    
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setAttachments([]);
    setIsLoading(true);

    try {
      const response = await sendMessage(input, messages, userMessage.attachments || [], apiKey, selectedModel, baseUrl);
      setMessages((prev) => [...prev, response]);
    } catch (error: any) {
      console.error("Error sending message:", error);
      setMessages((prev) => [
        ...prev,
        { role: "model", content: `Error: ${error.message || "Something went wrong."}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = (reader.result as string).split(",")[1];
        setAttachments((prev) => [
          ...prev,
          {
            mimeType: file.type,
            data: base64Data,
            name: file.name,
          },
        ]);
      };
      reader.readAsDataURL(file);
    }
    // Reset input
    e.target.value = "";
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Data = (reader.result as string).split(",")[1];
          setAttachments((prev) => [
            ...prev,
            {
              mimeType: "audio/webm",
              data: base64Data,
              name: "Voice Message",
            },
          ]);
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Could not access microphone. Please check permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder) {
      mediaRecorder.stop();
      setIsRecording(false);
      setMediaRecorder(null);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem("gemini_api_key", apiKey);
    localStorage.setItem("gemini_base_url", baseUrl);
    localStorage.setItem("gemini_model", selectedModel);
    setShowSettings(false);
  };

  return (
    <div className="flex flex-col h-screen max-w-4xl mx-auto bg-white shadow-2xl border-x border-black/5 md:rounded-3xl md:my-4 md:h-[calc(100vh-2rem)] overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-black/5 bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-black flex items-center justify-center shadow-lg shadow-black/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold tracking-tight text-xl">ShonarGPT</h1>
            <p className="text-[10px] text-black/40 uppercase tracking-widest font-bold">Multimodal Assistant</p>
          </div>
        </div>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className="p-2.5 hover:bg-black/5 rounded-xl transition-all active:scale-95"
          aria-label="Settings"
        >
          <Settings className="w-5 h-5 text-black/60" />
        </button>
      </header>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            className="absolute top-20 right-8 w-80 bg-white border border-black/10 rounded-3xl shadow-2xl z-20 p-6"
          >
            <div className="flex justify-between items-center mb-6">
              <h2 className="font-bold text-lg">Settings</h2>
              <button onClick={() => setShowSettings(false)}>
                <X className="w-5 h-5 text-black/40 hover:text-black transition-colors" />
              </button>
            </div>
            <form onSubmit={handleSaveSettings} className="space-y-6">
              <div>
                <label className="text-[10px] uppercase tracking-wider font-bold text-black/40 mb-2 block">
                  API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter your API key..."
                  className="w-full px-4 py-3 bg-black/5 border-2 border-transparent rounded-2xl text-sm focus:border-black/10 focus:bg-white outline-none transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider font-bold text-black/40 mb-2 block">
                  Base URL (Optional)
                </label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="e.g. https://openrouter.ai/api/v1"
                  className="w-full px-4 py-3 bg-black/5 border-2 border-transparent rounded-2xl text-sm focus:border-black/10 focus:bg-white outline-none transition-all"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase tracking-wider font-bold text-black/40 mb-2 block">
                  Model Identifier
                </label>
                <input
                  type="text"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  placeholder="e.g. google/gemini-2.0-flash-001"
                  className="w-full px-4 py-3 bg-black/5 border-2 border-transparent rounded-2xl text-sm focus:border-black/10 focus:bg-white outline-none transition-all"
                />
              </div>
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-4 bg-black text-white rounded-2xl text-sm font-bold hover:bg-black/80 transition-all active:scale-[0.98] shadow-lg shadow-black/10"
                >
                  Save Configuration
                </button>
              </div>
              <p className="text-[10px] text-black/40 text-center leading-relaxed">
                Settings are stored locally in your browser session.
              </p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto px-6 py-8 space-y-10 scrollbar-hide">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
            <div className="w-20 h-20 rounded-[2.5rem] bg-black/5 flex items-center justify-center animate-pulse">
              <Sparkles className="w-10 h-10 text-black/20" />
            </div>
            <div className="max-w-xs">
              <p className="text-2xl font-bold tracking-tight text-black/80">Welcome to ShonarGPT</p>
              <p className="text-sm text-black/40 mt-2">Upload images, files, or record voice to start a multimodal conversation.</p>
            </div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "flex gap-4",
              msg.role === "user" ? "flex-row-reverse" : "flex-row"
            )}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm",
                msg.role === "user" ? "bg-black/5" : "bg-black"
              )}
            >
              {msg.role === "user" ? (
                <User className="w-5 h-5 text-black/60" />
              ) : (
                <Sparkles className="w-5 h-5 text-white" />
              )}
            </div>
            <div
              className={cn(
                "max-w-[85%] space-y-3",
                msg.role === "user" ? "text-right" : "text-left"
              )}
            >
              <div
                className={cn(
                  "px-5 py-4 rounded-[2rem] shadow-sm",
                  msg.role === "user"
                    ? "bg-black text-white rounded-tr-none"
                    : "bg-black/5 text-black rounded-tl-none"
                )}
              >
                {/* Attachments in message */}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {msg.attachments.map((att, i) => (
                      <div key={i} className="relative group">
                        {att.mimeType.startsWith("image/") ? (
                          <img 
                            src={`data:${att.mimeType};base64,${att.data}`} 
                            alt="attachment" 
                            className="w-32 h-32 object-cover rounded-xl border border-white/10"
                          />
                        ) : (
                          <div className="flex items-center gap-2 px-3 py-2 bg-white/10 rounded-xl border border-white/10 text-xs">
                            <FileText className="w-4 h-4" />
                            <span className="truncate max-w-[100px]">{att.name || "File"}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="markdown-body">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
                
                {msg.thinking && (
                  <div className={cn(
                    "mt-4 pt-4 border-t italic text-xs",
                    msg.role === "user" ? "border-white/10 text-white/60" : "border-black/10 text-black/60"
                  )}>
                    <p>"{msg.thinking}"</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ))}
        {isLoading && (
          <div className="flex gap-4">
            <div className="w-10 h-10 rounded-2xl bg-black flex items-center justify-center flex-shrink-0">
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            </div>
            <div className="px-5 py-4 rounded-[2rem] bg-black/5 text-black rounded-tl-none flex items-center gap-3">
              <div className="flex gap-1">
                <span className="w-1.5 h-1.5 bg-black/20 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                <span className="w-1.5 h-1.5 bg-black/20 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                <span className="w-1.5 h-1.5 bg-black/20 rounded-full animate-bounce"></span>
              </div>
              <span className="text-sm font-medium text-black/40">ShonarGPT is thinking...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* Input Bar */}
      <footer className="px-6 py-6 bg-white border-t border-black/5">
        {/* Attachment Previews */}
        <AnimatePresence>
          {attachments.length > 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex flex-wrap gap-3 mb-4 p-3 bg-black/5 rounded-2xl"
            >
              {attachments.map((att, i) => (
                <div key={i} className="relative group">
                  {att.mimeType.startsWith("image/") ? (
                    <img 
                      src={`data:${att.mimeType};base64,${att.data}`} 
                      alt="preview" 
                      className="w-16 h-16 object-cover rounded-xl border border-black/10"
                    />
                  ) : (
                    <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-xl border border-black/10 text-xs h-16 w-32">
                      <FileText className="w-4 h-4 text-black/40" />
                      <span className="truncate text-[10px] font-medium">{att.name}</span>
                    </div>
                  )}
                  <button 
                    onClick={() => removeAttachment(i)}
                    className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative flex items-end gap-3">
          <div className="flex gap-1 mb-1">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 hover:bg-black/5 rounded-xl text-black/40 hover:text-black transition-all active:scale-90"
              title="Attach File"
            >
              <Paperclip className="w-5 h-5" />
            </button>
            <button
              onClick={isRecording ? stopRecording : startRecording}
              className={cn(
                "p-2.5 rounded-xl transition-all active:scale-90",
                isRecording ? "bg-red-500 text-white animate-pulse" : "hover:bg-black/5 text-black/40 hover:text-black"
              )}
              title={isRecording ? "Stop Recording" : "Record Voice"}
            >
              {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
          </div>
          
          <div className="flex-1 relative">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask ShonarGPT anything..."
              className="w-full pl-6 pr-14 py-4 bg-black/5 border-none rounded-[2rem] text-sm focus:ring-2 focus:ring-black/5 focus:bg-white outline-none transition-all placeholder:text-black/20 resize-none min-h-[56px] max-h-32"
            />
            <button
              onClick={handleSend}
              disabled={(!input.trim() && attachments.length === 0) || isLoading}
              className="absolute right-2 bottom-2 p-3 bg-black text-white rounded-2xl hover:bg-black/80 disabled:opacity-20 disabled:hover:bg-black transition-all active:scale-95 shadow-lg shadow-black/10"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          multiple 
          className="hidden" 
        />
        
        <p className="text-[10px] text-center mt-4 text-black/20 uppercase tracking-[0.2em] font-bold">
          ShonarGPT Intelligence • Local Access
        </p>
      </footer>
    </div>
  );
}
