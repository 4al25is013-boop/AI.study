import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send, Loader2, User, GraduationCap, AlertCircle, Paperclip, Sparkles, Trash2 } from 'lucide-react';
import type { Topic, ChatMessage } from '@/lib/types';
import { askTeacher } from '@/lib/ai';
import { answerQuestion } from '@/lib/textEngine';
import TopicSelector from '@/components/TopicSelector';

interface Props {
  topics: Topic[];
  selectedTopic: Topic | null;
  onSelectTopic: (id: string) => void;
}

export default function AskTeacher({ topics, selectedTopic, onSelectTopic }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedTopic) {
      setMessages([{
        role: 'teacher',
        content: `Hi! I'm your AI Teacher for "${selectedTopic.title}". I'll answer based on your uploaded study material. Ask me anything!`,
        timestamp: new Date().toISOString(),
      }]);
      setError(null);
    } else { setMessages([]); }
  }, [selectedTopic?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, thinking]);

  const handleSend = async () => {
    if (!input.trim() || !selectedTopic || thinking) return;
    const userMsg: ChatMessage = { role: 'user', content: input.trim(), timestamp: new Date().toISOString() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput('');
    setThinking(true);
    setError(null);
    try {
      const chatHistory = newMessages.filter((m) => m.role === 'user' || m.role === 'teacher').slice(1).map((m) => ({
        role: m.role === 'teacher' ? 'assistant' as const : 'user' as const, content: m.content,
      }));
      const answer = await askTeacher(selectedTopic.title, selectedTopic.content, chatHistory);
      setMessages((prev) => [...prev, { role: 'teacher', content: answer, timestamp: new Date().toISOString() }]);
    } catch (e) {
      const fallback = answerQuestion(selectedTopic.content, userMsg.content);
      setMessages((prev) => [...prev, { role: 'teacher', content: fallback, timestamp: new Date().toISOString() }]);
      setError('AI is unavailable — showing a basic answer from your study material.');
    } finally { setThinking(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const suggestedQuestions = selectedTopic ? [
    `What are the main concepts in ${selectedTopic.title}?`,
    `Explain the key points of this topic.`,
    `What should I remember most?`,
    `Give me a simple explanation of this topic.`,
  ] : [];

  return (
    <div className="p-4 lg:p-6 max-w-7xl mx-auto h-full flex flex-col animate-fade-in">
      <div className="grid lg:grid-cols-[260px_1fr] gap-6 flex-1 min-h-0">
        <TopicSelector topics={topics} selectedTopic={selectedTopic} onSelect={onSelectTopic} />

        <div className="card flex flex-col min-h-[400px] max-h-[calc(100vh-140px)] overflow-hidden">
          {!selectedTopic ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center mx-auto mb-4" style={{ background: 'rgb(var(--color-primary-light))' }}>
                  <MessageCircle className="w-10 h-10" style={{ color: 'rgb(var(--color-primary))' }} />
                </div>
                <h3 className="font-semibold text-lg" style={{ color: 'rgb(var(--color-text))' }}>AI Personal Teacher</h3>
                <p className="text-sm mt-1 max-w-xs mx-auto" style={{ color: 'rgb(var(--color-text-muted))' }}>
                  Select a topic to start asking questions about your study material.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Chat header */}
              <div className="flex items-center gap-3 px-5 py-3.5 border-b" style={{ borderColor: 'rgb(var(--color-border))' }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgb(var(--color-primary))' }}>
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate" style={{ color: 'rgb(var(--color-text))' }}>AI Teacher</p>
                  <p className="text-xs truncate" style={{ color: 'rgb(var(--color-text-muted))' }}>{selectedTopic.title}</p>
                </div>
                {messages.length > 1 && (
                  <button
                    onClick={() => setMessages([messages[0]])}
                    className="btn-ghost p-2"
                    title="Clear chat"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Messages */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4 chat-scroll">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''} animate-fade-in`}>
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{
                      background: msg.role === 'user' ? 'rgb(var(--color-surface-2))' : 'rgb(var(--color-primary))',
                    }}>
                      {msg.role === 'user'
                        ? <User className="w-4 h-4" style={{ color: 'rgb(var(--color-text-muted))' }} />
                        : <GraduationCap className="w-4 h-4 text-white" />}
                    </div>
                    <div className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${msg.role === 'user' ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}
                      style={msg.role === 'user'
                        ? { background: 'rgb(var(--color-primary))', color: '#fff' }
                        : { background: 'rgb(var(--color-surface-2))', color: 'rgb(var(--color-text))' }}>
                      <p className="whitespace-pre-line">{msg.content}</p>
                    </div>
                  </div>
                ))}

                {error && (
                  <div className="flex items-center gap-2 text-xs rounded-lg px-3 py-2 animate-fade-in" style={{ background: 'rgba(255,159,10,0.1)', color: '#F09F0A' }}>
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
                  </div>
                )}

                {thinking && (
                  <div className="flex gap-3 animate-fade-in">
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgb(var(--color-primary))' }}>
                      <GraduationCap className="w-4 h-4 text-white" />
                    </div>
                    <div className="px-4 py-3 rounded-2xl rounded-tl-sm" style={{ background: 'rgb(var(--color-surface-2))' }}>
                      <div className="flex gap-1">
                        <span className="w-2 h-2 rounded-full animate-pulse-soft" style={{ background: 'rgb(var(--color-primary))', animationDelay: '0ms' }} />
                        <span className="w-2 h-2 rounded-full animate-pulse-soft" style={{ background: 'rgb(var(--color-primary))', animationDelay: '200ms' }} />
                        <span className="w-2 h-2 rounded-full animate-pulse-soft" style={{ background: 'rgb(var(--color-primary))', animationDelay: '400ms' }} />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Suggested questions */}
              {messages.length <= 1 && !thinking && (
                <div className="px-5 pb-2 flex flex-wrap gap-2">
                  {suggestedQuestions.map((q) => (
                    <button key={q} onClick={() => setInput(q)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5"
                      style={{ background: 'rgb(var(--color-primary-light))', color: 'rgb(var(--color-primary))' }}>
                      <Sparkles className="w-3 h-3" /> {q}
                    </button>
                  ))}
                </div>
              )}

              {/* Input */}
              <div className="p-4 border-t" style={{ borderColor: 'rgb(var(--color-border))' }}>
                <div className="flex items-center gap-2">
                  <button className="p-2.5 rounded-xl transition-all hover:bg-[rgb(var(--color-surface-2))]" style={{ color: 'rgb(var(--color-text-muted))' }} title="Attach file">
                    <Paperclip className="w-5 h-5" />
                  </button>
                  <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown}
                    placeholder="Ask about your study material..." className="input-field flex-1" disabled={thinking} />
                  <button onClick={handleSend} disabled={!input.trim() || thinking}
                    className="w-10 h-10 rounded-xl flex items-center justify-center transition-all active:scale-95 disabled:opacity-50 shrink-0"
                    style={{ background: 'rgb(var(--color-primary))', color: '#fff' }}>
                    {thinking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
