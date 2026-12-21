import 'dart:async';

import 'package:flutter/material.dart';

import '../models/exam_models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/passage_viewer.dart';
import 'result_screen.dart';

class ExamScreen extends StatefulWidget {
  final ApiService api;
  final ExamTakePayload payload;

  const ExamScreen({
    super.key,
    required this.api,
    required this.payload,
  });

  @override
  State<ExamScreen> createState() => _ExamScreenState();
}

class _ExamScreenState extends State<ExamScreen> {
  int _index = 0;
  final Map<int, int> _answersByQuestionId = {}; // questionId -> optionId
  late int _totalDurationSeconds;
  late int _remainingSeconds;
  Timer? _timer;
  bool _submitting = false;
  bool _locked = false;

  @override
  void initState() {
    super.initState();
    _totalDurationSeconds = widget.payload.durationMinutes * 60;
    _remainingSeconds = _totalDurationSeconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || _locked) return;
      if (_remainingSeconds <= 1) {
        setState(() {
          _remainingSeconds = 0;
          _locked = true;
        });
        _timer?.cancel();
        _submit(autoSubmitted: true);
      } else {
        setState(() => _remainingSeconds--);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String _formatClock(int secs) {
    final m = (secs ~/ 60).toString().padLeft(2, '0');
    final s = (secs % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  void _toggleOption(int questionId, int optionId) {
    if (_locked || _submitting) return;
    setState(() {
      if (_answersByQuestionId[questionId] == optionId) {
        _answersByQuestionId.remove(questionId);
      } else {
        _answersByQuestionId[questionId] = optionId;
      }
    });
  }

  Future<void> _submit({required bool autoSubmitted}) async {
    if (_submitting) return;
    setState(() {
      _submitting = true;
      _locked = true;
    });
    _timer?.cancel();

    final elapsed =
        (_totalDurationSeconds - _remainingSeconds).clamp(0, _totalDurationSeconds);

    try {
      final result = await widget.api.submitExam(
        examId: widget.payload.id,
        elapsedSeconds: elapsed,
        autoSubmitted: autoSubmitted,
        answersByQuestionId: _answersByQuestionId,
      );
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(
          builder: (_) => ResultScreen(
            api: widget.api,
            attempt: result,
            showExpiredDialog: autoSubmitted,
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        if (!autoSubmitted) _locked = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString().replaceFirst('Exception: ', '')),
          backgroundColor: AppColors.redText,
        ),
      );
    }
  }

  void _showConfirmSubmit() {
    final total = widget.payload.questions.length;
    final unanswered = total - _answersByQuestionId.length;
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 26),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Xác nhận nộp bài',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: AppColors.ink,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  icon: const Icon(Icons.close_rounded, color: AppColors.brand),
                  style: IconButton.styleFrom(
                    backgroundColor: const Color(0xFFF0F4FA),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            RichText(
              text: TextSpan(
                style: const TextStyle(
                  fontSize: 14,
                  height: 1.5,
                  color: AppColors.muted,
                ),
                children: [
                  const TextSpan(text: 'Bạn còn '),
                  TextSpan(
                    text: '$unanswered câu chưa làm',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      color: AppColors.ink,
                    ),
                  ),
                  const TextSpan(
                    text: '. Sau khi nộp, bạn không thể thay đổi đáp án.',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            Row(
              children: [
                Expanded(
                  child: SizedBox(
                    height: 46,
                    child: OutlinedButton(
                      onPressed: () => Navigator.of(ctx).pop(),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.brand,
                        side: const BorderSide(color: AppColors.line),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Text(
                        'Làm tiếp',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: SizedBox(
                    height: 46,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
                        _submit(autoSubmitted: false);
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.brand,
                        foregroundColor: Colors.white,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Text(
                        'Nộp bài',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  void _showDemoClockModal() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 20, 20, 26),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Thử trạng thái đồng hồ',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: AppColors.ink,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  icon: const Icon(Icons.close_rounded, color: AppColors.brand),
                  style: IconButton.styleFrom(
                    backgroundColor: const Color(0xFFF0F4FA),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            const Text(
              'Rút ngắn thời gian còn lại để kiểm thử cảnh báo sắp hết giờ (05:00) và tự động thu bài (00:00).',
              style: TextStyle(fontSize: 13.5, color: AppColors.muted, height: 1.45),
            ),
            const SizedBox(height: 14),
            OutlinedButton(
              onPressed: () {
                setState(() {
                  if (_remainingSeconds > 300) _remainingSeconds = 300;
                });
                Navigator.of(ctx).pop();
              },
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(46),
                foregroundColor: AppColors.brand,
                side: const BorderSide(color: AppColors.line),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Chuyển đến 05:00 (Cảnh báo)',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
            const SizedBox(height: 8),
            OutlinedButton(
              onPressed: () {
                setState(() {
                  if (_remainingSeconds > 5) _remainingSeconds = 5;
                });
                Navigator.of(ctx).pop();
              },
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(46),
                foregroundColor: AppColors.redText,
                side: const BorderSide(color: AppColors.redBorder),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                'Chuyển đến 00:05 (Tự động thu bài)',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showQuestionGrid() {
    final questions = widget.payload.questions;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.72,
        maxChildSize: 0.9,
        minChildSize: 0.45,
        expand: false,
        builder: (_, scrollCtrl) => Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Danh sách câu',
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.w800,
                        color: AppColors.ink,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(ctx).pop(),
                    icon: const Icon(Icons.close_rounded, color: AppColors.brand),
                    style: IconButton.styleFrom(
                      backgroundColor: const Color(0xFFF0F4FA),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              const Wrap(
                spacing: 14,
                runSpacing: 6,
                children: [
                  _LegendDot(color: AppColors.brand, label: 'Đang xem'),
                  _LegendDot(color: AppColors.blueAnswered, label: 'Đã làm'),
                  _LegendDot(color: AppColors.grayTile, label: 'Chưa làm'),
                ],
              ),
              const SizedBox(height: 14),
              Expanded(
                child: ListView(
                  controller: scrollCtrl,
                  children: [5, 6, 7].map((p) {
                    final partIndices = <int>[];
                    for (var i = 0; i < questions.length; i++) {
                      if (questions[i].partNumber == p) partIndices.add(i);
                    }
                    if (partIndices.isEmpty) return const SizedBox.shrink();
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Part $p (${partIndices.length} câu)',
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              color: AppColors.brand,
                            ),
                          ),
                          const SizedBox(height: 8),
                          GridView.builder(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            gridDelegate:
                                const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 6,
                              crossAxisSpacing: 6,
                              mainAxisSpacing: 6,
                              childAspectRatio: 1.1,
                            ),
                            itemCount: partIndices.length,
                            itemBuilder: (_, idx) {
                              final qIndex = partIndices[idx];
                              final q = questions[qIndex];
                              final isCurrent = qIndex == _index;
                              final isAnswered =
                                  _answersByQuestionId.containsKey(q.id);
                              final bg = isCurrent
                                  ? AppColors.brand
                                  : isAnswered
                                      ? AppColors.blueAnswered
                                      : AppColors.grayTile;
                              final fg = isCurrent
                                  ? Colors.white
                                  : isAnswered
                                      ? AppColors.brand
                                      : AppColors.muted;
                              return InkWell(
                                borderRadius: BorderRadius.circular(10),
                                onTap: () {
                                  setState(() => _index = qIndex);
                                  Navigator.of(ctx).pop();
                                },
                                child: Container(
                                  decoration: BoxDecoration(
                                    color: bg,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  alignment: Alignment.center,
                                  child: Text(
                                    '${q.questionNumber}',
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w700,
                                      color: fg,
                                    ),
                                  ),
                                ),
                              );
                            },
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final questions = widget.payload.questions;
    final total = questions.length;
    final currentQ = questions[_index];
    final passage = widget.payload.passageFor(currentQ.passageGroupId);
    final answered = _answersByQuestionId.length;
    final warning = _remainingSeconds <= 300;
    final selectedOptionId = _answersByQuestionId[currentQ.id];

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _showConfirmSubmit();
      },
      child: Scaffold(
        backgroundColor: AppColors.canvas,
        body: SafeArea(
          child: Column(
            children: [
              // Header matching Figma Make
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                decoration: const BoxDecoration(
                  color: AppColors.surface,
                  border: Border(bottom: BorderSide(color: AppColors.line)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'TOEIC Reading',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.muted,
                            ),
                          ),
                          Text(
                            widget.payload.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.ink,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    InkWell(
                      onTap: _showDemoClockModal,
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 11,
                          vertical: 9,
                        ),
                        decoration: BoxDecoration(
                          color: warning ? AppColors.redSoft : AppColors.blueLight,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.schedule_rounded,
                              size: 17,
                              color: warning ? AppColors.redText : AppColors.brand,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              _formatClock(_remainingSeconds),
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w800,
                                fontFeatures: const [FontFeature.tabularFigures()],
                                color:
                                    warning ? AppColors.redText : AppColors.brand,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              // Body
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(18, 14, 18, 20),
                  children: [
                    if (warning)
                      Container(
                        margin: const EdgeInsets.only(bottom: 12),
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.redSoft,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(
                              Icons.warning_amber_rounded,
                              size: 19,
                              color: AppColors.redText,
                            ),
                            SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Sắp hết giờ! Bài thi sẽ tự động nộp và khóa đáp án khi đồng hồ về 00:00.',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.redText,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),

                    // Part pill + Progress + Danh sách câu
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFE7EFFF),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            'PART ${currentQ.partNumber}',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: AppColors.brand,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            '$answered/$total đã làm',
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.muted,
                            ),
                          ),
                        ),
                        OutlinedButton.icon(
                          onPressed: _showQuestionGrid,
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AppColors.brand,
                            backgroundColor: AppColors.surface,
                            side: const BorderSide(color: AppColors.line),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 8,
                            ),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          icon: const Icon(Icons.grid_view_rounded, size: 16),
                          label: const Text(
                            'Danh sách câu',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),

                    ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: LinearProgressIndicator(
                        value: total > 0 ? answered / total : 0,
                        minHeight: 6,
                        backgroundColor: const Color(0xFFDCE6F7),
                        color: AppColors.brand,
                      ),
                    ),
                    const SizedBox(height: 14),

                    if (passage != null) ...[
                      PassageViewer(passage: passage, api: widget.api),
                      const SizedBox(height: 14),
                    ],

                    // Question number + prompt
                    RichText(
                      text: TextSpan(
                        children: [
                          TextSpan(
                            text: 'Câu ${currentQ.questionNumber}',
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              color: AppColors.brand,
                            ),
                          ),
                          TextSpan(
                            text: ' / ${100 + total}',
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w500,
                              color: AppColors.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      currentQ.questionText,
                      style: const TextStyle(
                        fontSize: 17,
                        height: 1.4,
                        fontWeight: FontWeight.w700,
                        color: AppColors.ink,
                      ),
                    ),
                    const SizedBox(height: 14),

                    // Answer options
                    ...currentQ.options.map((opt) {
                      final isSelected = selectedOptionId == opt.id;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 9),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(13),
                          onTap: () => _toggleOption(currentQ.id, opt.id),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 11,
                              vertical: 11,
                            ),
                            decoration: BoxDecoration(
                              color: isSelected
                                  ? AppColors.blueSoft
                                  : AppColors.surface,
                              borderRadius: BorderRadius.circular(13),
                              border: Border.all(
                                color: isSelected
                                    ? AppColors.brand
                                    : AppColors.line,
                                width: isSelected ? 1.5 : 1,
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 30,
                                  height: 30,
                                  decoration: BoxDecoration(
                                    color: isSelected
                                        ? AppColors.brand
                                        : const Color(0xFFEDF2F9),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  alignment: Alignment.center,
                                  child: Text(
                                    opt.optionLabel,
                                    style: TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w800,
                                      color: isSelected
                                          ? Colors.white
                                          : AppColors.ink,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    opt.content,
                                    style: TextStyle(
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w600,
                                      color: isSelected
                                          ? AppColors.brand
                                          : AppColors.ink,
                                    ),
                                  ),
                                ),
                                if (isSelected)
                                  const Icon(
                                    Icons.check_rounded,
                                    size: 19,
                                    color: AppColors.brand,
                                  ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }),

                    const SizedBox(height: 4),
                    const Text(
                      'Chạm lại đáp án đã chọn để hủy chọn.',
                      style: TextStyle(fontSize: 13, color: AppColors.muted),
                    ),
                  ],
                ),
              ),

              // Bottom Nav Controls matching Figma Make
              Container(
                padding: const EdgeInsets.fromLTRB(18, 10, 18, 10),
                decoration: const BoxDecoration(
                  color: AppColors.surface,
                  border: Border(top: BorderSide(color: AppColors.line)),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: SizedBox(
                            height: 45,
                            child: OutlinedButton.icon(
                              onPressed: _index > 0
                                  ? () => setState(() => _index--)
                                  : null,
                              style: OutlinedButton.styleFrom(
                                foregroundColor: AppColors.brand,
                                side: const BorderSide(color: AppColors.line),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              icon: const Icon(Icons.arrow_back_rounded, size: 17),
                              label: const Text(
                                'Câu trước',
                                style: TextStyle(fontWeight: FontWeight.w700),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: SizedBox(
                            height: 45,
                            child: ElevatedButton.icon(
                              onPressed: _submitting
                                  ? null
                                  : () {
                                      if (_index == total - 1) {
                                        _showConfirmSubmit();
                                      } else {
                                        setState(() => _index++);
                                      }
                                    },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.brand,
                                foregroundColor: Colors.white,
                                elevation: 0,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              iconAlignment: IconAlignment.end,
                              icon: Icon(
                                _index == total - 1
                                    ? Icons.send_rounded
                                    : Icons.arrow_forward_rounded,
                                size: 17,
                              ),
                              label: Text(
                                _index == total - 1 ? 'Nộp bài' : 'Câu sau',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (_index != total - 1) ...[
                      const SizedBox(height: 6),
                      SizedBox(
                        width: double.infinity,
                        height: 40,
                        child: TextButton.icon(
                          onPressed: _submitting ? null : _showConfirmSubmit,
                          style: TextButton.styleFrom(
                            foregroundColor: AppColors.brand,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          icon: const Icon(Icons.send_rounded, size: 16),
                          label: Text(
                            _submitting ? 'Đang nộp bài…' : 'Nộp bài',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LegendDot extends StatelessWidget {
  final Color color;
  final String label;

  const _LegendDot({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 10,
          height: 10,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 5),
        Text(
          label,
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: AppColors.ink,
          ),
        ),
      ],
    );
  }
}
