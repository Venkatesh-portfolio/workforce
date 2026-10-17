import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import React, { useEffect, useState } from 'react';

interface SpeakButtonProps {
  text: string;
  language?: 'en' | 'te' | 'hi';
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  language = 'en',
  label,
  size = 'md',
  className = '',
}) => {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (!('speechSynthesis' in window)) {
      setSupported(false);
    }
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported) return null;

  const handleSpeak = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    
    // Choose voice language
    if (language === 'te') {
      utterance.lang = 'te-IN';
    } else if (language === 'hi') {
      utterance.lang = 'hi-IN';
    } else {
      utterance.lang = 'en-IN';
    }

    utterance.rate = 0.95; // Slightly slower for enhanced accessibility and clarity
    utterance.pitch = 1.0;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  };

  const sizeClasses = {
    sm: 'p-1.5 text-xs gap-1',
    md: 'px-2.5 py-1.5 text-xs gap-1.5 min-h-[38px]',
    lg: 'px-4 py-2 text-sm gap-2 min-h-[44px]',
  };

  return (
    <button
      type="button"
      onClick={handleSpeak}
      className={`inline-flex items-center justify-center font-bold rounded-xl transition shadow-sm ${
        speaking
          ? 'bg-amber-500 text-white animate-pulse'
          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border border-slate-300'
      } ${sizeClasses[size]} ${className}`}
      title={speaking ? 'Stop speaking' : 'Listen aloud'}
      aria-label={speaking ? 'Stop speaking' : 'Listen aloud'}
    >
      {speaking ? (
        <>
          <VolumeX size={size === 'sm' ? 14 : 16} />
          {label && <span>Stop</span>}
        </>
      ) : (
        <>
          <Volume2 size={size === 'sm' ? 14 : 16} className="text-brand-blue" />
          {label && <span>{label}</span>}
        </>
      )}
    </button>
  );
};
