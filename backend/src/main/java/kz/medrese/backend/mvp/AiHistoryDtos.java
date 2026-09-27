package kz.medrese.backend.mvp;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

final class AiHistoryDtos {
    private AiHistoryDtos() { }
    record Conversation(UUID id, String title, String language, Instant createdAt, Instant updatedAt) { }
    record Message(Long id, String role, String content, Instant createdAt) { }
    record PendingAction(UUID id, String title, String summary, Instant expiresAt) { }
    record Detail(UUID id, String title, String language, Instant createdAt, Instant updatedAt,
                  List<Message> messages, PendingAction pendingAction) { }
}
