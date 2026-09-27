package kz.medrese.backend.mvp;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity @Table(name = "ai_conversations", schema = "medrese")
class AiConversation extends TimedEntity {
    @Id UUID id;
    @Column(name = "owner_id", nullable = false) Long ownerId;
    @Column(nullable = false, length = 120) String title = "Жаңа диалог";
    @Column(nullable = false, length = 2) String language = "kk";
    @Column(name = "student_id") Long studentId;
    @Column(name = "group_code", length = 64) String groupCode;
    @Column(name = "draft_arguments", columnDefinition = "text") String draftArguments;
    @Column(name = "pending_action_id") UUID pendingActionId;
}

@Entity @Table(name = "ai_messages", schema = "medrese")
class AiMessage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
    @Column(name = "conversation_id", nullable = false) UUID conversationId;
    @Column(nullable = false, length = 12) String role;
    @Column(nullable = false, columnDefinition = "text") String content;
    @Column(name = "created_at", nullable = false) Instant createdAt;
    @PrePersist void timestamp() { createdAt = Instant.now(); }
}

@Entity @Table(name = "ai_pending_actions", schema = "medrese")
class AiPendingAction {
    @Id UUID id;
    @Column(name = "conversation_id", nullable = false) UUID conversationId;
    @Column(name = "owner_id", nullable = false) Long ownerId;
    @Column(name = "tool_name", nullable = false, length = 80) String toolName;
    @Column(nullable = false, columnDefinition = "text") String arguments;
    @Column(nullable = false, columnDefinition = "text") String summary;
    @Column(nullable = false, length = 16) String status;
    @Column(name = "expires_at", nullable = false) Instant expiresAt;
    @Column(name = "result_json", columnDefinition = "text") String resultJson;
    @Column(name = "created_at", nullable = false) Instant createdAt;
    @PrePersist void timestamp() { createdAt = Instant.now(); }
}
