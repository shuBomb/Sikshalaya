import 'dart:convert';
import '../../../../core/services/shared_preferences_service.dart';
import 'notification_item.dart';
import 'notification_sorter.dart';

class NotificationCacheData {
  final int version;
  final DateTime updatedAt;
  final List<NotificationItem> items;

  NotificationCacheData({
    required this.version,
    required this.updatedAt,
    required this.items,
  });

  factory NotificationCacheData.fromJson(Map<String, dynamic> json) {
    final itemsList = json['items'] as List<dynamic>? ?? [];
    return NotificationCacheData(
      version: json['version'] as int? ?? 1,
      updatedAt: json['updatedAt'] != null
          ? DateTime.tryParse(json['updatedAt']) ?? DateTime.now()
          : DateTime.now(),
      items: itemsList
          .map((item) => NotificationItem.fromJson(item as Map<String, dynamic>))
          .toList(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'version': version,
      'updatedAt': updatedAt.toIso8601String(),
      'items': items.map((item) => item.toJson()).toList(),
    };
  }
}

class NotificationSyncService {
  static const int currentCacheVersion = 1;
  static const Duration cacheExpiryDuration = Duration(minutes: 15);

  // Load notifications from local cache
  static NotificationCacheData? loadFromCache({
    required bool isParent,
    required SharedPreferencesService cache,
  }) {
    final cachedStr = isParent
        ? cache.getParentNotificationsCache()
        : cache.getTeacherNotificationsCache();

    if (cachedStr == null || cachedStr.isEmpty) return null;

    try {
      final decoded = json.decode(cachedStr) as Map<String, dynamic>;
      final cacheData = NotificationCacheData.fromJson(decoded);

      // Invalidate if version mismatches
      if (cacheData.version != currentCacheVersion) {
        clearCache(isParent: isParent, cache: cache);
        return null;
      }
      return cacheData;
    } catch (_) {
      return null;
    }
  }

  // Save list of notifications to cache
  static Future<void> saveToCache({
    required List<NotificationItem> items,
    required bool isParent,
    required SharedPreferencesService cache,
  }) async {
    final cacheData = NotificationCacheData(
      version: currentCacheVersion,
      updatedAt: DateTime.now(),
      items: items,
    );
    final serialized = json.encode(cacheData.toJson());

    if (isParent) {
      await cache.setParentNotificationsCache(serialized);
    } else {
      await cache.setTeacherNotificationsCache(serialized);
    }
  }

  // Clear cache
  static Future<void> clearCache({
    required bool isParent,
    required SharedPreferencesService cache,
  }) async {
    if (isParent) {
      await cache.setParentNotificationsCache('');
      await cache.setParentUnreadCountCache(0);
    } else {
      await cache.setTeacherNotificationsCache('');
      await cache.setTeacherUnreadCountCache(0);
    }
  }

  // Check if cache has expired
  static bool isCacheExpired(NotificationCacheData? cacheData) {
    if (cacheData == null) return true;
    final age = DateTime.now().difference(cacheData.updatedAt);
    return age > cacheExpiryDuration;
  }

  // Fetch, merge, sort, cache, and return notifications
  static Future<List<NotificationItem>> fetchAndMerge({
    required Future<List<NotificationItem>> Function() fetchNotifications,
    required Future<List<NotificationItem>> Function() fetchNotices,
    required bool isParent,
    required SharedPreferencesService cache,
  }) async {
    final results = await Future.wait([
      fetchNotifications(),
      fetchNotices(),
    ]);

    final notifs = results[0];
    final notices = results[1];

    // Merge and sort
    final merged = [...notifs, ...notices];
    final sorted = NotificationSorter.sort(merged);

    // Save to cache
    await saveToCache(items: sorted, isParent: isParent, cache: cache);

    return sorted;
  }

  // Rollback-safe mark single item as read
  static Future<void> markAsRead({
    required NotificationItem item,
    required Future<void> Function() apiCall,
    required List<NotificationItem> currentItems,
    required bool isParent,
    required SharedPreferencesService cache,
  }) async {
    // 1. Optimistic cache update
    final updatedList = currentItems.map((n) {
      if (n.id == item.id && n.type == item.type) {
        return n.copyWith(isRead: true);
      }
      return n;
    }).toList();
    await saveToCache(items: updatedList, isParent: isParent, cache: cache);

    try {
      // 2. Perform API call
      await apiCall();
    } catch (e) {
      // 3. Rollback cache on failure
      await saveToCache(items: currentItems, isParent: isParent, cache: cache);
      rethrow;
    }
  }

  // Atomic/Transactional mark all items as read
  static Future<void> markAllAsRead({
    required List<NotificationItem> currentItems,
    required Future<void> Function() markNotificationsApi,
    required Future<void> Function() markNoticesApi,
    required bool isParent,
    required SharedPreferencesService cache,
  }) async {
    // 1. Optimistic cache update
    final updatedList = currentItems.map((n) => n.copyWith(isRead: true)).toList();
    await saveToCache(items: updatedList, isParent: isParent, cache: cache);

    try {
      // 2. Transactional API execution
      await Future.wait([
        markNotificationsApi(),
        markNoticesApi(),
      ]);
    } catch (e) {
      // 3. Rollback both if either fails
      await saveToCache(items: currentItems, isParent: isParent, cache: cache);
      rethrow;
    }
  }
}
