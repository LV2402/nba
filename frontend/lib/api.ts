const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';

export interface Action {
  action_id: string;
  customer: string;
  title: string;
  description: string;
  confidence: number;
  reasoning: string;
  evidence: string[];
  status: 'pending' | 'approved' | 'rejected';
  date: string;
}

export interface CustomerHistory {
  past_interactions: Array<{
    date: string;
    transcript: string;
    actions_taken: Array<{
      action?: string;
      title?: string;
      approved: boolean;
      outcome: string;
    }>;
  }>;
  common_issues: string[];
  successful_actions: string[];
}

export interface AnalysisResponse {
  customer: string;
  sentiment_score: number;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH';
  risk_signals: string[];
  reasoning: string;
  relevant_knowledge: Array<{
    title: string;
    content: string;
  }>;
  knowledge_scores: Record<string, number>;
  history: {
    common_issues: string[];
    successful_actions: string[];
  };
  actions: Action[];
}

export async function fetchCustomers(): Promise<string[]> {
  const res = await fetch(`${API_BASE_URL}/api/customers`);
  if (!res.ok) throw new Error('Failed to fetch customers');
  const data = await res.json();
  return data.customers;
}

export async function fetchCustomerHistory(customerName: string): Promise<CustomerHistory> {
  const res = await fetch(`${API_BASE_URL}/api/customer/${encodeURIComponent(customerName)}/history`);
  if (!res.ok) throw new Error(`Failed to fetch history for ${customerName}`);
  return res.json();
}

export async function analyzeTranscript(customerName: string, transcript: string): Promise<AnalysisResponse> {
  const res = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_name: customerName, transcript })
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || 'Failed to analyze transcript');
  }
  return res.json();
}

export async function updateActionStatus(actionId: string, status: 'approved' | 'rejected'): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/api/approve-action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action_id: actionId, status })
  });
  if (!res.ok) throw new Error(`Failed to update action ${actionId} to ${status}`);
  const data = await res.json();
  return data.status === 'success';
}
