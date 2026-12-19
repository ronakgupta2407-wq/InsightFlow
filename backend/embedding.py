
from sentence_transformers import SentenceTransformer

class EmbeddingService:

    def __init__(self):
        print("Loading embedding model...")
        self.model = SentenceTransformer("all-MiniLM-L6-v2")
        print("Embedding model loaded successfully!")

    def embed_texts(self, texts):
        """Convert multiple document chunks into vectors."""
        return self.model.encode(
            texts,
            normalize_embeddings=True
        ).tolist()

    def embed_query(self, query):
        """Convert a user question into a vector."""
        return self.model.encode(
            query,
            normalize_embeddings=True
        ).tolist()


if __name__ == "__main__":
    embedding_service = EmbeddingService()

    sample_texts = [
        "Customers can request a refund within 7 days.",
        "Orders are usually delivered within 3 to 5 days."
    ]

    vectors = embedding_service.embed_texts(sample_texts)
    query_vector = embedding_service.embed_query(
        "What is the refund period?"
    )

    print("Document vectors:", len(vectors))
    print("Vector dimensions:", len(vectors[0]))
    print("Query vector dimensions:", len(query_vector))
