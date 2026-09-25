package kz.medrese.backend.mvp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
class GroqAiProvider implements AiProvider {
    private final RestClient client;
    private final ObjectMapper json;
    private final String apiKey;
    private final String model;

    GroqAiProvider(ObjectMapper json,
                   @Value("${ilm.ai.groq.api-key:}") String apiKey,
                   @Value("${ilm.ai.groq.base-url}") String baseUrl,
                   @Value("${ilm.ai.groq.model}") String model,
                   @Value("${ilm.ai.groq.timeout-seconds:30}") int timeoutSeconds) {
        this.json = json;
        this.apiKey = apiKey;
        this.model = model;
        var factory = new JdkClientHttpRequestFactory();
        factory.setReadTimeout(Duration.ofSeconds(Math.max(1, timeoutSeconds)));
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    @Override public Map<String, Object> complete(List<Map<String, Object>> messages,
                                                   List<Map<String, Object>> tools) {
        if (apiKey.isBlank()) throw ApiFailure.unavailable("ILM AI is not configured");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        body.put("tools", tools);
        body.put("tool_choice", "auto");
        body.put("parallel_tool_calls", false);
        body.put("temperature", 0.1);
        try {
            JsonNode response = client.post().uri("/chat/completions")
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(JsonNode.class);
            JsonNode message = response == null ? null : response.path("choices").path(0).path("message");
            if (message == null || message.isMissingNode()) throw new RestClientException("Invalid provider response");
            @SuppressWarnings("unchecked")
            Map<String, Object> mapped = json.convertValue(message, Map.class);
            return mapped;
        } catch (RestClientException exception) {
            throw ApiFailure.unavailable("ILM AI is temporarily unavailable");
        }
    }

    @Override public String model() { return model; }
}
