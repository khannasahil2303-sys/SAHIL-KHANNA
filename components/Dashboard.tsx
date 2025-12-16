
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { AnalysisResult, Holding, ActionItem, AllocationMetric, UserProfile, ExecutionResult, ChatMessage } from '../types';
import { executeAction, askCIO } from '../services/geminiService';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line, Legend
} from 'recharts';
import { AlertTriangle, TrendingUp, Shield, Activity, ArrowRight, Info, CheckCircle, Loader2, X, BarChart3, Zap, Scale, FileText, AlertOctagon, MessageCircle, Send, Printer } from 'lucide-react';

interface DashboardProps {
  analysis: AnalysisResult;
  holdings: Holding[];
  profile: UserProfile | null;
  onReset: () => void;
}

// Strong contrast colors for light mode
const COLORS = ['#333333', '#666666', '#999999', '#CC0000', '#E57373', '#81C784', '#64B5F6'];

// Utility for smooth number counting
const AnimatedValue: React.FC<{ value: number; suffix?: string; prefix?: string; decimals?: number }> = ({ value, suffix = '', prefix = '', decimals = 0 }) => {
  const [displayValue, setDisplayValue] = useState(0);
  
  useEffect(() => {
    // 1.5s duration for a very "heavy", premium feel
    const duration = 1500;
    const startTime = performance.now();
    const startValue = 0; 

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Ease out quart - starts fast, slows down very smoothly
      const ease = 1 - Math.pow(1 - progress, 4);
      
      setDisplayValue(startValue + (value - startValue) * ease);

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [value]);

  return <span>{prefix}{displayValue.toFixed(decimals)}{suffix}</span>;
};

interface CardProps {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  delayIndex?: number;
}

const Card: React.FC<CardProps> = ({ children, className, title, subtitle, delayIndex = 0 }) => (
  <div 
    className={`bg-white/80 backdrop-blur-sm border border-slate-200 p-6 shadow-sm opacity-0 animate-[fadeIn_0.8s_cubic-bezier(0.16,1,0.3,1)_forwards] hover:shadow-md hover:bg-white hover:border-slate-300 transition-all duration-500 ease-out print-break-inside-avoid ${className}`}
    style={{ animationDelay: `${delayIndex * 100}ms` }}
  >
    {(title || subtitle) && (
      <div className="mb-6 border-b border-slate-100 pb-4">
        {title && <h3 className="text-lg font-serif font-semibold text-bain-charcoal">{title}</h3>}
        {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
      </div>
    )}
    {children}
  </div>
);

const MetricBadge: React.FC<{ label: string; value: string | number; suffix?: string; trend?: 'up' | 'down' | 'neutral' }> = ({ label, value, suffix = '', trend }) => (
  <div className="flex flex-col group cursor-default">
    <span className="text-xs text-gray-400 uppercase tracking-wider group-hover:text-bain-charcoal transition-colors">{label}</span>
    <div className="flex items-center gap-2 transition-transform duration-300 origin-left group-hover:scale-105">
      <span className="text-xl font-medium text-bain-charcoal">
        {typeof value === 'number' ? (
          <AnimatedValue value={value} suffix={suffix} decimals={Number.isInteger(value) ? 0 : 1} />
        ) : (
          <>{value}{suffix}</>
        )}
      </span>
      {trend === 'up' && <TrendingUp size={16} className="text-green-600" />}
      {trend === 'down' && <TrendingUp size={16} className="text-red-600 rotate-180" />}
    </div>
  </div>
);

// --- EXECUTION REPORT OVERLAY COMPONENT ---
interface ExecutionReportProps {
    action: ActionItem;
    result: ExecutionResult;
    onClose: () => void;
}

const ExecutionReport: React.FC<ExecutionReportProps> = ({ action, result, onClose }) => {
    // Prepare Data for Allocation Comparison (Bar Chart)
    const comparisonData = result.portfolioComparison.map(c => ({
        name: c.sector,
        Current: c.currentPct,
        Proposed: c.proposedPct
    }));

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 no-print">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-md transition-opacity duration-300" onClick={onClose}></div>
            
            <div className="relative bg-white w-full max-w-6xl max-h-[95vh] overflow-y-auto rounded shadow-2xl animate-[fadeIn_0.3s_ease-out] flex flex-col font-sans border border-slate-200">
                {/* Header - Panel 1: Summary */}
                <div className="bg-bain-charcoal text-white px-8 py-6 flex justify-between items-start sticky top-0 z-10 border-b border-gray-700">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                             <span className="bg-green-500 text-bain-charcoal px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-widest border border-green-600">
                                Protocol Status: {result.summary.status}
                             </span>
                             <span className="text-gray-400 text-xs uppercase tracking-wide">|</span>
                             <span className="text-gray-300 text-xs font-medium uppercase tracking-wide">
                                {result.summary.marketRegime} ({result.summary.confidence}% Conf.)
                             </span>
                        </div>
                        <h2 className="text-2xl font-serif font-bold tracking-tight text-white">Execution Simulation: "{action.action}"</h2>
                    </div>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-8 bg-slate-50 space-y-8">
                    
                    {/* Panel 2: Before vs After Portfolio */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-2 bg-white p-6 rounded-sm border border-slate-200 shadow-sm">
                             <div className="mb-6 flex justify-between items-center">
                                <div>
                                    <h3 className="text-lg font-serif font-bold text-bain-charcoal">Rebalance Structure</h3>
                                    <p className="text-xs text-gray-500 mt-1 uppercase tracking-wide">Current vs. Proposed Allocation</p>
                                </div>
                                <div className="text-right">
                                     <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block">Stance</span>
                                     <span className="text-sm font-bold text-bain-charcoal">{result.summary.stance}</span>
                                </div>
                            </div>
                            <div className="h-[320px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={comparisonData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                                        <XAxis dataKey="name" tick={{fontSize: 10, fill: '#666'}} interval={0} />
                                        <YAxis tick={{fontSize: 10, fill: '#666'}} />
                                        <RechartsTooltip 
                                            cursor={{fill: '#f9f9f9'}}
                                            contentStyle={{ backgroundColor: '#fff', borderRadius: '2px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', color: '#333' }}
                                        />
                                        <Legend wrapperStyle={{fontSize: '11px', paddingTop: '10px'}} />
                                        <Bar dataKey="Current" fill="#9CA3AF" name="Current %" />
                                        <Bar dataKey="Proposed" fill="#333333" name="Proposed %" />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                            
                            {/* Comparison Table */}
                            <div className="mt-6 overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 text-gray-500 uppercase tracking-wider font-bold">
                                        <tr>
                                            <th className="px-3 py-2">Sector</th>
                                            <th className="px-3 py-2 text-right">Change</th>
                                            <th className="px-3 py-2">Rationale</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {result.portfolioComparison.filter(p => Math.abs(p.changePct) > 0.1).map((p, i) => (
                                            <tr key={i}>
                                                <td className="px-3 py-2 font-medium text-bain-charcoal">{p.sector}</td>
                                                <td className={`px-3 py-2 text-right font-bold ${p.changePct > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                    {p.changePct > 0 ? '+' : ''}{p.changePct}%
                                                </td>
                                                <td className="px-3 py-2 text-gray-600 italic max-w-xs truncate" title={p.reason}>{p.reason}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Right Column: Impacts & Outcomes */}
                        <div className="space-y-6">
                            
                             {/* Panel 3: Constraint Impact */}
                            <div className="bg-white p-6 rounded-sm border border-slate-200 shadow-sm">
                                <h3 className="text-sm font-bold text-bain-charcoal uppercase tracking-widest mb-4 flex items-center gap-2">
                                    <Scale size={16} /> Constraint Impact
                                </h3>
                                <div className="space-y-4 text-sm">
                                    <div className="flex justify-between border-b border-slate-50 pb-2">
                                        <span className="text-gray-500">Tax Cost</span>
                                        <span className="font-semibold text-bain-red">{result.constraintImpact.taxCost}</span>
                                    </div>
                                    <div className="flex justify-between border-b border-slate-50 pb-2">
                                        <span className="text-gray-500">Liquidity</span>
                                        <span className="font-semibold text-bain-charcoal">{result.constraintImpact.liquidityImpact}</span>
                                    </div>
                                    <div className="flex justify-between border-b border-slate-50 pb-2">
                                        <span className="text-gray-500">Risk Profile</span>
                                        <span className="font-semibold text-bain-charcoal">{result.constraintImpact.riskChange}</span>
                                    </div>
                                    <div className="bg-slate-50 p-3 rounded text-xs text-gray-600 italic border-l-2 border-gray-300">
                                        "{result.constraintImpact.skippedActions}"
                                    </div>
                                </div>
                            </div>

                             {/* Panel 4: Expected Outcomes */}
                            <div className="bg-white p-6 rounded-sm border border-slate-200 shadow-sm">
                                <h3 className="text-sm font-bold text-bain-charcoal uppercase tracking-widest mb-4 flex items-center gap-2">
                                    <Activity size={16} /> Expected Outcomes
                                </h3>
                                <div className="grid grid-cols-2 gap-4 text-center">
                                    <div className="p-3 bg-green-50 rounded border border-green-100">
                                        <div className="text-[10px] text-green-700 uppercase font-bold mb-1">Return Range</div>
                                        <div className="text-lg font-bold text-bain-charcoal">{result.expectedOutcomes.returnRange}</div>
                                    </div>
                                    <div className="p-3 bg-blue-50 rounded border border-blue-100">
                                        <div className="text-[10px] text-blue-700 uppercase font-bold mb-1">Volatility</div>
                                        <div className="text-lg font-bold text-bain-charcoal">{result.expectedOutcomes.volatilityRange}</div>
                                    </div>
                                </div>
                                <div className="mt-4 pt-4 border-t border-slate-100">
                                    <div className="text-[10px] text-gray-400 font-bold uppercase mb-1">Primary Failure Mode</div>
                                    <p className="text-xs text-gray-600 leading-relaxed">{result.expectedOutcomes.failureModes}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Row: News & Trade-offs */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                         {/* Panel 5: News Adjustments */}
                        <div className="bg-white p-6 rounded-sm border border-slate-200 shadow-sm">
                            <h3 className="text-sm font-bold text-bain-charcoal uppercase tracking-widest mb-4 flex items-center gap-2">
                                <FileText size={16} /> Active News Filters
                            </h3>
                            <div className="space-y-3">
                                {result.newsAdjustments.map((item, i) => (
                                    <div key={i} className="flex items-start gap-3 text-sm p-3 bg-slate-50 rounded border border-slate-100">
                                        <div className={`mt-0.5 w-2 h-2 rounded-full shrink-0 ${item.weight === 'High' ? 'bg-bain-red' : 'bg-gray-400'}`}></div>
                                        <div>
                                            <div className="font-semibold text-bain-charcoal">{item.newsItem}</div>
                                            <div className="text-gray-500 text-xs mt-1">{item.rationale}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Panel 6: Trade-offs & Warnings */}
                        <div className="bg-white p-6 rounded-sm border-l-4 border-bain-red shadow-sm">
                            <h3 className="text-sm font-bold text-bain-red uppercase tracking-widest mb-4 flex items-center gap-2">
                                <AlertOctagon size={16} /> Strategic Trade-offs
                            </h3>
                            <div className="grid grid-cols-2 gap-6 mb-4">
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Gained</span>
                                    <p className="text-sm font-medium text-bain-charcoal mt-1">{result.tradeOffs.gained}</p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase">Sacrificed</span>
                                    <p className="text-sm font-medium text-bain-charcoal mt-1">{result.tradeOffs.sacrificed}</p>
                                </div>
                            </div>
                            <div className="bg-red-50 p-4 rounded text-xs text-red-800 leading-relaxed border border-red-100">
                                <strong>Reversal Condition:</strong> {result.tradeOffs.reversalConditions}
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

const ChatWidget: React.FC<{ analysis: AnalysisResult; profile: UserProfile }> = ({ analysis, profile }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const toggleChat = () => setIsOpen(!isOpen);

    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        const userMsg: ChatMessage = {
            id: Date.now().toString(),
            role: 'user',
            text: input,
            timestamp: Date.now()
        };

        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        try {
            const responseText = await askCIO(profile, analysis, messages, input);
            const aiMsg: ChatMessage = {
                id: (Date.now() + 1).toString(),
                role: 'model',
                text: responseText,
                timestamp: Date.now()
            };
            setMessages(prev => [...prev, aiMsg]);
        } catch (error) {
            console.error("Chat Error", error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end no-print">
            {isOpen && (
                <div className="mb-4 w-96 bg-white rounded-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-[500px] animate-[fadeIn_0.2s_ease-out]">
                    <div className="bg-bain-charcoal px-4 py-3 flex justify-between items-center border-b border-gray-700">
                        <div>
                            <h3 className="text-white font-serif font-bold">Ask the CIO</h3>
                            <p className="text-xs text-gray-300">Contextual Portfolio Intelligence</p>
                        </div>
                        <button onClick={toggleChat} className="text-gray-400 hover:text-white transition-colors">
                            <X size={18} />
                        </button>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                        {messages.length === 0 && (
                            <div className="text-center mt-10 opacity-50">
                                <MessageCircle size={32} className="mx-auto text-gray-400 mb-2" />
                                <p className="text-sm text-gray-500">Ask questions about your portfolio, strategy, or the market.</p>
                            </div>
                        )}
                        {messages.map(msg => (
                            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] p-3 rounded-lg text-sm leading-relaxed ${
                                    msg.role === 'user' 
                                        ? 'bg-bain-charcoal text-white rounded-br-none' // User: Dark BG -> White Text
                                        : 'bg-white border border-gray-200 text-bain-charcoal rounded-bl-none shadow-sm' // AI: Light BG -> Dark Text
                                }`}>
                                    {msg.text}
                                </div>
                            </div>
                        ))}
                        {isLoading && (
                            <div className="flex justify-start">
                                <div className="bg-white border border-gray-200 p-3 rounded-lg rounded-bl-none shadow-sm flex items-center gap-2">
                                    <Loader2 size={16} className="animate-spin text-bain-red" />
                                    <span className="text-xs text-gray-500">Thinking...</span>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    <div className="p-3 bg-white border-t border-slate-200">
                        <div className="flex items-center gap-2">
                            <input 
                                type="text" 
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                                placeholder="Type your question..."
                                className="flex-1 text-sm border border-gray-300 rounded-full px-4 py-2 focus:outline-none focus:border-bain-charcoal"
                            />
                            <button 
                                onClick={handleSend}
                                disabled={isLoading || !input.trim()}
                                className="bg-bain-charcoal text-white p-2 rounded-full hover:bg-black transition-colors disabled:opacity-50"
                            >
                                <Send size={16} />
                            </button>
                        </div>
                    </div>
                </div>
            )}
            
            <button 
                onClick={toggleChat}
                className="bg-bain-charcoal text-white p-4 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-300 group"
            >
                <MessageCircle size={24} className="group-hover:rotate-12 transition-transform" />
            </button>
        </div>
    );
};


export const Dashboard: React.FC<DashboardProps> = ({ analysis, holdings, profile, onReset }) => {
  const [executedIndices, setExecutedIndices] = useState<Set<number>>(new Set());
  const [executingIndex, setExecutingIndex] = useState<number | null>(null);
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);
  const [activeAction, setActiveAction] = useState<ActionItem | null>(null);

  const handleExecute = async (index: number) => {
    if (executedIndices.has(index)) return;
    if (!profile) {
        console.error("Profile missing"); 
        return;
    }
    
    setExecutingIndex(index);
    try {
        const action = analysis.actions[index];
        setActiveAction(action);
        
        // Call real simulation
        const result = await executeAction(profile, holdings, action, analysis);
        
        setExecutionResult(result);
        setExecutedIndices(prev => {
            const next = new Set(prev);
            next.add(index);
            return next;
        });
    } catch (error) {
        console.error("Execution failed:", error);
        // Fallback or error toast could go here
    } finally {
        setExecutingIndex(null);
    }
  };

  const closeReport = () => {
    setExecutionResult(null);
    setActiveAction(null);
  }

  // Aggregate current portfolio for charts
  const portfolioData = holdings.reduce((acc, curr) => {
    const existing = acc.find(item => item.name === curr.sector);
    if (existing) {
      existing.value += curr.marketValue;
    } else {
      acc.push({ name: curr.sector, value: curr.marketValue });
    }
    return acc;
  }, [] as { name: string; value: number }[]).sort((a, b) => b.value - a.value);

  // Dynamic Background Logic (Light Mode)
  const backgroundClass = useMemo(() => {
    const { marketRegime, portfolioHealthScore } = analysis;
    
    // Risk-On & Healthy (>7) -> Lightest, brighter
    if (marketRegime === 'Risk-On' && portfolioHealthScore >= 7) {
      return 'bg-[#F4F9F6]'; // Very subtle crisp mint/white
    }
    
    // Risk-Off -> Darker, subdued
    if (marketRegime === 'Risk-Off') {
      return 'bg-[#EAEAEA]'; // Darker grey
    }

    // Stressed (Low score) -> Subdued
    if (portfolioHealthScore < 5) {
      return 'bg-[#FAF2F2]'; // Subtle warm
    }

    // Default / Transition
    return 'bg-[#F9F9F9]';
  }, [analysis.marketRegime, analysis.portfolioHealthScore]);

  return (
    <div className={`min-h-screen pb-20 transition-colors duration-[3000ms] ease-in-out ${backgroundClass} text-bain-charcoal`}>
      {/* Execution Report Overlay */}
      {executionResult && activeAction && (
          <ExecutionReport 
            action={activeAction} 
            result={executionResult} 
            onClose={closeReport} 
          />
      )}

      {/* Chat Widget */}
      {profile && <ChatWidget analysis={analysis} profile={profile} />}

      {/* Robust Header */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-200 px-6 py-4 flex justify-between items-center transition-all duration-1000 animate-[fadeIn_1s_ease-out] shadow-sm print:hidden">
        <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-bain-charcoal flex items-center justify-center text-white shadow-md rounded-sm hover:scale-105 transition-transform duration-300">
                <Shield size={20} fill="currentColor" className="text-white" />
            </div>
            <div className="flex flex-col">
                <h1 className="text-lg font-serif font-bold text-bain-charcoal tracking-wide leading-none">SENTINEL<span className="text-bain-red">.</span>AI</h1>
                <p className="text-[10px] text-gray-500 font-medium tracking-[0.1em] uppercase mt-1">Autonomous CIO Engine</p>
            </div>
        </div>
        <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 text-sm bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100 hover:border-slate-300 transition-colors duration-300">
                <span className={`w-2.5 h-2.5 rounded-full shadow-sm animate-pulse ${analysis.marketRegime === 'Risk-On' ? 'bg-green-500' : 'bg-red-500'}`}></span>
                <span className="text-bain-charcoal uppercase text-xs font-bold tracking-wide">
                  {analysis.marketRegime} <span className="text-gray-400 font-normal">|</span> <span className="text-gray-600"><AnimatedValue value={analysis.regimeConfidence} suffix="%" /> Conf.</span>
                </span>
            </div>
            <button 
                onClick={() => window.print()}
                className="text-xs flex items-center gap-1.5 text-gray-500 hover:text-bain-charcoal font-bold tracking-wider uppercase border border-slate-200 hover:border-slate-400 px-3 py-1.5 rounded-sm transition-all"
            >
                <Printer size={14} /> Export Report
            </button>
            <button 
                onClick={onReset} 
                className="text-xs text-bain-charcoal hover:text-bain-red font-bold tracking-wider uppercase border-b border-transparent hover:border-bain-red transition-all pb-0.5"
            >
                New Analysis
            </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
        
        {/* Executive Summary Panel */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-6 print:block">
            <div className="md:col-span-8 print:mb-6">
                <Card className="h-full flex flex-col justify-between relative overflow-hidden bg-white/90" delayIndex={1}>
                    <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50/50 rounded-bl-full -mr-8 -mt-8 z-0"></div>
                    <div className="relative z-10">
                        <div className="flex items-center gap-2 mb-2">
                             <Activity size={18} className="text-bain-red" />
                             <span className="text-xs font-bold text-bain-red uppercase tracking-widest">System Diagnosis</span>
                        </div>
                        <h2 className="text-3xl font-serif text-bain-charcoal mb-4">Portfolio Health Assessment</h2>
                        <p className="text-gray-600 max-w-2xl leading-relaxed text-lg font-light">{analysis.healthExplanation}</p>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-8 mt-10 border-t border-slate-100 pt-6 relative z-10">
                        <MetricBadge label="Health Score" value={analysis.portfolioHealthScore} suffix="/10" />
                        <MetricBadge label="Stance" value={analysis.strategicStance} />
                        <MetricBadge label="Regime" value={analysis.marketRegime} />
                    </div>
                </Card>
            </div>
            <div className="md:col-span-4">
                 <Card title="Allocation Breakdown" className="h-full min-h-[300px] bg-white/90" delayIndex={2}>
                    <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                            <Pie 
                                data={portfolioData} 
                                innerRadius={60} 
                                outerRadius={80} 
                                paddingAngle={2}
                                dataKey="value"
                                animationDuration={1500}
                                animationEasing="ease-out"
                            >
                                {portfolioData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <RechartsTooltip contentStyle={{ backgroundColor: '#fff', borderRadius: '2px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-4 flex flex-wrap gap-2 justify-center">
                        {portfolioData.slice(0, 4).map((entry, index) => (
                             <div key={entry.name} className="flex items-center gap-1.5 text-xs text-gray-500 font-medium">
                                <span className="w-2 h-2 rounded-full" style={{backgroundColor: COLORS[index % COLORS.length]}}></span>
                                {entry.name}
                             </div>
                        ))}
                    </div>
                 </Card>
            </div>
        </section>

        {/* Strategic Allocation & Risk */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:block">
            <Card title="Target Allocation Strategy" subtitle="Optimal exposure range adjusted for regime" delayIndex={3} className="print:mb-6">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-gray-500 font-bold uppercase text-[10px] tracking-wider">
                            <tr>
                                <th className="px-4 py-3 rounded-tl-sm">Sector</th>
                                <th className="px-4 py-3">Current</th>
                                <th className="px-4 py-3">Target Range</th>
                                <th className="px-4 py-3 rounded-tr-sm">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {analysis.allocations.map((alloc) => (
                                <tr key={alloc.sector} className="hover:bg-slate-50 transition-colors duration-200">
                                    <td className="px-4 py-3 font-semibold text-bain-charcoal">{alloc.sector}</td>
                                    <td className="px-4 py-3 text-gray-600 font-mono">
                                      <AnimatedValue value={alloc.currentPct} suffix="%" decimals={1} />
                                    </td>
                                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">{alloc.idealLow}% - {alloc.idealHigh}%</td>
                                    <td className="px-4 py-3">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide
                                            ${alloc.status === 'Neutral' ? 'bg-gray-100 text-gray-500' : 
                                              alloc.status === 'Overweight' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'}`}>
                                            {alloc.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>

            <div className="space-y-6">
                <Card title="Risk Radar" subtitle="Vulnerability analysis" delayIndex={4}>
                    <div className="space-y-3">
                        {analysis.risks.map((risk, i) => (
                            <div key={i} className="flex items-start gap-4 p-4 bg-white border border-slate-100 shadow-sm hover:border-bain-red/30 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
                                <div className="p-2 bg-red-50 rounded-full shrink-0">
                                     <AlertTriangle className="text-bain-red" size={16} />
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">{risk.category} • {risk.impactLevel} Impact</span>
                                    <p className="text-sm text-bain-charcoal font-medium leading-relaxed">{risk.description}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
                
                <Card title="Scenario Stress Test" delayIndex={5}>
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <div className="p-4 bg-white rounded border border-slate-200 shadow-sm hover:shadow-md transition-shadow duration-300">
                            <div className="text-[10px] text-gray-400 font-bold uppercase mb-2">Correction (-10%)</div>
                            <div className="text-base font-bold text-bain-charcoal">{analysis.scenarios.down10}</div>
                        </div>
                        <div className="p-4 bg-white rounded border border-slate-200 shadow-sm ring-1 ring-red-50 hover:shadow-md hover:ring-red-100 transition-all duration-300">
                            <div className="text-[10px] text-red-400 font-bold uppercase mb-2">Crash (-25%)</div>
                            <div className="text-base font-bold text-bain-red">{analysis.scenarios.down25}</div>
                        </div>
                        <div className="p-4 bg-white rounded border border-slate-200 shadow-sm hover:shadow-md transition-shadow duration-300">
                            <div className="text-[10px] text-gray-400 font-bold uppercase mb-2">Liquidity Shock</div>
                            <div className="text-xs font-medium text-gray-600 leading-tight">{analysis.scenarios.shock}</div>
                        </div>
                    </div>
                </Card>
            </div>
        </section>

        {/* Market Intelligence */}
        <section className="print:break-before-page">
            <Card title="External Intelligence Monitor" subtitle="Real-time Indian market signals via Gemini" delayIndex={6}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {analysis.marketMonitor.map((event, i) => (
                        <div key={i} className={`p-5 border rounded-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-1 ${event.relevance === 'Potentially Material' ? 'border-bain-charcoal bg-white' : 'border-slate-200 bg-slate-50'}`}>
                            <div className="flex justify-between items-start mb-3">
                                <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-sm border
                                    ${event.sentiment === 'Positive' ? 'border-green-200 text-green-800 bg-green-50' : 
                                      event.sentiment === 'Negative' ? 'border-red-200 text-red-800 bg-red-50' : 'border-gray-200 text-gray-600 bg-white'}`}>
                                    {event.sentiment}
                                </span>
                                {event.relevance === 'Potentially Material' && (
                                    <div className="flex items-center gap-1 text-[10px] font-bold text-bain-red uppercase tracking-wider animate-pulse">
                                        <Activity size={12} /> Material
                                    </div>
                                )}
                            </div>
                            <p className="text-sm text-bain-charcoal font-medium leading-relaxed mb-3">{event.development}</p>
                            <div className="pt-3 border-t border-slate-100 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                Signal Relevance: {event.relevance}
                            </div>
                        </div>
                    ))}
                </div>
            </Card>
        </section>

        {/* Actions */}
        <section className="no-print">
            <div className="flex items-center gap-4 mb-8 animate-[fadeIn_0.8s_ease-out_forwards] opacity-0" style={{ animationDelay: '700ms' }}>
                 <div className="h-px bg-gray-300 flex-1"></div>
                 <div className="bg-bain-charcoal text-white px-4 py-1.5 text-xs font-bold uppercase tracking-[0.2em]">Action Protocol</div>
                 <div className="h-px bg-gray-300 flex-1"></div>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {analysis.actions.map((action, i) => {
                    const isExecuted = executedIndices.has(i);
                    const isExecuting = executingIndex === i;

                    return (
                        <div 
                        key={i} 
                        className="bg-white border-l-[6px] border-bain-charcoal shadow-sm p-6 flex flex-col md:flex-row gap-6 items-start md:items-center justify-between group hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out opacity-0 animate-[fadeIn_0.8s_ease-out_forwards]"
                        style={{ animationDelay: `${800 + (i * 100)}ms` }}
                        >
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <span className={`text-[10px] font-bold uppercase tracking-widest py-0.5 px-2 rounded-sm ${action.priority === 'High' ? 'bg-red-50 text-bain-red' : 'bg-gray-100 text-gray-500'}`}>
                                        {action.priority} Priority
                                    </span>
                                </div>
                                <h3 className="text-xl font-serif font-bold text-bain-charcoal mb-2">{action.action}</h3>
                                <p className="text-sm text-gray-600 max-w-3xl leading-relaxed">{action.rationale}</p>
                                <div className="flex gap-6 mt-4 pt-4 border-t border-slate-100 text-xs">
                                    <div><span className="text-gray-400 font-bold uppercase tracking-wider mr-2">Est. Cost</span> {action.costType}</div>
                                    <div><span className="text-gray-400 font-bold uppercase tracking-wider mr-2">Target Benefit</span> {action.expectedBenefit}</div>
                                </div>
                            </div>
                            <div className="shrink-0 self-center">
                                {action.action === "Do Nothing" ? (
                                    <div className="px-6 py-3 bg-slate-50 text-slate-400 text-xs font-bold uppercase tracking-widest rounded border border-slate-200 hover:border-slate-300 transition-colors">
                                        No Action Required
                                    </div>
                                ) : (
                                    <button 
                                        onClick={() => handleExecute(i)}
                                        disabled={isExecuted || isExecuting}
                                        className={`px-6 py-3 text-xs font-bold uppercase tracking-widest transition-all transform flex items-center gap-2 shadow-md border rounded-sm
                                            ${isExecuted 
                                                ? 'bg-green-50 border-green-200 text-green-700 cursor-default shadow-none' 
                                                : isExecuting
                                                    ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-wait'
                                                    : 'bg-bain-charcoal border-bain-charcoal text-white hover:bg-black hover:border-black hover:-translate-y-0.5 hover:shadow-lg'
                                            }
                                        `}
                                    >
                                        {isExecuted ? (
                                            <>Protocol Active <CheckCircle size={14} /></>
                                        ) : isExecuting ? (
                                            <>Initiating... <Loader2 size={14} className="animate-spin" /></>
                                        ) : (
                                            <>Execute Protocol <ArrowRight size={14} /></>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>

      </main>
    </div>
  );
};
