import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppColors {
  static const brand = Color(0xFF1F4E9A);
  static const brandDark = Color(0xFF183F7E);
  static const brandAccent = Color(0xFF416DB8);
  static const ink = Color(0xFF172D4F);
  static const muted = Color(0xFF4B607C);
  static const line = Color(0xFFE0E8F3);
  static const canvas = Color(0xFFF6F8FC);
  static const surface = Color(0xFFFFFFFF);

  static const blueSoft = Color(0xFFEAF1FF);
  static const blueLight = Color(0xFFEDF3FF);
  static const blueBorder = Color(0xFFDCE7FC);
  static const blueAnswered = Color(0xFFCBDFFF);
  static const blueTagText = Color(0xFF244E93);

  static const greenSoft = Color(0xFFE9F8F0);
  static const greenBorder = Color(0xFF73B59D);
  static const greenText = Color(0xFF205645);
  static const greenTagBg = Color(0xFFE5F6F0);

  static const purpleTagBg = Color(0xFFF1EAFB);
  static const purpleTagText = Color(0xFF653C87);

  static const redSoft = Color(0xFFFEE7E7);
  static const redOptionBg = Color(0xFFFFF0F0);
  static const redBorder = Color(0xFFECA6AC);
  static const redText = Color(0xFFA62132);
  static const redOptionText = Color(0xFF922032);

  static const grayTile = Color(0xFFEDF1F6);
}

class AppTheme {
  static ThemeData light() {
    final base = ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(
        seedColor: AppColors.brand,
        primary: AppColors.brand,
        surface: AppColors.surface,
      ),
      scaffoldBackgroundColor: AppColors.canvas,
    );

    final textTheme = GoogleFonts.beVietnamProTextTheme(base.textTheme).apply(
      bodyColor: AppColors.ink,
      displayColor: AppColors.ink,
    );

    return base.copyWith(
      textTheme: textTheme,
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.ink,
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
    );
  }
}
