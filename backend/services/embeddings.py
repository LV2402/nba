from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
from data.knowledge_base import knowledge_docs
import numpy as np

# Load model once
model = SentenceTransformer('all-MiniLM-L6-v2')

# Pre-compute embeddings for all knowledge docs
knowledge_texts = [doc["content"] for doc in knowledge_docs]
knowledge_embeddings = model.encode(knowledge_texts)

def retrieve_relevant_knowledge(query: str, top_k: int = 3) -> list:
    """Find top_k most relevant knowledge docs for a given query"""
    
    # Convert query to vector
    query_embedding = model.encode([query])
    
    # Compare with all knowledge embeddings
    similarities = cosine_similarity(query_embedding, knowledge_embeddings)[0]
    
    # Get top_k indices
    top_indices = np.argsort(similarities)[::-1][:top_k]
    
    results = []
    for idx in top_indices:
        results.append({
            "title": knowledge_docs[idx]["title"],
            "content": knowledge_docs[idx]["content"],
            "score": float(similarities[idx])
        })
    
    return results