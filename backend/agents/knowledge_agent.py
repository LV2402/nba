from services.embeddings import retrieve_relevant_knowledge

def retrieve_knowledge_for_transcript(transcript: str, top_k: int = 3) -> dict:
    """
    RAG-based Knowledge Retrieval Agent.
    Searches the 8 SaaS Playbooks for content relevant to the customer transcript.
    """
    # Retrieve the top_k relevant documents using SentenceTransformer embeddings
    raw_results = retrieve_relevant_knowledge(transcript, top_k=top_k)
    
    relevant_knowledge = []
    knowledge_scores = {}
    
    for item in raw_results:
        relevant_knowledge.append({
            "title": item["title"],
            "content": item["content"]
        })
        knowledge_scores[item["title"]] = round(item["score"], 4)
        
    return {
        "relevant_knowledge": relevant_knowledge,
        "knowledge_scores": knowledge_scores
    }
