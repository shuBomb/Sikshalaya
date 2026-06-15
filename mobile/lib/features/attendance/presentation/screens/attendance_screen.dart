import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/config/theme.dart';
import '../providers/attendance_providers.dart';

class AttendanceScreen extends ConsumerStatefulWidget {
  final String classId;
  const AttendanceScreen({required this.classId, super.key});

  @override
  ConsumerState<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends ConsumerState<AttendanceScreen> {
  Timer? _refreshTimer;

  @override
  void initState() {
    super.initState();
    // Auto-refresh every 30s so admin panel changes appear on mobile
    _refreshTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      final notifier = ref.read(attendanceStateProvider(widget.classId).notifier);
      final state = ref.read(attendanceStateProvider(widget.classId));
      if (!state.hasChanges && mounted) {
        notifier.silentRefresh();
      }
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _pickDate(BuildContext context, AttendanceNotifier notifier, DateTime selectedDate) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: selectedDate,
      firstDate: DateTime.now().subtract(const Duration(days: 60)),
      lastDate: DateTime.now(),
    );
    if (picked != null && picked != selectedDate) {
      notifier.changeDate(picked);
    }
  }

  bool _isToday(DateTime selectedDate) {
    final n = DateTime.now();
    return selectedDate.year == n.year && selectedDate.month == n.month && selectedDate.day == n.day;
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(attendanceStateProvider(widget.classId));
    final notifier = ref.read(attendanceStateProvider(widget.classId).notifier);

    final present = state.attendance.values.where((s) => s == 'present').length;
    final absent  = state.attendance.values.where((s) => s == 'absent').length;
    final late    = state.attendance.values.where((s) => s == 'late').length;

    return WillPopScope(
      onWillPop: () async {
        if (state.hasChanges) {
          final result = await showDialog<String>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('Unsaved attendance'),
              content: const Text('You have changes that are not saved. What would you like to do?'),
              actions: [
                TextButton(onPressed: () => Navigator.pop(ctx, 'leave'), child: const Text('Leave')),
                ElevatedButton(onPressed: () => Navigator.pop(ctx, 'save'), child: const Text('Save & leave')),
              ],
            ),
          );
          if (result == 'save') {
            final success = await notifier.submit();
            if (mounted && success) Navigator.pop(context);
            return false;
          }
          return result == 'leave';
        }
        return true;
      },
      child: Scaffold(
        bottomNavigationBar: state.loading || (state.alreadySaved && !state.hasChanges)
            ? null
            : SafeArea(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                  child: SizedBox(
                    height: 52,
                    child: ElevatedButton(
                      onPressed: state.submitting ? null : notifier.submit,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.blue,
                        disabledBackgroundColor: AppColors.muted,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: state.submitting
                          ? const Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                SizedBox(height: 20, width: 20,
                                    child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white)),
                                SizedBox(width: 12),
                                  Text('Saving…', style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700)),
                              ],
                            )
                          : Text(
                              state.alreadySaved ? 'Update Attendance' : 'Submit Attendance',
                              style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700),
                            ),
                    ),
                  ),
                ),
              ),
        appBar: AppBar(
          title: Text('Attendance · Class ${widget.classId}'),
          actions: [
            TextButton.icon(
              onPressed: state.loading ? null : () => _pickDate(context, notifier, state.selectedDate),
              icon: const Icon(Icons.calendar_today, size: 15, color: AppColors.blue),
              label: Text(
                _isToday(state.selectedDate) ? 'Today' : '${state.selectedDate.day}/${state.selectedDate.month}',
                style: const TextStyle(color: AppColors.blue, fontWeight: FontWeight.w600, fontSize: 13),
              ),
            ),
          ],
        ),
        body: state.loading
            ? const Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircularProgressIndicator(),
                    SizedBox(height: 12),
                    Text('Loading attendance…', style: TextStyle(color: AppColors.muted)),
                  ],
                ),
              )
            : Column(
                children: [
                  // ── Status banner ──────────────────────────────────────────
                  if (state.successMsg.isNotEmpty)
                    _Banner(msg: state.successMsg, color: AppColors.green, icon: Icons.check_circle),
                  if (state.errorMsg.isNotEmpty)
                    _Banner(msg: state.errorMsg, color: AppColors.red, icon: Icons.error_outline),
                  if (state.alreadySaved && !state.hasChanges && state.successMsg.isEmpty && state.errorMsg.isEmpty)
                    _Banner(
                      msg: _isToday(state.selectedDate)
                          ? 'Attendance already marked for today. Tap students to edit, then Update.'
                          : 'Attendance loaded for ${state.selectedDate.day}/${state.selectedDate.month}. Tap to edit.',
                      color: AppColors.green,
                      icon: Icons.check_circle_outline,
                    ),

                  // ── Summary + Submit bar ───────────────────────────────────
                  Container(
                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 4, offset: const Offset(0, 2))],
                    ),
                    child: Row(
                      children: [
                        _Chip(label: 'Present', count: present, color: AppColors.green),
                        const SizedBox(width: 8),
                        _Chip(label: 'Absent', count: absent, color: AppColors.red),
                        const SizedBox(width: 8),
                        _Chip(label: 'Late', count: late, color: AppColors.yellow),
                        const Spacer(),
                        Text('${state.students.length} total',
                            style: const TextStyle(fontSize: 11, color: AppColors.muted)),
                      ],
                    ),
                  ),

                  // ── Hint + sync time ──────────────────────────────────────
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 8, 14, 2),
                    child: Row(
                      children: [
                        const Text('Tap: Present → Absent → Late',
                            style: TextStyle(fontSize: 11, color: AppColors.muted)),
                        const Spacer(),
                        if (state.lastSync != null)
                          Text(
                            'Synced ${state.lastSync!.hour.toString().padLeft(2, '0')}:${state.lastSync!.minute.toString().padLeft(2, '0')} · Pull to refresh',
                            style: const TextStyle(fontSize: 10, color: AppColors.muted),
                          )
                        else
                          const Text('Pull down to refresh',
                              style: TextStyle(fontSize: 10, color: AppColors.muted)),
                      ],
                    ),
                  ),

                  // ── Student list (pull-to-refresh) ────────────────────────
                  Expanded(
                    child: RefreshIndicator(
                      onRefresh: () async => notifier.loadAll(),
                      color: AppColors.blue,
                      child: state.students.isEmpty
                        ? Center(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.group_off, size: 40, color: AppColors.muted),
                                const SizedBox(height: 8),
                                const Text('No students found in this class.',
                                    style: TextStyle(color: AppColors.muted)),
                                const SizedBox(height: 12),
                                TextButton(onPressed: notifier.loadAll, child: const Text('Retry')),
                              ],
                            ),
                          )
                        : ListView.builder(
                            padding: const EdgeInsets.fromLTRB(12, 4, 12, 24),
                            itemCount: state.students.length,
                            itemBuilder: (context, i) {
                              final s = state.students[i];
                              final status = state.attendance[s.id] ?? 'present';
                              final color = status == 'present'
                                  ? AppColors.green
                                  : status == 'absent'
                                      ? AppColors.red
                                      : AppColors.yellow;
                              return InkWell(
                                onTap: () => notifier.toggle(s.id),
                                borderRadius: BorderRadius.circular(8),
                                child: Container(
                                  margin: const EdgeInsets.symmetric(vertical: 3),
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                  decoration: BoxDecoration(
                                    color: color.withOpacity(0.05),
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(color: color.withOpacity(0.3)),
                                  ),
                                  child: Row(
                                    children: [
                                      CircleAvatar(
                                        radius: 17,
                                        backgroundColor: color.withOpacity(0.15),
                                        child: Text(
                                          s.name.split(' ').where((w) => w.isNotEmpty).map((w) => w[0]).take(2).join(),
                                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: color),
                                        ),
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(s.name,
                                                style: const TextStyle(
                                                    fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink)),
                                            Text(s.roll,
                                                style: const TextStyle(fontSize: 10, color: AppColors.muted)),
                                          ],
                                        ),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                                        decoration: BoxDecoration(
                                          color: color,
                                          borderRadius: BorderRadius.circular(6),
                                        ),
                                        child: Text(
                                          status == 'present' ? 'P' : status == 'absent' ? 'A' : 'L',
                                          style: const TextStyle(
                                              color: Colors.white, fontWeight: FontWeight.w800, fontSize: 13),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                    ),  // RefreshIndicator
                  ),   // Expanded
                ],
              ),
      ),
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner({required this.msg, required this.color, required this.icon});
  final String msg;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      color: color.withOpacity(0.1),
      child: Row(children: [
        Icon(icon, color: color, size: 16),
        const SizedBox(width: 8),
        Expanded(child: Text(msg, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w600))),
      ]),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.label, required this.count, required this.color});
  final String label;
  final int count;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(color: color.withOpacity(0.1), borderRadius: BorderRadius.circular(6)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text('$count', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16, color: color)),
          const SizedBox(width: 4),
          Text(label, style: TextStyle(fontSize: 10, color: color, fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
