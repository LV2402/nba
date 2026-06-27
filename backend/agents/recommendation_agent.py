import json
import re
from services.gemini_service import call_gemini

def recommend_actions(
    transcript: str,
    sentiment_data: dict,
    knowledge_data: dict,
    history_data: dict
) -> list:
    """
    Synthesizes results from Sentiment/Risk, RAG Knowledge, and MongoDB History agents
    to recommend 3-5 intelligent next best actions.
    """
    # Build detailed context for LLM
    context = f"""
    CUSTOMER INTERACTION TRANSCRIPT:
    \"\"\"
    {transcript}
    \"\"\"
    
    SENTIMENT & RISK ANALYSIS:
    - Sentiment Score: {sentiment_data.get('sentiment_score')} (0=negative, 1=positive)
    - Risk Level: {sentiment_data.get('risk_level')}
    - Risk Signals: {', '.join(sentiment_data.get('risk_signals', []))}
    - Analyst Reasoning: {sentiment_data.get('reasoning')}
    
    RETRIEVED SAAS PLAYBOOKS (RAG):
    """
    for idx, doc in enumerate(knowledge_data.get("relevant_knowledge", [])):
        title = doc.get("title")
        score = knowledge_data.get("knowledge_scores", {}).get(title, 0.0)
        context += f"- Playbook: {title} (Similarity: {score})\n  Guideline: {doc.get('content')}\n"
        
    context += f"\nCUSTOMER INTERACTION HISTORY & MEMORY:"
    context += f"\n- Recurring/Common Issues: {', '.join(history_data.get('common_issues', []))}"
    context += f"\n- Historically Successful Actions: {', '.join(history_data.get('successful_actions', []))}"
    
    past_actions_list = []
    for interaction in history_data.get("past_interactions", []):
        for act in interaction.get("actions_taken", []):
            action_name = act.get("action") or act.get("title")
            outcome = act.get("outcome") or "executed"
            past_actions_list.append(f"'{action_name}' which resulted in '{outcome}'")
            
    if past_actions_list:
        context += f"\n- Past Action Outcomes: {', '.join(past_actions_list[:5])}"
        
    prompt = f"""
    You are a Next Best Action Recommendation Agent for a SaaS Customer Success platform.
    Analyze the customer success context below and recommend exactly 3 to 5 prioritized next best actions for the Customer Success Manager (CSM) to take.
    
    Context:
    {context}
    
    You must output your recommendations ONLY as a valid JSON array. Do not include any explanation or markdown formatting outside the JSON array.
    
    JSON Schema (Must be an array of objects):
    [
        {{
            "title": <"short, action-oriented title of the next step (e.g. Schedule Executive Business Review, Offer Success Plan Audit, Escalate Technical Outage)">,
            "description": <"clear, descriptive instructions for the CSM on how to execute this action (e.g., 'Draft a personalized invitation email to the VP of Engineering focusing on the downtime impact...')">,
            "confidence": <float between 0.0 and 1.0 representing how strongly this action is recommended based on the playbook alignment and historical success>,
            "reasoning": <"concise, multi-line explanation of why this action is recommended (e.g., 'Aligned with the Churn Playbook since pricing was mentioned, and historically Acme Corp responded well to Success Audits...')">,
            "evidence": [<list of strings representing supporting facts like specific playbook guidelines, risk signals detected, or historical actions that succeeded>]
        }},
        ...
    ]
    """
    
    response_text = call_gemini(prompt, temperature=0.2)
    
    try:
        clean_text = response_text.strip()
        if clean_text.startswith("```"):
            clean_text = re.sub(r"^```(?:json)?\n", "", clean_text)
            clean_text = re.sub(r"\n```$", "", clean_text)
            clean_text = clean_text.strip()
            
        actions = json.loads(clean_text)
        
        # Verify format
        if not isinstance(actions, list):
            raise ValueError("Output is not a list")
            
        validated_actions = []
        for idx, item in enumerate(actions):
            validated_actions.append({
                "id": f"action_{idx + 1:03d}", # Assign dummy ID (will be overwritten/supplemented by DB UUIDs or index in orchestrator)
                "title": item.get("title", "Recommended Action"),
                "description": item.get("description", "Execute recommended next step."),
                "confidence": float(item.get("confidence", 0.7)),
                "reasoning": item.get("reasoning", "Recommended based on playbooks and history."),
                "evidence": item.get("evidence", [])
            })
            
        return validated_actions
        
    except Exception as e:
        # Fallback recommendations if LLM fails or returns invalid JSON
        fallback_actions = []
        
        # Rule 1: Churn risk triggers
        if sentiment_data.get("risk_level") == "HIGH":
            fallback_actions.append({
                "id": "action_fb1",
                "title": "Schedule Executive Business Review (EBR)",
                "description": "Arrange an urgent business review with stakeholders to address concerns.",
                "confidence": 0.9,
                "reasoning": "High risk detected with sentiment score of " + str(sentiment_data.get("sentiment_score", 0.5)),
                "evidence": ["Churn Risk Playbook", "Risk Level is HIGH"]
            })
            
        # Rule 2: Support outage triggers
        if any("outage" in sig or "bug" in sig for sig in sentiment_data.get("risk_signals", [])):
            fallback_actions.append({
                "id": "action_fb2",
                "title": "Escalate to Support & Engineering",
                "description": "Flag technical issue to engineering and coordinate customer status updates.",
                "confidence": 0.95,
                "reasoning": "Technical issues or outages require immediate escalation to prevent further frustration.",
                "evidence": ["Escalation Procedure", "Outage/Bug risk signals"]
            })
            
        # Rule 3: Upsell triggers
        if any("upsell" in sig or "limit" in sig or "feature" in sig for sig in sentiment_data.get("risk_signals", [])):
            fallback_actions.append({
                "id": "action_fb3",
                "title": "Initiate Upsell & ROI Presentation",
                "description": "Schedule a meeting to present the premium tier trial and premium ROI figures.",
                "confidence": 0.8,
                "reasoning": "Customer indicates expansion interest or is hitting usage caps.",
                "evidence": ["Upsell Trigger Guide"]
            })
            
        # Default action
        fallback_actions.append({
            "id": "action_fb4",
            "title": "Proactive Success Sync Call",
            "description": "Reach out to the customer's main contact for a general check-in and relationship sync.",
            "confidence": 0.7,
            "reasoning": "Fallback action because detailed recommendation generation encountered an error: " + str(e),
            "evidence": ["Fallback Triggered"]
        })
        
        return fallback_actions[:3]
