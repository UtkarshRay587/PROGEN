
import React, { useState, useRef, useCallback } from 'react';
import { generateSpeech, generateScript } from './services/geminiService';
import { VOICES, COUGH_SOUND_BASE64, SCRIPT_PLACEHOLDER, DEFAULT_SCRIPT_PROMPT } from './constants';
import { VoiceOption } from './types';
import { decodeAudioData, decode, concatenateAudioBuffers, exportBufferToWav } from './utils/audioUtils';

const AudioSparkIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 3V5C16.97 5 21 9.03 21 14H23C23 7.92 18.08 3 12 3M12 7C14.76 7 17 9.24 17 12H19C19 8.13 15.87 5 12 5V7M16.5 12H14.5C14.5 13.11 14.05 14.11 13.36 14.86L14.77 16.27C15.89 15.15 16.5 13.65 16.5 12M9 12C9 14.21 10.79 16 13 16V18C9.69 18 7 15.31 7 12H9M4.27 3L3 4.27L12 13.27V14H10C10 16.21 11.79 18 14 18V20C9.69 20 6 16.31 6 12H4C4 12.18 4.03 12.36 4.05 12.54L1.38 9.87C1.13 9.91 1 9.95 1 10V14C1 18.97 5.03 23 10 23H12V21H10C6.13 21 3 17.87 3 14H5C5 17.31 7.69 20 11 20V18.27L19.73 21L21 19.73L4.27 3Z" /><path d="M19.73,12.27L21.73,10.27L20.27,8.81L21.73,7.35L20.27,5.89L18.81,7.35L17.35,5.89L15.89,7.35L17.35,8.81L15.89,10.27L17.35,11.73L18.81,10.27L19.73,11.27V12.27Z" /></svg>
);
const MagicWandIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v1.046a1 1 0 01-1.421.902l-.024-.012a4.502 4.502 0 00-3.11 3.11l-.012.024a1 1 0 01-.902 1.42V8a1 1 0 01-2 0V7a1 1 0 01.902-1.42l.024-.012a4.502 4.502 0 003.11-3.11l.012-.024A1 1 0 018 1.046V0a1 1 0 012 0v1.046a1 1 0 01-.7.954zM3 15.5A1.5 1.5 0 014.5 14h11a1.5 1.5 0 010 3h-11A1.5 1.5 0 013 15.5z" clipRule="evenodd" /></svg>
);
const PlayIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
);
const StopIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd" /></svg>
);
const DownloadIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor"><path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" /><path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" /></svg>
);


const App: React.FC = () => {
  const [script, setScript] = useState<string>('');
  const [selectedVoice, setSelectedVoice] = useState<string>(VOICES[0].value);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [downloadableAudio, setDownloadableAudio] = useState<Blob | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const stopPlayback = useCallback(() => {
    activeSourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) { /* Ignore */ }
    });
    activeSourcesRef.current = [];
    setIsPlaying(false);
  }, []);

  const handleGenerateAndPlay = async () => {
    if (!script.trim()) {
      setError("Script cannot be empty.");
      return;
    }
    setError(null);
    setIsLoading(true);
    setDownloadableAudio(null);
    stopPlayback();

    if (!audioContextRef.current) {
      try {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      } catch (e) {
        setError("Could not create AudioContext. Your browser might not support it.");
        setIsLoading(false);
        return;
      }
    }
    if (audioContextRef.current.state === 'suspended') await audioContextRef.current.resume();
    
    setLoadingMessage('Parsing script...');
    const segments = script.split(/(\[cough\])/gi).filter(s => s.trim() !== '');

    try {
      setLoadingMessage('Generating audio...');
      const audioDataPromises = segments.map(segment => 
        segment.toLowerCase() === '[cough]' ? Promise.resolve(COUGH_SOUND_BASE64) : generateSpeech(segment, selectedVoice)
      );

      const audioData = await Promise.all(audioDataPromises);

      setLoadingMessage('Decoding audio...');
      const bufferPromises = audioData.map(data => 
        decodeAudioData(decode(data), audioContextRef.current!, 24000, 1)
      );
      const audioBuffers = await Promise.all(bufferPromises);

      const concatenatedBuffer = concatenateAudioBuffers(audioBuffers, audioContextRef.current!);
      const wavBlob = exportBufferToWav(concatenatedBuffer);
      setDownloadableAudio(wavBlob);
      
      setLoadingMessage('Playing audio...');
      setIsPlaying(true);
      
      const source = audioContextRef.current.createBufferSource();
      source.buffer = concatenatedBuffer;
      source.connect(audioContextRef.current.destination);
      source.start(0);
      source.onended = () => setIsPlaying(false);
      activeSourcesRef.current = [source];

    } catch (err: any) {
      console.error(err);
      setError(`An error occurred: ${err.message}`);
      setIsPlaying(false);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };
  
  const handleGenerateScript = async () => {
    setError(null);
    setIsLoading(true);
    setLoadingMessage('PROGEN AI is writing a script...');
    try {
      const newScript = await generateScript(DEFAULT_SCRIPT_PROMPT);
      setScript(newScript);
    } catch (err: any) {
      console.error(err);
      setError(`Failed to generate script: ${err.message}`);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleDownload = () => {
    if (!downloadableAudio) return;

    const url = URL.createObjectURL(downloadableAudio);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = 'progen_ai_speech.wav';
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-2xl mx-auto space-y-8">
        <header className="text-center">
          <div className="flex items-center justify-center gap-3">
            <AudioSparkIcon className="w-8 h-8 text-brand-accent"/>
            <h1 className="text-4xl font-bold text-white tracking-tight">PROGEN AI</h1>
          </div>
          <p className="text-brand-text-secondary mt-2">Professional Voice Generation Studio</p>
        </header>
        
        <main className="bg-brand-secondary rounded-xl shadow-2xl p-6 space-y-6">
          <div>
            <label htmlFor="voice-select" className="block text-sm font-medium text-brand-text-secondary mb-2">Voice</label>
            <select
              id="voice-select"
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              disabled={isLoading || isPlaying}
              className="w-full bg-brand-tertiary border border-gray-600 rounded-lg px-3 py-2.5 text-white focus:ring-2 focus:ring-brand-accent focus:outline-none transition"
            >
              {VOICES.map((voice: VoiceOption) => (
                <option key={voice.value} value={voice.value}>{voice.name}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
                <label htmlFor="script-input" className="block text-sm font-medium text-brand-text-secondary">Script</label>
                <button
                    onClick={handleGenerateScript}
                    disabled={isLoading || isPlaying}
                    className="flex items-center gap-1.5 text-sm font-medium text-brand-accent hover:text-brand-accent-hover disabled:text-gray-500 disabled:cursor-not-allowed transition"
                >
                  <MagicWandIcon className="h-4 w-4"/>
                  Generate Script
                </button>
            </div>
            <textarea
              id="script-input"
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder={SCRIPT_PLACEHOLDER}
              disabled={isLoading || isPlaying}
              className="w-full h-48 bg-brand-tertiary border border-gray-600 rounded-lg p-4 text-brand-text focus:ring-2 focus:ring-brand-accent focus:outline-none transition resize-y"
            />
          </div>

          {error && <div className="bg-red-900/50 border border-red-700/50 text-red-200 px-4 py-3 rounded-lg text-sm">{error}</div>}

          {isLoading ? (
                <div className="flex items-center justify-center text-center p-3 bg-brand-tertiary rounded-lg">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-brand-text-secondary font-medium">{loadingMessage || 'Processing...'}</span>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button
                        onClick={handleGenerateAndPlay}
                        disabled={isLoading || isPlaying}
                        className="sm:col-span-2 flex-grow bg-brand-accent hover:bg-brand-accent-hover disabled:bg-indigo-900/50 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition duration-200 flex items-center justify-center gap-2"
                    >
                         <PlayIcon className="h-5 w-5"/>
                        Generate
                    </button>
                    <div className="flex gap-4">
                      <button
                          onClick={stopPlayback}
                          disabled={!isPlaying}
                          className="w-full bg-brand-tertiary hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold p-3 rounded-lg transition duration-200 flex items-center justify-center"
                          aria-label="Stop playback"
                      >
                          <StopIcon className="h-5 w-5"/>
                      </button>
                      <button
                          onClick={handleDownload}
                          disabled={!downloadableAudio}
                          className="w-full bg-brand-tertiary hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold p-3 rounded-lg transition duration-200 flex items-center justify-center"
                          aria-label="Download audio"
                      >
                          <DownloadIcon className="h-5 w-5"/>
                      </button>
                    </div>
                </div>
            )}
        </main>
      </div>
    </div>
  );
};

export default App;
