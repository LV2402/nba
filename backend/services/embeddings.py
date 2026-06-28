from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from data.knowledge_base import knowledge_docs
from services.database import knowledge_collection
import numpy as np

# Load model once
model = SentenceTransformer('all-MiniLM-L6-v2')

# Globals to hold our cached playbooks and their vector embeddings
cached_playbooks = []
knowledge_embeddings = None

def refresh_knowledge_embeddings():
    """Reads all playbooks from MongoDB, seeds default docs if empty, and computes embeddings."""
    global cached_playbooks, knowledge_embeddings
    try:
        # Check if database is empty. Seed defaults if so.
        count = knowledge_collection.count_documents({})
        if count == 0:
            print("Knowledge base empty in MongoDB. Seeding default playbooks...")
            knowledge_collection.insert_many(knowledge_docs)
            
        # Retrieve all playbooks
        playbooks = list(knowledge_collection.find({}, {"_id": 0}))
        cached_playbooks = playbooks
        
        # Compute vectors
        texts = [doc["content"] for doc in playbooks]
        if texts:
            knowledge_embeddings = model.encode(texts)
            print(f"Loaded and encoded {len(playbooks)} playbooks from MongoDB.")
        else:
            knowledge_embeddings = np.empty((0, 384))
            print("No playbooks found in database.")
    except Exception as e:
        print(f"Error during refresh_knowledge_embeddings: {str(e)}")
        # Fallback to local python docs in case DB is down during initialization
        cached_playbooks = knowledge_docs
        texts = [doc["content"] for doc in knowledge_docs]
        knowledge_embeddings = model.encode(texts)

# Run once on import
refresh_knowledge_embeddings()

def retrieve_relevant_knowledge(query: str, top_k: int = 3) -> list:
    """Find top_k most relevant knowledge docs for a given query"""
    global cached_playbooks, knowledge_embeddings
    
    if not cached_playbooks or knowledge_embeddings is None or len(knowledge_embeddings) == 0:
        return []
        
    # Convert query to vector
    query_embedding = model.encode([query])
    
    # Compare with all knowledge embeddings
    similarities = cosine_similarity(query_embedding, knowledge_embeddings)[0]
    
    # Determine safe k
    k = min(top_k, len(cached_playbooks))
    if k <= 0:
        return []
        
    # Get top k indices sorted descending
    top_indices = np.argsort(similarities)[::-1][:k]
    
    results = []
    for idx in top_indices:
        results.append({
            "title": cached_playbooks[idx]["title"],
            "content": cached_playbooks[idx]["content"],
            "score": float(similarities[idx])
        })
        
    return results