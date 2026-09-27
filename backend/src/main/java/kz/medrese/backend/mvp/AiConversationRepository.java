package kz.medrese.backend.mvp;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface AiConversationRepository extends JpaRepository<AiConversation, UUID> {
    List<AiConversation> findTop100ByOwnerIdOrderByUpdatedAtDesc(Long ownerId);
    Optional<AiConversation> findByIdAndOwnerId(UUID id, Long ownerId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from AiConversation c where c.id = :id and c.ownerId = :owner")
    Optional<AiConversation> lockOwned(@Param("id") UUID id, @Param("owner") Long ownerId);
}

interface AiMessageRepository extends JpaRepository<AiMessage, Long> {
    List<AiMessage> findByConversationIdOrderByIdAsc(UUID conversationId);
    List<AiMessage> findTop40ByConversationIdOrderByIdDesc(UUID conversationId);
    long countByConversationId(UUID conversationId);
}

interface AiPendingActionRepository extends JpaRepository<AiPendingAction, UUID> {
    Optional<AiPendingAction> findByIdAndConversationIdAndOwnerId(UUID id, UUID conversationId, Long ownerId);
}
