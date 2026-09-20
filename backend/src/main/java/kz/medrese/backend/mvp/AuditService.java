package kz.medrese.backend.mvp;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class AuditService {
    private final AuditRepository logs;
    AuditService(AuditRepository logs) { this.logs = logs; }

    @Transactional
    public void record(Long actor, String action, String targetType, Long targetId) {
        AuditLog log = new AuditLog();
        log.actorId = actor;
        log.action = action;
        log.targetType = targetType;
        log.targetId = targetId;
        logs.save(log);
    }
}
