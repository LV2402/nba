import os
from dotenv import load_dotenv
from groq import Groq
from google import genai

load_dotenv()

# Initialize clients based on availability
groq_key = os.getenv("GROQ_API_KEY")
gemini_key = os.getenv("GEMINI_API_KEY")

groq_client = None
if groq_key:
    groq_client = Groq(api_key=groq_key)

gemini_client = None
if gemini_key:
    gemini_client = genai.Client(api_key=gemini_key)

def call_gemini(prompt: str, temperature: float = 0.2) -> str:
    """Send a prompt to the LLM. Prioritizes Groq, falls back to Gemini if needed."""
    global groq_client, gemini_client
    
    # Check if GROQ_API_KEY is available and use Groq
    current_groq_key = os.getenv("GROQ_API_KEY")
    if current_groq_key:
        if not groq_client:
            groq_client = Groq(api_key=current_groq_key)
        try:
            # Using Llama 3.3 70B on Groq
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
            # Fallback to alternative model on Groq or error
            try:
                # If 70B has issues/limits, try 8B model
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
                
    # Fallback to Gemini if Groq is not configured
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
            
    return "Error: No LLM service configured. Please set GROQ_API_KEY or GEMINI_API_KEY in backend/.env file."