import { Lead, Account, Activity } from '../types/crmTypes';

// Uses Gemini if VITE_GEMINI_API_KEY is set in .env, otherwise returns mock insights
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

export async function getGraphInsights(leads: Lead[], accounts: Account[], activities: Activity[]) {
  if (!API_KEY) {
    // Return mock insights when no API key is configured
    return {
      clusters: ['Technology leads show 3x higher engagement', 'Finance cluster has high deal velocity'],
      influencers: ['Top referral sources: LinkedIn, Events', 'C-Level contacts convert 2x more'],
      recommendations: [
        'Focus outreach on Technology industry — highest lead score averages.',
        'Schedule demos within 48h of a webinar attendance for best conversion.',
        'Leads from LinkedIn have 40% faster sales cycles — prioritize this channel.'
      ]
    };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: `You are a CRM Graph Intelligence Engine. Analyze this CRM data and respond ONLY with a valid JSON object — no markdown, no backticks, no explanation.

CRM Data:
Leads: ${JSON.stringify(leads.slice(0, 10).map(l => ({ name: l.name, industry: l.industry, status: l.status, leadScore: l.leadScore, leadSource: l.leadSource })))}
Accounts: ${JSON.stringify(accounts.slice(0, 5).map(a => ({ companyName: a.companyName, industry: a.industry })))}
Activities: ${JSON.stringify(activities.slice(0, 15).map(a => ({ type: a.type, leadId: a.leadId })))}

Return exactly this JSON structure:
{"clusters": ["insight 1", "insight 2"], "influencers": ["insight 1", "insight 2"], "recommendations": ["rec 1", "rec 2", "rec 3"]}` }]
          }],
          generationConfig: { temperature: 0, maxOutputTokens: 8192, thinkingConfig: { thinkingBudget: 0 } }
        })
      }
    );

    if (!res.ok) {
      const errBody = await res.json();
      throw new Error(errBody?.error?.message || `HTTP ${res.status}`);
    }

    const json = await res.json();
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    console.log('Gemini raw response:', text);
    const cleaned = text.replace(/```json\s*/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
  } catch (e: any) {
    console.error('Gemini error:', e?.message || e);
    return {
      clusters: ['Unable to fetch AI insights — check your VITE_GEMINI_API_KEY'],
      influencers: [],
      recommendations: ['Set VITE_GEMINI_API_KEY in your .env file to enable AI analysis.']
    };
  }
}
