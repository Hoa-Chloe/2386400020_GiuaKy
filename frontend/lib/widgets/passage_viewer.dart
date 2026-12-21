import 'package:flutter/material.dart';

import '../models/exam_models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';

class PassageViewer extends StatefulWidget {
  final PassageGroup passage;
  final ApiService api;

  const PassageViewer({
    super.key,
    required this.passage,
    required this.api,
  });

  @override
  State<PassageViewer> createState() => _PassageViewerState();
}

class _PassageViewerState extends State<PassageViewer> {
  int _zoomLevel = 0; // 0..3
  final ScrollController _scrollController = ScrollController();

  @override
  void didUpdateWidget(covariant PassageViewer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.passage.id != widget.passage.id &&
        _scrollController.hasClients) {
      _scrollController.jumpTo(0);
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _openFullScreenImage(String imageUrl) {
    showDialog<void>(
      context: context,
      barrierColor: const Color(0xCC13233E),
      builder: (ctx) => Dialog(
        backgroundColor: Colors.transparent,
        insetPadding: const EdgeInsets.all(12),
        child: Stack(
          children: [
            Container(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
              ),
              clipBehavior: Clip.antiAlias,
              child: InteractiveViewer(
                minScale: 1.0,
                maxScale: 4.5,
                child: Image.network(
                  imageUrl,
                  fit: BoxFit.contain,
                  loadingBuilder: (_, child, progress) {
                    if (progress == null) return child;
                    return const SizedBox(
                      height: 300,
                      child: Center(child: CircularProgressIndicator()),
                    );
                  },
                ),
              ),
            ),
            Positioned(
              top: 10,
              right: 10,
              child: Material(
                color: Colors.white.withValues(alpha: 0.92),
                shape: const CircleBorder(),
                elevation: 2,
                child: IconButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  icon: const Icon(Icons.close_rounded, color: AppColors.ink),
                  tooltip: 'Đóng',
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final fontSize = 14.0 + _zoomLevel * 2.5;
    final imageScale = 1.0 + _zoomLevel * 0.25;
    final hasImages = widget.passage.images.isNotEmpty;
    final hasText = (widget.passage.contentText ?? '').trim().isNotEmpty;

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.only(left: 14, right: 4),
            decoration: const BoxDecoration(
              color: AppColors.blueLight,
              border: Border(bottom: BorderSide(color: AppColors.line)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    'Bài đọc · ${widget.passage.groupLabel}',
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.brand,
                    ),
                  ),
                ),
                if (hasImages)
                  const Padding(
                    padding: EdgeInsets.only(right: 4),
                    child: Text(
                      'Chạm ảnh để zoom',
                      style: TextStyle(
                        fontSize: 11.5,
                        color: AppColors.muted,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                IconButton(
                  onPressed: _zoomLevel > 0
                      ? () => setState(() => _zoomLevel--)
                      : null,
                  icon: const Icon(Icons.remove_rounded, size: 19),
                  color: AppColors.brand,
                  tooltip: 'Thu nhỏ bài đọc',
                  constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
                ),
                IconButton(
                  onPressed: _zoomLevel < 3
                      ? () => setState(() => _zoomLevel++)
                      : null,
                  icon: const Icon(Icons.add_rounded, size: 19),
                  color: AppColors.brand,
                  tooltip: 'Phóng to bài đọc',
                  constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
                ),
              ],
            ),
          ),
          ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: hasImages ? 260 + _zoomLevel * 45.0 : 210,
            ),
            child: Scrollbar(
              controller: _scrollController,
              thumbVisibility: true,
              child: SingleChildScrollView(
                controller: _scrollController,
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (hasImages)
                      ...widget.passage.images.map((rawUrl) {
                        final fullUrl = widget.api.resolveAssetUrl(rawUrl);
                        return Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: GestureDetector(
                            onTap: () => _openFullScreenImage(fullUrl),
                            child: SingleChildScrollView(
                              scrollDirection: Axis.horizontal,
                              child: SizedBox(
                                width: (MediaQuery.of(context).size.width - 66)
                                        .clamp(260, 680) *
                                    imageScale,
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(10),
                                  child: Image.network(
                                    fullUrl,
                                    fit: BoxFit.fitWidth,
                                    loadingBuilder: (_, child, progress) {
                                      if (progress == null) return child;
                                      return Container(
                                        height: 160,
                                        color: AppColors.canvas,
                                        alignment: Alignment.center,
                                        child: const CircularProgressIndicator(
                                          strokeWidth: 2.5,
                                        ),
                                      );
                                    },
                                    errorBuilder: (_, __, ___) => Container(
                                      padding: const EdgeInsets.all(16),
                                      decoration: BoxDecoration(
                                        color: AppColors.redOptionBg,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: const Text(
                                        'Không tải được ảnh bài đọc. Kiểm tra kết nối máy chủ backend.',
                                        style: TextStyle(
                                          color: AppColors.redText,
                                          fontSize: 13,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        );
                      }),
                    if (hasText) ...[
                      if ((widget.passage.title ?? '').isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Text(
                            widget.passage.title!,
                            style: TextStyle(
                              fontSize: fontSize,
                              fontWeight: FontWeight.w700,
                              color: AppColors.ink,
                            ),
                          ),
                        ),
                      Text(
                        widget.passage.contentText!,
                        style: TextStyle(
                          fontSize: fontSize,
                          height: 1.55,
                          color: AppColors.ink,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
