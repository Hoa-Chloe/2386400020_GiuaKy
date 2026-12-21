import 'package:flutter/material.dart';

import 'screens/home_screen.dart';
import 'services/api_service.dart';
import 'theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final api = ApiService();
  await api.init();
  runApp(ToeicReadingApp(api: api));
}

class ToeicReadingApp extends StatelessWidget {
  final ApiService api;

  const ToeicReadingApp({super.key, required this.api});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Reading Lab · Luyện thi TOEIC',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      home: HomeScreen(api: api),
    );
  }
}
