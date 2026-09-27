package kz.medrese.backend.mvp;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stats")
class StatsController {
    private final StatsService stats;
    StatsController(StatsService stats) { this.stats = stats; }
    @GetMapping StatsDtos.StaffSummary summary() { return stats.staffSummary(); }
    @GetMapping("/me") ApiDtos.OwnSummary own() { return stats.ownSummary(); }
}
