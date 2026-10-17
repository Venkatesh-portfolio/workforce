import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  Globe,
  Mic,
  MicOff,
  Send,
  Volume2,
  X
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { SpeakButton } from '../ui/SpeakButton';

interface Message {
  sender: 'user' | 'assistant';
  text: string;
  actionProposed?: any;
  timestamp: string;
}

interface VoiceAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActionCompleted?: () => void;
  role?: 'WORKER' | 'EMPLOYER';
}

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  isOpen,
  onClose,
  onActionCompleted,
}) => {
  const { user } = useAuth();
  const [language, setLanguage] = useState<'en' | 'te' | 'hi'>('en');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [loading, setLoading] = useState(false);
  const [pendingAction, setPendingAction] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Initial welcome message
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const welcomeEn =
        user?.role === 'EMPLOYER'
          ? 'Hello! I am your WORKFORCE Voice Assistant. Speak or type to create a job (e.g. "I need 5 construction helpers tomorrow in Karimnagar for 800 rupees") or check your postings.'
          : 'Namaste! I am your WORKFORCE Voice Assistant. Ask me to find jobs near you, read wages and working hours, or accept pending offers.';

      const welcomeTe =
        user?.role === 'EMPLOYER'
          ? 'నమస్కారం! నేను మీ WORKFORCE వాయిస్ అసిస్టెంట్‌ని. కొత్త పనిని సృష్టించడానికి లేదా మీ పనులను తనిఖీ చేయడానికి మాట్లాడండి లేదా టైప్ చేయండి.'
          : 'నమస్కారం! నేను మీ WORKFORCE వాయిస్ అసిస్టెంట్‌ని. మీ సమీపంలోని పనులను కనుగొనడానికి, వేతనాలు వినడానికి లేదా ఆఫర్లను అంగీకరించడానికి మాట్లాడండి.';

      setMessages([
        {
          sender: 'assistant',
          text: language === 'te' ? welcomeTe : welcomeEn,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  }, [isOpen, language, user?.role, messages.length]);

  // Setup Web Speech Recognition
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      if (transcript.trim()) {
        handleSendMessage(transcript);
      }
    };

    recognition.onerror = (event: any) => {
      setIsListening(false);
      if (event.error !== 'no-speech') {
        setError(`Microphone notice: ${event.error}. You can also type your message below.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [language]);

  if (!isOpen) return null;

  const toggleListening = () => {
    setError(null);
    if (!speechSupported) {
      setError('Speech recognition is not supported in this browser. Please type your message below.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.lang =
          language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
        try {
          recognitionRef.current.start();
        } catch {
          recognitionRef.current.stop();
          setTimeout(() => recognitionRef.current?.start(), 150);
        }
      }
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || loading) return;

    setError(null);
    setInputText('');

    const newMessages: Message[] = [
      ...messages,
      {
        sender: 'user',
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    setMessages(newMessages);
    setLoading(true);

    try {
      const res = await api.chatWithAI({
        message: text,
        language,
        contextState: { pendingAction },
      });

      const assistantMsg: Message = {
        sender: 'assistant',
        text: res.replyText,
        actionProposed: res.actionProposed,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages([...newMessages, assistantMsg]);

      if (res.actionProposed) {
        setPendingAction(res.actionProposed);
      } else {
        setPendingAction(null);
        if (onActionCompleted) onActionCompleted();
      }

      // Automatically speak the assistant's reply if speech synthesis is available
      if ('speechSynthesis' in window && res.speechText) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(res.speechText);
        utterance.lang = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
        utterance.rate = 0.95;
        window.speechSynthesis.speak(utterance);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to process assistant request.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAction = () => {
    handleSendMessage('confirm');
  };

  const handleCancelAction = () => {
    setPendingAction(null);
    setMessages((prev) => [
      ...prev,
      {
        sender: 'assistant',
        text: 'Action cancelled. How else can I assist you?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="bg-navy-900 text-white p-4 sm:p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-blue flex items-center justify-center shadow">
              <Bot size={22} className="text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">WORKFORCE Voice Assistant</h2>
              <p className="text-[11px] text-blue-200">
                Societal-Impact Voice & Text AI • {user?.role} Mode
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Selector */}
            <div className="flex items-center bg-navy-800 rounded-xl p-1 border border-navy-700">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2 py-1 rounded-lg text-xs font-bold transition ${
                  language === 'en' ? 'bg-brand-blue text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('te')}
                className={`px-2 py-1 rounded-lg text-xs font-bold transition ${
                  language === 'te' ? 'bg-brand-blue text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                తెలుగు
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-2 py-1 rounded-lg text-xs font-bold transition ${
                  language === 'hi' ? 'bg-brand-blue text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                हिंदी
              </button>
            </div>

            <button
              onClick={() => {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                onClose();
              }}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-navy-800 transition"
              aria-label="Close modal"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-red-50 border-b border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Conversation Thread */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] p-3.5 rounded-2xl text-sm leading-relaxed shadow-sm ${
                  m.sender === 'user'
                    ? 'bg-brand-blue text-white rounded-br-none'
                    : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'
                }`}
              >
                <p>{m.text}</p>

                {/* Read Aloud Button for Assistant message */}
                {m.sender === 'assistant' && (
                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <SpeakButton text={m.text} language={language} size="sm" label="Listen" />
                    <span className="text-[10px] text-slate-400">{m.timestamp}</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Pending Action Confirmation Card */}
          {pendingAction && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 shadow-md space-y-3">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-xs uppercase tracking-wider">
                <CheckCircle2 size={16} className="text-amber-600" />
                Action Requires Your Confirmation
              </div>
              <div className="text-sm font-semibold text-slate-900 bg-white p-3 rounded-xl border border-amber-200">
                {pendingAction.summary}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleConfirmAction}
                  disabled={loading}
                  className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow transition flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  <Check size={16} />
                  Confirm & Execute
                </button>
                <button
                  type="button"
                  onClick={handleCancelAction}
                  disabled={loading}
                  className="px-4 py-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition min-h-[44px]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 text-slate-500 text-xs italic">
              <div className="w-2 h-2 rounded-full bg-brand-blue animate-ping" />
              <span>WORKFORCE AI is interpreting your request...</span>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Voice Microphone & Text Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200 space-y-3">
          {/* Large Accessible Microphone Button */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={toggleListening}
              className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg transition-all ${
                isListening
                  ? 'bg-red-500 text-white scale-110 ring-4 ring-red-200 animate-pulse'
                  : 'bg-brand-blue hover:bg-blue-600 text-white'
              }`}
              title={isListening ? 'Listening... Tap to stop' : 'Tap and speak'}
              aria-label={isListening ? 'Listening' : 'Tap to speak'}
            >
              {isListening ? <Mic size={28} /> : <Mic size={26} />}
            </button>
          </div>

          <div className="text-center text-xs font-bold text-slate-500">
            {isListening ? (
              <span className="text-red-600 animate-pulse">Listening now... Speak your request</span>
            ) : (
              <span>Tap microphone to speak, or type below</span>
            )}
          </div>

          {/* Text Input Fallback Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                language === 'te'
                  ? 'మీ సందేశాన్ని ఇక్కడ టైప్ చేయండి...'
                  : 'Type your question or request here...'
              }
              className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue min-h-[44px]"
            />
            <button
              type="submit"
              disabled={loading || !inputText.trim()}
              className="px-4 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-600 text-white font-bold text-sm shadow transition disabled:opacity-50 min-h-[44px]"
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
