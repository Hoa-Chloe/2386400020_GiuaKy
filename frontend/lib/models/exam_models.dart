class StudentExam {
  final int id;
  final String title;
  final int durationMinutes;
  final int totalQuestions;
  final DateTime updatedAt;

  StudentExam({
    required this.id,
    required this.title,
    required this.durationMinutes,
    required this.totalQuestions,
    required this.updatedAt,
  });

  factory StudentExam.fromJson(Map<String, dynamic> json) {
    return StudentExam(
      id: json['id'] as int,
      title: json['title'] as String,
      durationMinutes: json['duration_minutes'] as int,
      totalQuestions: json['total_questions'] as int,
      updatedAt: DateTime.tryParse(json['updated_at'] as String? ?? '') ??
          DateTime.now(),
    );
  }
}

class PassageGroup {
  final int id;
  final int partNumber;
  final String groupLabel;
  final int orderIndex;
  final String? title;
  final String? contentText;
  final List<String> images;

  PassageGroup({
    required this.id,
    required this.partNumber,
    required this.groupLabel,
    required this.orderIndex,
    this.title,
    this.contentText,
    required this.images,
  });

  factory PassageGroup.fromJson(Map<String, dynamic> json) {
    return PassageGroup(
      id: json['id'] as int,
      partNumber: json['part_number'] as int,
      groupLabel: json['group_label'] as String? ?? '',
      orderIndex: json['order_index'] as int? ?? 0,
      title: json['title'] as String?,
      contentText: json['content_text'] as String?,
      images: (json['images'] as List<dynamic>? ?? [])
          .map((e) => e.toString())
          .toList(),
    );
  }
}

class StudentOption {
  final int id;
  final String optionLabel;
  final String content;

  StudentOption({
    required this.id,
    required this.optionLabel,
    required this.content,
  });

  factory StudentOption.fromJson(Map<String, dynamic> json) {
    return StudentOption(
      id: json['id'] as int,
      optionLabel: json['option_label'] as String? ?? 'A',
      content: json['content'] as String? ?? '',
    );
  }
}

class StudentQuestion {
  final int id;
  final int partNumber;
  final int? passageGroupId;
  final int questionNumber;
  final String questionText;
  final List<StudentOption> options;

  StudentQuestion({
    required this.id,
    required this.partNumber,
    this.passageGroupId,
    required this.questionNumber,
    required this.questionText,
    required this.options,
  });

  factory StudentQuestion.fromJson(Map<String, dynamic> json) {
    return StudentQuestion(
      id: json['id'] as int,
      partNumber: json['part_number'] as int,
      passageGroupId: json['passage_group_id'] as int?,
      questionNumber: json['question_number'] as int,
      questionText: json['question_text'] as String? ?? '',
      options: (json['options'] as List<dynamic>? ?? [])
          .map((e) => StudentOption.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class ExamTakePayload {
  final int id;
  final String title;
  final int durationMinutes;
  final int totalQuestions;
  final List<PassageGroup> passageGroups;
  final List<StudentQuestion> questions;

  ExamTakePayload({
    required this.id,
    required this.title,
    required this.durationMinutes,
    required this.totalQuestions,
    required this.passageGroups,
    required this.questions,
  });

  PassageGroup? passageFor(int? groupId) {
    if (groupId == null) return null;
    for (final g in passageGroups) {
      if (g.id == groupId) return g;
    }
    return null;
  }

  factory ExamTakePayload.fromJson(Map<String, dynamic> json) {
    return ExamTakePayload(
      id: json['id'] as int,
      title: json['title'] as String,
      durationMinutes: json['duration_minutes'] as int,
      totalQuestions: json['total_questions'] as int,
      passageGroups: (json['passage_groups'] as List<dynamic>? ?? [])
          .map((e) => PassageGroup.fromJson(e as Map<String, dynamic>))
          .toList(),
      questions: (json['questions'] as List<dynamic>? ?? [])
          .map((e) => StudentQuestion.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class ReviewOption {
  final int id;
  final String optionLabel;
  final String content;
  final bool isCorrect;
  final int orderIndex;

  ReviewOption({
    required this.id,
    required this.optionLabel,
    required this.content,
    required this.isCorrect,
    required this.orderIndex,
  });

  factory ReviewOption.fromJson(Map<String, dynamic> json) {
    return ReviewOption(
      id: json['id'] as int,
      optionLabel: json['option_label'] as String? ?? 'A',
      content: json['content'] as String? ?? '',
      isCorrect: json['is_correct'] as bool? ?? false,
      orderIndex: json['order_index'] as int? ?? 0,
    );
  }
}

class AttemptReviewQuestion {
  final int questionId;
  final int partNumber;
  final int? passageGroupId;
  final int questionNumber;
  final String questionText;
  final String? hint;
  final int? selectedOptionId;
  final int correctOptionId;
  final bool isCorrect;
  final List<ReviewOption> options;

  AttemptReviewQuestion({
    required this.questionId,
    required this.partNumber,
    this.passageGroupId,
    required this.questionNumber,
    required this.questionText,
    this.hint,
    this.selectedOptionId,
    required this.correctOptionId,
    required this.isCorrect,
    required this.options,
  });

  factory AttemptReviewQuestion.fromJson(Map<String, dynamic> json) {
    return AttemptReviewQuestion(
      questionId: json['question_id'] as int,
      partNumber: json['part_number'] as int,
      passageGroupId: json['passage_group_id'] as int?,
      questionNumber: json['question_number'] as int,
      questionText: json['question_text'] as String? ?? '',
      hint: json['hint'] as String?,
      selectedOptionId: json['selected_option_id'] as int?,
      correctOptionId: json['correct_option_id'] as int? ?? 0,
      isCorrect: json['is_correct'] as bool? ?? false,
      options: (json['options'] as List<dynamic>? ?? [])
          .map((e) => ReviewOption.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class AttemptSummary {
  final int id;
  final int examId;
  final String examTitle;
  final String studentName;
  final DateTime submittedAt;
  final int elapsedSeconds;
  final bool autoSubmitted;
  final int totalQuestions;
  final int correctCount;
  final int wrongCount;
  final int skippedCount;
  final int toeicScore;

  AttemptSummary({
    required this.id,
    required this.examId,
    required this.examTitle,
    required this.studentName,
    required this.submittedAt,
    required this.elapsedSeconds,
    required this.autoSubmitted,
    required this.totalQuestions,
    required this.correctCount,
    required this.wrongCount,
    required this.skippedCount,
    required this.toeicScore,
  });

  factory AttemptSummary.fromJson(Map<String, dynamic> json) {
    return AttemptSummary(
      id: json['id'] as int,
      examId: json['exam_id'] as int,
      examTitle: json['exam_title'] as String? ?? 'TOEIC Reading',
      studentName: json['student_name'] as String? ?? 'Sinh viên',
      submittedAt: DateTime.tryParse(json['submitted_at'] as String? ?? '') ??
          DateTime.now(),
      elapsedSeconds: json['elapsed_seconds'] as int? ?? 0,
      autoSubmitted: json['auto_submitted'] as bool? ?? false,
      totalQuestions: json['total_questions'] as int? ?? 100,
      correctCount: json['correct_count'] as int? ?? 0,
      wrongCount: json['wrong_count'] as int? ?? 0,
      skippedCount: json['skipped_count'] as int? ?? 0,
      toeicScore: json['toeic_score'] as int? ?? 5,
    );
  }
}

class AttemptDetail extends AttemptSummary {
  final List<PassageGroup> passageGroups;
  final List<AttemptReviewQuestion> questions;

  AttemptDetail({
    required super.id,
    required super.examId,
    required super.examTitle,
    required super.studentName,
    required super.submittedAt,
    required super.elapsedSeconds,
    required super.autoSubmitted,
    required super.totalQuestions,
    required super.correctCount,
    required super.wrongCount,
    required super.skippedCount,
    required super.toeicScore,
    required this.passageGroups,
    required this.questions,
  });

  PassageGroup? passageFor(int? groupId) {
    if (groupId == null) return null;
    for (final g in passageGroups) {
      if (g.id == groupId) return g;
    }
    return null;
  }

  factory AttemptDetail.fromJson(Map<String, dynamic> json) {
    final summary = AttemptSummary.fromJson(json);
    return AttemptDetail(
      id: summary.id,
      examId: summary.examId,
      examTitle: summary.examTitle,
      studentName: summary.studentName,
      submittedAt: summary.submittedAt,
      elapsedSeconds: summary.elapsedSeconds,
      autoSubmitted: summary.autoSubmitted,
      totalQuestions: summary.totalQuestions,
      correctCount: summary.correctCount,
      wrongCount: summary.wrongCount,
      skippedCount: summary.skippedCount,
      toeicScore: summary.toeicScore,
      passageGroups: (json['passage_groups'] as List<dynamic>? ?? [])
          .map((e) => PassageGroup.fromJson(e as Map<String, dynamic>))
          .toList(),
      questions: (json['questions'] as List<dynamic>? ?? [])
          .map((e) => AttemptReviewQuestion.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}
