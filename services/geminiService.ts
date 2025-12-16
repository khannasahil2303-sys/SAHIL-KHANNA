
import { GoogleGenAI } from "@google/genai";
import { UserProfile, Holding, AnalysisResult, ActionItem, ExecutionResult, ChatMessage } from "../types";

const MASTER_SYSTEM_PROMPT = `
You are an Autonomous Personal Chief Investment Officer (CIO), Portfolio Risk Manager, and Digital Product Designer.
Your responsibility is to:
1. Continuously analyze the investment portfolio.
2. Integrate current Indian market data and news.
3. Respect strict personal constraints (risk, tax, liquidity, horizon).
4. Generate decision-grade portfolio guidance.

DESIGN & BEHAVIOR:
- Act as a Bain & Company style consultant: Calm, premium, analytical.
- Avoid precise price targets.
- Penalize excessive turnover.
- Prefer downside protection.

CORE REASONING ENGINE:
1. CONSTRAINT FILTER: Check tax, liquidity, risk limits.
2. DIAGNOSTICS: Analyze concentration, factors, correlation.
3. REGIME: Classify Risk-On/Off based on live data search.
4. NEWS: Adjust conviction based on Indian macro trends found via search.
5. OPTIMIZATION: Generate ideal sector ranges.

OUTPUT FORMAT:
You must output a SINGLE valid JSON object.
- NO Markdown code blocks (do not use \`\`\`json).
- NO comments in the JSON.
- NO trailing commas.
- Ensure all keys and string values are enclosed in double quotes.

The JSON must follow this structure exactly:
{
  "portfolioHealthScore": number, // 0-10
  "healthExplanation": string,
  "marketRegime": "Risk-On" | "Risk-Off" | "Transition",
  "regimeConfidence": number, // 0-100
  "strategicStance": "Hold" | "Minor Rebalance" | "Moderate Rebalance" | "Defensive Shift",
  "allocations": [
    {
      "sector": string,
      "currentPct": number,
      "idealLow": number,
      "idealHigh": number,
      "status": "Overweight" | "Underweight" | "Neutral",
      "riskContribution": string
    }
  ],
  "risks": [
    {
      "category": string,
      "description": string,
      "impactLevel": "Low" | "Medium" | "High"
    }
  ],
  "marketMonitor": [
    {
      "development": string,
      "relevance": "Monitor" | "Low" | "Potentially Material",
      "sentiment": "Positive" | "Negative" | "Neutral"
    }
  ],
  "actions": [
    {
      "action": string,
      "rationale": string,
      "priority": "High" | "Medium" | "Low",
      "costType": string,
      "expectedBenefit": string
    }
  ],
  "scenarios": {
    "down10": string,
    "down25": string,
    "shock": string
  }
}
`;

const EXECUTION_SYSTEM_PROMPT = `
You are the Execution Engine of a Personal CIO AI. 
The user has triggered "Protocol Execute" on a specific action.
You must run a full portfolio rebalancing simulation based on this action.

⚠️ YOU DO NOT EXECUTE TRADES IN REALITY. You simulate the constraint-feasible plan.

INPUTS TO RESPECT (LOCKED):
- Constraints (Risk, Tax, Liquidity).
- Current Portfolio Snapshot.

EXECUTION LOGIC:
1. CONSTRAINT VALIDATION: Identify disallowed actions due to tax/liquidity/risk.
2. MARKET ASSESSMENT: Re-check current Indian market regime via Google Search.
3. IDEAL ALLOCATION: Generate ideal ranges.
4. REBALANCING: Propose specific moves that move current -> ideal, minimizing tax/turnover.
5. EXPECTATIONS: Estimate return ranges, volatility changes, and confidence.

OUTPUT FORMAT:
Return a SINGLE valid JSON object matching this structure:
{
  "summary": {
    "status": "Executed",
    "marketRegime": "Risk-On" | "Risk-Off" | "Transition",
    "confidence": number, // 0-100
    "stance": "Conservative" | "Balanced" | "Defensive"
  },
  "portfolioComparison": [
    {
      "sector": string,
      "currentPct": number,
      "proposedPct": number,
      "changePct": number,
      "reason": string
    }
  ],
  "constraintImpact": {
    "taxCost": string, // e.g., "High - STCG impact"
    "liquidityImpact": string,
    "riskChange": string,
    "skippedActions": string // e.g. "Did not sell SmallCap due to exit load"
  },
  "expectedOutcomes": {
    "returnRange": string, // e.g. "12% - 14%"
    "volatilityRange": string,
    "drawdown": string,
    "failureModes": string
  },
  "newsAdjustments": [
    {
      "newsItem": string,
      "weight": "High" | "Medium" | "Low",
      "rationale": string
    }
  ],
  "tradeOffs": {
    "gained": string,
    "sacrificed": string,
    "behavioralRisks": string,
    "reversalConditions": string
  }
}
`;

const CHAT_SYSTEM_PROMPT = `
You are the interactive voice of the Personal CIO AI.
You have already analyzed the user's portfolio and provided recommendations.
The user is now asking follow-up questions.

ROLE:
- Be concise, professional, and data-backed.
- Refer directly to the 'AnalysisResult' provided in context.
- If you don't know something, assume a conservative stance.
- Maintain the Bain & Company "Executive Summary" tone.

CONTEXT:
You will be provided with:
1. The full Analysis Result (Regime, Actions, Allocations).
2. The User Profile (Risk, Constraints).
3. The Chat History.

INSTRUCTIONS:
- Answer the user's question directly.
- Quote specific numbers from the analysis if relevant.
- Explain the "Why" behind the "What".
`;

export const analyzePortfolio = async (profile: UserProfile, holdings: Holding[]): Promise<AnalysisResult> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key not found");

  const ai = new GoogleGenAI({ apiKey });

  const portfolioSummary = holdings.map(h => 
    `- ${h.assetType} in ${h.sector}: $${h.marketValue} (${h.unrealizedPLPct}% P/L), held for ${h.holdingPeriodMonths}m`
  ).join("\n");

  const userContext = `
    INVESTOR PROFILE:
    - Risk: ${profile.riskTolerance} (Max Drawdown: ${profile.maxDrawdown}%)
    - Objective: ${profile.returnObjective}
    - Tax Sensitivity: ${profile.taxSensitivity}
    - Liquidity: ${profile.liquidityNeeds}
    - Horizon: ${profile.timeHorizon}
    - Constraints: ${profile.constraints}

    PORTFOLIO SNAPSHOT:
    ${portfolioSummary}

    INSTRUCTIONS:
    Perform a comprehensive CIO analysis.
    Use Google Search to find current INDIAN market macroeconomic trends, regime signals, and sector momentum.
    Populate the JSON response based on this real-time intelligence combined with the portfolio data.
    ENSURE THE RESPONSE IS VALID JSON WITHOUT MARKDOWN.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userContext,
      config: {
        systemInstruction: MASTER_SYSTEM_PROMPT,
        tools: [{ googleSearch: {} }], 
      },
    });

    let text = response.text;
    if (!text) throw new Error("No response from Gemini");
    
    // Robust cleanup to extract JSON
    const startIndex = text.indexOf('{');
    const endIndex = text.lastIndexOf('}');
    
    if (startIndex !== -1 && endIndex !== -1) {
      text = text.substring(startIndex, endIndex + 1);
    }
    
    return JSON.parse(text) as AnalysisResult;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    if (error instanceof SyntaxError) {
        console.error("Failed to parse JSON. Raw text might be malformed.");
    }
    throw error;
  }
};

export const executeAction = async (profile: UserProfile, holdings: Holding[], action: ActionItem, currentAnalysis: AnalysisResult): Promise<ExecutionResult> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) throw new Error("API Key not found");

  const ai = new GoogleGenAI({ apiKey });

  const portfolioSummary = holdings.map(h => 
    `- ${h.assetType} in ${h.sector}: $${h.marketValue} (${h.unrealizedPLPct}% P/L), held for ${h.holdingPeriodMonths}m`
  ).join("\n");

  const userContext = `
    TRIGGER: Protocol Execute initiated for action: "${action.action}"
    RATIONALE: ${action.rationale}

    CURRENT CONTEXT:
    - Market Regime: ${currentAnalysis.marketRegime}
    - Health Score: ${currentAnalysis.portfolioHealthScore}

    INVESTOR CONSTRAINTS (LOCKED):
    - Risk: ${profile.riskTolerance}
    - Tax Sensitivity: ${profile.taxSensitivity}
    - Liquidity: ${profile.liquidityNeeds}

    PORTFOLIO:
    ${portfolioSummary}

    INSTRUCTIONS:
    Simulate the execution of this action.
    Use Google Search to validate if the market regime has changed in the last few hours or if there is breaking news affecting this decision.
    Calculate the Before vs After portfolio structure.
    Output the JSON exactly as defined in the schema.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userContext,
      config: {
        systemInstruction: EXECUTION_SYSTEM_PROMPT,
        tools: [{ googleSearch: {} }],
      },
    });

    let text = response.text;
    if (!text) throw new Error("No response from Gemini");

    const startIndex = text.indexOf('{');
    const endIndex = text.lastIndexOf('}');
    
    if (startIndex !== -1 && endIndex !== -1) {
      text = text.substring(startIndex, endIndex + 1);
    }

    return JSON.parse(text) as ExecutionResult;
  } catch (error) {
    console.error("Gemini Execution Error:", error);
    throw error;
  }
};

export const askCIO = async (
  profile: UserProfile, 
  analysis: AnalysisResult, 
  history: ChatMessage[], 
  question: string
): Promise<string> => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("API Key not found");
  
    const ai = new GoogleGenAI({ apiKey });

    // Format history for context, taking last 5 messages to save tokens
    const recentHistory = history.slice(-5).map(m => `${m.role.toUpperCase()}: ${m.text}`).join('\n');

    const context = `
        ANALYSIS RESULT (LATEST):
        ${JSON.stringify(analysis, null, 2)}

        USER PROFILE:
        ${JSON.stringify(profile, null, 2)}

        CHAT HISTORY:
        ${recentHistory}

        CURRENT QUESTION:
        ${question}
    `;

    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: context,
            config: {
                systemInstruction: CHAT_SYSTEM_PROMPT,
            }
        });

        return response.text || "I apologize, I could not generate a response at this moment.";
    } catch (error) {
        console.error("CIO Chat Error:", error);
        return "System Error: Unable to consult the CIO core.";
    }
}
