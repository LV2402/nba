import datetime
from fastapi import FastAPI, HTTPException, Body
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from agents.planner_agent import plan_and_recommend
from agents.history_agent import get_customer_history
from services.database import actions_collection, memory_collection, knowledge_collection
from services.embeddings import refresh_knowledge_embeddings

load_dotenv(override=True)

app = FastAPI(title="Intelligent Next Best Action Platform")

# CORS setup for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all for development flexibility
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request Models
class AnalyzeRequest(BaseModel):
    customer_name: str
    transcript: str

class ApproveActionRequest(BaseModel):
    action_id: str
    status: str  # "approved" or "rejected"

@app.get("/")
def root():
    return {"message": "NBA Platform is running"}

@app.get("/api/customers")
def get_customers():
    """Retrieve distinct customer names present in database memory"""
    try:
        customers = memory_collection.distinct("customer")
        # Ensure we always return at least the seeded defaults if DB is clean
        defaults = ["Acme Corp", "Globex", "Initech", "Umbrella Corp"]
        for d in defaults:
            if d not in customers:
                customers.append(d)
        return {"customers": sorted(customers)}
    except Exception as e:
        return {"customers": ["Acme Corp", "Globex", "Initech", "Umbrella Corp"], "error": str(e)}

@app.post("/api/analyze")
def analyze_transcript(request: AnalyzeRequest):
    """Run the Planner Agent pipeline on the customer transcript"""
    if not request.customer_name or not request.transcript:
        raise HTTPException(status_code=400, detail="Customer name and transcript are required")
    
    try:
        result = plan_and_recommend(request.customer_name, request.transcript)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis pipeline failed: {str(e)}")

@app.post("/api/approve-action")
def approve_action(request: ApproveActionRequest):
    """Update action status, and if approved, write to MongoDB memory for future context"""
    if not request.action_id or request.status not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid action ID or status. Status must be 'approved' or 'rejected'")
        
    try:
        # Find action in database
        action = actions_collection.find_one({"action_id": request.action_id})
        if not action:
            raise HTTPException(status_code=404, detail="Action not found")
            
        # Update status in the actions tracking collection
        actions_collection.update_one(
            {"action_id": request.action_id},
            {"$set": {"status": request.status}}
        )
        
        # If action is approved, write it as a learning record in customer memory
        if request.status == "approved":
            # Check if there is an existing memory record for this customer and transcript context
            # if so, append it; if not, create a new memory document.
            customer = action.get("customer")
            transcript = action.get("transcript_context", "")
            
            existing_memory = memory_collection.find_one({
                "customer": customer,
                "transcript": transcript
            })
            
            action_entry = {
                "action": action.get("title"),
                "approved": True,
                "outcome": "Approved and scheduled by CSM"
            }
            
            if existing_memory:
                memory_collection.update_one(
                    {"_id": existing_memory["_id"]},
                    {"$push": {"actions_taken": action_entry}}
                )
            else:
                new_memory = {
                    "customer": customer,
                    "date": datetime.datetime.utcnow().strftime("%Y-%m-%d"),
                    "transcript": transcript,
                    "actions_taken": [action_entry]
                }
                memory_collection.insert_one(new_memory)
                
        return {"status": "success", "message": f"Action {request.action_id} updated to {request.status}"}
        
    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=500, detail=f"Database update failed: {str(e)}")

@app.get("/api/customer/{name}/history")
def get_history(name: str):
    """Retrieve detailed interaction history and memory patterns for a specific customer"""
    try:
        history = get_customer_history(name)
        return history
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch history for customer {name}: {str(e)}")

# --- Dynamic Playbook & History Management Endpoints ---

class PlaybookCreateRequest(BaseModel):
    title: str
    content: str

class ActionItemLog(BaseModel):
    title: str
    outcome: str = "Completed successfully"

class HistoryLogRequest(BaseModel):
    customer: str
    transcript: str
    date: str = None
    actions_taken: list[ActionItemLog] = []

@app.get("/api/playbooks")
def get_playbooks():
    """Retrieve all playbooks from MongoDB"""
    try:
        playbooks = list(knowledge_collection.find({}, {"_id": 0}))
        return playbooks
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch playbooks: {str(e)}")

@app.post("/api/playbooks")
def create_playbook(request: PlaybookCreateRequest):
    """Add a new custom playbook and re-index embeddings dynamically"""
    if not request.title or not request.content:
        raise HTTPException(status_code=400, detail="Title and content are required")
    try:
        existing = knowledge_collection.find_one({"title": request.title})
        if existing:
            raise HTTPException(status_code=400, detail="A playbook with this title already exists")
            
        new_doc = {
            "id": f"kb_{datetime.datetime.utcnow().strftime('%s%f')[-8:]}",
            "title": request.title,
            "content": request.content
        }
        knowledge_collection.insert_one(new_doc)
        refresh_knowledge_embeddings()
        return {"status": "success", "message": f"Playbook '{request.title}' created and indexed successfully"}
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to create playbook: {str(e)}")

@app.post("/api/customer-history")
def log_customer_history(request: HistoryLogRequest):
    """Log a manual historical interaction transcript and actions taken"""
    if not request.customer or not request.transcript:
        raise HTTPException(status_code=400, detail="Customer name and transcript are required")
        
    try:
        date_str = request.date or datetime.datetime.utcnow().strftime("%Y-%m-%d")
        
        db_actions = []
        for act in request.actions_taken:
            db_actions.append({
                "title": act.title,
                "description": "CSM manual engagement log",
                "confidence": 1.0,
                "reasoning": "Logged manually by customer success manager",
                "evidence": ["Manual Log"],
                "status": "approved",
                "outcome": act.outcome
            })
            
        new_interaction = {
            "customer": request.customer,
            "date": date_str,
            "transcript": request.transcript,
            "actions_taken": db_actions
        }
        
        memory_collection.insert_one(new_interaction)
        return {"status": "success", "message": f"Successfully logged past interaction for {request.customer}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to log interaction: {str(e)}")