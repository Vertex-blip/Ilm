package kz.medrese.backend.mvp;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProgressMigrationTests {
    @Test void explicitProgressMigrationPreservesLegacyRowsAndEnforcesVolumeAndModes() {
        var source = new DriverManagerDataSource("jdbc:h2:mem:progressmigration_" + UUID.randomUUID()
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(source);
        try {
            jdbc.execute("CREATE SCHEMA medrese");
            jdbc.execute("CREATE TABLE medrese.quran_progress (id BIGINT PRIMARY KEY, page_from INTEGER, "
                    + "page_to INTEGER, juz INTEGER, note VARCHAR(2000))");
            jdbc.update("INSERT INTO medrese.quran_progress (id, page_from, page_to, juz, note) VALUES (?, ?, ?, ?, ?)",
                    1L, 571, 573, 29, "0.5 бет");
            new ResourceDatabasePopulator(new ClassPathResource("db/migration/V11__explicit_progress_pages.sql"))
                    .execute(source);

            assertThat(jdbc.queryForMap("SELECT * FROM medrese.quran_progress WHERE id = 1"))
                    .containsEntry("page_from", 571).containsEntry("page_to", 573).containsEntry("juz", 29)
                    .containsEntry("note", "0.5 бет").containsEntry("whole_surah", false)
                    .containsEntry("page_numbers", null).containsEntry("submitted_page_count", null);
            jdbc.update("UPDATE medrese.quran_progress SET page_numbers = ?, submitted_page_count = ? WHERE id = 1",
                    "571,573", new BigDecimal("1.5"));
            assertThat(jdbc.queryForObject("SELECT submitted_page_count FROM medrese.quran_progress WHERE id = 1",
                    BigDecimal.class)).isEqualByComparingTo("1.5");
            for (String invalid : List.of("0", "-0.5", "604.5", "1.2")) {
                assertThatThrownBy(() -> jdbc.update(
                        "UPDATE medrese.quran_progress SET submitted_page_count = ? WHERE id = 1",
                        new BigDecimal(invalid))).as(invalid).isInstanceOf(DataIntegrityViolationException.class);
            }
            assertThatThrownBy(() -> jdbc.update("UPDATE medrese.quran_progress SET whole_surah = TRUE WHERE id = 1"))
                    .isInstanceOf(DataIntegrityViolationException.class);
            jdbc.update("UPDATE medrese.quran_progress SET whole_surah = TRUE, page_numbers = NULL, "
                    + "page_from = NULL, page_to = NULL, juz = NULL, submitted_page_count = NULL WHERE id = 1");
            assertThat(jdbc.queryForObject("SELECT whole_surah FROM medrese.quran_progress WHERE id = 1", Boolean.class))
                    .isTrue();
            for (String valid : List.of("0.5", "604")) {
                jdbc.update("UPDATE medrese.quran_progress SET submitted_page_count = ? WHERE id = 1", new BigDecimal(valid));
                assertThat(jdbc.queryForObject("SELECT submitted_page_count FROM medrese.quran_progress WHERE id = 1",
                        BigDecimal.class)).isEqualByComparingTo(valid);
            }
        } finally {
            jdbc.execute("SHUTDOWN");
        }
    }
}
