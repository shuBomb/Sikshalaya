// This is a basic Flutter widget test for StudentLens.

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sikshalaya/core/providers/core_providers.dart';
import 'package:sikshalaya/main.dart';

void main() {
  testWidgets('Splash screen smoke test', (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    final sharedPrefs = await SharedPreferences.getInstance();

    // Build our app and trigger a frame.
    await tester.pumpWidget(ProviderScope(
      overrides: [
        sharedPreferencesProvider.overrideWithValue(sharedPrefs),
      ],
      child: const SikshalayaApp(),
    ));

    // Verify that our splash screen text is shown.
    expect(find.text('SIKSHALAYA'), findsOneWidget);
    expect(find.text('Teacher mobile app'), findsOneWidget);

    // Advance the virtual clock by 2 seconds to let the splash timer fire and finish
    await tester.pump(const Duration(seconds: 2));
  });
}
