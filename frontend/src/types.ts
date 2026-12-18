export type StrategyName =
  | "fixed"
  | "sliding"
  | "token"
  | "sentence"
  | "recursive"
  | "document"
  | "hierarchical"
  | "semantic";

export interface DocumentMetadata {
  doc_id: string;
  filename: string;
  page_count: number;
  total_chars: number;
  total_tokens: number;
}

export interface HealthStatus {
  status: string;
  embedding_model: string;
  model_loaded: boolean;
}

export interface ChunkItem {
  id: string;
  index: number;
  text: string;
  page: number;
  char_count: number;
  token_count: number;
  overlap_text: string;
  overlap_chars: number;
  overlap_tokens: number;
  parent_id: string | null;
  heading: string | null;
  boundary_similarity: number | null;
  role: "parent" | "child" | null;
}

export interface ChunkMetrics {
  total_chunks: number;
  total_tokens: number;
  avg_chunk_size: number;
  min_tokens: number;
  max_tokens: number;
  overlap_ratio: number | null;
}

export interface ChunkResponse {
  doc_id: string;
  strategy: StrategyName;
  compute_ms: number;
  metrics: ChunkMetrics;
  chunks: ChunkItem[];
}

export interface FixedParams {
  unit: "chars" | "words";
  chunk_size: number;
  overlap: number;
  respect_word_boundaries: boolean;
  trim_whitespace: boolean;
}

export interface SlidingParams {
  unit: "chars" | "words" | "tokens";
  window_size: number;
  stride: number;
  align_word_boundaries: boolean;
}

export interface TokenParams {
  tokenizer: "cl100k_base" | "o200k_base";
  chunk_size: number;
  overlap: number;
  strip_newlines: boolean;
}

export interface SentenceParams {
  sentences_per_chunk: number;
  sentence_overlap: number;
  use_max_chars: boolean;
  max_chars: number;
  min_sentence_length: number;
  abbrev_safe: boolean;
}

export interface RecursiveParams {
  chunk_size: number;
  chunk_overlap: number;
  separators: string[];
  keep_separator: "none" | "start" | "end";
}

export interface DocumentParams {
  split_level: "pages" | "markdown_headers" | "paragraphs";
  use_max_section_size: boolean;
  max_section_size: number;
  prepend_heading: boolean;
  preserve_page_boundaries: boolean;
}

export interface HierarchicalParams {
  parent_chunk_size: number;
  parent_overlap: number;
  child_chunk_size: number;
  child_overlap: number;
  display_mode: "nested" | "children_only";
}

export interface SemanticParams {
  breakpoint_mode: "percentile" | "threshold" | "std_dev";
  sensitivity: number;
  buffer_size: number;
  min_chunk_size: number;
  max_chunk_size: number;
  show_boundary_similarity: boolean;
}

export interface StrategyParamsMap {
  fixed: FixedParams;
  sliding: SlidingParams;
  token: TokenParams;
  sentence: SentenceParams;
  recursive: RecursiveParams;
  document: DocumentParams;
  hierarchical: HierarchicalParams;
  semantic: SemanticParams;
}

export interface StrategyMeta {
  id: StrategyName;
  label: string;
  description: string;
}

export const STRATEGIES: StrategyMeta[] = [
  {
    id: "fixed",
    label: "Fixed-Size",
    description:
      "Slices text into uniform character or word blocks. Fast and predictable, but can split mid-thought unless overlap is added.",
  },
  {
    id: "sliding",
    label: "Sliding Window",
    description:
      "Moves a fixed window forward by a configurable stride so adjacent chunks share dense context. High recall at the cost of extra index tokens.",
  },
  {
    id: "token",
    label: "Token-Based (tiktoken)",
    description:
      "Measures exact BPE tokens using cl100k_base or o200k_base so chunks strictly fit model context limits. Ignores prose boundaries.",
  },
  {
    id: "sentence",
    label: "Sentence-Based",
    description:
      "Groups complete sentences with optional overlap and abbreviation protection. Preserves grammar, though chunk sizes vary with sentence length.",
  },
  {
    id: "recursive",
    label: "Recursive Character",
    description:
      "Tries natural separators in priority order (paragraphs, lines, sentences, words) until chunks fit the target size. Best general-purpose default.",
  },
  {
    id: "document",
    label: "Document / Structure-Aware",
    description:
      "Splits along real PDF pages, Markdown headings, or paragraphs with a recursive fallback for long sections. Keeps logical units intact.",
  },
  {
    id: "hierarchical",
    label: "Hierarchical Parent–Child",
    description:
      "Indexes small child chunks for sharp vector retrieval while linking each to a larger parent passage for richer LLM generation context.",
  },
  {
    id: "semantic",
    label: "Semantic (MiniLM Embeddings)",
    description:
      "Embeds sliding sentence windows with all-MiniLM-L6-v2 and splits where cosine similarity drops sharply. Captures topic shifts without headings.",
  },
];

export const DEFAULT_PARAMS: StrategyParamsMap = {
  fixed: {
    unit: "chars",
    chunk_size: 450,
    overlap: 0,
    respect_word_boundaries: true,
    trim_whitespace: true,
  },
  sliding: {
    unit: "words",
    window_size: 75,
    stride: 55,
    align_word_boundaries: true,
  },
  token: {
    tokenizer: "cl100k_base",
    chunk_size: 140,
    overlap: 20,
    strip_newlines: false,
  },
  sentence: {
    sentences_per_chunk: 3,
    sentence_overlap: 1,
    use_max_chars: false,
    max_chars: 900,
    min_sentence_length: 15,
    abbrev_safe: true,
  },
  recursive: {
    chunk_size: 550,
    chunk_overlap: 80,
    separators: ["\\n\\n", "\\n", ". ", " ", ""],
    keep_separator: "none",
  },
  document: {
    split_level: "markdown_headers",
    use_max_section_size: true,
    max_section_size: 1100,
    prepend_heading: true,
    preserve_page_boundaries: true,
  },
  hierarchical: {
    parent_chunk_size: 1100,
    parent_overlap: 100,
    child_chunk_size: 320,
    child_overlap: 50,
    display_mode: "nested",
  },
  semantic: {
    breakpoint_mode: "percentile",
    sensitivity: 25,
    buffer_size: 1,
    min_chunk_size: 120,
    max_chunk_size: 1400,
    show_boundary_similarity: true,
  },
};
