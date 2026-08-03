import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:sikshalaya/features/notifications/presentation/providers/notifications_providers.dart';

class HomeShell extends ConsumerWidget {
  const HomeShell({required this.child, super.key});

  final Widget child;

  static const tabs = [
    _ShellTab(label: 'Dashboard', icon: Icons.home_outlined, route: '/home'),
    _ShellTab(label: 'Classes', icon: Icons.book_outlined, route: '/classes'),
    _ShellTab(
        label: 'Notifications',
        icon: Icons.notifications_outlined,
        route: '/notifications'),
    _ShellTab(label: 'Profile', icon: Icons.person_outline, route: '/profile'),
  ];

  int _currentIndex(String location) {
    final index = tabs.indexWhere((tab) => location.startsWith(tab.route));
    return index < 0 ? 0 : index;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final location = GoRouterState.of(context).location;
    final currentIndex = _currentIndex(location);
    final unreadCountAsync = ref.watch(teacherUnreadCountProvider);
    final unreadCount = unreadCountAsync.value ?? 0;

    return PopScope(
      canPop: currentIndex == 0,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        if (currentIndex > 0) {
          context.go('/home');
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

class _ShellTab {
  const _ShellTab(
      {required this.label, required this.icon, required this.route});
  final String label;
  final IconData icon;
  final String route;
}
