import type { AnswerTone, AskResponse, DocumentChunk, RetrievalResult } from '../types';

export const DEMO_DOCUMENTS: DocumentChunk[] = [
  {
    chunk_id: 'demo_1',
    source_file: 'refund_policy.txt',
    text: 'Customers can request a refund within 7 days of receiving their order. Refunds are processed to the original payment method within 3 to 5 business days after approval.',
  },
  {
    chunk_id: 'demo_2',
    source_file: 'delivery_faq.txt',
    text: 'Standard orders are generally delivered within 3 to 5 business days. Express shipping is available for 1 to 2 business day delivery in supported regions.',
  },
  {
    chunk_id: 'demo_3',
    source_file: 'technical_support.txt',
    text: 'Customers can contact technical support for help with login and account issues, password resets, two-factor authentication, and API access troubleshooting.',
  },
  {
    chunk_id: 'demo_4',
    source_file: 'billing_guide.txt',
    text: 'Enterprise invoices are generated on the first day of each month and include detailed usage breakdowns for Snowflake storage, vector queries, and RAG chat answers.',
  },
  {
    chunk_id: 'demo_5',
    source_file: 'security_overview.txt',
    text: 'Enterprise records are stored in Snowflake (INSIGHTFLOW_DB.SUPPORT_SCHEMA) and indexed for RAG retrieval using cosine similarity over normalized 384-dimensional MiniLM embeddings.',
  },
];

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'for', 'to', 'of',
  'in', 'with', 'do', 'does', 'can', 'i', 'my', 'me', 'how', 'what', 'when',
  'where', 'why', 'who', 'are', 'be', 'by', 'from', 'it', 'that', 'this',
  'have', 'has', 'about', 'into', 'will', 'would', 'should', 'could',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function scoreSimilarity(query: string, doc: DocumentChunk): number {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return 0.25;

  const docText = `${doc.source_file.replace(/[_.-]/g, ' ')} ${doc.text}`.toLowerCase();
  const docTokens = new Set(tokenize(docText));

  let exactMatches = 0;
  let partialMatches = 0;

  for (const qt of qTokens) {
    if (docTokens.has(qt)) {
      exactMatches += 1;
    } else if (
      docText.includes(qt) ||
      (qt.length >= 4 && [...docTokens].some((dt) => dt.startsWith(qt.slice(0, 4))))
    ) {
      partialMatches += 0.6;
    }
  }

  const rawScore = (exactMatches + partialMatches) / qTokens.length;
  const hash = [...doc.chunk_id].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const jitter = (hash % 7) * 0.012;
  const similarity = Math.min(0.96, Math.max(0.14, 0.22 + rawScore * 0.68 + jitter));
  return Number(similarity.toFixed(4));
}

export function runDemoSearch(
  question: string,
  topK: number,
  documents: DocumentChunk[],
  useLlm: boolean,
  tone: AnswerTone = 'balanced'
): AskResponse {
  const scored: RetrievalResult[] = documents
    .map((doc) => {
      const sim = scoreSimilarity(question, doc);
      return {
        chunk_id: doc.chunk_id,
        text: doc.text,
        source_file: doc.source_file,
        distance: Number((1 - sim).toFixed(4)),
      };
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, Math.min(topK, documents.length));

  let answer: string | null = null;
  let followups: string[] = [];

  if (useLlm && scored.length > 0) {
    const top = scored[0];
    const similarity = Math.round((1 - top.distance) * 100);
    if (similarity < 35) {
      answer =
        'I do not have enough confident information in the supplied knowledge base context to answer that accurately. Try adding relevant documents in the **Knowledge Base** tab or rephrasing your question.';
      followups = [
        'What topics are covered in the knowledge base?',
        'How are documents embedded in ChromaDB?',
        'How can I contact technical support?',
      ];
    } else if (tone === 'concise') {
      answer = `- **Key answer:** ${top.text} [Source: ${top.source_file}]\n- **Match confidence:** ${similarity}% cosine similarity`;
      followups = [
        'Can you explain this in more detail?',
        'What related policies should I know?',
        'Show the executive summary.',
      ];
    } else if (tone === 'executive') {
      answer = `**Bottom Line:** ${top.text.split('.')[0]}. [Source: ${top.source_file}]\n\n- **Confidence:** ${similarity}% match across ${scored.length} retrieved chunks\n- **Detail:** ${top.text}`;
      followups = [
        'What are the key SLA or timelines?',
        'Which source documents support this?',
        'Are there any related billing impacts?',
      ];
    } else {
      const secondNote =
        scored.length > 1 && 1 - scored[1].distance > 0.4
          ? `\n- **Related context:** ${scored[1].text} [Source: ${scored[1].source_file}]`
          : '';
      answer = `Based on **Snowflake** (**${similarity}% match**):\n\n- **Primary finding:** ${top.text} [Source: ${top.source_file}]${secondNote}`;
      followups = [
        'What is the standard delivery timeline?',
        'When are enterprise invoices generated?',
        'How do I troubleshoot API or login issues?',
      ];
    }
  }

  return {
    question,
    retrieved_count: scored.length,
    results: scored,
    answer,
    answer_error: null,
    followups,
    tone,
  };
}

export const SUGGESTED_QUESTIONS = [
  'How many days do I have to request a refund?',
  'How long does standard order delivery take?',
  'How do I get help with login and account issues?',
  'How are documents stored in Snowflake and retrieved via RAG?',
  'When are enterprise billing invoices generated?',
];
