
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from backend.retrieval import DocumentRetriever

app = FastAPI(
    title="InsightFlow API",
    description="Unified RAG and Analytics Assistant",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize document retriever
retriever = DocumentRetriever()


class ChatTurn(BaseModel):
    role: str
    content: str


class AskRequest(BaseModel):
    question: str
    top_k: int = 3
    use_llm: bool = False
    tone: str = "balanced"
    history: Optional[List[ChatTurn]] = None


class DocumentChunk(BaseModel):
    chunk_id: str
    source_file: str
    text: str


class AddDocumentsRequest(BaseModel):
    documents: List[DocumentChunk]


@app.get("/")
def home():
    return {
        "message": "Welcome to InsightFlow API",
        "status": "running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "InsightFlow",
        "document_count": retriever.collection.count(),
        "collection": retriever.collection.name
    }


@app.get("/documents")
def list_documents():
    count = retriever.collection.count()
    if count == 0:
        return {"count": 0, "documents": []}

    raw = retriever.collection.get(include=["documents", "metadatas"])
    documents = []
    for i, chunk_id in enumerate(raw["ids"]):
        metadata = raw["metadatas"][i] or {}
        documents.append({
            "chunk_id": chunk_id,
            "text": raw["documents"][i],
            "source_file": metadata.get("source_file", "unknown")
        })

    return {"count": len(documents), "documents": documents}


@app.post("/documents")
def add_documents(request: AddDocumentsRequest):
    if not request.documents:
        raise HTTPException(
            status_code=400,
            detail="At least one document chunk is required."
        )

    cleaned = []
    for doc in request.documents:
        if not doc.chunk_id.strip() or not doc.source_file.strip() or not doc.text.strip():
            raise HTTPException(
                status_code=400,
                detail="chunk_id, source_file, and text must all be non-empty."
            )
        cleaned.append({
            "chunk_id": doc.chunk_id.strip(),
            "source_file": doc.source_file.strip(),
            "text": doc.text.strip()
        })

    retriever.add_documents(cleaned)
    return {
        "status": "ok",
        "added_count": len(cleaned),
        "total_count": retriever.collection.count()
    }


@app.delete("/documents/{chunk_id}")
def delete_document(chunk_id: str):
    existing = retriever.collection.get(ids=[chunk_id])
    if not existing["ids"]:
        raise HTTPException(
            status_code=404,
            detail=f"Document '{chunk_id}' not found."
        )
    retriever.collection.delete(ids=[chunk_id])
    return {
        "status": "deleted",
        "chunk_id": chunk_id,
        "total_count": retriever.collection.count()
    }


@app.get("/snowflake/config")
def snowflake_config():
    from backend.snowflake_client import get_config_summary
    return get_config_summary()


@app.get("/snowflake/status")
def snowflake_status():
    from backend.snowflake_client import get_config_summary, test_connection
    try:
        return test_connection()
    except Exception as error:
        return {
            "connected": False,
            "error": str(error),
            "config": get_config_summary(),
        }


@app.get("/gemini/status")
def gemini_status():
    import os
    from pathlib import Path
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent / ".env")
    return {
        "configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "model": os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
    }


@app.post("/ask")
def ask_question(request: AskRequest):

    if not request.question.strip():
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty."
        )

    if not 1 <= request.top_k <= 10:
        raise HTTPException(
            status_code=400,
            detail="top_k must be between 1 and 10."
        )

    if retriever.collection.count() == 0:
        raise HTTPException(
            status_code=404,
            detail="No documents are available."
        )

    results = retriever.search(
        query=request.question,
        top_k=request.top_k
    )

    answer: Optional[str] = None
    answer_error: Optional[str] = None
    followups: List[str] = []

    if request.use_llm:
        try:
            from backend.llm import generate_answer_with_followups
            context = "\n\n".join(
                f"[Source: {r['source_file']}]\n{r['text']}"
                for r in results
            )
            history_dicts = (
                [{"role": turn.role, "content": turn.content} for turn in request.history]
                if request.history
                else None
            )
            answer, followups = generate_answer_with_followups(
                question=request.question,
                context=context,
                history=history_dicts,
                tone=request.tone,
            )
        except Exception as error:
            answer_error = str(error)

    return {
        "question": request.question,
        "retrieved_count": len(results),
        "results": results,
        "answer": answer,
        "answer_error": answer_error,
        "followups": followups,
        "tone": request.tone,
    }
