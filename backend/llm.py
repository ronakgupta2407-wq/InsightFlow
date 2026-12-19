
import os
import time
from pathlib import Path
from typing import Dict, List, Optional

from dotenv import load_dotenv
from google import genai
from google.genai import errors

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

if not API_KEY:
    raise ValueError("GEMINI_API_KEY is missing from backend/.env")

client = genai.Client(api_key=API_KEY)


def generate_answer(
    question: str,
    context: str = "",
    history: Optional[List[Dict[str, str]]] = None,
    tone: str = "balanced",
) -> str:
    tone_instructions = {
        "concise": "Respond in 2-4 crisp bullet points or short sentences. Be direct.",
        "balanced": "Respond clearly with well-structured formatting, key takeaways, and source citations like [Source: filename].",
        "detailed": "Provide a thorough, structured explanation with sections, examples from context, and exact source citations.",
        "executive": "Write an executive summary: 1-line bottom line, key metrics/facts, and actionable next steps.",
    }
    style = tone_instructions.get(tone, tone_instructions["balanced"])

    history_block = ""
    if history:
        turns = []
        for turn in history[-6:]:
            role = "User" if turn.get("role") == "user" else "Assistant"
            content = (turn.get("content") or "").strip()
            if content:
                turns.append(f"{role}: {content}")
        if turns:
            history_block = "\nCONVERSATION HISTORY:\n" + "\n".join(turns) + "\n"

    prompt = f"""
You are InsightFlow, an interactive enterprise RAG and analytics AI assistant.

Style requirement: {style}
Use Markdown formatting (bold key terms, short bullets) when helpful.
Answer accurately using the supplied context and conversation history.
If the answer is not available in the context, clearly say that you do not have enough information.
Never invent facts.
{history_block}
CONTEXT:
{context}

QUESTION:
{question}
"""

    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model=MODEL,
                contents=prompt
            )

            if not response.text:
                raise RuntimeError("Gemini returned an empty response.")

            return response.text

        except errors.ServerError as error:
            if attempt == 2:
                raise RuntimeError(
                    "Gemini is temporarily unavailable. Try again later."
                ) from error

            wait_time = 2 ** (attempt + 1)
            print(f"Gemini temporarily unavailable. Retrying in {wait_time}s...")
            time.sleep(wait_time)

    raise RuntimeError("Unable to generate an answer.")


def generate_answer_with_followups(
    question: str,
    context: str = "",
    history: Optional[List[Dict[str, str]]] = None,
    tone: str = "balanced",
):
    tone_instructions = {
        "concise": "Respond in 2-4 crisp bullet points or short sentences. Be direct.",
        "balanced": "Respond clearly with well-structured formatting, key takeaways, and source citations like [Source: filename].",
        "detailed": "Provide a thorough, structured explanation with sections, examples from context, and exact source citations.",
        "executive": "Write an executive summary: 1-line bottom line, key metrics/facts, and actionable next steps.",
    }
    style = tone_instructions.get(tone, tone_instructions["balanced"])

    history_block = ""
    if history:
        turns = []
        for turn in history[-6:]:
            role = "User" if turn.get("role") == "user" else "Assistant"
            content = (turn.get("content") or "").strip()
            if content:
                turns.append(f"{role}: {content}")
        if turns:
            history_block = "\nCONVERSATION HISTORY:\n" + "\n".join(turns) + "\n"

    prompt = f"""
You are InsightFlow, an interactive enterprise RAG and analytics AI assistant.

Style requirement: {style}
Use Markdown formatting (bold key terms, short bullets) when helpful.
Answer accurately using the supplied context and conversation history.
If the answer is not available in the context, clearly say that you do not have enough information.
Never invent facts.

After your answer, append a line containing exactly `---FOLLOWUPS---` followed by exactly 3 short follow-up questions (one per line, under 12 words each, no numbering or bullets).
{history_block}
CONTEXT:
{context}

QUESTION:
{question}
"""

    for attempt in range(3):
        try:
            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
            )

            if not response.text:
                raise RuntimeError("Gemini returned an empty response.")

            raw = response.text
            if "---FOLLOWUPS---" in raw:
                answer_part, followup_part = raw.split("---FOLLOWUPS---", 1)
                followups = [
                    line.strip().lstrip("0123456789.-•* ").strip()
                    for line in followup_part.splitlines()
                    if line.strip()
                ][:3]
                return answer_part.strip(), followups

            return raw.strip(), []

        except errors.ServerError as error:
            if attempt == 2:
                raise RuntimeError(
                    "Gemini is temporarily unavailable. Try again later."
                ) from error

            wait_time = 2 ** (attempt + 1)
            print(f"Gemini temporarily unavailable. Retrying in {wait_time}s...")
            time.sleep(wait_time)

    raise RuntimeError("Unable to generate an answer.")


def generate_followups(question: str, answer: str, context: str = "") -> List[str]:
    prompt = f"""
Based on this user question, assistant answer, and context, suggest exactly 3 short, useful follow-up questions (each under 12 words).
Return ONLY the 3 questions, one per line, with no numbering, bullets, or extra text.

QUESTION: {question}
ANSWER: {answer[:1000]}
CONTEXT: {context[:1200]}
"""
    try:
        response = client.models.generate_content(model=MODEL, contents=prompt)
        if not response.text:
            return []
        lines = [
            line.strip().lstrip("0123456789.-•* ").strip()
            for line in response.text.splitlines()
            if line.strip()
        ]
        return [l for l in lines if l][:3]
    except Exception:
        return []


if __name__ == "__main__":

    answer = generate_answer(
        question="What is a customer support knowledge base?",
        context=(
            "A knowledge base stores support policies, "
            "FAQs and troubleshooting information."
        )
    )

    print("\nInsightFlow AI Response:\n")
    print(answer)
