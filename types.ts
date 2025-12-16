
export interface Holding {
  id: string;
  assetType: 'Equity' | 'ETF' | 'MF' | 'Cash' | 'Bond';
  sector: string;
  marketValue: number;
  holdingPeriodMonths: number;
  unrealizedPLPct: number;
}

export interface UserProfile {
  riskTolerance: 'Low' | 'Medium' | 'High';
  maxDrawdown: number;
  returnObjective: string;
  taxSensitivity: 'Low' | 'Medium' | 'High';
  liquidityNeeds: 'T+1' | '7-day' | '30-day';
  timeHorizon: 'Short' | 'Medium' | 'Long';
  constraints: string;
}

export interface AllocationMetric {
  sector: string;
  currentPct: number;
  idealLow: number;
  idealHigh: number;
  status: 'Overweight' | 'Underweight' | 'Neutral';
  riskContribution: string;
}

export interface RiskMetric {
  category: string;
  description: string;
  impactLevel: 'Low' | 'Medium' | 'High';
}

export interface MarketEvent {
  development: string;
  relevance: 'Monitor' | 'Low' | 'Potentially Material';
  sentiment: 'Positive' | 'Negative' | 'Neutral';
}

export interface ActionItem {
  action: string;
  rationale: string;
  priority: 'High' | 'Medium' | 'Low';
  costType: string;
  expectedBenefit: string;
}

export interface AnalysisResult {
  portfolioHealthScore: number;
  healthExplanation: string;
  marketRegime: 'Risk-On' | 'Risk-Off' | 'Transition';
  regimeConfidence: number; // 0-100
  strategicStance: 'Hold' | 'Minor Rebalance' | 'Moderate Rebalance' | 'Defensive Shift';
  allocations: AllocationMetric[];
  risks: RiskMetric[];
  marketMonitor: MarketEvent[];
  actions: ActionItem[];
  scenarios: {
    down10: string;
    down25: string;
    shock: string;
  };
}

// Execution / Simulation Types
export interface PortfolioComparison {
  sector: string;
  currentPct: number;
  proposedPct: number;
  changePct: number;
  reason: string;
}

export interface ExecutionResult {
  summary: {
    status: string;
    marketRegime: string;
    confidence: number;
    stance: string;
  };
  portfolioComparison: PortfolioComparison[];
  constraintImpact: {
    taxCost: string;
    liquidityImpact: string;
    riskChange: string;
    skippedActions: string;
  };
  expectedOutcomes: {
    returnRange: string;
    volatilityRange: string;
    drawdown: string;
    failureModes: string;
  };
  newsAdjustments: {
    newsItem: string;
    weight: string; // e.g. "High", "Medium"
    rationale: string;
  }[];
  tradeOffs: {
    gained: string;
    sacrificed: string;
    behavioralRisks: string;
    reversalConditions: string;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}
