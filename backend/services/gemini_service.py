import os
import httpx
from dotenv import load_dotenv
from groq import Groq

load_dotenv(override=True)

# Initialize clients based on availability
groq_key = os.getenv("GROQ_API_KEY")
use_ollama = os.getenv("USE_OLLAMA", "false").lower() == "true"
ollama_model = os.getenv("OLLAMA_MODEL", "llama3")
ollama_host = os.getenv("OLLAMA_HOST", "http://localhost:11434")

groq_client = None
if groq_key:
    groq_client = Groq(api_key=groq_key)

def call_gemini(prompt: str, temperature: float = 0.2) -> str:
    """Send a prompt to the LLM. Prioritizes Ollama, then falls back to Groq."""
    global groq_client
    
    # 1. Try Ollama if explicitly enabled or if OLLAMA_MODEL is set
    if use_ollama or os.getenv("OLLAMA_MODEL"):
        try:
            # Call Ollama local generate endpoint
            url = f"{ollama_host}/api/generate"
            response = httpx.post(url, json={
                "model": ollama_model,
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": temperature
                }
            }, timeout=45.0)
            if response.status_code == 200:
                return response.json().get("response", "")
            else:
                print(f"Ollama returned error status {response.status_code}: {response.text}. Attempting Groq fallback...")
        except Exception as e:
            # Log connection issue and fall back to Groq
            print(f"Ollama connection failed: {str(e)}. Attempting Groq fallback...")
            
    # 2. Check if GROQ_API_KEY is available and use Groq
    current_groq_key = os.getenv("GROQ_API_KEY")
    if current_groq_key:
        if not groq_client:
            groq_client = Groq(api_key=current_groq_key)
        try:
            # Try 70B model first
            chat_completion = groq_client.chat.completions.create(
                messages=[
                    {
                        "role": "user",
                        "content": prompt,
                    }
                ],
                model="llama-3.3-70b-versatile",
                temperature=temperature,
            )
            return chat_completion.choices[0].message.content
        except Exception as e:
            # Fallback to alternative smaller model on Groq
            try:
                chat_completion = groq_client.chat.completions.create(
                    messages=[
                        {
                            "role": "user",
                            "content": prompt,
                        }
                    ],
                    model="llama-3.1-8b-instant",
                    temperature=temperature,
                )
                return chat_completion.choices[0].message.content
            except Exception as inner_e:
                return f"Error calling Groq (both models): {str(e)} -> {str(inner_e)}"
                
    return "Error: No LLM service configured. Please configure Ollama or set GROQ_API_KEY in backend/.env file."