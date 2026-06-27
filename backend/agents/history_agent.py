import json
import re
from services.database import memory_collection
from services.gemini_service import call_gemini

def get_customer_history(customer_name: str) -> dict:
    """
    Retrieves the customer's history from MongoDB memory_collection.
    Uses LLM to summarize common issues and successful historical actions.
    """
    # Query MongoDB for customer records, case-insensitive
    query = {"customer": {"$regex": f"^{re.escape(customer_name)}$", "$options": "i"}}
    
    # Get last 5 interactions sorted by date descending
    records = list(memory_collection.find(query).sort("date", -1).limit(5))
    
    if not records:
        return {
            "past_interactions": [],
            "common_issues": ["No previous issues recorded. This is a new or healthy customer account."],
            "successful_actions": ["No historical actions taken yet."]
        }
    
    # Format past interactions for return payload
    past_interactions = []
    for r in records:
        past_interactions.append({
            "date": str(r.get("date", "")),
            "transcript": r.get("transcript", ""),
            "actions_taken": r.get("actions_taken", [])
        })
        
    # Build historical context for the LLM
    history_context = ""
    for idx, r in enumerate(records):
        history_context += f"Interaction {idx+1} on {r.get('date')}:\n"
        history_context += f"Transcript excerpt: {r.get('transcript')[:300]}\n"
        actions_str = ", ".join([f"{a.get('action') or a.get('title')} ({a.get('outcome', 'approved')})" for a in r.get("actions_taken", [])])
        history_context += f"Actions: {actions_str}\n\n"
        
    prompt = f"""
    You are a History Analysis Agent for a SaaS Customer Success platform.
    Analyze the following historical interactions for the customer '{customer_name}' and identify common issues (recurring problems/patterns) and successful actions (what worked before or had a positive outcome).
    
    Historical Data:
    {history_context}
    
    You must output your findings ONLY as a valid JSON object. Do not include any explanation or markdown formatting outside the JSON block.
    
    JSON Schema:
    {{
        "common_issues": [<list of strings summarizing recurring concerns, technical issues, or patterns>],
        "successful_actions": [<list of strings summarizing actions that had positive outcomes or were approved by the CSM>]
    }}
    """
    
    response_text = call_gemini(prompt, temperature=0.1)
    
    try:
        clean_text = response_text.strip()
        if clean_text.startswith("```"):
            clean_text = re.sub(r"^```(?:json)?\n", "", clean_text)
            clean_text = re.sub(r"\n```$", "", clean_text)
            clean_text = clean_text.strip()
            
        data = json.loads(clean_text)
        return {
            "past_interactions": past_interactions,
            "common_issues": data.get("common_issues", []),
            "successful_actions": data.get("successful_actions", [])
        }
    except Exception as e:
        # Fallback if LLM parsing fails
        success_actions = []
        for r in records:
            for act in r.get("actions_taken", []):
                # Pull action title
                title = act.get("action") or act.get("title")
                if title and title not in success_actions:
                    success_actions.append(title)
        
        return {
            "past_interactions": past_interactions,
            "common_issues": ["Multiple historical interactions recorded in database."],
            "successful_actions": success_actions or ["No recorded actions found in history."]
        }
