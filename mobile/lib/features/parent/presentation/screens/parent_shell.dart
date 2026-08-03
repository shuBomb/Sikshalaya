import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../providers/parent_providers.dart';

class ParentShell extends ConsumerWidget {
  const ParentShell({required this.child, super.key});

  final Widget child;

  static const tabs = [
    _ParentShellTab(label: 'Home', icon: Icons.home_outlined, route: '/parent/home'),
    _ParentShellTab(label: 'Fees', icon: Icons.receipt_long_outlined, route: '/parent/fees'),
    _ParentShellTab(label: 'Notifications', icon: Icons.notifications_outlined, route: '/parent/notifications'),
    _ParentShellTab(label: 'Profile', icon: Icons.person_outline, route: '/parent/profile'),
  ];

  int _currentIndex(String location) {
    final index = tabs.indexWhere((tab) => location.startsWith(tab.route));
    return index < 0 ? 0 : index;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final location = GoRouterState.of(context).location;
    final currentIndex = _currentIndex(location);
    final unreadCountAsync = ref.watch(parentUnreadNotificationsCountProvider);
    final unreadCount = unreadCountAsync.value ?? 0;

    return PopScope(
      canPop: currentIndex == 0,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        if (currentIndex > 0) {
          context.go('/parent/home');
        }
      },
      child: Scaffold(
        body: child,
        bottomNavigationBar: NavigationBar(
          selectedIndex: currentIndex,
          onDestinationSelected: (index) {
            context.go(tabs[index].route);
          },
          destinations: tabs.map((tab) {
            Widget iconWidget = Icon(tab.icon);
            if (tab.label == 'Notifications' && unreadCount > 0) {
              iconWidget = Badge(
                label: Text('$unreadCount'),
                child: iconWidget,
              );
            }
            return NavigationDestination(
              icon: iconWidget,
              label: tab.label,
            );
          }).toList(),
        ),
      ),
    );
  }
}

class _ParentShellTab {
  const _ParentShellTab({required this.label, required this.icon, required this.route});
  final String label;
  final IconData icon;
  final String route;
}
