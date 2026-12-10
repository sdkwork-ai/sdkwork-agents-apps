/// Conversation entry hand-off for the Agents Flutter mobile root.
///
/// The 发现 expert detail can start a conversation with an existing agent. The
/// conversation surface is a bottom tab rather than a pushed page, so the
/// capability cannot navigate there directly: it records the target here, the
/// shell switches to 对话, and the conversation tab binds its controller to that
/// agent. The target is a view-model value only — the conversation package still
/// resolves every record through the injected service.
library;

import 'package:flutter/foundation.dart';

/// One pending conversation target.
class AgentsChatTarget {
  const AgentsChatTarget({required this.agentId, this.title});

  /// Existing agent id the conversation tab should talk to.
  final String agentId;

  /// Optional display title (the expert name), used for the app bar subtitle.
  final String? title;
}

class AgentsChatEntryController extends ChangeNotifier {
  AgentsChatTarget? _target;

  /// The target the conversation tab is currently bound to, or `null` for the
  /// built-in assistant.
  AgentsChatTarget? get target => _target;

  /// Requests a conversation with [target].
  void startChat(AgentsChatTarget target) {
    if (_target?.agentId == target.agentId) {
      return;
    }
    _target = target;
    notifyListeners();
  }

  /// Returns to the built-in assistant conversation.
  void reset() {
    if (_target == null) {
      return;
    }
    _target = null;
    notifyListeners();
  }
}
