from pathlib import Path

import pytest

from app.api.routes.student import compute_toeic_reading_score
from app.services.docx_parser import DocxValidationError, parse_toeic_docx


def test_parse_invalid_docx_bytes() -> None:
    with pytest.raises(DocxValidationError) as exc_info:
        parse_toeic_docx(b"not a valid zip file")
    assert exc_info.value.errors


def test_parse_sample_toeic_docx() -> None:
    sample_path = (
        Path(__file__).resolve().parents[3] / "docs" / "Reading_v07_2386400020.docx"
    )
    if not sample_path.exists():
        pytest.skip("Sample .docx not present")
    parsed = parse_toeic_docx(sample_path.read_bytes())
    assert parsed.student_tag_prefix == "2386400020"
    assert parsed.duration_minutes > 0
    assert parsed.total_questions == len(parsed.questions)
    assert len(parsed.parts) == 3
    assert len(parsed.passage_groups) > 0


def test_compute_toeic_reading_score() -> None:
    assert compute_toeic_reading_score(0, 100) == 5
    assert compute_toeic_reading_score(100, 100) == 495
    assert compute_toeic_reading_score(50, 100) % 5 == 0
