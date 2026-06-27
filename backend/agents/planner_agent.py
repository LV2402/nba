import datetime
import uuid
from services.database import actions_collection
from agents.sentiment_agent import analyze_sentiment_and_risk
from agents.knowledge_agent import retrieve_knowledge_for_transcript
from agents.history_agent import get_customer_history
from agents.recommendation_agent import recommend_actions

def plan_and_recommend(customer_name: str, transcript: str) -> dict:
    """
    Orchestrates the multi-agent execution:
    1. Runs Sentiment/Risk Agent.
    2. Runs Knowledge Retrieval Agent (RAG).
    3. Runs History Agent (MongoDB).
    4. Runs Recommendation Agent.
    5. Saves actions into MongoDB 'actions' collection.
    """
    # 1. Sentiment & Risk Agent
    sentiment_result = analyze_sentiment_and_risk(transcript)
    
    # 2. Knowledge Retrieval Agent (RAG)
    knowledge_result = retrieve_knowledge_for_transcript(transcript)
    
    # 3. History Agent
    history_result = get_customer_history(customer_name)
    
    # 4. Recommendation Agent
    actions = recommend_actions(transcript, sentiment_result, knowledge_result, history_result)
    
    # 5. Save generated recommendations in MongoDB with 'pending' status
    saved_actions = []
    for action in actions:
        action_id = f"act_{uuid.uuid4().hex[:8]}" # Create clean, unique action IDs
        action_doc = {
            "action_id": action_id,
            "customer": customer_name,
            "title": action["title"],
            "description": action["description"],
            "confidence": action["confidence"],
            "reasoning": action["reasoning"],
            "evidence": action["evidence"],
            "status": "pending",
            "date": datetime.datetime.utcnow().isoformat(),
            "transcript_context": transcript
        }
        
        # Save to database
        actions_collection.insert_one(action_doc)
        
        # Format for output (remove BSON ObjectIds)
        return_doc = action_doc.copy()
        return_doc.pop("_id", None)
        saved_actions.append(return_doc)
        
    return {
        "customer": customer_name,
        "sentiment_score": sentiment_result.get("sentiment_score", 0.5),
        "risk_level": sentiment_result.get("risk_level", "LOW"),
        "risk_signals": sentiment_result.get("risk_signals", []),
        "reasoning": sentiment_result.get("reasoning", ""),
        "relevant_knowledge": knowledge_result.get("relevant_knowledge", []),
        "knowledge_scores": knowledge_result.get("knowledge_scores", {}),
        "history": {
            "common_issues": history_result.get("common_issues", []),
            "successful_actions": history_result.get("successful_actions", [])
        },
        "actions": saved_actions
    }
