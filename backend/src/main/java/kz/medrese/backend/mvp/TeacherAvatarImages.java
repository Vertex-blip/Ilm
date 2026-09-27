package kz.medrese.backend.mvp;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.web.multipart.MultipartFile;

/** Decodes before storing and re-encodes pixels, discarding metadata and appended content. */
final class TeacherAvatarImages {
    static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final int MAX_DIMENSION = 4096;
    private static final int OUTPUT_DIMENSION = 512;
    private static final Set<String> TYPES = Set.of("image/jpeg", "image/png");

    private TeacherAvatarImages() { }

    record ValidatedImage(byte[] bytes, String contentType) { }

    static ValidatedImage validate(MultipartFile file) {
        if (file == null || file.isEmpty() || file.getSize() > MAX_BYTES
                || !TYPES.contains(file.getContentType() == null ? "" : file.getContentType())) {
            throw ApiFailure.invalid("Use a JPEG or PNG photo no larger than 2 MB");
        }
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(file.getBytes()))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw ApiFailure.invalid("The file is not a valid JPEG or PNG photo");
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                String contentType = switch (format) {
                    case "jpeg", "jpg" -> "image/jpeg";
                    case "png" -> "image/png";
                    default -> throw ApiFailure.invalid("Use a JPEG or PNG photo");
                };
                if (!contentType.equals(file.getContentType())) throw ApiFailure.invalid("Photo type does not match its contents");
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if (width < 1 || height < 1 || width > MAX_DIMENSION || height > MAX_DIMENSION)
                    throw ApiFailure.invalid("Photo dimensions must not exceed 4096 pixels");
                BufferedImage decoded = reader.read(0);
                if (decoded == null) throw ApiFailure.invalid("Could not read the photo");
                double scale = Math.min(1.0, (double) OUTPUT_DIMENSION / Math.max(width, height));
                boolean png = contentType.equals("image/png");
                BufferedImage normalized = new BufferedImage(Math.max(1, (int) Math.round(width * scale)),
                        Math.max(1, (int) Math.round(height * scale)),
                        png ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB);
                Graphics2D graphics = normalized.createGraphics();
                try {
                    graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                    graphics.drawImage(decoded, 0, 0, normalized.getWidth(), normalized.getHeight(), null);
                } finally {
                    graphics.dispose();
                }
                var output = new ByteArrayOutputStream();
                if (!ImageIO.write(normalized, png ? "png" : "jpeg", output))
                    throw ApiFailure.invalid("Could not read the photo");
                return new ValidatedImage(output.toByteArray(), contentType);
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException ex) {
            throw ApiFailure.invalid("Could not read the photo");
        }
    }
}
