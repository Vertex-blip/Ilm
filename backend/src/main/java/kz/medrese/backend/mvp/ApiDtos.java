package kz.medrese.backend.mvp;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;
import java.util.List;

final class ApiDtos {
    private ApiDtos() { }

    record Register(@NotBlank @Email @Size(max = 255) String email,
                    @NotBlank @Size(min = 12, max = 128) String password,
                    @NotBlank @Size(min = 2, max = 160) String fullName) { }
    record Login(@NotBlank @Size(max = 255) String email,
                 @NotBlank @Size(max = 128) String password) { }
    record GroupChange(@NotBlank String groupCode) { }
    record StudentCreate(@NotBlank @Size(min = 2, max = 160) String fullName,
                         @NotBlank String groupCode,
                         @Min(0) @Max(30) int memorizedJuz,
                         @Min(0) @Max(30) int reinforcedJuz,
                         @Min(0) @Max(30) int needsRevisionJuz,
                         @Min(1) @Max(20) int targetYears) { }
    record StudentEdit(@NotBlank @Size(min = 2, max = 160) String fullName,
                       @Min(0) @Max(30) int memorizedJuz,
                       @Min(0) @Max(30) int reinforcedJuz,
                       @Min(0) @Max(30) int needsRevisionJuz,
                       @Min(1) @Max(20) int targetYears) { }
    record TeacherGroups(@NotNull Set<String> groupCodes) { }
    record TeacherCreate(@NotBlank @Size(min = 3, max = 64) String username,
                         @NotBlank @Size(min = 2, max = 160) String fullName,
                         @Size(min = 12, max = 128) String temporaryPassword,
                         @NotNull Set<String> groupCodes) { }
    record TeacherCredential(Long id, String email, String fullName, Role role, AccountStatus status,
                             boolean mustChangePassword, Instant createdAt, Instant updatedAt,
                             String temporaryPassword) { }
    record TeacherProfileUpdate(@NotBlank @Size(min = 2, max = 160) String fullName,
                                @Email @Size(max = 255) String email,
                                @Pattern(regexp = "\\+[1-9][0-9]{7,14}") String phone) { }
    record TeacherEdit(@NotBlank @Size(min = 3, max = 64) String username,
                       @NotBlank @Size(min = 2, max = 160) String fullName,
                       @NotNull Set<String> groupCodes) { }
    record ChangePassword(@NotBlank String currentPassword,
                          @NotBlank @Size(min = 12, max = 128) String newPassword) { }
    record RecoveryContact(@Email @Size(max = 255) String email,
                           @Pattern(regexp = "\\+[1-9][0-9]{7,14}") String phone) { }
    record StatusChange(@NotNull AccountStatus status) { }
    record RoleChange(@NotNull Role role) { }
    record LessonInput(@NotNull LessonStatus status, @Size(max = 2000) String teacherNote) { }
    record ProgressInput(@NotNull LocalDate date, @Min(1) @Max(114) int surah,
                         int ayahFrom, int ayahTo,
                         @Min(1) @Max(604) Integer pageFrom,
                         @Min(1) @Max(604) Integer pageTo,
                         @Min(1) @Max(30) Integer juz,
                         @NotNull ProgressType type, @NotNull ProgressQuality quality,
                         @Size(max = 2000) String note,
                         @Size(min = 1, max = 604) List<@NotNull @Min(1) @Max(604) Integer> pages,
                         @DecimalMin("0.5") @DecimalMax("604") BigDecimal pageCount,
                         boolean wholeSurah) {
        ProgressInput(LocalDate date, int surah, int ayahFrom, int ayahTo,
                      Integer pageFrom, Integer pageTo, Integer juz,
                      ProgressType type, ProgressQuality quality, String note) {
            this(date, surah, ayahFrom, ayahTo, pageFrom, pageTo, juz, type, quality, note,
                    null, null, false);
        }
    }
    record NoteInput(@NotBlank @Size(max = 4000) String text) { }
    record TaskInput(@NotNull ProgressType type,
                     @Min(1) @Max(604) int pageFrom, @Min(1) @Max(604) int pageTo,
                     @NotNull LocalDate dueDate, @Size(max = 2000) String note) { }

    record UserView(Long id, String email, String fullName, Role role, AccountStatus status,
                    boolean mustChangePassword,
                    Instant createdAt, Instant updatedAt) { }
    record StudentView(Long id, String email, String fullName, AccountStatus status,
                       String groupCode, int memorizedJuz, int reinforcedJuz,
                       int needsRevisionJuz, Integer targetYears, boolean hasPhoto,
                       Instant createdAt, Instant updatedAt) { }
    record LessonView(Long id, Long studentId, LocalDate date, LessonStatus status,
                      String teacherNote, Long recordedBy, Instant createdAt, Instant updatedAt) { }
    record ProgressView(Long id, Long studentId, LocalDate date, int surah, int ayahFrom,
                        int ayahTo, Integer pageFrom, Integer pageTo, Integer juz,
                        ProgressType type, ProgressQuality quality,
                        String note, Long recordedBy, Instant createdAt, Instant updatedAt,
                        double weeklyPageCount, List<Integer> pages, double pageCount,
                        boolean wholeSurah, BigDecimal submittedPageCount) { }
    record NoteView(Long id, Long studentId, Long authorId, String text, Instant createdAt) { }
    record TaskView(Long id, Long studentId, ProgressType type, int pageFrom, int pageTo,
                    LocalDate dueDate, String note, boolean completed, Long assignedBy,
                    Instant createdAt, Instant updatedAt) { }
    record Summary(long totalStudents, Map<String, Long> studentsPerGroup,
                   Map<LessonStatus, Long> today, Map<LessonStatus, Long> week,
                   Map<LessonStatus, Long> month) { }
    record OwnSummary(long progressEntries, Map<LessonStatus, Long> week,
                      Map<LessonStatus, Long> month) { }
    record AiChatRequest(
            @NotBlank @Size(max = 4000) String message,
            boolean previewOnly,
            Long studentId,
            String groupCode,
            java.util.UUID conversationId,
            java.util.UUID confirmationId
    ) {
        public AiChatRequest(String message, boolean previewOnly) {
            this(message, previewOnly, null, null, null, null);
        }
        public AiChatRequest(String message, boolean previewOnly, Long studentId, String groupCode) {
            this(message, previewOnly, studentId, groupCode, null, null);
        }
    }
    record AiChatResponse(String requestId, String answer, List<String> actions, String model,
                          boolean readyToConfirm, java.util.UUID conversationId,
                          AiHistoryDtos.PendingAction pendingAction, boolean replayed) {
        AiChatResponse(String requestId, String answer, List<String> actions, String model, boolean readyToConfirm) {
            this(requestId, answer, actions, model, readyToConfirm, null, null, false);
        }
    }
}
