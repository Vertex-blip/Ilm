package kz.medrese.backend.mvp;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TeacherAvatarImagesTests {
    @Test void decodesAndReencodesPixelsRemovingAppendedContentAndLimitingDimensions() throws Exception {
        byte[] original = png(1024, 256);
        var payload = new ByteArrayOutputStream();
        payload.write(original);
        payload.write("untrusted-metadata-and-appended-script".getBytes(StandardCharsets.UTF_8));
        var normalized = TeacherAvatarImages.validate(file("image/png", payload.toByteArray()));
        BufferedImage decoded = ImageIO.read(new ByteArrayInputStream(normalized.bytes()));
        assertThat(decoded.getWidth()).isEqualTo(512);
        assertThat(decoded.getHeight()).isEqualTo(128);
        assertThat(new String(normalized.bytes(), StandardCharsets.ISO_8859_1))
                .doesNotContain("untrusted-metadata-and-appended-script");
        assertThat(normalized.contentType()).isEqualTo("image/png");
    }

    @Test void rejectsSvgSpoofedMimeEmptyOversizedAndDecompressionBombDimensions() throws Exception {
        byte[] svg = "<svg xmlns='http://www.w3.org/2000/svg'/>".getBytes(StandardCharsets.UTF_8);
        assertInvalid(file("image/svg+xml", svg));
        assertInvalid(file("image/png", svg));
        assertInvalid(file("image/jpeg", png(1, 1)));
        assertInvalid(file("image/png", new byte[0]));
        assertInvalid(file("image/png", new byte[TeacherAvatarImages.MAX_BYTES + 1]));
        assertInvalid(file("image/png", png(4097, 1)));
        assertInvalid(file(null, png(1, 1)));
    }

    @Test void acceptsAnActualJpegWithCanonicalContentType() throws Exception {
        var image = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(3, 2, BufferedImage.TYPE_INT_RGB), "jpeg", image);
        var normalized = TeacherAvatarImages.validate(file("image/jpeg", image.toByteArray()));
        assertThat(normalized.contentType()).isEqualTo("image/jpeg");
        assertThat(ImageIO.read(new ByteArrayInputStream(normalized.bytes())).getWidth()).isEqualTo(3);
    }

    private void assertInvalid(MockMultipartFile file) {
        assertThatThrownBy(() -> TeacherAvatarImages.validate(file)).isInstanceOf(ApiFailure.class)
                .satisfies(error -> assertThat(((ApiFailure) error).status().value()).isEqualTo(400));
    }

    private MockMultipartFile file(String type, byte[] bytes) {
        return new MockMultipartFile("file", "ignored-upload-name", type, bytes);
    }

    private byte[] png(int width, int height) throws Exception {
        var image = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB), "png", image);
        return image.toByteArray();
    }
}
