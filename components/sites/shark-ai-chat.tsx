"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Sparkles, Loader2 } from "lucide-react";

const ChatContent = dynamic(() => import("./shark-ai-chat-content"), {
  ssr: false,
  loading: () => (
    <div className="fixed bottom-24 right-6 z-50 md:bottom-6" role="status" aria-label="Loading chat">
      <Loader2 className="h-10 w-10 animate-spin text-cyan-400" />
    </div>
  ),
});

export default function SharkAIChat() {
  const [activated, setActivated] = useState(false);
  if (activated) return <ChatContent />;
  return (
    <button
      type="button"
      onClick={() => setActivated(true)}
      aria-label="Open Shark AI chat"
      className="fixed bottom-24 right-6 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30 md:bottom-6"
    >
      <Sparkles size={16} />
    </button>
  );
}
