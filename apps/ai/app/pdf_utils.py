import pymupdf

from .text_repair import repair_spacing


class IngestError(Exception):
    """An error whose message is safe to show to the user."""


def extract_pages(data):
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception as e:
        raise IngestError("Could not open the PDF (it may be corrupted).") from e

    with doc:
        if doc.needs_pass:
            raise IngestError("The PDF is password-protected.")
        return [(i + 1, repair_spacing(page.get_text())) for i, page in enumerate(doc)]