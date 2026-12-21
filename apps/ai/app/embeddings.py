from fastembed import TextEmbedding

from .config import EMBED_DIM, EMBED_MODEL, MODEL_CACHE

_model = TextEmbedding(model_name=EMBED_MODEL, cache_dir=str(MODEL_CACHE))


def get_model():
    global _model
    if _model is None:
        _model = TextEmbedding(model_name=EMBED_MODEL)
    return _model


def embed_passages(texts):
    vectors = list(get_model().embed(texts, batch_size=32))
    if vectors and len(vectors[0]) != EMBED_DIM:
        raise RuntimeError(
            f"Model gives {len(vectors[0])} numbers per vector, database expects {EMBED_DIM}"
        )
    return vectors