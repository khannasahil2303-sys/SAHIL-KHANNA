
import React, { useState, useEffect, useRef } from 'react';
import { Holding, UserProfile } from '../types';
import { Plus, Trash2, Play, Settings, PieChart, Upload, FileText, RotateCcw, Sliders } from 'lucide-react';

interface InputFormProps {
  onAnalyze: (profile: UserProfile, holdings: Holding[]) => void;
  loading: boolean;
  initialProfile: UserProfile | null;
  initialHoldings: Holding[];
  onClear: () => void;
}

const DEFAULT_PROFILE: UserProfile = {
  riskTolerance: 'Medium',
  maxDrawdown: 15,
  returnObjective: 'Beat NIFTY 50 by 2%',
  taxSensitivity: 'Medium',
  liquidityNeeds: '7-day',
  timeHorizon: 'Medium',
  constraints: 'No crypto, prefer ESG friendly'
};

const DEFAULT_HOLDINGS: Holding[] = [
  { id: '1', assetType: 'Equity', sector: 'Financials', marketValue: 500000, holdingPeriodMonths: 12, unrealizedPLPct: 15 },
  { id: '2', assetType: 'Equity', sector: 'IT Services', marketValue: 300000, holdingPeriodMonths: 24, unrealizedPLPct: 45 },
  { id: '3', assetType: 'MF', sector: 'Small Cap', marketValue: 200000, holdingPeriodMonths: 6, unrealizedPLPct: -5 },
  { id: '4', assetType: 'Cash', sector: 'Liquidity', marketValue: 100000, holdingPeriodMonths: 1, unrealizedPLPct: 0 },
];

export const InputForm: React.FC<InputFormProps> = ({ onAnalyze, loading, initialProfile, initialHoldings, onClear }) => {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [holdings, setHoldings] = useState<Holding[]>(DEFAULT_HOLDINGS);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load initial data if available (persistence)
  useEffect(() => {
    if (initialProfile) setProfile(initialProfile);
    if (initialHoldings && initialHoldings.length > 0) setHoldings(initialHoldings);
  }, [initialProfile, initialHoldings]);

  const addHolding = () => {
    setHoldings([...holdings, { id: Math.random().toString(), assetType: 'Equity', sector: '', marketValue: 0, holdingPeriodMonths: 0, unrealizedPLPct: 0 }]);
  };

  const removeHolding = (id: string) => {
    setHoldings(holdings.filter(h => h.id !== id));
  };

  const updateHolding = (id: string, field: keyof Holding, value: any) => {
    setHoldings(holdings.map(h => h.id === id ? { ...h, [field]: value } : h));
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const text = e.target?.result as string;
        try {
            const rows = text.split('\n');
            const newHoldings: Holding[] = [];
            
            // Basic CSV parser assuming order: Type, Sector, Value, Months, PL%
            // Skip header if it exists
            const startRow = rows[0].toLowerCase().includes('sector') ? 1 : 0;

            for (let i = startRow; i < rows.length; i++) {
                const cols = rows[i].split(',').map(c => c.trim());
                if (cols.length < 3) continue;

                const assetType = (['Equity', 'ETF', 'MF', 'Bond', 'Cash'].includes(cols[0]) ? cols[0] : 'Equity') as any;
                
                newHoldings.push({
                    id: Math.random().toString(),
                    assetType: assetType,
                    sector: cols[1] || 'Unclassified',
                    marketValue: parseFloat(cols[2]) || 0,
                    holdingPeriodMonths: parseFloat(cols[3]) || 0,
                    unrealizedPLPct: parseFloat(cols[4]) || 0
                });
            }

            if (newHoldings.length > 0) {
                if (window.confirm(`Found ${newHoldings.length} holdings. Replace current list?`)) {
                    setHoldings(newHoldings);
                } else {
                    setHoldings([...holdings, ...newHoldings]);
                }
            }
        } catch (err) {
            alert("Failed to parse CSV. Format should be: Type, Sector, Value, Months, P/L%");
        }
    };
    reader.readAsText(file);
    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Standard Light Input Classes (for Holdings)
  const lightInputClasses = "w-full border border-gray-300 rounded-sm shadow-sm focus:border-bain-red focus:ring-1 focus:ring-bain-red text-sm py-2.5 px-3 text-bain-charcoal hover:border-gray-400 transition-colors duration-200 placeholder-gray-400";
  
  // Premium Dark Input Classes (for Investor Profile)
  const darkInputClasses = "w-full bg-[#333333] border border-gray-600 rounded-sm shadow-inner focus:border-bain-red focus:ring-1 focus:ring-bain-red text-sm py-2.5 px-3 text-white placeholder-gray-500 hover:border-gray-500 transition-colors duration-200";

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-5xl w-full bg-white shadow-2xl rounded-sm overflow-hidden border border-slate-200">
        
        {/* Header Section */}
        <div className="bg-bain-charcoal px-8 py-8 text-white flex justify-between items-end border-b border-gray-800">
          <div>
            <div className="flex items-center gap-2 mb-2 opacity-80">
                <Settings size={16} />
                <span className="text-xs uppercase tracking-[0.2em] font-medium text-gray-300">System Configuration</span>
            </div>
            <h2 className="text-3xl font-serif font-bold tracking-tight text-white">Portfolio Diagnostics</h2>
            <p className="text-gray-300 text-sm mt-2 max-w-lg leading-relaxed">
              Initialize the autonomous CIO agent. Provide current holdings and constraints for a real-time risk & allocation assessment.
            </p>
          </div>
          <div className="hidden md:block opacity-20 transition-transform duration-700 hover:scale-105 text-white">
            <PieChart size={64} strokeWidth={1} />
          </div>
        </div>

        <div className="p-8 space-y-10">
          {/* Profile Section - Dark Institutional Theme */}
          <section>
            <div className="flex items-center gap-4 mb-6">
                <div className="w-8 h-8 rounded-full bg-bain-red flex items-center justify-center text-white font-bold text-sm shadow-sm">1</div>
                <h3 className="text-xl font-serif font-bold text-bain-charcoal">Investor Strategic Profile</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-[#262626] p-8 rounded-sm border border-gray-800 shadow-lg relative overflow-hidden group">
              {/* Subtle top accent line */}
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-bain-red to-[#262626]"></div>
              
              <div className="relative z-10">
                <label className="block text-[10px] font-bold text-gray-400 mb-2 uppercase tracking-widest">Risk Tolerance</label>
                <select 
                  className={darkInputClasses}
                  value={profile.riskTolerance}
                  onChange={e => setProfile({...profile, riskTolerance: e.target.value as any})}
                >
                  <option>Low</option>
                  <option>Medium</option>
                  <option>High</option>
                </select>
              </div>
              <div className="relative z-10">
                 <label className="block text-[10px] font-bold text-gray-400 mb-2 uppercase tracking-widest">Time Horizon</label>
                 <select 
                  className={darkInputClasses}
                  value={profile.timeHorizon}
                  onChange={e => setProfile({...profile, timeHorizon: e.target.value as any})}
                >
                  <option>Short</option>
                  <option>Medium</option>
                  <option>Long</option>
                </select>
              </div>
              <div className="relative z-10">
                 <label className="block text-[10px] font-bold text-gray-400 mb-2 uppercase tracking-widest">Max Drawdown (%)</label>
                 <div className="relative">
                    <input 
                      type="number" 
                      className={darkInputClasses}
                      value={profile.maxDrawdown}
                      onChange={e => setProfile({...profile, maxDrawdown: Number(e.target.value)})}
                    />
                    <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                        <span className="text-gray-500 text-xs">%</span>
                    </div>
                 </div>
              </div>
              <div className="md:col-span-3 relative z-10">
                 <label className="block text-[10px] font-bold text-gray-400 mb-2 uppercase tracking-widest">Return Objective & Constraints</label>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <input 
                      type="text" 
                      placeholder="e.g. Beat NIFTY 50 by 2%"
                      className={darkInputClasses}
                      value={profile.returnObjective}
                      onChange={e => setProfile({...profile, returnObjective: e.target.value})}
                    />
                    <input 
                      type="text" 
                      placeholder="e.g. No crypto, ESG preferred"
                      className={darkInputClasses}
                      value={profile.constraints} // Mapped to constraints in type, using input for simplicity
                      onChange={e => setProfile({...profile, constraints: e.target.value})}
                    />
                 </div>
              </div>
            </div>
          </section>

          {/* Holdings Section - Clean Light Theme */}
          <section>
             <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-bain-charcoal font-bold text-sm">2</div>
                    <h3 className="text-xl font-serif font-bold text-bain-charcoal">Current Positions</h3>
                </div>
                <div className="flex gap-3">
                     <button 
                      onClick={() => fileInputRef.current?.click()} 
                      className="text-xs flex items-center gap-1.5 bg-white text-bain-charcoal hover:bg-gray-50 border border-gray-300 hover:border-gray-400 px-3 py-1.5 rounded-sm font-medium transition-all duration-200"
                    >
                        <Upload size={14} /> Import CSV
                    </button>
                    <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileUpload} 
                        accept=".csv,.txt" 
                        className="hidden" 
                    />
                    <button 
                      onClick={addHolding} 
                      className="text-xs flex items-center gap-1.5 bg-bain-charcoal text-white hover:bg-black hover:shadow-sm hover:-translate-y-0.5 active:scale-95 px-3 py-1.5 rounded-sm font-medium transition-all duration-200"
                    >
                        <Plus size={14} /> Add Position
                    </button>
                </div>
             </div>

             <div className="space-y-3">
                {/* Table Header */}
                <div className="grid grid-cols-12 gap-4 px-4 py-2 text-xs font-bold text-gray-400 uppercase tracking-wider">
                    <div className="col-span-2">Type</div>
                    <div className="col-span-3">Sector / Instrument</div>
                    <div className="col-span-3 text-right">Market Value</div>
                    <div className="col-span-3 text-right">Metrics (Mos / PL%)</div>
                    <div className="col-span-1"></div>
                </div>

                {holdings.length === 0 && (
                    <div className="text-center py-10 bg-slate-50 border border-dashed border-slate-300 rounded-sm">
                        <FileText className="mx-auto text-gray-300 mb-2" size={32} />
                        <p className="text-gray-400 text-sm">No positions added yet.</p>
                        <p className="text-gray-400 text-xs mt-1">Add manually or import CSV (Format: Type, Sector, Value, Months, P/L%)</p>
                    </div>
                )}

                {holdings.map((h) => (
                    <div 
                      key={h.id} 
                      className="grid grid-cols-12 gap-4 items-center bg-slate-50 p-3 rounded-sm border border-slate-200 hover:shadow-md hover:border-slate-300 hover:-translate-y-[1px] transition-all duration-200 group"
                    >
                        <div className="col-span-2">
                             <select 
                                className="w-full text-xs border border-gray-300 bg-white rounded-sm px-2 py-1.5 focus:ring-1 focus:ring-bain-red focus:border-bain-red hover:border-gray-400 transition-colors duration-200"
                                value={h.assetType}
                                onChange={e => updateHolding(h.id, 'assetType', e.target.value)}
                             >
                                <option>Equity</option>
                                <option>ETF</option>
                                <option>MF</option>
                                <option>Bond</option>
                                <option>Cash</option>
                             </select>
                        </div>
                        <div className="col-span-3">
                            <input 
                                type="text" 
                                placeholder="Sector"
                                className="w-full text-xs border border-gray-300 bg-white rounded-sm px-2 py-1.5 focus:ring-1 focus:ring-bain-red focus:border-bain-red font-medium hover:border-gray-400 transition-colors duration-200 placeholder-gray-400"
                                value={h.sector}
                                onChange={e => updateHolding(h.id, 'sector', e.target.value)}
                            />
                        </div>
                        <div className="col-span-3">
                            <div className="relative">
                                <span className="absolute left-2 top-1.5 text-gray-500 text-xs">$</span>
                                <input 
                                    type="number" 
                                    placeholder="Value"
                                    className="w-full text-xs border border-gray-300 bg-white rounded-sm pl-5 pr-2 py-1.5 focus:ring-1 focus:ring-bain-red focus:border-bain-red text-right hover:border-gray-400 transition-colors duration-200 placeholder-gray-400"
                                    value={h.marketValue}
                                    onChange={e => updateHolding(h.id, 'marketValue', Number(e.target.value))}
                                />
                            </div>
                        </div>
                        <div className="col-span-3 flex gap-2">
                             <input 
                                type="number" 
                                placeholder="Mo"
                                title="Months Held"
                                className="w-1/2 text-xs border border-gray-300 bg-white rounded-sm px-2 py-1.5 focus:ring-1 focus:ring-bain-red focus:border-bain-red text-right hover:border-gray-400 transition-colors duration-200 placeholder-gray-400"
                                value={h.holdingPeriodMonths}
                                onChange={e => updateHolding(h.id, 'holdingPeriodMonths', Number(e.target.value))}
                            />
                             <input 
                                type="number" 
                                placeholder="%"
                                title="Unrealized P/L %"
                                className={`w-1/2 text-xs border border-gray-300 bg-white rounded-sm px-2 py-1.5 focus:ring-1 focus:ring-bain-red focus:border-bain-red text-right font-bold hover:border-gray-400 transition-colors duration-200 placeholder-gray-400 ${h.unrealizedPLPct >= 0 ? 'text-green-600' : 'text-red-500'}`}
                                value={h.unrealizedPLPct}
                                onChange={e => updateHolding(h.id, 'unrealizedPLPct', Number(e.target.value))}
                            />
                        </div>
                        <div className="col-span-1 flex justify-center">
                            <button onClick={() => removeHolding(h.id)} className="text-gray-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors opacity-0 group-hover:opacity-100">
                                <Trash2 size={16} />
                            </button>
                        </div>
                    </div>
                ))}
             </div>
          </section>

          <div className="pt-8 border-t border-slate-100 flex justify-between items-center">
             <button 
                onClick={onClear}
                className="text-xs flex items-center gap-1.5 text-gray-400 hover:text-red-600 font-medium transition-colors duration-200"
             >
                <RotateCcw size={14} /> Clear All Data
             </button>

             <button 
                onClick={() => onAnalyze(profile, holdings)}
                disabled={loading}
                className={`group bg-bain-charcoal text-white px-8 py-4 rounded-sm font-semibold shadow-lg hover:shadow-xl hover:-translate-y-1 hover:bg-black transition-all duration-300 flex items-center gap-3 transform active:scale-95 ${loading ? 'opacity-70 cursor-wait' : ''}`}
             >
                <span className="text-sm tracking-wide">INITIATE ANALYSIS</span>
                {!loading && <Play size={16} fill="currentColor" className="group-hover:translate-x-1 transition-transform" />}
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};
