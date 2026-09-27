package kz.medrese.backend.mvp;

import java.util.List;

final class TeacherProfileDtos {
    private TeacherProfileDtos() { }

    record ProfileView(Long id, String fullName, Role role, String username, String email,
                       String phone, List<String> groups, long studentCount, String avatarUrl) { }
}
