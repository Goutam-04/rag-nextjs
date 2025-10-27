"use client";
import { useState } from "react";

export default function Home() {
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const newMessages = [...messages, { role: "user", content: input }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages }),
      });
      const data = await res.json();
      if (data.reply)
        setMessages([...newMessages, { role: "assistant", content: data.reply }]);
    } catch {
      alert("Error: unable to connect");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ maxWidth: 600, margin: "auto", padding: 20 }}>
      <h2>Wanderlust Voyages Chatbot</h2>

      <div
        style={{
          border: "1px solid #ccc",
          padding: 10,
          borderRadius: 10,
          height: "60vh",
          overflowY: "auto",
          marginBottom: 10,
        }}
      >
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              background: msg.role === "user" ? "#0070f3" : "#444",
              color: "white",
              margin: "5px 0",
              padding: "8px 12px",
              borderRadius: 10,
              textAlign: msg.role === "user" ? "right" : "left",
            }}
          >
            <b>{msg.role === "user" ? "You: " : "Bot: "}</b>
            {msg.content}
          </div>
        ))}
        {loading && <p style={{ color: "#888" }}>Bot is typing...</p>}
      </div>

      <form onSubmit={sendMessage} style={{ display: "flex", gap: 10 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask me about Wanderlust Voyages..."
          style={{ flex: 1, padding: 10, borderRadius: 5 }}
        />
        <button
          disabled={loading}
          style={{
            padding: "10px 20px",
            borderRadius: 5,
            background: "#0070f3",
            color: "white",
            border: "none",
          }}
        >
          Send
        </button>
      </form>
    </main>
  );
}
