import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppColors {
  static const Color backdrop = Color(0xFFEBE4D9);
  static const Color canvas = Color(0xFFFAF8F5);
  static const Color surface = Color(0xFFF3EEE6);
  static const Color elevated = Color(0xFFFFFFFF);
  static const Color inkPrimary = Color(0xFF171614);
  static const Color inkSecondary = Color(0xFF534E47);
  static const Color inkMuted = Color(0xFF847D74);
  static const Color borderHairline = Color(0xFFE9E2D7);
  static const Color borderStrong = Color(0xFFD2C9BA);
  static const Color accent = Color(0xFFB84A2F);
  static const Color accentHover = Color(0xFF9E3C24);
  static const Color accentSoft = Color(0xFFFCF0EC);
  static const Color sage = Color(0xFF285945);
  static const Color sageSoft = Color(0xFFEDF5F1);
  static const Color ochre = Color(0xFFA66D1B);
  static const Color ochreStar = Color(0xFFC98318);
  static const Color ochreSoft = Color(0xFFFDF6EA);
  static const Color crimson = Color(0xFFA83232);
  static const Color crimsonSoft = Color(0xFFFDF0F0);
}

class AppShadows {
  static const List<BoxShadow> card = [
    BoxShadow(
      color: Color(0x0D171614),
      blurRadius: 20,
      offset: Offset(0, 6),
    ),
    BoxShadow(
      color: Color(0x05171614),
      blurRadius: 4,
      offset: Offset(0, 1),
    ),
  ];

  static const List<BoxShadow> floating = [
    BoxShadow(
      color: Color(0x18171614),
      blurRadius: 24,
      offset: Offset(0, 8),
    ),
  ];
}

class AppTheme {
  static TextStyle editorialDisplay({
    double size = 26,
    FontWeight weight = FontWeight.w500,
    Color color = AppColors.inkPrimary,
    double height = 1.14,
  }) {
    return GoogleFonts.newsreader(
      fontSize: size,
      fontWeight: weight,
      color: color,
      height: height,
      letterSpacing: -0.35,
    );
  }

  static ThemeData build(String languageCode) {
    final baseSans = languageCode == 'am'
        ? GoogleFonts.notoSansEthiopicTextTheme()
        : GoogleFonts.plusJakartaSansTextTheme();

    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: AppColors.canvas,
      splashFactory: InkSparkle.splashFactory,
      colorScheme: const ColorScheme.light(
        primary: AppColors.accent,
        onPrimary: Colors.white,
        secondary: AppColors.inkPrimary,
        onSecondary: AppColors.canvas,
        surface: AppColors.elevated,
        onSurface: AppColors.inkPrimary,
        error: AppColors.crimson,
        onError: Colors.white,
        outline: AppColors.borderHairline,
      ),
      textTheme: baseSans.apply(
        bodyColor: AppColors.inkPrimary,
        displayColor: AppColors.inkPrimary,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: AppColors.canvas,
        foregroundColor: AppColors.inkPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
        centerTitle: false,
        titleTextStyle: editorialDisplay(size: 21),
      ),
      cardTheme: CardThemeData(
        color: AppColors.elevated,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: AppColors.borderHairline, width: 0.75),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.elevated,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.borderHairline),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.borderHairline),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: const BorderSide(color: AppColors.accent, width: 1.5),
        ),
        labelStyle: const TextStyle(fontSize: 13, color: AppColors.inkSecondary),
        hintStyle: const TextStyle(fontSize: 13.5, color: AppColors.inkMuted),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.accent,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(0, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 13),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, letterSpacing: -0.1),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.inkPrimary,
          backgroundColor: AppColors.elevated,
          side: const BorderSide(color: AppColors.borderStrong, width: 0.9),
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: AppColors.elevated,
        selectedColor: AppColors.inkPrimary,
        labelStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w500),
        secondaryLabelStyle: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: Colors.white),
        side: const BorderSide(color: AppColors.borderHairline),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      ),
      dividerTheme: const DividerThemeData(
        color: AppColors.borderHairline,
        thickness: 0.8,
        space: 1,
      ),
      dividerColor: AppColors.borderHairline,
    );
  }
}
