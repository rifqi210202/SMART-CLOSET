import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { parseVoiceCommand } from '../logic/smartClosetState';
import type { CameraPresetId, SmartClosetAction } from '../types/smartCloset';

export interface VoiceHistoryEntry {
  id: number;
  transcript: string;
  intentLabel: string;
  matched: boolean;
  timestamp: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface UseVoiceControlOptions {
  dispatch: (action: SmartClosetAction) => void;
  onCameraPreset: (preset: CameraPresetId) => void;
}

export function useVoiceControl({ dispatch, onCameraPreset }: UseVoiceControlOptions) {
  const [isListening, setIsListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const [language, setLanguage] = useState<'id-ID' | 'en-US'>('id-ID');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastFeedback, setLastFeedback] = useState(
    'Siap menerima perintah suara real-time (contoh: "Buka closet", "Nyalakan bidet", "Flush otomatis").',
  );
  const [history, setHistory] = useState<VoiceHistoryEntry[]>([]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wantListeningRef = useRef(false);
  const entryIdRef = useRef(0);
  const dispatchRef = useRef(dispatch);
  const cameraRef = useRef(onCameraPreset);

  dispatchRef.current = dispatch;
  cameraRef.current = onCameraPreset;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  const executeVoiceText = useCallback((rawText: string, speakResponse = true) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;

    const parsed = parseVoiceCommand(cleaned);
    setLastFeedback(parsed.spokenFeedback);

    if (parsed.matched) {
      if (parsed.action) {
        dispatchRef.current(parsed.action);
      }
      if (parsed.cameraPreset) {
        cameraRef.current(parsed.cameraPreset);
      }
      if (speakResponse) {
        soundEngine.speakFeedback(parsed.spokenFeedback);
      }
    } else if (speakResponse) {
      soundEngine.playBeep(420, 0.1, 0.05);
    }

    const now = new Date();
    const timestamp = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    entryIdRef.current += 1;
    setHistory((prev) => [
      {
        id: entryIdRef.current,
        transcript: cleaned,
        intentLabel: parsed.intentLabel,
        matched: parsed.matched,
        timestamp,
      },
      ...prev.slice(0, 7),
    ]);
  }, []);

  const stopListening = useCallback(() => {
    wantListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  }, []);

  const startListening = useCallback(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setLastFeedback(
        'Browser ini tidak mendukung mikrofon Web Speech API. Gunakan kolom perintah suara cepat di bawah.',
      );
      return;
    }

    wantListeningRef.current = true;
    const rec = new RecCtor();
    rec.lang = language;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          setInterimTranscript('');
          executeVoiceText(text, true);
        } else {
          interim += text;
        }
      }
      if (interim) {
        setInterimTranscript(interim);
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        wantListeningRef.current = false;
        setIsListening(false);
        setLastFeedback(
          'Izin mikrofon ditolak. Izinkan akses mikrofon di browser atau gunakan tombol perintah suara cepat.',
        );
      }
    };

    rec.onend = () => {
      if (wantListeningRef.current) {
        try {
          rec.start();
        } catch {
          wantListeningRef.current = false;
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    try {
      rec.start();
      recognitionRef.current = rec;
      setIsListening(true);
      setLastFeedback(
        language === 'id-ID'
          ? 'Mikrofon aktif (Bahasa Indonesia) — ucapkan perintah Anda sekarang...'
          : 'Microphone active (English) — speak your command now...',
      );
      soundEngine.playBeep(1046, 0.07, 0.06);
    } catch {
      wantListeningRef.current = false;
      setIsListening(false);
    }
  }, [executeVoiceText, language]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      wantListeningRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  return {
    isListening,
    supported,
    language,
    setLanguage,
    interimTranscript,
    lastFeedback,
    history,
    toggleListening,
    executeVoiceText,
  };
}
