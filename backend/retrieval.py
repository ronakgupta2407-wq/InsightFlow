
import chromadb
from pathlib import Path
from backend.embedding import EmbeddingService


class DocumentRetriever:

    def __init__(self):
        self.embedding_service = EmbeddingService()

        Path("chroma_db").mkdir(exist_ok=True)

        self.client = chromadb.PersistentClient(
            path="./chroma_db"
        )

        self.collection = self.client.get_or_create_collection(
            name="insightflow_documents",
            metadata={"hnsw:space": "cosine"}
        )

        print("ChromaDB initialized successfully!")

    def add_documents(self, documents):
        """
        documents format:
        [
            {
                "chunk_id": "1",
                "source_file": "refund_policy.txt",
                "text": "Refunds are available within 7 days."
            }
        ]
        """

        if not documents:
            print("No documents provided.")
            return

        ids = [doc["chunk_id"] for doc in documents]
        texts = [doc["text"] for doc in documents]
        sources = [doc["source_file"] for doc in documents]

        embeddings = self.embedding_service.embed_texts(texts)

        self.collection.upsert(
            ids=ids,
            documents=texts,
            embeddings=embeddings,
            metadatas=[
                {"source_file": source}
                for source in sources
            ]
        )

        print(f"Successfully stored {len(documents)} chunks!")

    def search(self, query, top_k=3):

        query_embedding = self.embedding_service.embed_query(query)

        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=min(top_k, self.collection.count())
        )

        retrieved_documents = []

        for i in range(len(results["ids"][0])):
            retrieved_documents.append({
                "chunk_id": results["ids"][0][i],
                "text": results["documents"][0][i],
                "source_file": results["metadatas"][0][i]["source_file"],
                "distance": results["distances"][0][i]
            })

        return retrieved_documents


if __name__ == "__main__":

    retriever = DocumentRetriever()

    sample_documents = [
        {
            "chunk_id": "demo_1",
            "source_file": "refund_policy.txt",
            "text": "Customers can request a refund within 7 days of receiving their order."
        },
        {
            "chunk_id": "demo_2",
            "source_file": "delivery_faq.txt",
            "text": "Standard orders are generally delivered within 3 to 5 business days."
        },
        {
            "chunk_id": "demo_3",
            "source_file": "technical_support.txt",
            "text": "Customers can contact technical support for help with login and account issues."
        }
    ]

    retriever.add_documents(sample_documents)

    question = "How many days do I have to request a refund?"

    results = retriever.search(question)

    print("\nUser Question:", question)
    print("\nRetrieved Results:")

    for result in results:
        print("\nSource:", result["source_file"])
        print("Distance:", round(result["distance"], 4))
        print("Text:", result["text"])
