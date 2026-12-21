import 'dart:math' as math;
import 'package:flutter/material.dart';

class HeroArtwork extends StatelessWidget {
  const HeroArtwork({super.key});

  @override
  Widget build(BuildContext context) {
    return const SizedBox(
      width: 162,
      height: 140,
      child: CustomPaint(painter: _HeroArtworkPainter()),
    );
  }
}

class _HeroArtworkPainter extends CustomPainter {
  const _HeroArtworkPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 170;
    final sy = size.height / 145;
    canvas.save();
    canvas.scale(sx, sy);

    // Background soft blue circle
    canvas.drawCircle(
      const Offset(99, 74),
      56,
      Paint()..color = const Color(0xFFD5E3FF),
    );
    canvas.drawCircle(
      const Offset(99, 74),
      46,
      Paint()
        ..color = const Color(0xFFF0F5FF)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4,
    );

    // Shadow ellipse
    canvas.drawOval(
      Rect.fromCenter(center: const Offset(93, 128), width: 114, height: 14),
      Paint()..color = const Color(0x24436EB9),
    );

    // Book cover
    final coverPath = Path()
      ..moveTo(23, 83)
      ..lineTo(52, 53)
      ..lineTo(139, 78)
      ..lineTo(151, 108)
      ..lineTo(127, 126)
      ..quadraticBezierTo(100, 120, 82, 124)
      ..quadraticBezierTo(58, 114, 23, 83)
      ..close();
    canvas.drawPath(
      coverPath,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0xFF6997EC), Color(0xFF335CAE)],
        ).createShader(const Rect.fromLTWH(23, 53, 130, 75)),
    );

    // Left page
    final leftPage = Path()
      ..moveTo(26, 98)
      ..lineTo(49, 49)
      ..quadraticBezierTo(75, 51, 98, 66)
      ..lineTo(81, 114)
      ..quadraticBezierTo(58, 102, 26, 98)
      ..close();
    canvas.drawPath(
      leftPage,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, Color(0xFFDEEBFF)],
        ).createShader(const Rect.fromLTWH(26, 49, 75, 68)),
    );

    // Right page
    final rightPage = Path()
      ..moveTo(98, 66)
      ..quadraticBezierTo(120, 61, 145, 68)
      ..lineTo(127, 115)
      ..quadraticBezierTo(106, 110, 81, 114)
      ..close();
    canvas.drawPath(
      rightPage,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, Color(0xFFDEEBFF)],
        ).createShader(const Rect.fromLTWH(81, 61, 65, 56)),
    );

    // Page text lines
    final linePaint = Paint()
      ..color = const Color(0xFF96B4E6)
      ..strokeWidth = 2.0
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    canvas.drawLine(const Offset(98, 66), const Offset(81, 114), linePaint);
    canvas.drawLine(const Offset(47, 69), const Offset(80, 79), linePaint);
    canvas.drawLine(const Offset(44, 77), const Offset(76, 87), linePaint);
    canvas.drawLine(const Offset(40, 85), const Offset(69, 93), linePaint);
    canvas.drawLine(const Offset(102, 74), const Offset(128, 74), linePaint);
    canvas.drawLine(const Offset(99, 82), const Offset(124, 82), linePaint);
    canvas.drawLine(const Offset(96, 90), const Offset(118, 90), linePaint);

    // Bookmark ribbon
    final ribbon = Path()
      ..moveTo(115, 65)
      ..lineTo(109, 83)
      ..lineTo(115, 80)
      ..lineTo(119, 85)
      ..lineTo(126, 66)
      ..close();
    canvas.drawPath(ribbon, Paint()..color = const Color(0xFFFFC17A));

    // Target bullseye
    canvas.save();
    canvas.translate(121, 43);
    canvas.rotate(10 * math.pi / 180);
    canvas.drawCircle(const Offset(2, 2), 23, Paint()..color = const Color(0xFF315FAF));
    canvas.drawCircle(Offset.zero, 22, Paint()..color = const Color(0xFF5281D5));
    canvas.drawCircle(Offset.zero, 16, Paint()..color = const Color(0xFFEAF3FF));
    canvas.drawCircle(Offset.zero, 11, Paint()..color = const Color(0xFF7298E3));
    canvas.drawCircle(Offset.zero, 6, Paint()..color = const Color(0xFFEDF4FF));
    canvas.drawLine(
      Offset.zero,
      const Offset(24, -22),
      Paint()
        ..color = const Color(0xFF253F76)
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round,
    );
    final fletch = Path()
      ..moveTo(16, -15)
      ..lineTo(17, -23)
      ..lineTo(25, -29)
      ..lineTo(25, -22)
      ..lineTo(32, -21)
      ..lineTo(25, -15)
      ..close();
    canvas.drawPath(fletch, Paint()..color = const Color(0xFFFFB86B));
    canvas.restore();

    // Sparkles
    final sparkPaint = Paint()
      ..color = const Color(0xFF5E88D5)
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round;
    void drawPlus(double cx, double cy, double r) {
      canvas.drawLine(Offset(cx, cy - r), Offset(cx, cy + r), sparkPaint);
      canvas.drawLine(Offset(cx - r, cy), Offset(cx + r, cy), sparkPaint);
    }

    drawPlus(35, 37, 6.5);
    drawPlus(151, 66, 5);
    drawPlus(57, 22, 4);
    canvas.drawCircle(const Offset(38, 56), 2.2, Paint()..color = const Color(0xFFF2A763));
    canvas.drawCircle(const Offset(148, 91), 2.2, Paint()..color = const Color(0xFF7396DC));

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
