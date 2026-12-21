import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../models/exam_models.dart';

class ApiService {
  static const _prefKeyUrl = 'toeic_api_base_url';
  static const _prefKeyStudent = 'toeic_student_name';

  String _baseUrl = defaultBaseUrl();
  String _studentName = 'Sinh viên 2386400020';

  String get baseUrl => _baseUrl;
  String get studentName => _studentName;

  static String defaultBaseUrl() {
    if (kIsWeb) return 'http://127.0.0.1:8000';
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8000';
    }
    return 'http://127.0.0.1:8000';
  }

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final savedUrl = prefs.getString(_prefKeyUrl);
    if (savedUrl != null && savedUrl.trim().isNotEmpty) {
      _baseUrl = _normalize(savedUrl);
    }
    final savedName = prefs.getString(_prefKeyStudent);
    if (savedName != null && savedName.trim().isNotEmpty) {
      _studentName = savedName.trim();
    }
  }

  Future<void> updateSettings({String? url, String? studentName}) async {
    final prefs = await SharedPreferences.getInstance();
    if (url != null && url.trim().isNotEmpty) {
      _baseUrl = _normalize(url);
      await prefs.setString(_prefKeyUrl, _baseUrl);
    }
    if (studentName != null && studentName.trim().isNotEmpty) {
      _studentName = studentName.trim();
      await prefs.setString(_prefKeyStudent, _studentName);
    }
  }

  String _normalize(String raw) => raw.trim().replaceAll(RegExp(r'/+$'), '');

  String resolveAssetUrl(String path) {
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    final clean = path.startsWith('/') ? path : '/$path';
    return '$_baseUrl$clean';
  }

  Uri _uri(String endpoint) => Uri.parse('$_baseUrl/api/v1$endpoint');

  Future<List<StudentExam>> fetchPublishedExams() async {
    try {
      return await _getPublishedExams(_baseUrl);
    } catch (firstErr) {
      // Auto-fallback between Android AVD (10.0.2.2) and Genymotion (10.0.3.2)
      if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
        final altUrl = _baseUrl.contains('10.0.2.2')
            ? _baseUrl.replaceFirst('10.0.2.2', '10.0.3.2')
            : _baseUrl.contains('10.0.3.2')
                ? _baseUrl.replaceFirst('10.0.3.2', '10.0.2.2')
                : null;
        if (altUrl != null) {
          try {
            final exams = await _getPublishedExams(altUrl);
            await updateSettings(url: altUrl);
            return exams;
          } catch (_) {
            // Fall through to original error
          }
        }
      }
      rethrow;
    }
  }

  Future<List<StudentExam>> _getPublishedExams(String host) async {
    final res = await http
        .get(Uri.parse('$host/api/v1/student/exams'))
        .timeout(const Duration(seconds: 6));
    if (res.statusCode != 200) {
      throw Exception('Không thể tải danh sách đề thi (${res.statusCode})');
    }
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List<dynamic>;
    return list
        .map((e) => StudentExam.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<ExamTakePayload> startExam(int examId) async {
    final res = await http
        .get(_uri('/student/exams/$examId/take'))
        .timeout(const Duration(seconds: 15));
    if (res.statusCode != 200) {
      throw Exception('Không thể mở đề thi (${res.statusCode})');
    }
    final data =
        jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    return ExamTakePayload.fromJson(data);
  }

  Future<AttemptDetail> submitExam({
    required int examId,
    required int elapsedSeconds,
    required bool autoSubmitted,
    required Map<int, int> answersByQuestionId,
  }) async {
    final body = {
      'student_name': _studentName,
      'elapsed_seconds': elapsedSeconds,
      'auto_submitted': autoSubmitted,
      'answers': answersByQuestionId.entries
          .map(
            (e) => {
              'question_id': e.key,
              'selected_option_id': e.value,
            },
          )
          .toList(),
    };
    final res = await http
        .post(
          _uri('/student/exams/$examId/submit'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode(body),
        )
        .timeout(const Duration(seconds: 15));
    if (res.statusCode != 200) {
      throw Exception('Nộp bài thất bại (${res.statusCode})');
    }
    final data =
        jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    return AttemptDetail.fromJson(data);
  }

  Future<List<AttemptSummary>> fetchAttempts() async {
    final res = await http
        .get(_uri('/student/attempts'))
        .timeout(const Duration(seconds: 12));
    if (res.statusCode != 200) {
      throw Exception('Không tải được lịch sử (${res.statusCode})');
    }
    final list = jsonDecode(utf8.decode(res.bodyBytes)) as List<dynamic>;
    return list
        .map((e) => AttemptSummary.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<AttemptDetail> fetchAttemptDetail(int attemptId) async {
    final res = await http
        .get(_uri('/student/attempts/$attemptId'))
        .timeout(const Duration(seconds: 12));
    if (res.statusCode != 200) {
      throw Exception('Không tải được chi tiết bài làm (${res.statusCode})');
    }
    final data =
        jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    return AttemptDetail.fromJson(data);
  }
}
