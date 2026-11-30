from __future__ import annotations

import logging
import os
from typing import List, Tuple
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

logger = logging.getLogger(__name__)


class SemanticEmbedder:
    """
    Open-source embedding encoder using FastEmbed (BAAI/bge-small-en-v1.5 ONNX)
    with a deterministic TF-IDF character+word n-gram cosine fallback when offline
    or when SMARTCART_EMBEDDING_BACKEND=tfidf is set for fast unit tests.
    """

    MODEL_NAME = "BAAI/bge-small-en-v1.5"

    def __init__(self) -> None:
        self._fastembed_model = None
        self._backend_name = "uninitialized"

    def _get_fastembed(self):
        if os.environ.get("SMARTCART_EMBEDDING_BACKEND", "").lower() == "tfidf":
            return None
        if self._fastembed_model is not None:
            return self._fastembed_model
        try:
            from fastembed import TextEmbedding

            self._fastembed_model = TextEmbedding(model_name=self.MODEL_NAME)
            self._backend_name = f"fastembed:{self.MODEL_NAME}"
            return self._fastembed_model
        except Exception as exc:  # pragma: no cover - fallback when offline
            logger.warning("FastEmbed unavailable (%s); falling back to TF-IDF vectors.", exc)
            return None

    @property
    def active_model_label(self) -> str:
        if self._backend_name == "uninitialized":
            self._get_fastembed()
            if self._backend_name == "uninitialized":
                self._backend_name = "tfidf:word+char-ngram"
        return self._backend_name

    def compute_similarities(self, query_text: str, candidate_texts: List[str]) -> Tuple[List[float], str]:
        if not candidate_texts:
            return [], self.active_model_label

        model = self._get_fastembed()
        if model is not None:
            try:
                vectors = list(model.embed([query_text, *candidate_texts]))
                q_vec = np.asarray(vectors[0], dtype=np.float32)
                c_mat = np.asarray(vectors[1:], dtype=np.float32)
                q_norm = q_vec / (np.linalg.norm(q_vec) + 1e-9)
                c_norms = c_mat / (np.linalg.norm(c_mat, axis=1, keepdims=True) + 1e-9)
                sims = (c_norms @ q_norm).tolist()
                return [max(0.0, min(1.0, float(s))) for s in sims], self._backend_name
            except Exception as exc:  # pragma: no cover
                logger.warning("FastEmbed inference failed (%s); falling back to TF-IDF.", exc)

        self._backend_name = "tfidf:word+char-ngram"
        vec_word = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
        vec_char = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5))
        corpus = [query_text, *candidate_texts]

        w_mat = vec_word.fit_transform(corpus).toarray()
        c_mat = vec_char.fit_transform(corpus).toarray()

        def cos(mat: np.ndarray) -> np.ndarray:
            q = mat[0]
            rest = mat[1:]
            qn = q / (np.linalg.norm(q) + 1e-9)
            rn = rest / (np.linalg.norm(rest, axis=1, keepdims=True) + 1e-9)
            return rn @ qn

        combined = 0.65 * cos(w_mat) + 0.35 * cos(c_mat)
        return [max(0.0, min(1.0, float(s))) for s in combined.tolist()], self._backend_name


embedder = SemanticEmbedder()
