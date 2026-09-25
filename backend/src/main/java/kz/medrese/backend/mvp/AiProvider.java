package kz.medrese.backend.mvp;

import java.util.List;
import java.util.Map;

interface AiProvider {
    Map<String, Object> complete(List<Map<String, Object>> messages, List<Map<String, Object>> tools);
    String model();
}
