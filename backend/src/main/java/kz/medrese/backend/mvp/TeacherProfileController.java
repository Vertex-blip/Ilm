package kz.medrese.backend.mvp;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/teacher/profile")
class TeacherProfileController {
    private final TeacherProfileService profiles;

    TeacherProfileController(TeacherProfileService profiles) { this.profiles = profiles; }

    @GetMapping
    TeacherProfileDtos.ProfileView profile() { return profiles.profile(); }

    @PutMapping
    TeacherProfileDtos.ProfileView update(@Valid @RequestBody ApiDtos.TeacherProfileUpdate input) {
        return profiles.update(input);
    }

    @PostMapping(value = "/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    TeacherProfileDtos.ProfileView upload(@RequestParam("file") MultipartFile file) { return profiles.upload(file); }

    @DeleteMapping("/avatar")
    TeacherProfileDtos.ProfileView delete() { return profiles.delete(); }

    @GetMapping("/avatar")
    ResponseEntity<byte[]> avatar() {
        TeacherAvatarImages.ValidatedImage image = profiles.avatar();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.contentType()))
                .cacheControl(CacheControl.noStore()).header("X-Content-Type-Options", "nosniff").body(image.bytes());
    }
}
