from .config import CHUNK_SIZE, CHUNK_OVERLAP


def split_text(text, size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    text = " ".join(text.split())
    if not text:
        return []

    pieces = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            cut = text.rfind(" ", start + int(size * 0.6), end)
            if cut != -1:
                end = cut
        piece = text[start:end].strip()
        if piece:
            pieces.append(piece)
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return pieces


def chunk_pages(pages):
    chunks = []
    index = 0
    for page_number, text in pages:
        for piece in split_text(text):
            chunks.append((index, page_number, piece))
            index += 1
    return chunks