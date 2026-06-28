"use client";

import { useEffect, useState } from "react";
import {
  fetchCustomers,
  fetchCustomerHistory,
  analyzeTranscript,
  updateActionStatus,
  Action,
  CustomerHistory,
  AnalysisResponse,
  fetchPlaybooks,
  addPlaybook,
  logCustomerHistory
} from "../lib/api";

const PRESETS = [
  {
    name: "Pricing & Churn Risk (Acme Corp)",
    customer: "Acme Corp",
    transcript: "We love the product but the current tier is getting very expensive. We're looking at some cheaper options like CompetitorX to cut our costs. We've been customers for 2 years but can't justify the cost anymore. We'd love to stay but need a better deal."
  },
  {
    name: "System Crash Escalation (Globex)",
    customer: "Globex",
    transcript: "The system crashed during our weekly batch processing on Friday. We lost almost 2 hours of data entry and our team was locked out. We need a status update immediately and some clarification on SLA credits."
  },
  {
    name: "Upsell & Usage Limits (Umbrella Corp)",
    customer: "Umbrella Corp",
    transcript: "We've added 20 new team members and we're getting warnings that we've reached our user seat limits on our current plan. We also want to ask about the premium features and advanced reporting options. Can we trial the premium tier?"
  },
  {
    name: "Champion Departure (Initech)",
    customer: "Initech",
    transcript: "Just wanted to let you know that Sarah, our main administrator and champion, is leaving the company next week. John from the IT department will be taking over as the main contact."
  }
];

export default function Home() {
  // State
  const [customers, setCustomers] = useState<string[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<string>("Acme Corp");
  const [customCustomer, setCustomCustomer] = useState<string>("");
  const [isAddingCustomer, setIsAddingCustomer] = useState<boolean>(false);
  const [transcript, setTranscript] = useState<string>("");
  const [history, setHistory] = useState<CustomerHistory | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // New State variables for dynamic playbooks and custom logging
  const [activeTab, setActiveTab] = useState<"dashboard" | "playbooks">("dashboard");
  const [playbooks, setPlaybooks] = useState<Array<{ title: string; content: string }>>([]);
  const [newPlaybookTitle, setNewPlaybookTitle] = useState<string>("");
  const [newPlaybookContent, setNewPlaybookContent] = useState<string>("");
  const [playbooksLoading, setPlaybooksLoading] = useState<boolean>(false);
  const [playbookSubmitting, setPlaybookSubmitting] = useState<boolean>(false);

  // State variables for dynamic customer history logging
  const [isLoggingHistory, setIsLoggingHistory] = useState<boolean>(false);
  const [historyTranscript, setHistoryTranscript] = useState<string>("");
  const [historyActionTitle, setHistoryActionTitle] = useState<string>("");
  const [historyActionOutcome, setHistoryActionOutcome] = useState<string>("");
  const [historyActions, setHistoryActions] = useState<Array<{ title: string; outcome: string }>>([]);
  const [historySubmitting, setHistorySubmitting] = useState<boolean>(false);

  // Initialize
  useEffect(() => {
    loadCustomers();
    loadHistory(selectedCustomer);
  }, []);

  useEffect(() => {
    if (activeTab === "playbooks") {
      loadPlaybooks();
    }
  }, [activeTab]);

  // Show toast utility
  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const loadCustomers = async () => {
    try {
      const data = await fetchCustomers();
      setCustomers(data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadHistory = async (name: string) => {
    try {
      const data = await fetchCustomerHistory(name);
      setHistory(data);
    } catch (err) {
      console.error(err);
      setHistory(null);
    }
  };

  const handleCustomerChange = (name: string) => {
    setSelectedCustomer(name);
    loadHistory(name);
    // Find if preset matches and reset result
    setResult(null);
  };

  const handleAddCustomCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customCustomer.trim()) return;
    const name = customCustomer.trim();
    if (!customers.includes(name)) {
      setCustomers(prev => [...prev, name].sort());
    }
    setSelectedCustomer(name);
    setCustomCustomer("");
    setIsAddingCustomer(false);
    loadHistory(name);
    setResult(null);
    showToast(`Added customer: ${name}`);
  };

  const applyPreset = (preset: typeof PRESETS[0]) => {
    setSelectedCustomer(preset.customer);
    setTranscript(preset.transcript);
    loadHistory(preset.customer);
    setResult(null);
    showToast(`Applied preset for ${preset.customer}`);
  };

  const handleAnalyze = async () => {
    if (!transcript.trim()) {
      showToast("Please enter or paste a transcript first.", "error");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const data = await analyzeTranscript(selectedCustomer, transcript);
      setResult(data);
      showToast("Transcript analyzed successfully!");
      // Reload history to reflect any changes
      await loadHistory(selectedCustomer);
    } catch (err: any) {
      showToast(err.message || "Failed to analyze transcript.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (actionId: string, status: "approved" | "rejected") => {
    setApprovingId(actionId);
    try {
      const success = await updateActionStatus(actionId, status);
      if (success) {
        showToast(`Action was successfully ${status}!`);
        // Update local state to reflect approved status
        if (result) {
          setResult({
            ...result,
            actions: result.actions.map(act => 
              act.action_id === actionId ? { ...act, status } : act
            )
          });
        }
        // Refresh history to see newly recorded action immediately
        await loadHistory(selectedCustomer);
      }
    } catch (err: any) {
      showToast(err.message || `Failed to update action to ${status}.`, "error");
    } finally {
      setApprovingId(null);
    }
  };

  // Load Playbooks from backend
  const loadPlaybooks = async () => {
    setPlaybooksLoading(true);
    try {
      const data = await fetchPlaybooks();
      setPlaybooks(data);
    } catch (err: any) {
      showToast(err.message || "Failed to load playbooks.", "error");
    } finally {
      setPlaybooksLoading(false);
    }
  };

  // Submit a new Playbook
  const handleAddPlaybook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaybookTitle.trim() || !newPlaybookContent.trim()) {
      showToast("Playbook title and guidelines are required.", "error");
      return;
    }
    setPlaybookSubmitting(true);
    try {
      const success = await addPlaybook({
        title: newPlaybookTitle.trim(),
        content: newPlaybookContent.trim()
      });
      if (success) {
        showToast("Playbook created and vector indexed successfully!");
        setNewPlaybookTitle("");
        setNewPlaybookContent("");
        await loadPlaybooks();
      }
    } catch (err: any) {
      showToast(err.message || "Failed to add playbook.", "error");
    } finally {
      setPlaybookSubmitting(false);
    }
  };

  // Add a temporary action item during custom history logging
  const addHistoryActionItem = () => {
    if (!historyActionTitle.trim()) return;
    setHistoryActions(prev => [
      ...prev,
      {
        title: historyActionTitle.trim(),
        outcome: historyActionOutcome.trim() || "Completed successfully"
      }
    ]);
    setHistoryActionTitle("");
    setHistoryActionOutcome("");
  };

  // Submit dynamic customer past interaction
  const handleLogHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyTranscript.trim()) {
      showToast("Meeting notes or summary is required.", "error");
      return;
    }
    setHistorySubmitting(true);
    try {
      const success = await logCustomerHistory({
        customer: selectedCustomer,
        transcript: historyTranscript.trim(),
        actions_taken: historyActions
      });
      if (success) {
        showToast(`Logged past interaction for ${selectedCustomer} successfully!`);
        setHistoryTranscript("");
        setHistoryActions([]);
        setIsLoggingHistory(false);
        await loadHistory(selectedCustomer);
      }
    } catch (err: any) {
      showToast(err.message || "Failed to log interaction.", "error");
    } finally {
      setHistorySubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-2xl border transition-all duration-300 transform translate-y-0 bg-slate-900 border-indigo-500/50 text-slate-100">
          <span className={`w-2.5 h-2.5 rounded-full ${toast.type === "success" ? "bg-emerald-500" : "bg-rose-500"}`}></span>
          <p className="text-sm font-medium">{toast.message}</p>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/40 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold bg-gradient-to-r from-white via-slate-100 to-indigo-300 bg-clip-text text-transparent">Antigravity NBA</h1>
            <p className="text-xs text-slate-400">Intelligent Next Best Action Platform</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 bg-slate-950 border border-slate-800/80 rounded-xl p-1 shrink-0">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === "dashboard" ? "bg-indigo-600 text-white shadow-md" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            📊 Dashboard
          </button>
          <button
            onClick={() => setActiveTab("playbooks")}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              activeTab === "playbooks" ? "bg-indigo-600 text-white shadow-md" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            📖 Playbook Manager
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-300 font-mono">FastAPI :8000</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 border border-slate-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-300 font-mono">MongoDB :27017</span>
          </div>
        </div>
      </header>

      {/* Onboarding Banner */}
      <div className="max-w-8xl w-full mx-auto px-6 pt-6">
        <div className="p-4 rounded-2xl bg-indigo-950/25 border border-indigo-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1">
            <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-wider">How it works</h3>
            <p className="text-xs text-slate-300 mt-1">
              Select a simulated customer and paste their meeting notes. The AI will calculate churn risks, query playbook policies using **semantic RAG**, fetch their MongoDB history, and recommend Next Best Actions that CSMs can approve to write to memory.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-400">
            <div className="flex items-center gap-1.5 bg-slate-900/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] flex items-center justify-center font-bold">1</span>
              <span>Select Account</span>
            </div>
            <span className="text-slate-700">→</span>
            <div className="flex items-center gap-1.5 bg-slate-900/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] flex items-center justify-center font-bold">2</span>
              <span>Paste Notes</span>
            </div>
            <span className="text-slate-700">→</span>
            <div className="flex items-center gap-1.5 bg-slate-900/60 px-2.5 py-1.5 rounded-lg border border-slate-800">
              <span className="w-4 h-4 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] flex items-center justify-center font-bold">3</span>
              <span>Approve / Teach AI</span>
            </div>
          </div>
        </div>
      </div>

      {/* Metric Row */}
      <div className="max-w-8xl w-full mx-auto px-6 pt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Active Client</span>
          <span className="text-base font-bold text-slate-100 mt-1 truncate">{selectedCustomer}</span>
        </div>
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Risk Assessment</span>
          <span className={`text-base font-bold mt-1 ${
            result ? (
              result.risk_level === "HIGH" ? "text-rose-500" :
              result.risk_level === "MEDIUM" ? "text-amber-500" : "text-emerald-500"
            ) : "text-slate-500"
          }`}>
            {result ? result.risk_level : "Awaiting Analysis"}
          </span>
        </div>
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Sentiment Health</span>
          <span className={`text-base font-bold mt-1 ${
            result ? (
              result.sentiment_score <= 0.4 ? "text-rose-400" :
              result.sentiment_score <= 0.7 ? "text-amber-400" : "text-emerald-400"
            ) : "text-slate-500"
          }`}>
            {result ? `${result.sentiment_score} / 1.0` : "Awaiting Analysis"}
          </span>
        </div>
        <div className="bg-slate-900/30 border border-slate-800/80 rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Memory Log Count</span>
          <span className="text-base font-bold text-indigo-400 mt-1">
            {history ? `${history.past_interactions.length} interactions` : "Loading..."}
          </span>
        </div>
      </div>

      {/* Workspace */}
      <main className="flex-1 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-8xl w-full mx-auto">
        
        {/* LEFT COLUMN: Customer Selector & History (3 cols) */}
        <section className="lg:col-span-3 flex flex-col gap-6">
          {/* Customer Selector Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">Customer Context</h2>
              <span className="text-[10px] text-slate-500 font-medium font-mono">Account Config</span>
            </div>
            
            {isAddingCustomer ? (
              <form onSubmit={handleAddCustomCustomer} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Customer Name..."
                  value={customCustomer}
                  onChange={(e) => setCustomCustomer(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-800 focus:outline-none focus:border-indigo-500 text-white placeholder-slate-500"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-3 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white transition-colors"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingCustomer(false)}
                  className="px-2 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors"
                >
                  ✕
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <select
                  value={selectedCustomer}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  {customers.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <button
                  onClick={() => setIsAddingCustomer(true)}
                  className="p-2 bg-slate-800 hover:bg-indigo-600/30 border border-slate-700 rounded-lg text-indigo-300 hover:text-white transition-all"
                  title="Add Custom Customer"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </button>
              </div>
            )}
            
            {/* Customer mini metadata card */}
            <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col gap-2.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Account Health</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">Active</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Memory Records</span>
                <span className="text-indigo-300 font-semibold">{history?.past_interactions?.length || 0} calls</span>
              </div>
            </div>
          </div>

          {/* Customer History memory Card */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 flex-1 flex flex-col min-h-[350px]">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Account Memory
              </h2>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700/50 font-mono">MongoDB Store</span>
            </div>

            {/* Log Past Interaction Button */}
            <button
              onClick={() => setIsLoggingHistory(!isLoggingHistory)}
              className="w-full mb-4 py-2 text-xs font-semibold bg-slate-950 border border-slate-800/80 hover:border-slate-700 text-slate-300 hover:text-white rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shrink-0"
            >
              {isLoggingHistory ? (
                <span className="text-slate-400">Cancel Custom Log</span>
              ) : (
                <>
                  <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <span>Log Past Interaction</span>
                </>
              )}
            </button>

            {/* Log Past Interaction Form */}
            {isLoggingHistory && (
              <form onSubmit={handleLogHistory} className="bg-slate-950/80 border border-indigo-500/20 rounded-xl p-4 mb-4 space-y-3 shrink-0">
                <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-wider border-b border-slate-900 pb-1.5">New Call Memory</h3>
                
                <div>
                  <label className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Transcript / Summary</label>
                  <textarea
                    value={historyTranscript}
                    onChange={(e) => setHistoryTranscript(e.target.value)}
                    placeholder="Enter what the customer discussed, or their feedback..."
                    rows={3}
                    className="w-full bg-slate-900 border border-slate-850 rounded-lg p-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 resize-none font-sans"
                  ></textarea>
                </div>
                
                <div className="space-y-2 border-t border-slate-900 pt-2.5">
                  <span className="text-[10px] text-slate-500 font-bold uppercase block">Add Action Items Taken</span>
                  <div className="flex flex-col gap-1.5 bg-slate-900/40 p-2 rounded-lg border border-slate-900">
                    <input
                      type="text"
                      placeholder="Action Title (e.g. Scheduled EBR)"
                      value={historyActionTitle}
                      onChange={(e) => setHistoryActionTitle(e.target.value)}
                      className="px-2 py-1 bg-slate-950 border border-slate-850 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      placeholder="Outcome (e.g. Success, EBR completed)"
                      value={historyActionOutcome}
                      onChange={(e) => setHistoryActionOutcome(e.target.value)}
                      className="px-2 py-1 bg-slate-950 border border-slate-850 rounded text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={addHistoryActionItem}
                      className="py-1 px-2.5 bg-indigo-600/30 hover:bg-indigo-600 border border-indigo-500/20 text-indigo-300 hover:text-white rounded text-[10px] font-bold self-end transition-all cursor-pointer"
                    >
                      + Add Action
                    </button>
                  </div>
                  
                  {historyActions.length > 0 && (
                    <div className="space-y-1">
                      {historyActions.map((act, idx) => (
                        <div key={idx} className="flex justify-between items-center text-[10px] bg-slate-900 px-2 py-1 rounded border border-slate-850 text-slate-300">
                          <span className="truncate max-w-[120px] font-semibold">{act.title}</span>
                          <span className="text-slate-500 truncate max-w-[80px]">{act.outcome}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={historySubmitting}
                  className="w-full py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:from-indigo-900 disabled:to-violet-900 text-white text-xs font-bold rounded-lg shadow-md transition-all flex items-center justify-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                >
                  {historySubmitting ? "Saving..." : "Save to MongoDB Memory"}
                </button>
              </form>
            )}

            {history && history.past_interactions.length > 0 ? (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 max-h-[500px]">
                {/* Historical Insights Summarized */}
                {history.common_issues && history.common_issues.length > 0 && (
                  <div className="p-3 bg-slate-950/80 border border-slate-800/60 rounded-xl">
                    <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Detected Patterns</h3>
                    <ul className="text-xs space-y-1 text-slate-300 list-disc list-inside">
                      {history.common_issues.map((issue, idx) => (
                        <li key={idx} className="leading-relaxed">{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                {history.successful_actions && history.successful_actions.length > 0 && (
                  <div className="p-3 bg-slate-950/80 border border-slate-800/60 rounded-xl">
                    <h3 className="text-[11px] font-bold text-emerald-400/80 uppercase tracking-wider mb-1.5">Successful Actions</h3>
                    <ul className="text-xs space-y-1 text-slate-300 list-disc list-inside">
                      {history.successful_actions.map((act, idx) => (
                        <li key={idx} className="leading-relaxed text-emerald-300/90">{act}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Raw interactions feed */}
                <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider pt-2 border-t border-slate-800/40">Historical Log</h3>
                <div className="space-y-3">
                  {history.past_interactions.map((interaction, idx) => (
                    <div key={idx} className="p-3 bg-slate-950/50 rounded-xl border border-slate-850 hover:border-slate-800 transition-all">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-mono text-indigo-400">{interaction.date}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700/50">Recorded</span>
                      </div>
                      <p className="text-xs text-slate-300 italic line-clamp-2 mb-2">
                        "{interaction.transcript}"
                      </p>
                      {interaction.actions_taken && interaction.actions_taken.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[9px] font-bold text-slate-400 uppercase">Actions Taken:</span>
                          {interaction.actions_taken.map((act, aIdx) => (
                            <div key={aIdx} className="flex items-center justify-between text-[11px] bg-slate-900/60 px-2 py-1 rounded border border-slate-800/50 text-slate-300">
                              <span className="truncate pr-1">{act.title || act.action}</span>
                              <span className="text-[9px] text-emerald-400 shrink-0">✓ Approved</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 py-8 px-4 text-center">
                <svg className="w-10 h-10 text-slate-700 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-xs">No account memory logged yet.</p>
                <p className="text-[10px] text-slate-600 mt-1">Paste a transcript and analyze to trigger recommendations.</p>
              </div>
            )}
          </div>
        </section>

        {/* MIDDLE & RIGHT COLUMNS (9 cols total) */}
        {activeTab === "playbooks" ? (
          <section className="lg:col-span-9 flex flex-col gap-6 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* LEFT CARD: Create custom playbook */}
              <div className="md:col-span-1 rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm h-fit">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">Create Custom Playbook</h2>
                  <span className="text-[10px] text-slate-500 font-mono">Dynamic RAG</span>
                </div>
                
                <form onSubmit={handleAddPlaybook} className="space-y-4">
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Playbook Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Loyalty Discount Guide"
                      value={newPlaybookTitle}
                      onChange={(e) => setNewPlaybookTitle(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-indigo-500 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  
                  <div>
                    <label className="text-[10px] text-slate-500 font-bold uppercase block mb-1">Guidelines & Content</label>
                    <textarea
                      placeholder="Add rules for the AI Agent: e.g., 'If a customer asks about a discount or pricing, CSM should offer a 15% discount for a 12-month commitment. Check usage patterns before offering it.'"
                      value={newPlaybookContent}
                      onChange={(e) => setNewPlaybookContent(e.target.value)}
                      rows={6}
                      className="w-full bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-indigo-500 rounded-lg p-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none font-sans leading-relaxed"
                    ></textarea>
                  </div>
                  
                  <button
                    type="submit"
                    disabled={playbookSubmitting}
                    className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:from-indigo-900 disabled:to-violet-900 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {playbookSubmitting ? "Indexing Vector..." : "Add & Re-index RAG"}
                  </button>
                </form>
              </div>

              {/* RIGHT CONTAINER: Grid of playbooks */}
              <div className="md:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm flex flex-col min-h-[500px]">
                <div className="flex justify-between items-center mb-4 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                      <svg className="w-4.5 h-4.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                      </svg>
                      Active SaaS Playbooks Knowledge Base
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-sans">Vector embeddings are updated on MongoDB database changes dynamically.</p>
                  </div>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold font-mono">
                    Total: {playbooks.length} Docs
                  </span>
                </div>

                {playbooksLoading ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
                    <svg className="animate-spin h-6 w-6 text-indigo-400 mb-2" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-xs">Loading Knowledge Base...</span>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[60vh] pr-1">
                    {playbooks.map((doc, idx) => (
                      <div key={idx} className="p-4 bg-slate-950/60 rounded-2xl border border-slate-850 hover:border-slate-800 transition-all flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-center mb-2">
                            <h3 className="text-xs font-bold text-slate-100">{doc.title}</h3>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-500">Active</span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed italic">
                            "{doc.content}"
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* MIDDLE COLUMN: Transcript Input & Presets (4 cols) */}
            <section className="lg:col-span-4 flex flex-col gap-6">
              {/* Preset Buttons */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">Simulation Presets</h2>
                  <span className="text-[10px] text-slate-500 font-mono">Quick Test Cases</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      onClick={() => applyPreset(preset)}
                      className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-850 hover:bg-slate-900 hover:border-indigo-600/30 hover:shadow-indigo-950/20 hover:shadow-md transition-all text-xs flex justify-between items-center group"
                    >
                      <span className="font-medium text-slate-200 group-hover:text-indigo-400 transition-colors">{preset.name}</span>
                      <svg className="w-4 h-4 text-slate-600 group-hover:text-indigo-400 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>

              {/* Transcript Input area */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 flex-1 flex flex-col backdrop-blur-sm">
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">Customer Transcript</h2>
                  <span className="text-[10px] text-slate-500 font-mono">CSM Input Panel</span>
                </div>
                <div className="flex-1 flex flex-col gap-3 min-h-[300px]">
                  <textarea
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder="Paste the customer meeting transcript, conversation logs, support transcripts or emails here..."
                    className="flex-1 w-full bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-indigo-500 rounded-xl p-4 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none font-sans leading-relaxed"
                  ></textarea>
                  
                  <button
                    onClick={handleAnalyze}
                    disabled={loading}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:from-indigo-900 disabled:to-violet-900 text-white font-bold text-sm transition-all shadow-lg hover:shadow-indigo-500/25 flex items-center justify-center gap-2 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {loading ? (
                      <>
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Orchestrating Agents...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Analyze & Recommend</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* RIGHT COLUMN: Analysis & Recommendations (5 cols) */}
            <section className="lg:col-span-5 flex flex-col gap-6">
              {result ? (
                <div className="space-y-6 overflow-y-auto max-h-[85vh] pr-1">
                  
                  {/* Risk & Sentiment Header Card */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm">
                    <div className="flex justify-between items-center mb-4">
                      <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">Pipeline Analysis</h2>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold font-mono">AI Agent Output</span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      {/* Risk Badge */}
                      <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 flex flex-col justify-between">
                        <span className="text-[10px] text-slate-500 uppercase font-bold">Risk Level</span>
                        <span className={`text-xl font-bold tracking-wide mt-1.5 ${
                          result.risk_level === "HIGH" ? "text-rose-500" :
                          result.risk_level === "MEDIUM" ? "text-amber-500" : "text-emerald-500"
                        }`}>
                          {result.risk_level}
                        </span>
                      </div>

                      {/* Sentiment Badge */}
                      <div className="bg-slate-950 p-4 rounded-xl border border-slate-850 flex flex-col justify-between">
                        <span className="text-[10px] text-slate-500 uppercase font-bold">Sentiment Score</span>
                        <div className="flex items-baseline gap-2 mt-1.5">
                          <span className="text-xl font-bold text-slate-200">{result.sentiment_score}</span>
                          <span className="text-xs text-slate-500">/ 1.0</span>
                        </div>
                      </div>
                    </div>

                    {/* Risk signals */}
                    {result.risk_signals && result.risk_signals.length > 0 && (
                      <div className="mb-4">
                        <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1.5">Risk Signals</span>
                        <div className="flex flex-wrap gap-1.5">
                          {result.risk_signals.map((sig, idx) => (
                            <span key={idx} className="text-[11px] px-2 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/20 text-rose-300">
                              {sig}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Reasoning summary */}
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Reasoning</span>
                      <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/40 p-3 rounded-lg border border-slate-850">
                        {result.reasoning}
                      </p>
                    </div>
                  </div>

                  {/* RAG Knowledge Playbooks Card */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm">
                    <div className="flex justify-between items-start mb-3.5">
                      <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-2">
                        <svg className="w-4.5 h-4.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                        Retrieved Playbooks (RAG)
                      </h2>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700/50 font-mono">Semantic RAG</span>
                    </div>

                    <div className="space-y-2.5">
                      {result.relevant_knowledge && result.relevant_knowledge.length > 0 ? (
                        result.relevant_knowledge.map((doc, idx) => {
                          const score = result.knowledge_scores[doc.title] || 0.0;
                          return (
                            <div key={idx} className="bg-slate-950 border border-slate-850 hover:border-slate-800 transition-all rounded-xl p-3.5">
                              <div className="flex justify-between items-center mb-1.5">
                                <h3 className="text-xs font-bold text-slate-200">{doc.title}</h3>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 font-mono">
                                  Sim: {score.toFixed(3)}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400 leading-relaxed italic">
                                "{doc.content}"
                              </p>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-slate-500 italic">No playbooks retrieved.</p>
                      )}
                    </div>
                  </div>

                  {/* Next Best Actions list */}
                  <div className="space-y-4">
                    <div className="flex justify-between items-center px-1 mb-2.5">
                      <h2 className="text-sm font-semibold text-indigo-400 uppercase tracking-wider">Next Best Actions</h2>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold font-mono">Action Recommendations</span>
                    </div>
                    {result.actions && result.actions.length > 0 ? (
                      result.actions.map((act) => (
                        <div
                          key={act.action_id}
                          className={`rounded-2xl border p-5 backdrop-blur-sm transition-all duration-300 ${
                            act.status === "approved" ? "border-emerald-500/40 bg-emerald-950/10 shadow-lg shadow-emerald-950/20" :
                            act.status === "rejected" ? "border-slate-850 bg-slate-950/30 opacity-40" :
                            "border-slate-800 bg-slate-900/40 hover:border-slate-700"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1.5">
                                <h3 className="text-sm font-bold text-slate-100">{act.title}</h3>
                                <span className={`text-[10px] px-1.5 py-0.5 font-bold rounded ${
                                  act.confidence >= 0.85 ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" :
                                  "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                                }`}>
                                  {(act.confidence * 100).toFixed(0)}% Conf
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed">
                                {act.description}
                              </p>
                            </div>
                          </div>

                          {/* Reasoning & Evidence details */}
                          {act.status === "pending" && (
                            <div className="mt-3.5 pt-3.5 border-t border-slate-800/80 space-y-2.5">
                              <div>
                                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">Strategy / Reasoning</span>
                                <p className="text-[11px] text-slate-400">{act.reasoning}</p>
                              </div>
                              {act.evidence && act.evidence.length > 0 && (
                                <div>
                                  <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Supporting Evidence</span>
                                  <div className="flex flex-wrap gap-1">
                                    {act.evidence.map((ev, idx) => (
                                      <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-850">
                                        {ev}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Approval flow */}
                          <div className="mt-4 flex items-center justify-between">
                            <div>
                              {act.status === "approved" && (
                                <span className="text-xs text-emerald-400 flex items-center gap-1.5 font-semibold">
                                  <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                  </svg>
                                  Approved & Logged to Database Memory
                                </span>
                              )}
                              {act.status === "rejected" && (
                                <span className="text-xs text-slate-500 flex items-center gap-1.5 font-semibold">
                                  Dismissed
                                </span>
                              )}
                            </div>
                            
                            {act.status === "pending" && (
                              <div className="flex gap-2 shrink-0">
                                <button
                                  onClick={() => handleAction(act.action_id, "rejected")}
                                  disabled={approvingId !== null}
                                  className="px-3.5 py-1.5 text-xs font-semibold bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  Dismiss
                                </button>
                                <button
                                  onClick={() => handleAction(act.action_id, "approved")}
                                  disabled={approvingId !== null}
                                  className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-all shadow-md shadow-emerald-950/20 hover:shadow-emerald-500/10 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                >
                                  {approvingId === act.action_id ? (
                                    <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                  ) : (
                                    "Approve"
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500 italic">No recommendations generated.</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 backdrop-blur-sm flex-1 flex flex-col items-center justify-center text-slate-500 text-center min-h-[400px]">
                  <div className="h-16 w-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4 animate-bounce duration-1000">
                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-400 mb-1">Awaiting Analysis</h3>
                  <p className="text-xs max-w-xs leading-relaxed">
                    Paste meeting transcripts or select one of the simulation presets, and run "Analyze & Recommend" to see the agents' real-time recommendations.
                  </p>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900/80 bg-slate-950 py-4 px-6 text-center text-xs text-slate-600">
        <p>© 2026 Antigravity. Built with Next.js App Router, Tailwind CSS, FastAPI, and MongoDB.</p>
      </footer>
    </div>
  );
}
