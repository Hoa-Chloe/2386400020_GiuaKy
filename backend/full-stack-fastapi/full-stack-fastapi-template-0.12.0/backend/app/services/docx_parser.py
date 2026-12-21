"""
Strict TOEIC Reading .docx parser & validator for student-prefixed tags:
  [2386400020_TEST]    Exam title
  [2386400020_TIME]    Duration in minutes (e.g. 75)
  [2386400020_TOTAL]   Total number of questions (e.g. 100)
  [2386400020_PART]    Part number (5, 6, or 7)
  [2386400020_SQ]      Shuffle questions flag for part (1 = True, 0/empty = False)
  [2386400020_G]       Passage group range (e.g. 131-134) [Part 6 & 7]
  [2386400020_P]       Start passage content (text and/or embedded images)
  [2386400020_ENDP]    End passage content
  [2386400020_Q]       Question number and prompt (e.g. 101. If ------- ...)
  [2386400020_SA]      Shuffle answers flag for question (1 = True, 0/empty = False)
  [2386400020_T]       Correct answer option (exactly 1 per question)
  [2386400020_F]       Wrong answer option (exactly 3 per question)
  [2386400020_H]       Hint / explanation
  [2386400020_ENDG]    End passage group
  [2386400020_ENDPART] End part
  [2386400020_END]     End of exam document
"""

from __future__ import annotations

import io
import re
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from xml.etree import ElementTree as ET

NS = {
    "w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    "rel": "http://schemas.openxmlformats.org/package/2006/relationships",
}

TAG_RE = re.compile(r"^\[([0-9]{6,15})_([A-Z]+)\]\s*(.*)$", re.DOTALL)
QUESTION_NUM_RE = re.compile(r"^(\d+)\s*[.):]\s*(.+)$", re.DOTALL)

KNOWN_TAGS = {
    "TEST",
    "TIME",
    "TOTAL",
    "PART",
    "SQ",
    "G",
    "P",
    "ENDP",
    "Q",
    "SA",
    "T",
    "F",
    "H",
    "ENDG",
    "ENDPART",
    "END",
}


class DocxValidationError(Exception):
    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


@dataclass
class ParsedOption:
    content: str
    is_correct: bool


@dataclass
class ParsedImage:
    ext: str
    data: bytes


@dataclass
class ParsedPassageGroup:
    part_number: int
    group_label: str
    text_lines: list[str] = field(default_factory=list)
    images: list[ParsedImage] = field(default_factory=list)


@dataclass
class ParsedQuestion:
    part_number: int
    question_number: int
    question_text: str
    shuffle_question: bool
    shuffle_answers: bool = False
    options: list[ParsedOption] = field(default_factory=list)
    hint: str | None = None
    passage_group_index: int | None = None
    has_sa_tag: bool = False
    has_h_tag: bool = False


@dataclass
class ParsedPart:
    part_number: int
    shuffle_questions: bool = False


@dataclass
class ParsedExam:
    student_tag_prefix: str
    title: str
    duration_minutes: int
    total_questions: int
    parts: list[ParsedPart]
    passage_groups: list[ParsedPassageGroup]
    questions: list[ParsedQuestion]


def _parse_bool_flag(
    raw: str, tag_label: str, line_no: int, errors: list[str]
) -> bool:
    val = raw.strip()
    if val in ("", "0", "false", "False"):
        return False
    if val in ("1", "true", "True"):
        return True
    errors.append(
        f"Dòng {line_no}: giá trị thẻ {tag_label} không hợp lệ ('{val}'). Chỉ chấp nhận 1, 0 hoặc để trống."
    )
    return False


def parse_toeic_docx(file_bytes: bytes) -> ParsedExam:
    errors: list[str] = []

    try:
        zf = zipfile.ZipFile(io.BytesIO(file_bytes))
    except zipfile.BadZipFile:
        raise DocxValidationError(
            ["Tệp tải lên không phải định dạng Word (.docx) hợp lệ."]
        )

    with zf:
        if "word/document.xml" not in zf.namelist():
            raise DocxValidationError(
                ["Tệp .docx không chứa nội dung word/document.xml hợp lệ."]
            )

        # Build relationship map rId -> zip path (e.g. word/media/image1.png)
        rels_map: dict[str, str] = {}
        if "word/_rels/document.xml.rels" in zf.namelist():
            rels_root = ET.fromstring(zf.read("word/_rels/document.xml.rels"))
            for rel in rels_root.findall("rel:Relationship", NS):
                rid = rel.attrib.get("Id")
                target = rel.attrib.get("Target", "")
                if rid and target:
                    normalized = (
                        target.lstrip("/")
                        if target.startswith("word/")
                        else f"word/{target.lstrip('/')}"
                    )
                    rels_map[rid] = normalized

        doc_root = ET.fromstring(zf.read("word/document.xml"))
        body = doc_root.find("w:body", NS)
        if body is None:
            raise DocxValidationError(["Không tìm thấy nội dung tài liệu Word."])

        prefix: str | None = None
        title: str | None = None
        duration_minutes: int | None = None
        total_questions: int | None = None
        has_end_tag = False

        parts: list[ParsedPart] = []
        passage_groups: list[ParsedPassageGroup] = []
        questions: list[ParsedQuestion] = []

        current_part: ParsedPart | None = None
        current_group_idx: int | None = None
        in_passage = False
        current_q: ParsedQuestion | None = None
        seen_parts: set[int] = set()

        def finalize_question() -> None:
            nonlocal current_q
            if current_q is None:
                return
            qn = current_q.question_number
            if not current_q.question_text.strip():
                errors.append(f"Câu {qn}: nội dung câu hỏi bị trống.")
            if len(current_q.options) != 4:
                errors.append(
                    f"Câu {qn}: yêu cầu đúng 4 đáp án (hiện có {len(current_q.options)})."
                )
            else:
                true_count = sum(1 for o in current_q.options if o.is_correct)
                false_count = sum(1 for o in current_q.options if not o.is_correct)
                if true_count != 1 or false_count != 3:
                    errors.append(
                        f"Câu {qn}: phải có đúng 1 đáp án đúng (_T) và 3 đáp án sai (_F) "
                        f"(hiện có {true_count} _T, {false_count} _F)."
                    )
                for idx, opt in enumerate(current_q.options):
                    if not opt.content.strip():
                        errors.append(f"Câu {qn}: đáp án thứ {idx + 1} bị trống.")
            if not current_q.has_sa_tag:
                errors.append(f"Câu {qn}: thiếu thẻ hoán vị đáp án (_SA).")
            if not current_q.has_h_tag or not (current_q.hint or "").strip():
                errors.append(f"Câu {qn}: thiếu gợi ý câu trả lời (_H).")
            questions.append(current_q)
            current_q = None

        for p_idx, p in enumerate(body.findall("w:p", NS), start=1):
            text = "".join(t.text or "" for t in p.findall(".//w:t", NS)).strip()

            # Extract any embedded images in this paragraph
            para_images: list[ParsedImage] = []
            for blip in p.findall(".//a:blip", NS):
                rid = blip.attrib.get(f"{{{NS['r']}}}embed")
                if rid and rid in rels_map:
                    media_path = rels_map[rid]
                    if media_path in zf.namelist():
                        ext = Path(media_path).suffix.lower() or ".png"
                        para_images.append(
                            ParsedImage(ext=ext, data=zf.read(media_path))
                        )

            if not text and not para_images:
                continue

            if has_end_tag and (text or para_images):
                errors.append(
                    f"Đoạn {p_idx}: có nội dung thừa sau thẻ kết thúc [_END]."
                )
                continue

            # If inside passage block, check whether this paragraph is [.._ENDP]
            match = TAG_RE.match(text) if text else None

            if in_passage:
                if match and match.group(2) == "ENDP":
                    if prefix and match.group(1) != prefix:
                        errors.append(
                            f"Đoạn {p_idx}: mã sinh viên trong thẻ không đồng nhất ({match.group(1)} != {prefix})."
                        )
                    in_passage = False
                    if current_group_idx is not None:
                        grp = passage_groups[current_group_idx]
                        if not grp.text_lines and not grp.images:
                            errors.append(
                                f"Nhóm bài đọc {grp.group_label}: nội dung bài đọc (_P ... _ENDP) bị trống."
                            )
                else:
                    if current_group_idx is not None:
                        if text:
                            passage_groups[current_group_idx].text_lines.append(text)
                        if para_images:
                            passage_groups[current_group_idx].images.extend(para_images)
                continue

            if not match:
                if text.startswith("[") and "]" in text:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ '{text[:40]}' sai định dạng chuẩn [MSSV_TEN_THE]."
                    )
                else:
                    errors.append(
                        f"Đoạn {p_idx}: nội dung ngoài thẻ không hợp lệ: '{text[:60]}'."
                    )
                continue

            tag_prefix, tag_name, tag_val = (
                match.group(1),
                match.group(2),
                match.group(3).strip(),
            )

            if prefix is None:
                prefix = tag_prefix
            elif tag_prefix != prefix:
                errors.append(
                    f"Đoạn {p_idx}: mã sinh viên trong thẻ [{tag_prefix}_{tag_name}] không khớp với [{prefix}_...]."
                )

            if tag_name not in KNOWN_TAGS:
                errors.append(
                    f"Đoạn {p_idx}: không hỗ trợ thẻ [{tag_prefix}_{tag_name}]."
                )
                continue

            if tag_name == "TEST":
                if not tag_val:
                    errors.append(f"Đoạn {p_idx}: thiếu tên đề thi sau thẻ _TEST.")
                else:
                    title = tag_val
            elif tag_name == "TIME":
                try:
                    duration_minutes = int(tag_val)
                    if duration_minutes <= 0:
                        raise ValueError()
                except ValueError:
                    errors.append(
                        f"Đoạn {p_idx}: thời gian làm bài (_TIME) phải là số nguyên dương (nhận được '{tag_val}')."
                    )
            elif tag_name == "TOTAL":
                try:
                    total_questions = int(tag_val)
                    if total_questions <= 0:
                        raise ValueError()
                except ValueError:
                    errors.append(
                        f"Đoạn {p_idx}: tổng số câu hỏi (_TOTAL) phải là số nguyên dương (nhận được '{tag_val}')."
                    )
            elif tag_name == "PART":
                finalize_question()
                if current_part is not None:
                    errors.append(
                        f"Đoạn {p_idx}: mở Part mới khi Part {current_part.part_number} chưa đóng (_ENDPART)."
                    )
                try:
                    part_num = int(tag_val)
                    if part_num not in (5, 6, 7):
                        raise ValueError()
                except ValueError:
                    errors.append(
                        f"Đoạn {p_idx}: số Part phải là 5, 6 hoặc 7 (nhận được '{tag_val}')."
                    )
                    continue
                if part_num in seen_parts:
                    errors.append(f"Đoạn {p_idx}: Part {part_num} bị lặp lại.")
                seen_parts.add(part_num)
                current_part = ParsedPart(part_number=part_num)
                parts.append(current_part)
            elif tag_name == "SQ":
                if current_part is None:
                    errors.append(f"Đoạn {p_idx}: thẻ _SQ xuất hiện ngoài khối _PART.")
                else:
                    current_part.shuffle_questions = _parse_bool_flag(
                        tag_val, f"[{tag_prefix}_SQ]", p_idx, errors
                    )
            elif tag_name == "ENDPART":
                finalize_question()
                if current_group_idx is not None:
                    errors.append(
                        f"Đoạn {p_idx}: chưa đóng nhóm _ENDG trước khi đóng _ENDPART."
                    )
                    current_group_idx = None
                if current_part is None:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ _ENDPART không có _PART tương ứng."
                    )
                current_part = None
            elif tag_name == "G":
                finalize_question()
                if current_part is None or current_part.part_number not in (6, 7):
                    errors.append(
                        f"Đoạn {p_idx}: thẻ nhóm bài đọc _G chỉ hợp lệ trong Part 6 hoặc Part 7."
                    )
                elif current_group_idx is not None:
                    errors.append(
                        f"Đoạn {p_idx}: mở nhóm _G mới khi nhóm trước chưa đóng (_ENDG)."
                    )
                else:
                    if not tag_val:
                        errors.append(
                            f"Đoạn {p_idx}: thiếu phạm vi câu hỏi sau thẻ _G (VD: 131-134)."
                        )
                    passage_groups.append(
                        ParsedPassageGroup(
                            part_number=current_part.part_number,
                            group_label=tag_val or f"Part {current_part.part_number}",
                        )
                    )
                    current_group_idx = len(passage_groups) - 1
            elif tag_name == "ENDG":
                finalize_question()
                if current_group_idx is None:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ _ENDG không có thẻ _G mở tương ứng."
                    )
                current_group_idx = None
            elif tag_name == "P":
                if current_group_idx is None:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ bài đọc _P phải nằm bên trong khối _G ... _ENDG."
                    )
                else:
                    in_passage = True
                    if tag_val:
                        passage_groups[current_group_idx].text_lines.append(tag_val)
                    if para_images:
                        passage_groups[current_group_idx].images.extend(para_images)
            elif tag_name == "ENDP":
                errors.append(
                    f"Đoạn {p_idx}: thẻ _ENDP không có thẻ _P mở tương ứng."
                )
            elif tag_name == "Q":
                finalize_question()
                if current_part is None:
                    errors.append(f"Đoạn {p_idx}: câu hỏi _Q phải nằm trong khối _PART.")
                    continue
                if current_part.part_number in (6, 7) and current_group_idx is None:
                    errors.append(
                        f"Đoạn {p_idx}: câu hỏi thuộc Part {current_part.part_number} phải nằm trong nhóm bài đọc (_G ... _ENDG)."
                    )
                qm = QUESTION_NUM_RE.match(tag_val)
                if not qm:
                    errors.append(
                        f"Đoạn {p_idx}: câu hỏi _Q phải bắt đầu bằng số thứ tự (VD: '101. Nội dung...'), nhận được '{tag_val[:50]}'."
                    )
                    continue
                q_num = int(qm.group(1))
                q_text = qm.group(2).strip()
                current_q = ParsedQuestion(
                    part_number=current_part.part_number,
                    question_number=q_num,
                    question_text=q_text,
                    shuffle_question=current_part.shuffle_questions,
                    passage_group_index=current_group_idx
                    if current_part.part_number in (6, 7)
                    else None,
                )
            elif tag_name == "SA":
                if current_q is None:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ _SA xuất hiện trước thẻ câu hỏi _Q."
                    )
                else:
                    current_q.has_sa_tag = True
                    current_q.shuffle_answers = _parse_bool_flag(
                        tag_val, f"[{tag_prefix}_SA]", p_idx, errors
                    )
            elif tag_name == "T":
                if current_q is None:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ đáp án đúng _T xuất hiện ngoài câu hỏi _Q."
                    )
                else:
                    current_q.options.append(
                        ParsedOption(content=tag_val, is_correct=True)
                    )
            elif tag_name == "F":
                if current_q is None:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ đáp án sai _F xuất hiện ngoài câu hỏi _Q."
                    )
                else:
                    current_q.options.append(
                        ParsedOption(content=tag_val, is_correct=False)
                    )
            elif tag_name == "H":
                if current_q is None:
                    errors.append(
                        f"Đoạn {p_idx}: thẻ gợi ý _H xuất hiện ngoài câu hỏi _Q."
                    )
                else:
                    current_q.has_h_tag = True
                    current_q.hint = tag_val
            elif tag_name == "END":
                finalize_question()
                has_end_tag = True

        # End of document checks
        finalize_question()
        if in_passage:
            errors.append("Thiếu thẻ đóng bài đọc (_ENDP).")
        if current_group_idx is not None:
            errors.append("Thiếu thẻ đóng nhóm câu hỏi (_ENDG).")
        if current_part is not None:
            errors.append(
                f"Thiếu thẻ đóng phần thi (_ENDPART) cho Part {current_part.part_number}."
            )
        if not prefix:
            errors.append(
                "Không tìm thấy thẻ định dạng chuẩn [MSSV_...] trong tài liệu."
            )
        if not title:
            errors.append("Thiếu thẻ tên đề thi (_TEST).")
        if duration_minutes is None:
            errors.append("Thiếu thẻ thời gian làm bài (_TIME).")
        if total_questions is None:
            errors.append("Thiếu thẻ tổng số câu hỏi (_TOTAL).")
        if not has_end_tag:
            errors.append("Thiếu thẻ kết thúc đề thi (_END) ở cuối tài liệu.")

        # Validate question sequence & count
        if not questions:
            errors.append("Không tìm thấy câu hỏi nào trong tài liệu.")
        else:
            if total_questions is not None and len(questions) != total_questions:
                errors.append(
                    f"Tổng số câu hỏi đọc được ({len(questions)}) không khớp với thẻ _TOTAL ({total_questions})."
                )
            expected_num = 101
            seen_nums: set[int] = set()
            for q in questions:
                if q.question_number in seen_nums:
                    errors.append(f"Câu {q.question_number}: bị trùng số thứ tự.")
                seen_nums.add(q.question_number)
                if q.question_number != expected_num:
                    errors.append(
                        f"Câu {q.question_number}: sai số thứ tự câu, hệ thống dự kiến câu {expected_num}."
                    )
                    expected_num = q.question_number + 1
                else:
                    expected_num += 1

        if errors:
            raise DocxValidationError(errors)

        return ParsedExam(
            student_tag_prefix=prefix or "2386400020",
            title=title or "TOEIC Reading Exam",
            duration_minutes=duration_minutes or 75,
            total_questions=total_questions or len(questions),
            parts=parts,
            passage_groups=passage_groups,
            questions=questions,
        )
