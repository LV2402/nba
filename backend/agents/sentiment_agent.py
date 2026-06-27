import json
import re
from services.gemini_service import call_gemini

def analyze_sentiment_and_risk(transcript: str) -> dict:
    """
    Analyzes customer transcript for sentiment and risk indicators.
    Returns a dictionary with keys: sentiment_score, risk_signals, risk_level, reasoning
    """
    prompt = f"""
    You are a Sentiment & Risk analysis agent for a SaaS Customer Success platform.
    Analyze the following customer interaction transcript.
    
    Transcript:
    \"\"\"
    {transcript}
    \"\"\"
    
    You must output your analysis ONLY as a valid JSON object. Do not include any explanation or markdown formatting outside the JSON block.
    
    JSON Schema:
    {{
        "sentiment_score": <float between 0.0 and 1.0, where 1.0 is extremely positive/happy, 0.5 is neutral, and 0.0 is extremely negative/frustrated>,
        "risk_signals": [<list of strings identifying risk signals like 'pricing_concern', 'competitor_mention', 'outage_complaint', 'champion_left', 'lack_of_engagement', etc.>],
        "risk_level": <"LOW", "MEDIUM", or "HIGH">,
        "reasoning": <"detailed explanation of why this risk level and sentiment score were assigned, highlighting key phrases from the transcript">
    }}
    """
    
    response_text = call_gemini(prompt, temperature=0.1)
    
    # Attempt to clean and parse the response as JSON
    try:
        # Strip code blocks if LLM outputted them
        clean_text = response_text.strip()
        if clean_text.startswith("```"):
            # Remove start block
            clean_text = re.sub(r"^```(?:json)?\n", "", clean_text)
            # Remove end block
            clean_text = re.sub(r"\n```$", "", clean_text)
            clean_text = clean_text.strip()
            
        data = json.loads(clean_text)
        
        # Validate keys
        required_keys = ["sentiment_score", "risk_signals", "risk_level", "reasoning"]
        for key in required_keys:
            if key not in data:
                raise KeyError(f"Missing key: {key}")
                
        # Standardize risk level
        if data["risk_level"] not in ["LOW", "MEDIUM", "HIGH"]:
            data["risk_level"] = "MEDIUM"
            
        return data
        
    except Exception as e:
        # Fallback if parsing fails
        # Attempt simple regex search for risk indicators to formulate a basic fallback
        risk_level = "LOW"
        risk_signals = []
        
        lower_transcript = transcript.lower()
        if "competitor" in lower_transcript or "cancel" in lower_transcript or "leave" in lower_transcript:
            risk_level = "HIGH"
            risk_signals.append("competitor_or_churn_keywords")
        if "price" in lower_transcript or "cost" in lower_transcript or "expensive" in lower_transcript:
            if risk_level != "HIGH":
                risk_level = "MEDIUM"
            risk_signals.append("pricing_concerns")
        if "bug" in lower_transcript or "broken" in lower_transcript or "outage" in lower_transcript:
            if risk_level != "HIGH":
                risk_level = "MEDIUM"
            risk_signals.append("technical_issues")
            
        return {
            "sentiment_score": 0.5,
            "risk_signals": risk_signals or ["unresolved_analysis"],
            "risk_level": risk_level,
            "reasoning": f"Fallback applied due to JSON parsing error: {str(e)}. Original LLM response was: {response_text[:200]}"
        }
