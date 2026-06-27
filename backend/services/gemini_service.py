import os
import httpx
from dotenv import load_dotenv
from groq import Groq
from google import genai

load_dotenv(override=True)

# Initialize clients based on availability
groq_key = os.getenv("GROQ_API_KEY")
gemini_key = os.getenv("GEMINI_API_KEY")
use_ollama = os.getenv("USE_OLLAMA", "false").lower() == "true"
ollama_model = os.getenv("OLLAMA_MODEL", "llama3")
ollama_host = os.getenv("OLLAMA_HOST", "http://localhost:11434")

groq_client = None
if groq_key:
    groq_client = Groq(api_key=groq_key)

gemini_client = None
if gemini_key:
    gemini_client = genai.Client(api_key=gemini_key)

def call_gemini(prompt: str, temperature: float = 0.2) -> str:
    """Send a prompt to the LLM. Prioritizes Ollama, then Groq, then Gemini fallback."""
    global groq_client, gemini_client
    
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
                print(f"Ollama returned error status {response.status_code}: {response.text}. Attempting cloud LLM fallbacks...")
        except Exception as e:
            # Log connection issue and fall back to Groq/Gemini
            print(f"Ollama connection failed: {str(e)}. Attempting cloud LLM fallbacks...")
            
    # 2. Check if GROQ_API_KEY is available and use Groq
    current_groq_key = os.getenv("GROQ_API_KEY")
    if current_groq_key:
        if not groq_client:
            groq_client = Groq(api_key=current_groq_key)
        try:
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
                
    # 3. Fallback to Gemini if Groq and Ollama are not configured
    current_gemini_key = os.getenv("GEMINI_API_KEY")
    if current_gemini_key:
        if not gemini_client:
            gemini_client = genai.Client(api_key=current_gemini_key)
        try:
            response = gemini_client.models.generate_content(
                model="gemini-2.0-flash",
                contents=prompt
            )
            return response.text
        except Exception as e:
            return f"Error calling Gemini fallback: {str(e)}"
            
    return "Error: No LLM service configured. Please set USE_OLLAMA=true, GROQ_API_KEY, or GEMINI_API_KEY in backend/.env file."