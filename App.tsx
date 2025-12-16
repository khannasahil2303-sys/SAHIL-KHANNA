
import React, { useState, useEffect } from 'react';
import { InputForm } from './components/InputForm';
import { Dashboard } from './components/Dashboard';
import { analyzePortfolio } from './services/geminiService';
import { UserProfile, Holding, AnalysisResult } from './types';
import { ShieldCheck } from 'lucide-react';

const LOADING_MESSAGES = [
  "Connecting to Indian Market Data Streams...",
  "Analyzing Portfolio Correlation Matrices...",
  "Scanning Macroeconomic Regime Signals...",
  "Stress-Testing Liquidity Constraints...",
  "Synthesizing Strategic Alpha...",
  "Finalizing Risk-Adjusted Allocation..."
];

const LoadingOverlay: React.FC = () => {
  const [msgIndex, setMsgIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [fade, setFade] = useState(true);

  // Message cycling logic with fade effect
  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false); // Fade out
      setTimeout(() => {
        setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
        setFade(true); // Fade in
      }, 500); // Wait for fade out to complete
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Asymptotic progress bar logic
  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((oldProgress) => {
        if (oldProgress >= 95) return 95; // Cap at 95% until complete
        const remaining = 100 - oldProgress;
        // Move 2% of the remaining distance per tick, slows down naturally (Zeno's paradox)
        return oldProgress + (remaining * 0.02);
      });
    }, 50);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 flex flex-col items-center justify-center font-sans">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>
      
      <div className="relative z-10 flex flex-col items-center max-w-md w-full px-6">
        {/* Animated Logo Container */}
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-bain-red/10 rounded-full animate-ping opacity-20"></div>
          <div className="w-20 h-20 bg-white border border-slate-200 shadow-xl rounded-2xl flex items-center justify-center relative overflow-hidden">
             {/* Scanning Line Effect */}
             <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-100/50 to-transparent translate-y-[-100%] animate-[shimmer_2s_infinite]"></div>
             <ShieldCheck size={40} className="text-bain-charcoal relative z-10" strokeWidth={1.5} />
          </div>
        </div>

        {/* Brand Name */}
        <h2 className="text-2xl font-serif font-bold text-bain-charcoal tracking-wide mb-8">SENTINEL<span className="text-bain-red">.</span>AI</h2>

        {/* Progress Bar */}
        <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden mb-4">
          <div 
            className="h-full bg-bain-charcoal transition-all duration-200 ease-out" 
            style={{ width: `${progress}%` }}
          ></div>
        </div>

        {/* Status Message */}
        <div className="h-8 flex items-center justify-center w-full">
          <p 
            className={`text-xs font-bold text-gray-500 uppercase tracking-widest text-center transition-opacity duration-500 ${fade ? 'opacity-100' : 'opacity-0'}`}
          >
            {LOADING_MESSAGES[msgIndex]}
          </p>
        </div>
      </div>
    </div>
  );
};

const STORAGE_KEY = 'sentinel_ai_data_v1';

const App: React.FC = () => {
  const [view, setView] = useState<'input' | 'dashboard'>('input');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);
  
  const [data, setData] = useState<{
    profile: UserProfile | null;
    holdings: Holding[];
    analysis: AnalysisResult | null;
  }>({
    profile: null,
    holdings: [],
    analysis: null
  });

  // Load from local storage on mount
  useEffect(() => {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        // Basic validation check
        if (parsed.profile && Array.isArray(parsed.holdings)) {
            setData(parsed);
            if (parsed.analysis) {
                setView('dashboard');
            }
        }
      } catch (e) {
        console.error("Failed to load saved data", e);
      }
    }
    setInitialized(true);
  }, []);

  const handleAnalyze = async (profile: UserProfile, holdings: Holding[]) => {
    setLoading(true);
    setError(null);
    try {
      const result = await analyzePortfolio(profile, holdings);
      
      const newData = { profile, holdings, analysis: result };
      setData(newData);
      
      // Save to local storage
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newData));
      
      setView('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    if (window.confirm("Start a new analysis? This will clear current results but keep your inputs.")) {
        setView('input');
        // We keep profile and holdings, just clear analysis
        const newData = { ...data, analysis: null };
        setData(newData);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newData));
    }
  };
  
  // Fully clear data
  const handleClearAll = () => {
    if(window.confirm("Are you sure you want to clear ALL data, including holdings?")) {
        setView('input');
        const emptyData = { profile: null, holdings: [], analysis: null };
        setData(emptyData);
        localStorage.removeItem(STORAGE_KEY);
    }
  }

  if (!initialized) return null; // Avoid flicker

  return (
    <>
        {loading && <LoadingOverlay />}
        
        {view === 'dashboard' && data.analysis ? (
          <Dashboard analysis={data.analysis} holdings={data.holdings} profile={data.profile} onReset={handleReset} />
        ) : (
          <InputForm 
            onAnalyze={handleAnalyze} 
            loading={loading} 
            initialProfile={data.profile}
            initialHoldings={data.holdings}
            onClear={handleClearAll}
          />
        )}

        {error && (
            <div className="fixed bottom-4 right-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded shadow-lg z-50 animate-bounce">
                <strong className="font-bold">Error: </strong>
                <span className="block sm:inline">{error}</span>
            </div>
        )}
    </>
  );
};

export default App;
