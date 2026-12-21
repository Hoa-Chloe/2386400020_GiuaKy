import 'package:flutter_test/flutter_test.dart';
import 'package:toeic_reading_app/main.dart';
import 'package:toeic_reading_app/services/api_service.dart';

void main() {
  testWidgets('Reading Lab renders header and hero banner', (tester) async {
    final api = ApiService();
    await tester.pumpWidget(ToeicReadingApp(api: api));
    expect(find.text('READING'), findsOneWidget);
    expect(find.text('Danh sách đề thi'), findsOneWidget);
  });
}
